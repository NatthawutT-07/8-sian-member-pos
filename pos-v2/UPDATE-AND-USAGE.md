# POS V2: ใช้งานและอัปเดต 0.1.15

รุ่นใหม่: [หน้าลูกค้าใหม่ รายการเช็กครัว และการป้องกันสแปม](RELEASE-0.1.15.md) · [แดชบอร์ด กะขาย และพิมพ์อัตโนมัติ](RELEASE-0.1.12.md)

โปรเจกต์แยก Git เป็น 3 repository ต้องอัปเดตให้ครบ:

| ส่วน | Repository | สิ่งที่อยู่ภายใน |
| --- | --- | --- |
| Backend | https://github.com/NatthawutT-07/8-sian-member-backend | POS1/POS2/POS3 API, Prisma และ migrations |
| Frontend | https://github.com/NatthawutT-07/8-sian-member-frontend | เว็บสมาชิกและหน้า /pos-v2/* |
| POS/workspace | https://github.com/NatthawutT-07/8-sian-member-pos | pos-v2, pos-v3, source Android และเครื่องมือ build |

- [วิธีใช้งานเคาน์เตอร์ ครัว และหน้าลูกค้า](https://github.com/NatthawutT-07/8-sian-member-frontend/blob/main/docs/POS2-USAGE.md)
- [อัปเดต backend บน Droplet/PM2 พร้อม migration และ Nginx SSE](https://github.com/NatthawutT-07/8-sian-member-backend/blob/main/docs/POS2-UPDATE.md)
- [ติดตั้งแอป Huawei/Android และตั้งเครื่องพิมพ์](ANDROID-HUAWEI.md)

ลำดับอัปเดต: สำรองฐานข้อมูล server → pull/backend install + generate + migrate → restart PM2 → ตรวจ API → deploy frontend → ติดตั้ง APK 0.1.15 → ทดสอบหนึ่งรอบตั้งแต่เปิดกะ เปิดโต๊ะ ชำระเงิน และปิดกะ

APK build output อยู่ release/8-Sian-POS-V2-Android-0.1.15.apk บนเครื่อง build และถูก ignore จาก Git เช่นเดียวกับ local-data ที่เก็บ signing key ต้องใช้ key เดิมในการสร้างอัปเดต ไม่ commit key, .env หรือฐานข้อมูล
