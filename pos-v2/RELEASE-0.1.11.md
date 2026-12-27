# POS V2 0.1.11 — รับเงินบนหน้าจอและยกเลิกจากครัว

- ปุ่มตัวเลข ทศนิยม ลบ และล้างยอดอยู่ภายในแถบรับชำระ รองรับเงินสด/โอน/ผสม
- ช่องรับเงินสดไม่เติมยอดคงเหลือเองเมื่อเปลี่ยนยอดโอน ยังแสดงยอดที่ต้องชำระและเงินทอน
- ครัวยกเลิกทั้งโต๊ะ บิลย่อย หรือเลือกทั้งรายการอาหารได้ ต้องระบุเหตุผลก่อนยืนยัน
- ปุ่มเหตุผลลัดเริ่มด้วย “ของหมด” แอดมินเพิ่มและเปิด/ปิดได้ที่ “ยกเลิกจากครัว / เหตุผลลัด”
- เก็บประวัติเหตุผล เวลา ผู้ยกเลิก รายการ และยอดก่อน–หลัง ยกเลิกได้เฉพาะบิลเปิดจากคิวรอทำ/กำลังทำ

## อัปเดต server

ใช้คู่มือ [backend/PM2](https://github.com/NatthawutT-07/8-sian-member-backend/blob/main/docs/POS2-UPDATE.md) สำรองฐานข้อมูลก่อน ใช้ Node.js 22 และเก็บ `.env` เดิมไว้ คำสั่งต่อไปนี้รันใน backend repository บน server ไม่ใช่ workspace บน Windows:

```bash
cd /home/deploy/8-sian-member-backend
git status --short
git pull --ff-only origin main
pm2 stop 8sian-backend
npm ci && npm run generate && npm run migrate && pm2 restart 8sian-backend --update-env
```

ตรวจทุกคำสั่งว่าสำเร็จก่อนทำต่อ หากล้มเหลวอย่าเปิดระบบรับออเดอร์จนกว่าจะแก้เสร็จ migration ใหม่คือ `202612260004_pos2_kitchen_cancellations`; migrate จะรัน migration เก่าที่ยังขาดด้วย

```bash
npx prisma migrate status
curl --fail-with-body http://127.0.0.1:3001/api/health
curl --fail-with-body https://api.8sianracha.com/api/pos2/status
pm2 logs 8sian-backend --lines 50 --nostream
pm2 save
```

Frontend ใช้ repository `8-sian-member-frontend` branch `main` บน Cloudflare Pages: Root directory ว่าง, build `npm ci && npm run build`, output `dist`, Node 22 และ `VITE_API_URL=https://api.8sianracha.com` คงค่าเดิมที่ถูกต้องไว้ หากต่อ Git deployment อยู่ push อาจเริ่ม deploy อัตโนมัติ; ตรวจว่า deployment ล่าสุดสำเร็จหลัง backend/schema พร้อม แล้ว refresh เว็บ

Android ใช้ source ใน repository POS/workspace และ frontend ล่าสุด build บนเครื่องพัฒนาโดย `npm.cmd run build:pos-v2:android` ใช้ signing key เดิม ผลลัพธ์ `pos-v2/release/8-Sian-POS-V2-Android-0.1.11.apk` ต้องติดตั้งทับแอปเดิม ไฟล์ APK และ signing key ไม่อยู่ใน Git

หลังอัปเดต ทดสอบเงินสดและจ่ายผสม แล้วให้บัญชีครัวยกเลิกบิลย่อยด้วย “ของหมด” ตรวจยอดคงเหลือและประวัติที่หน้าแอดมิน ทดสอบยกเลิกทั้งโต๊ะและเปิดโต๊ะเดิมใหม่ได้ รวมถึงตรวจระบบสมาชิก/POS1 เดิม
