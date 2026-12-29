# App nativa (NFC con contraseña)

Requisitos: Node 22 o superior. Android Studio para Android. Para iPhone, un Mac con Xcode y cuenta de desarrollador de Apple.

## Android
    npm install
    npm run preparar
    npx cap add android      (solo la primera vez)
    npm run sync
    npx cap open android     (conecta el teléfono y pulsa Run)

Si la app no detecta NFC, confirma que `android/app/src/main/AndroidManifest.xml` tenga
`<uses-permission android:name="android.permission.NFC" />`.

## iPhone
    npx cap add ios          (solo la primera vez)
    npm run sync
    npx cap open ios

En Xcode: agrega la capacidad "Near Field Communication Tag Reading", revisa que el
entitlement incluya el formato `TAG` y añade `NFCReaderUsageDescription` en Info.plist.

## Uso
Herramientas > Contraseña de la tarjeta. Para regrabar una tarjeta protegida,
escribe antes la contraseña en esa misma pantalla.

## Límites
- La clave del chip se calcula a partir de tu contraseña y el número de serie, así que
  otras apps (como NFC Tools) no podrán desbloquearla con el texto que escribiste.
- Si olvidas la contraseña, no se puede recuperar.
- Proteger no impide leer ni copiar el contenido.
- En iPhone no se puede usar "Bloquear" (solo lectura permanente).
- "Exportar respaldo" no está adaptado a la app nativa.

Después de cambiar la web, ejecuta `npm run sync`.
