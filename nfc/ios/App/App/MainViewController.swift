import Capacitor

/// Registra el plugin NFC propio de la app
class MainViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(QvNfcPlugin())
    }
}
