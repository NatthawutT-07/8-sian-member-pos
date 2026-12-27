# POS V2 0.1.7

- Group Add-on menus by category on counter and customer QR pages.
- Admin category management supports package-scoped FREE and PAID groups.
- Included pork items require the pork package, enforced on both staff/customer APIs.
- Free items still reach the kitchen and order history but are excluded from payable bill lines and browser/native receipts.
- Paid items continue to use price snapshots and existing kitchen-completion billing.
- Requires backend migration `202612250001_pos2_addon_categories` before installing.
- versionCode 8; existing POS V2 signing key.
