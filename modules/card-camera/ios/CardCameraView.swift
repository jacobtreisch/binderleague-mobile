import AVFoundation
import ExpoModulesCore
import UIKit

/// Camera preview that outlines the card it sees and takes the photo by itself once the card holds still and is in focus.
/// Events: onStatus { status: "searching" | "hold" | "ready" | "capturing" },
/// onCapture { uri, width, height, auto, corners? }, onCameraError { message }.
final class CardCameraView: ExpoView {
  static let defaultAccent = UIColor(red: 0.31, green: 0.82, blue: 0.77, alpha: 1)

  let onStatus = EventDispatcher()
  let onCapture = EventDispatcher()
  let onCameraError = EventDispatcher()

  var paused = false {
    didSet {
      guard oldValue != paused else { return }
      if !paused { resetDetection() }
      updateRunning()
    }
  }
  var autoCapture = true
  var torch = false {
    didSet { controller.setTorch(torch) }
  }
  var accentColor: UIColor = CardCameraView.defaultAccent {
    didSet { styleOutline() }
  }

  /// How long the card has to hold still before the photo is taken.
  private let steadySeconds: CFTimeInterval = 0.6
  /// How far (share of the frame) a corner may drift between looks and still count as still.
  private let steadyDrift: CGFloat = 0.025

  private let controller = CameraController()
  private let previewLayer = AVCaptureVideoPreviewLayer()
  private let outline = CAShapeLayer()
  private let flashLayer = CALayer()

  private var imageSize = CGSize(width: 3, height: 4)
  private var quad: [CGPoint]?
  private var steadySince: CFTimeInterval?
  private var misses = 0
  private var capturing = false
  /// Set after a photo is taken, so it isn't taken twice. Cleared when the app pauses and resumes the camera.
  private var locked = false
  private var status = ""

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    clipsToBounds = true
    backgroundColor = .black

    previewLayer.session = controller.session
    previewLayer.videoGravity = .resizeAspectFill
    layer.addSublayer(previewLayer)

    outline.lineWidth = 3
    outline.lineJoin = .round
    outline.lineCap = .round
    outline.opacity = 0
    layer.addSublayer(outline)
    styleOutline()

    flashLayer.backgroundColor = UIColor.white.cgColor
    flashLayer.opacity = 0
    layer.addSublayer(flashLayer)

    controller.onDetection = { [weak self] quad, focusing, size in
      DispatchQueue.main.async {
        self?.handle(quad: quad, focusing: focusing, size: size)
      }
    }
    controller.onConfigured = { [weak self] problem in
      DispatchQueue.main.async {
        guard let self else { return }
        if let problem {
          self.onCameraError(["message": problem])
        } else if let connection = self.previewLayer.connection {
          CameraController.makePortrait(connection)
        }
      }
    }
  }

  deinit {
    controller.stop()
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    previewLayer.frame = bounds
    outline.frame = bounds
    flashLayer.frame = bounds
    CATransaction.commit()
    drawOutline(animated: false)
  }

  override func didMoveToWindow() {
    super.didMoveToWindow()
    updateRunning()
  }

  private func updateRunning() {
    guard window != nil, !paused else {
      controller.stop()
      return
    }
    guard AVCaptureDevice.authorizationStatus(for: .video) == .authorized else {
      onCameraError(["message": "Camera access is off. Turn it on for Binder League in Settings."])
      return
    }
    controller.start()
  }

  private func resetDetection() {
    quad = nil
    steadySince = nil
    misses = 0
    locked = false
    capturing = false
    status = ""
    drawOutline(animated: false)
  }

  // MARK: Following the card

  private func handle(quad found: [CGPoint]?, focusing: Bool, size: CGSize) {
    imageSize = size
    guard !paused, !capturing, !locked else { return }
    let now = CACurrentMediaTime()

    if let found {
      misses = 0
      if let current = quad, CardCameraView.drift(current, found) < steadyDrift {
        quad = CardCameraView.blend(current, found, 0.5)
        if steadySince == nil { steadySince = now }
      } else {
        quad = found
        steadySince = nil
      }
    } else {
      misses += 1
      if misses > 5 {
        quad = nil
        steadySince = nil
      }
    }
    drawOutline(animated: true)

    let steady = steadySince.map { now - $0 >= steadySeconds } ?? false
    if quad == nil {
      setStatus("searching")
    } else if !steady || focusing || misses > 0 {
      setStatus("hold")
    } else if autoCapture {
      capture(auto: true)
    } else {
      setStatus("ready")
    }
  }

  private func setStatus(_ next: String) {
    guard next != status else { return }
    status = next
    onStatus(["status": next])
    styleOutline()
  }

  private func styleOutline() {
    let steady = status == "ready" || status == "capturing"
    outline.strokeColor = (steady ? UIColor.white : accentColor).cgColor
    outline.fillColor = accentColor.withAlphaComponent(steady ? 0.28 : 0.14).cgColor
    outline.lineWidth = steady ? 4 : 3
  }

  private func drawOutline(animated: Bool) {
    CATransaction.begin()
    CATransaction.setAnimationDuration(animated ? 0.12 : 0)
    CATransaction.setDisableActions(!animated)
    if let quad, quad.count == 4 {
      let points = quad.map(toView)
      let path = UIBezierPath()
      path.move(to: points[0])
      for point in points.dropFirst() { path.addLine(to: point) }
      path.close()
      outline.path = path.cgPath
      outline.opacity = 1
    } else {
      outline.opacity = 0
    }
    CATransaction.commit()
  }

  /// Maps a point in the upright frame (0...1) onto the preview, which fills the view and crops the overflow.
  private func toView(_ point: CGPoint) -> CGPoint {
    let box = bounds.size
    guard imageSize.width > 0, imageSize.height > 0, box.width > 0, box.height > 0 else { return .zero }
    let scale = max(box.width / imageSize.width, box.height / imageSize.height)
    let width = imageSize.width * scale
    let height = imageSize.height * scale
    return CGPoint(x: (box.width - width) / 2 + point.x * width, y: (box.height - height) / 2 + point.y * height)
  }

  private static func drift(_ a: [CGPoint], _ b: [CGPoint]) -> CGFloat {
    guard a.count == b.count else { return .greatestFiniteMagnitude }
    return zip(a, b).map { hypot($0.x - $1.x, $0.y - $1.y) }.max() ?? .greatestFiniteMagnitude
  }

  private static func blend(_ a: [CGPoint], _ b: [CGPoint], _ t: CGFloat) -> [CGPoint] {
    zip(a, b).map { CGPoint(x: $0.x + ($1.x - $0.x) * t, y: $0.y + ($1.y - $0.y) * t) }
  }

  // MARK: Taking the photo

  /// Takes the photo now: on its own when the card holds still (auto), or when the shutter is pressed.
  func capture(auto: Bool) {
    guard !capturing, !locked, !paused else { return }
    capturing = true
    setStatus("capturing")
    let corners = quad
    let frameSize = imageSize
    UIImpactFeedbackGenerator(style: .medium).impactOccurred()
    flash()

    controller.takePhoto { [weak self] result in
      DispatchQueue.main.async {
        guard let self else { return }
        self.capturing = false
        switch result {
        case .success(let (url, photoSize)):
          self.locked = true
          var payload: [String: Any] = [
            "uri": url.absoluteString,
            "width": Double(photoSize.width),
            "height": Double(photoSize.height),
            "auto": auto,
          ]
          // The corners were found in the preview; they fit the photo only when both have the same shape.
          if let corners, frameSize.height > 0, photoSize.height > 0,
             abs(photoSize.width / photoSize.height - frameSize.width / frameSize.height) < 0.03 {
            payload["corners"] = corners.flatMap { [Double($0.x), Double($0.y)] }
          }
          self.onCapture(payload)
        case .failure(let error):
          self.setStatus("searching")
          self.onCameraError(["message": error.localizedDescription])
        }
      }
    }
  }

  private func flash() {
    let animation = CABasicAnimation(keyPath: "opacity")
    animation.fromValue = 0.55
    animation.toValue = 0
    animation.duration = 0.3
    animation.timingFunction = CAMediaTimingFunction(name: .easeOut)
    flashLayer.add(animation, forKey: "flash")
  }
}
