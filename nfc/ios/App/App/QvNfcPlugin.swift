import Capacitor
import CoreNFC

/// Sesión NFCTagReaderSession para iPhone: lee y graba NDEF (también etiquetas vacías)
/// y envía comandos directos (necesarios para la contraseña NTAG).
/// @capgo/capacitor-nfc 7.2.0 no ofrece comandos directos.
@objc(QvNfcPlugin)
public class QvNfcPlugin: CAPPlugin, CAPBridgedPlugin, NFCTagReaderSessionDelegate {
    public let identifier = "QvNfcPlugin"
    public let jsName = "QvNfc"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "isAvailable", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "write", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "transceive", returnType: CAPPluginReturnPromise)
    ]

    // Todo el estado se usa solo en la cola principal
    private var session: NFCTagReaderSession?
    private var tag: NFCTag?
    private var startCall: CAPPluginCall?

    @objc func isAvailable(_ call: CAPPluginCall) {
        call.resolve(["available": NFCTagReaderSession.readingAvailable])
    }

    @objc func start(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard NFCTagReaderSession.readingAvailable else {
                call.reject("NFC no disponible en este dispositivo.")
                return
            }
            self.close()
            guard let session = NFCTagReaderSession(pollingOption: [.iso14443, .iso15693], delegate: self, queue: DispatchQueue.main) else {
                call.reject("No se pudo crear la sesión NFC.")
                return
            }
            session.alertMessage = call.getString("alertMessage") ?? "Acerca la tarjeta"
            self.session = session
            self.startCall = call
            session.begin()
        }
    }

    @objc func stop(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.close()
            call.resolve()
        }
    }

    private func close() {
        let old = session
        session = nil
        tag = nil
        startCall?.reject("Lectura cancelada.")
        startCall = nil
        old?.invalidate()
    }

    @objc func transceive(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard case let .miFare(miFare)? = self.tag, let numbers = call.getArray("data") as? [NSNumber] else {
                call.reject("Transceive failed.")
                return
            }
            miFare.sendMiFareCommand(commandPacket: Data(numbers.map { $0.uint8Value })) { response, error in
                if error != nil {
                    call.reject("Transceive failed.")
                } else {
                    call.resolve(["response": response.map { Int($0) }])
                }
            }
        }
    }

    /// Graba un mensaje NDEF (bytes) en la etiqueta detectada
    @objc func write(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let session = self.session, let tag = self.tag, let numbers = call.getArray("data") as? [NSNumber],
                  let message = NFCNDEFMessage(data: Data(numbers.map { $0.uint8Value })) else {
                call.reject("No hay etiqueta o el contenido no es válido.")
                return
            }
            session.connect(to: tag) { error in
                if error != nil {
                    call.reject("Connection lost.")
                    return
                }
                let ndef = self.ndefTag(tag)
                ndef.queryNDEFStatus { status, capacity, error in
                    if error != nil || status == .notSupported {
                        call.reject("Esta etiqueta no es compatible con NDEF.")
                    } else if status == .readOnly {
                        call.reject("La etiqueta es de solo lectura.")
                    } else if message.length > capacity {
                        call.reject("El contenido no cabe en esta tarjeta.")
                    } else {
                        ndef.writeNDEF(message) { error in
                            if let error = error {
                                call.reject("No se pudo grabar: \(error.localizedDescription)")
                            } else {
                                call.resolve()
                            }
                        }
                    }
                }
            }
        }
    }

    private func ndefTag(_ tag: NFCTag) -> NFCNDEFTag {
        switch tag {
        case let .miFare(t): return t
        case let .iso7816(t): return t
        case let .iso15693(t): return t
        case let .feliCa(t): return t
        @unknown default: fatalError("Tipo de etiqueta desconocido")
        }
    }

    private func identifierData(_ tag: NFCTag) -> Data {
        switch tag {
        case let .miFare(t): return t.identifier
        case let .iso7816(t): return t.identifier
        case let .iso15693(t): return t.identifier
        case let .feliCa(t): return t.currentIDm
        @unknown default: return Data()
        }
    }

    public func tagReaderSessionDidBecomeActive(_ session: NFCTagReaderSession) {
        guard session === self.session else { return }
        startCall?.resolve()
        startCall = nil
    }

    public func tagReaderSession(_ session: NFCTagReaderSession, didInvalidateWithError error: Error) {
        // Si la cerramos nosotros, self.session ya no es esta y no se avisa
        guard session === self.session else { return }
        self.session = nil
        tag = nil
        if let call = startCall {
            startCall = nil
            call.reject(error.localizedDescription)
            return
        }
        let code = (error as? NFCReaderError)?.code
        let reason = code == .readerSessionInvalidationErrorUserCanceled ? "userCancelled"
            : code == .readerSessionInvalidationErrorSessionTimeout ? "sessionTimeout" : "invalidated"
        notifyListeners("sessionEnd", data: ["reason": reason])
    }

    public func tagReaderSession(_ session: NFCTagReaderSession, didDetect tags: [NFCTag]) {
        guard session === self.session else { return }
        guard tags.count == 1, let first = tags.first else {
            session.alertMessage = "Acerca una sola tarjeta."
            session.restartPolling()
            return
        }
        session.connect(to: first) { error in
            if error != nil {
                session.restartPolling()
                return
            }
            let ndef = self.ndefTag(first)
            ndef.queryNDEFStatus { status, _, _ in
                if status == .notSupported {
                    self.emit(first, nil)
                } else {
                    // Una etiqueta vacía devuelve error al leer: no es un fallo
                    ndef.readNDEF { message, _ in self.emit(first, message) }
                }
            }
        }
    }

    private func emit(_ tag: NFCTag, _ message: NFCNDEFMessage?) {
        self.tag = tag
        let records: [[String: Any]] = (message?.records ?? []).map { record in
            [
                "tnf": Int(record.typeNameFormat.rawValue),
                "type": record.type.map { Int($0) },
                "id": record.identifier.map { Int($0) },
                "payload": record.payload.map { Int($0) }
            ]
        }
        notifyListeners("tag", data: ["id": identifierData(tag).map { Int($0) }, "ndefMessage": records])
    }
}
