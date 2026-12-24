# POS V2 0.1.6

- Permanent kitchen queue number for each order; preserved across status changes.
- Equal-height queue rows, status filters and selected order detail with fixed action footer.
- Automatic next order selection after completion; long menus scroll independently.
- Requires backend migration `202612240002_pos2_kitchen_queue` and updated backend before installation.
- Existing bills and totals preserved; numbers continue across days.
- versionCode 7, signed with the existing POS V2 key.
