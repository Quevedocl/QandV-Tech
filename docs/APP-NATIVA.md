# App nativa (NFC)

El proyecto está en `nfc/` (Capacitor 7). La IPA la genera `.github/workflows/ios.yml`.

    cd nfc
    npm ci
    npm run build
    npx cap sync ios

- iPhone usa el plugin propio `ios/App/App/QvNfcPlugin.swift`.
- Android nativo usa `@capgo/capacitor-nfc` (sin contraseña).
- La web usa Web NFC.

## Firma
Apple exige una cuenta Apple Developer de pago para "NFC Tag Reading". Firma la IPA con un
perfil para `lat.qvtech.nfc` que tenga esa capacidad.

## Límites
- Contraseña solo en iPhone, con NTAG213, 215 y 216. Si la olvidas no se recupera.
- En iPhone no se bloquean etiquetas.
- "Exportar respaldo" no está adaptado a la app nativa.
