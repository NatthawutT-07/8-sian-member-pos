# เตรียม POS รุ่นใหม่

ใช้ backend server เดียวกัน แต่แยกโค้ดของแต่ละรุ่นดังนี้:

| รุ่น      | หน้าบ้าน                    | Backend             | API                                  | Dev port   |
| --------- | --------------------------- | ------------------- | ------------------------------------ | ---------- |
| POS1 เดิม | `pos/` (Electron / Android) | `backend/src/pos1/` | `/api/pos` และ `/api/admin/pos` เดิม | ตามแอปเดิม |
| POS2      | `pos-v2/` (Vite)            | `backend/src/pos2/` | `/api/pos2`                          | 5174       |
| POS3      | `pos-v3/` (Vite)            | `backend/src/pos3/` | `/api/pos3`                          | 5175       |

ย้าย `backend/src/pos` เป็น `backend/src/pos1` พร้อมปรับ import ใน source, tests และ scripts โดยคง URL เดิม เพื่อรองรับ POS ที่ติดตั้งอยู่แล้ว

## เริ่มพัฒนา

จาก repository root:

```powershell
npm.cmd install
npm.cmd run dev:backend
# เปิด terminal แยกสำหรับแต่ละหน้าบ้าน
npm.cmd run dev:pos-v2
npm.cmd run dev:pos-v3

# Build แยกกัน
npm.cmd run build:pos-v2
npm.cmd run build:pos-v3
```

ใช้ `backend/.env` เดิม ส่วน frontend ใหม่สามารถเริ่มโดยไม่สร้าง .env เพราะ Vite proxy `/api` ไป `localhost:3001` หากเปลี่ยน backend port ต้องปรับ proxy ของแต่ละรุ่นด้วย

POS2 มีเคาน์เตอร์ หลังบ้านเมนู คิวครัว เว็บสั่งเพิ่มจาก QR และรับเงินแล้ว ดู [คู่มือ POS2](../pos-v2/README.md) สำหรับ migration และเริ่มใช้งาน ใช้ UI ที่ `frontend/src/features/pos2` เพื่อให้ deploy บน domain เดิมผ่าน `/pos-v2/*` ได้ ส่วนโฟลเดอร์ `pos-v2` เป็น entry สำหรับเปิด/build UI ชุดเดียวกันแยกต่างหาก

POS3 ยังเป็นหน้าตั้งต้น `GET /api/pos3/status` ตอบ `status: scaffold` ส่วน POS2 ตอบ `ready` และมี [แอป Huawei/Android](../pos-v2/ANDROID-HUAWEI.md) ที่ใช้ application ID และ signing key แยกจากรุ่นแรก ยังไม่มี Electron package ของ POS2

## ขอบเขตการแยก

- โค้ดหน้าบ้าน, API client, build output และ route ของรุ่นใหม่แยกกันทั้งหมด
- POS2 และ POS3 ห้าม import business logic จาก POS1 หรือจากกันและกัน ให้เพิ่ม routes, services และ validation ภายในโฟลเดอร์ของรุ่นนั้น
- ใช้ร่วมกันได้เฉพาะ infrastructure เช่น config, middleware และตัวเชื่อมต่อฐานข้อมูลใน `backend/src/db` รวมถึงระบบสมาชิกเดิมเมื่อกำหนดสัญญา API แล้ว
- ระบบ ordering และ admin ของ POS เดิมยังอยู่ตามตำแหน่งเดิมและอ้าง POS1 เท่านั้น รุ่นใหม่ยังไม่เชื่อมกับส่วนเหล่านี้
- POS2 ใช้ตาราง `Pos2*`, cookie/session ของตนเอง และเลขที่บิล prefix `P2-` ผ่าน migration เพิ่มใหม่ ไม่เขียนตารางขาย/สั่งอาหารของ POS1
- POS2 ล็อกอินด้วย `PosUser` เดิม (USER/CHEF ที่ active) แต่มี session V2 แยกจาก POS1 ส่วนจัดการราคาใช้ `Admin` และ session หลังบ้านเดิมผ่าน `/api/admin/pos2/catalog` ส่วน POS3 ยังไม่เชื่อมฐานข้อมูล

## Deploy

Build จาก root ด้วย `npm ci && npm run build:pos-v2` หรือ `npm ci && npm run build:pos-v3` โดย output คือ `pos-v2/dist` และ `pos-v3/dist` ตามลำดับ

หากใช้ POS2 บน domain สมาชิกเดิม ใช้ build frontend เดิม (`npm run build`, output `frontend/dist`) ได้เลย โดย frontend repository มี source POS2 ครบและไม่ต้องอ้างไฟล์ภายนอก repository

ตั้ง `VITE_API_URL` เป็น origin ของ backend ก่อน build หาก deploy คนละโดเมน และกำหนด `POS2_ORIGIN` / `POS3_ORIGIN` ใน backend ให้ตรง origin จริง (ไม่มี slash ท้าย) ค่านี้เป็น public config ห้ามใส่ secret ในตัวแปร `VITE_*`

Backend และ frontend สมาชิกมี Git repository ของตนเอง ต้องตรวจและ commit การเปลี่ยนแปลงใน `backend` แยกจาก repository root ด้วย
