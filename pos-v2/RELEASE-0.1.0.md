# POS V2 Android 0.1.0

ไฟล์ส่งมอบ: `release/8-Sian-POS-V2-Android-0.1.0.apk`

- แอปชื่อ **8 เซียน POS V2**, package `com.eightsian.pos2`, versionCode 1 ติดตั้งคู่กับรุ่นแรกได้
- ฝังเคาน์เตอร์ เมนู และคิวครัวไว้ใน APK เชื่อม backend `/api/pos2` ผ่าน native HTTPS และ session POS2
- เพิ่มหน้าอุปกรณ์สำหรับค้นหา/เลือก JP80H Bluetooth LE พิมพ์ทดสอบ และเลือกตัดกระดาษ
- พิมพ์ใบหลักเป็น raster ภาษาไทย 576 จุด พร้อม QR บนสุด จำนวนท่าน พนักงาน 8SIAN เวลาพิมพ์ปัจจุบัน และยอดเฉพาะแพ็กเกจหลัก
- บันทึกคำขอ/ผลพิมพ์ในตาราง POS2 โดยไม่พิมพ์ซ้ำอัตโนมัติเมื่อการเชื่อมต่อขัดข้อง
- เก็บคำสั่งทางการเงินที่รอยืนยันด้วย key เดิม และกลับหน้า login ได้เมื่อ session หมดอายุ
- ใช้ signing key ของ POS2 แยกจากรุ่นแรก

ต้อง deploy backend + migrations POS2 ทั้งสองตัว และ frontend เว็บลูกค้าก่อนใช้งานจริง ดู [คู่มือติดตั้งและทดสอบ](ANDROID-HUAWEI.md)

ตรวจ build APK และลายเซ็น, Java unit tests สำหรับ native route/BLE/raster/feed-cut, backend unit tests และ integration ใน PostgreSQL schema ชั่วคราว รวมถึง UI ของ assets ใน APK พร้อม native bridge จำลองและ QR decode แล้ว

ยังไม่ได้ทดสอบการติดตั้งหรือส่งกระดาษจริงกับ Huawei/JP80H ของร้าน ต้องตรวจขั้นตอนนี้บนอุปกรณ์จริงก่อนใช้งานหน้าร้าน รุ่นนี้ไม่มีเปิดลิ้นชักหรือพิมพ์อัตโนมัติหลังรับเงิน
