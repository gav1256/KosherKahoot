# QR Code Generator

`qrcode.mjs` is vendored from Kazuhiko Arase's MIT-licensed QR Code Generator.

- Source: https://github.com/kazuhikoarase/qrcode-generator/blob/master/js/dist/qrcode.mjs
- Retrieved source Git blob: `444522524987df3a4e37c2a5150dc5c8a052bd44`
- License: `qrcode-LICENSE.txt` (upstream root LICENSE blob `150770c0fc2994865ccdbef6662735cc083e780d`).

The server generates join QR codes locally. No QR service, CDN or runtime package download is used. The application wrapper is `scripts/qr.mjs`; do not add user credentials or participant session tokens to QR contents.
