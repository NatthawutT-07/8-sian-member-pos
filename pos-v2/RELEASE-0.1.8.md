# POS V2 0.1.8

- Print automatically after successful table opening and checkout.
- ENTRY: ordering QR first, followed by MAIN packages and package amount.
- RECEIPT: POS1-style shop header, all charged food, payment breakdown and change; no ordering QR.
- Native 576-dot Canvas/StaticLayout output with unscaled Thai text and integer QR modules; cached receipt data renderer.
- Lossless row-band optimization reduces raster bytes without losing black dots or white rows.
- Print-attempt keys and server audit prevent automatic duplicates on operation recovery.
- Requires `202612250002_pos2_print_documents` (plus earlier migrations).
- versionCode 9, same signing key. Physical printer validation remains required.
