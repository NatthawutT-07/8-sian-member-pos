# POS V2 Android 0.1.1

ไฟล์ `release/8-Sian-POS-V2-Android-0.1.1.apk`, versionCode 2, application ID `com.eightsian.pos2` ใช้ signing key เดิม ติดตั้งทับ V2 0.1.0 ได้

- ล็อกอินด้วยบัญชี `PosUser` เดิมของ POS1 ไม่ต้องสร้างบัญชีซ้ำ และไม่ใช้บัญชี Admin เข้าตัว POS
- `USER` เข้าเคาน์เตอร์ ส่วน `CHEF` เปิดคิวครัวเป็นหน้าแรกและไม่มีสิทธิ์เข้าบิล/รับเงิน
- session/cookie POS2 ยังแยกจาก POS1 และตรวจ active/role ปัจจุบันทุก request
- จัดการราคาเฉพาะบนเว็บ `/pos-v2/manage` ด้วยบัญชีแอดมินเดิม ไม่ให้บัญชีพนักงานแก้ราคา
- เปลี่ยนรหัสผ่าน ระงับ หรือเปลี่ยน role ผ่านหลังบ้าน จะยกเลิก session ทั้ง POS1 และ POS2

ก่อนใช้ต้อง deploy backend พร้อม migration `202612230003_pos2_pos_user_sessions` และ generate Prisma client Migration นี้ยกเลิกเฉพาะ session V2 แบบเก่าที่ผูก Admin ให้ล็อกอินใหม่ด้วย PosUser โดยเก็บบิล/เมนู/บัญชีพนักงานและ session POS1 ไว้

ผ่านการทดสอบ backend unit/integration และ UI ของเว็บ/Android ด้วยฐานข้อมูลชั่วคราว พร้อมตรวจลายเซ็น APK การทดสอบ Bluetooth จริงยังต้องทำบนอุปกรณ์ร้าน
