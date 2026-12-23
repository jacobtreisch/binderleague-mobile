import AVFoundation
import ExpoModulesCore

/// The live card camera. iOS only; the app falls back to the system camera where this module isn't built in (Expo Go, Android).
public class CardCameraModule: Module {
  public func definition() -> ModuleDefinition {
    Name("CardCamera")

    Function("isAvailable") { () -> Bool in
      AVCaptureDevice.default(for: .video) != nil
    }

    View(CardCameraView.self) {
      Events("onStatus", "onCapture", "onCameraError")

      Prop("paused") { (view: CardCameraView, value: Bool) in
        view.paused = value
      }

      Prop("autoCapture") { (view: CardCameraView, value: Bool) in
        view.autoCapture = value
      }

      Prop("torch") { (view: CardCameraView, value: Bool) in
        view.torch = value
      }

      Prop("accentColor") { (view: CardCameraView, value: UIColor?) in
        view.accentColor = value ?? CardCameraView.defaultAccent
      }

      AsyncFunction("capture") { (view: CardCameraView) in
        view.capture(auto: false)
      }.runOnQueue(.main)
    }
  }
}
