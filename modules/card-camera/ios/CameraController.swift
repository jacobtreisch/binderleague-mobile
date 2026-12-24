import AVFoundation
import UIKit
import Vision

struct CardCameraError: LocalizedError {
  let message: String
  var errorDescription: String? { message }
}

/// Runs the capture session off the main thread: finds the card's four corners in each preview frame with Vision,
/// and takes the full-size photo. Results go back through the callbacks, on background queues.
final class CameraController: NSObject, AVCaptureVideoDataOutputSampleBufferDelegate, AVCapturePhotoCaptureDelegate, @unchecked Sendable {
  let session = AVCaptureSession()

  /// Card corners in the upright frame (0...1, top-left origin, in the order top-left, top-right, bottom-right,
  /// bottom-left) or nil; whether the lens is still focusing; and the upright frame's size.
  var onDetection: (([CGPoint]?, Bool, CGSize) -> Void)?
  /// Called once after the first start: nil when the camera is ready, otherwise a message for the player.
  var onConfigured: ((String?) -> Void)?

  private let videoOutput = AVCaptureVideoDataOutput()
  private let photoOutput = AVCapturePhotoOutput()
  private let sessionQueue = DispatchQueue(label: "com.binderleague.cardcamera.session")
  private let videoQueue = DispatchQueue(label: "com.binderleague.cardcamera.video", qos: .userInitiated)
  private var device: AVCaptureDevice?
  private var configured = false
  private var lastVision: CFTimeInterval = 0
  private var photoDone: ((Result<(URL, CGSize), Error>) -> Void)?

  /// Biggest edge of the saved photo, the same size the app used to upload.
  private let maxEdge: CGFloat = 2000

  func start() {
    sessionQueue.async {
      if !self.configured {
        let problem = self.configure()
        self.onConfigured?(problem)
        if problem != nil { return }
        self.configured = true
      }
      if !self.session.isRunning { self.session.startRunning() }
    }
  }

  func stop() {
    sessionQueue.async {
      if self.session.isRunning { self.session.stopRunning() }
    }
  }

  func setTorch(_ on: Bool) {
    sessionQueue.async {
      guard let device = self.device, device.hasTorch, device.isTorchAvailable else { return }
      do {
        try device.lockForConfiguration()
        device.torchMode = on ? .on : .off
        device.unlockForConfiguration()
      } catch {}
    }
  }

  private func configure() -> String? {
    // Multi-lens cameras switch to the ultra wide lens on their own when the card is too close to focus.
    let types: [AVCaptureDevice.DeviceType] = [.builtInTripleCamera, .builtInDualWideCamera, .builtInDualCamera, .builtInWideAngleCamera]
    let discovery = AVCaptureDevice.DiscoverySession(deviceTypes: types, mediaType: .video, position: .back)
    var picked: AVCaptureDevice?
    for type in types {
      if let found = discovery.devices.first(where: { $0.deviceType == type }) {
        picked = found
        break
      }
    }
    guard let camera = picked else { return "No camera found on this phone." }
    guard let input = try? AVCaptureDeviceInput(device: camera) else { return "The camera couldn't start." }

    session.beginConfiguration()
    defer { session.commitConfiguration() }
    if session.canSetSessionPreset(.photo) { session.sessionPreset = .photo }
    guard session.canAddInput(input) else { return "The camera couldn't start." }
    session.addInput(input)

    videoOutput.alwaysDiscardsLateVideoFrames = true
    videoOutput.videoSettings = [kCVPixelBufferPixelFormatTypeKey as String: Int(kCVPixelFormatType_420YpCbCr8BiPlanarFullRange)]
    videoOutput.setSampleBufferDelegate(self, queue: videoQueue)
    guard session.canAddOutput(videoOutput), session.canAddOutput(photoOutput) else { return "The camera couldn't start." }
    session.addOutput(videoOutput)
    session.addOutput(photoOutput)
    if let connection = photoOutput.connection(with: .video) { CameraController.makePortrait(connection) }

    device = camera
    do {
      try camera.lockForConfiguration()
      if camera.isFocusModeSupported(.continuousAutoFocus) { camera.focusMode = .continuousAutoFocus }
      if camera.isAutoFocusRangeRestrictionSupported { camera.autoFocusRangeRestriction = .near }
      if camera.isExposureModeSupported(.continuousAutoExposure) { camera.exposureMode = .continuousAutoExposure }
      // With an ultra wide lens, zoom 1 is the ultra wide; start on the regular lens instead, like the Camera app's 1x.
      let hasUltraWide = camera.constituentDevices.contains { $0.deviceType == .builtInUltraWideCamera }
      if hasUltraWide, let first = camera.virtualDeviceSwitchOverVideoZoomFactors.first {
        camera.videoZoomFactor = min(CGFloat(truncating: first), camera.activeFormat.videoMaxZoomFactor)
      }
      camera.unlockForConfiguration()
    } catch {}
    return nil
  }

  static func makePortrait(_ connection: AVCaptureConnection) {
    if #available(iOS 17.0, *) {
      if connection.isVideoRotationAngleSupported(90) { connection.videoRotationAngle = 90 }
    } else if connection.isVideoOrientationSupported {
      connection.videoOrientation = .portrait
    }
  }

  // MARK: Finding the card in the preview

  func captureOutput(_ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer, from connection: AVCaptureConnection) {
    let now = CACurrentMediaTime()
    guard now - lastVision >= 0.08, let buffer = CMSampleBufferGetImageBuffer(sampleBuffer) else { return }
    lastVision = now

    let width = CGFloat(CVPixelBufferGetWidth(buffer))
    let height = CGFloat(CVPixelBufferGetHeight(buffer))
    // Preview frames arrive sideways; Vision reads them upright when told the phone is held in portrait.
    let sideways = width > height
    let upright = CGSize(width: min(width, height), height: max(width, height))

    let request = VNDetectRectanglesRequest()
    request.minimumAspectRatio = 0.5   // a graded slab is about 0.6 wide for its height, a raw card about 0.71
    request.maximumAspectRatio = 0.9
    request.minimumSize = 0.2
    request.quadratureTolerance = 20
    request.minimumConfidence = 0.6
    request.maximumObservations = 1

    let handler = VNImageRequestHandler(cvPixelBuffer: buffer, orientation: sideways ? .right : .up, options: [:])
    var quad: [CGPoint]?
    do {
      try handler.perform([request])
      if let found = request.results?.first {
        // Vision measures from the bottom-left; the app and the server measure from the top-left.
        quad = [found.topLeft, found.topRight, found.bottomRight, found.bottomLeft].map { CGPoint(x: $0.x, y: 1 - $0.y) }
      }
    } catch {
      quad = nil
    }
    onDetection?(quad, device?.isAdjustingFocus ?? false, upright)
  }

  // MARK: Taking the photo

  func takePhoto(_ done: @escaping (Result<(URL, CGSize), Error>) -> Void) {
    sessionQueue.async {
      guard self.session.isRunning else {
        done(.failure(CardCameraError(message: "The camera isn't running.")))
        return
      }
      guard self.photoDone == nil else { return }
      self.photoDone = done
      let settings: AVCapturePhotoSettings
      if self.photoOutput.availablePhotoCodecTypes.contains(.jpeg) {
        settings = AVCapturePhotoSettings(format: [AVVideoCodecKey: AVVideoCodecType.jpeg])
      } else {
        settings = AVCapturePhotoSettings()
      }
      settings.flashMode = .off
      self.photoOutput.capturePhoto(with: settings, delegate: self)
    }
  }

  func photoOutput(_ output: AVCapturePhotoOutput, didFinishProcessingPhoto photo: AVCapturePhoto, error: Error?) {
    let data = photo.fileDataRepresentation()
    sessionQueue.async {
      guard let done = self.photoDone else { return }
      self.photoDone = nil
      if let error {
        done(.failure(error))
        return
      }
      guard let data, let image = UIImage(data: data) else {
        done(.failure(CardCameraError(message: "The photo didn't save. Try again.")))
        return
      }
      let upright = CameraController.uprightCopy(of: image, maxEdge: self.maxEdge)
      guard let jpeg = upright.jpegData(compressionQuality: 0.88) else {
        done(.failure(CardCameraError(message: "The photo didn't save. Try again.")))
        return
      }
      let url = FileManager.default.temporaryDirectory.appendingPathComponent("card-\(UUID().uuidString).jpg")
      do {
        try jpeg.write(to: url)
        done(.success((url, upright.size)))
      } catch {
        done(.failure(error))
      }
    }
  }

  /// Draws the photo the right way up (no rotation flag left in the file) and no bigger than maxEdge.
  static func uprightCopy(of image: UIImage, maxEdge: CGFloat) -> UIImage {
    let size = image.size
    let scale = min(1, maxEdge / max(size.width, size.height))
    let target = CGSize(width: floor(size.width * scale), height: floor(size.height * scale))
    let format = UIGraphicsImageRendererFormat()
    format.scale = 1
    format.opaque = true
    return UIGraphicsImageRenderer(size: target, format: format).image { _ in
      image.draw(in: CGRect(origin: .zero, size: target))
    }
  }
}
