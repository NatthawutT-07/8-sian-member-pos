# POS V2 0.1.4

- ออเดอร์ใหม่ผ่าน QR รอครัวเสร็จก่อนลงบิลและยอดชำระ ป้องกันการคิดซ้ำ
- หน้าลูกค้าอัปเดตสถานะและยอดผ่าน SSE
- เคาน์เตอร์ไม่ polling แตะโต๊ะเพื่อโหลดบิลล่าสุด และตรวจอีกครั้งก่อนรับชำระ
- Backend และ frontend ต้อง deploy พร้อมกัน ไม่ต้องมี migration เพิ่มจาก 0.1.3
- SSE ใช้ backend process เดียว; หลาย instance ต้องเพิ่ม shared broker
- versionCode 5 ใช้ signing key เดิม
