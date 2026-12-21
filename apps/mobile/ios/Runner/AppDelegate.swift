import Flutter
import UIKit

@main
@objc class AppDelegate: FlutterAppDelegate, FlutterImplicitEngineDelegate {
  private var temporaryExport: URL?
  private var activeController: UIViewController? {
    UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
      .flatMap { $0.windows }.first { $0.isKeyWindow }?.rootViewController
  }
  override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }

  func didInitializeImplicitFlutterEngine(_ engineBridge: FlutterImplicitEngineBridge) {
    GeneratedPluginRegistrant.register(with: engineBridge.pluginRegistry)
    let channel = FlutterMethodChannel(name: "com.gyanichacha.app/files",
      binaryMessenger: engineBridge.applicationRegistrar.messenger())
    channel.setMethodCallHandler { [weak self] call, result in
      guard call.method == "save", let args = call.arguments as? [String: Any],
        let name = args["name"] as? String, ["account.json","progress.pdf"].contains(name),
        let data = args["data"] as? FlutterStandardTypedData,
        let presenter = self?.activeController else {
          result(FlutterError(code: "invalid", message: "Export unavailable", details: nil))
          return
      }
      let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
      do {
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let file = folder.appendingPathComponent(name)
        try data.data.write(to: file, options: [.atomic, .completeFileProtection])
        let picker = UIDocumentPickerViewController(forExporting: [file], asCopy: true)
        self?.temporaryExport = folder
        picker.delegate = self
        presenter.present(picker, animated: true)
        result(nil)
      } catch {
        try? FileManager.default.removeItem(at: folder)
        result(FlutterError(code: "write", message: "Export unavailable", details: nil))
      }
    }
  }
}

extension AppDelegate: UIDocumentPickerDelegate {
  private func finishExport() {
    if let folder = temporaryExport { try? FileManager.default.removeItem(at: folder) }
    temporaryExport = nil
  }
  func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) { finishExport() }
  func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) { finishExport() }
}
