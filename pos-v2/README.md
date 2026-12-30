# POS V2 — เคาน์เตอร์และหน้าร้าน

รุ่นล่าสุด [0.1.15](RELEASE-0.1.15.md) รวมแดชบอร์ด/กะขาย หน้าลูกค้าแบบ Nav ล่างและ popup ยืนยันอาหาร การป้องกันสแปม และปุ่มเช็กรายการอาหารเฉพาะเครื่องในหน้าครัว ต้องอัปเดต backend และ frontend คู่กันตาม [คู่มืออัปเดต](UPDATE-AND-USAGE.md)

## ยกเลิกจากหน้าครัว

กด **ยกเลิกบิล / รายการ** ในคิวครัว แล้วเลือกบิลย่อยนี้ เฉพาะรายการอาหาร หรือบิลโต๊ะทั้งหมด พร้อมเลือกเหตุผลลัด เช่น **ของหมด** หรือพิมพ์เหตุผล ก่อนยืนยัน ระบบหักยอดอาหารที่ยกเลิกออกจากยอดชำระ ส่วนออเดอร์ QR ที่ยังไม่เข้ายอดบิลจะไม่ถูกหักซ้ำ ยกเลิกทั้งโต๊ะจะรวมแพ็กเกจและทุกคิว พร้อมคืนโต๊ะให้เปิดบิลใหม่ได้ ใช้ได้กับบิลที่ยังไม่ชำระและคิวรอทำ/กำลังทำ

แอดมินเข้า **จัดการ POS V2 → ยกเลิกจากครัว / เหตุผลลัด** เพื่ออ่านประวัติ เหตุผล ผู้ยกเลิก เวลา รายการ และยอดก่อน–หลัง หรือเพิ่มและเปิด/ปิดปุ่มเหตุผลลัด

ก่อนเปิดใช้ต้อง deploy migration `202612260004_pos2_kitchen_cancellations` และอัปเดต backend/frontend พร้อมกัน โดยรัน `npm.cmd run migrate -w backend` และ `npm.cmd run generate -w backend` ในขั้นตอน deploy แล้ว restart backend แอป Android ต้อง build รุ่นใหม่เพื่อรองรับเส้นทาง API การยกเลิก

มีแอปติดตั้ง Huawei/Android แยกจากรุ่นแรกแล้ว ดู [คู่มือติดตั้ง APK และเครื่องพิมพ์ Bluetooth](ANDROID-HUAWEI.md) และ build ด้วย `npm.cmd run build:pos-v2:android` จาก root

POS2 ใช้ backend server เดียวกับระบบสมาชิก มีเมนู บิล คิวครัว และ session ของตัวเองใน `backend/src/pos2` และตาราง `Pos2*` ส่วนบัญชีพนักงานใช้ `PosUser` ร่วมกับ POS1

## หน้าใช้งานบนโดเมนเดิม

| Path                   | งาน                                                                       |
| ---------------------- | ------------------------------------------------------------------------- |
| `/pos-v2/counter`      | เปิดโต๊ะ เลือกแพ็กเกจและจำนวนคน เพิ่มเมนู ส่งครัว รับเงิน และพิมพ์บิลหลัก |
| `/pos-v2/manage`       | เพิ่ม/แก้ไขแพ็กเกจหลักและเมนูรอง ตั้งราคา ลำดับ และเปิด/ปิดขาย            |
| `/pos-v2/kitchen`      | รับคิวเมนูรอง → กำลังจัดเตรียม → จัดเตรียมแล้ว                            |
| `/pos-v2/order/:token` | หน้าเว็บลูกค้าจาก QR ดูเมนู สั่งเพิ่ม ดูรายการและยอด                      |

เคาน์เตอร์ใช้ชื่อผู้ใช้/รหัสผ่านจาก `PosUser` เดิม: role `USER` สำหรับแคชเชียร์ และ `CHEF` สำหรับครัว ต้องเป็นบัญชี active โดย cookie/session V2 แยกจาก POS1 อายุ 8 ชั่วโมง ไม่ต้องสร้างบัญชีซ้ำ

หน้า `/pos-v2/manage` ใช้บัญชีแอดมินเดิมผ่าน session หลังบ้านและ API `/api/admin/pos2/catalog` เฉพาะจัดการแพ็กเกจ/ราคา พนักงาน POS เปลี่ยนราคาไม่ได้ เมนูจัดการราคาจึงอยู่เฉพาะเว็บ ไม่แสดงในแอป Android

Migration `202612230003_pos2_pos_user_sessions` ย้าย session V2 ไปผูก `PosUser` และยกเลิก session เจ้าของร้านแบบเดิมของ V2 เท่านั้น ไม่เปลี่ยนบิล เมนู session POS1 หรือบัญชีพนักงาน การระงับ/เปลี่ยน role/รีเซ็ตรหัสผ่านผ่านหลังบ้านจะเพิกถอน session พนักงานทั้ง POS1 และ POS2

โค้ด UI อยู่ครบที่ `frontend/src/features/pos2/` เพื่อให้ frontend repository deploy แยกได้ โฟลเดอร์ `pos-v2` เป็น entry สำหรับพัฒนาและ build UI ชุดเดียวกัน จึงไม่ต้องคัดลอกโค้ดสองชุด

หน้าเคาน์เตอร์ล็อกเต็มความสูงจอ ย่อ Nav และตัดหัวข้อใหญ่/คำอธิบายใต้ Nav ออก แบ่งโต๊ะ เมนู และบิลเป็นส่วนเลื่อนอิสระ ปุ่มส่งครัว/รับชำระอยู่ท้ายช่องบิลตลอด ประวัติส่งครัวกดขยายได้ และข้อความสำเร็จแสดงชั่วคราวโดยไม่ดันเนื้อหาลง

## เริ่มใช้งาน

จาก repository root:

```powershell
npm.cmd install
npm.cmd run generate -w backend
npm.cmd run migrate -w backend
npm.cmd run dev:backend
# อีก terminal: ใช้ frontend เดิมและ domain เดิม
npm.cmd run dev:frontend
```

เปิด `http://localhost:5173/pos-v2/manage` เพื่อตั้งเมนู และ `http://localhost:5173/pos-v2/counter` เพื่อเปิดโต๊ะ Migration ใหม่เพิ่มเฉพาะตาราง POS2 พร้อมแพ็กเกจตั้งต้นหมูกระทะ 199 บาท/คน และทะเลเผา 299 บาท/คน ราคาแก้ได้ในหน้าจัดการ ส่วนเมนูรองให้เพิ่มตามเมนูจริงของร้าน

หากต้องการเปิดแยก ใช้ `npm.cmd run dev:pos-v2` ที่ port 5174 โดย entry นี้ต้องมี sibling `frontend/` อยู่ด้วย Backend ใช้ `backend/.env` ตามเดิม

## หลักการคิดบิล

- แพ็กเกจหลักคิดตามจำนวนคน เช่น หมูกระทะ 3 × 199 = 597 บาท
- เมนูรองส่งครัวได้ทั้งตอนเปิดโต๊ะและภายหลัง รวมถึงจากเว็บลูกค้า
- ตั้งราคาเมนูรองเป็น 0 สำหรับรายการรวมในแพ็กเกจ หรือกำหนดราคาจริง เช่น ยำกุ้งสด 59 บาท
- ช่องบิลและใบพิมพ์รวมแพ็กเกจหลักและเมนูรองที่มีราคา โดยไม่แสดงเมนูฟรี พร้อมยอดชำระรวม ไม่แยกเมนูหลัก/รอง
- ออเดอร์ใหม่จาก QR แสดงรออาหารและยังไม่เพิ่มยอด ครัวกดเสร็จจึงลงรายการในบิลพร้อมยอด ออเดอร์จากเคาน์เตอร์ลงบิลตามเดิม
- ราคาของรายการบันทึกเป็น snapshot ตอนสั่ง การแก้ราคาภายหลังไม่เปลี่ยนบิลเก่า รายการที่เพิ่มภายหลังใช้ราคาปัจจุบัน
- ก่อนรับเงินต้องจัดเตรียมงานครัวที่ค้างให้เสร็จ รับเงินสดหรือโอนโดยพนักงานยืนยันยอดเข้าจริง เงินโอนต้องตรงยอด
- ปิดบิลแล้วเพิ่มรายการไม่ได้ และ QR เดิมใช้สั่งต่อไม่ได้ โต๊ะรอบใหม่ได้ QR ใหม่
- ใบพิมพ์ลูกค้าเรียง QR และข้อความสแกนเพื่อสั่งอาหารไว้บนสุด ตามด้วยโต๊ะ จำนวนท่าน ชื่อพนักงาน 8SIAN เวลาพิมพ์ปัจจุบัน รายการอาหารที่ลงบิลแล้ว และยอดชำระทั้งหมด QR จะแสดงเฉพาะบิลที่ยังเปิดอยู่

## Build / Deploy

สำหรับ domain เดิม ใช้ `npm.cmd run build` และ deploy `frontend/dist` ตามเดิม ต้องคง SPA fallback ของ hosting ให้ path `/pos-v2/*` เปิด `index.html` ได้ ไม่เพิ่ม backend server อีกตัว

หากต้องการ artifact เฉพาะ POS2 ใช้ `npm.cmd run build:pos-v2` แล้ว deploy `pos-v2/dist` พร้อม SPA fallback

ตั้ง `VITE_API_URL` เป็น backend origin ก่อน build หาก API คนละโดเมน ส่วน `VITE_POS2_PUBLIC_URL` กำหนด frontend origin ที่ลูกค้าเปิดได้จริง เช่น `https://example.com` ไม่ใส่ path หากเว้นว่างจะใช้ origin ของหน้าที่กำลังเปิด ค่านี้สำคัญเมื่อพนักงานเปิด POS จาก localhost แต่ QR ต้องชี้ไปเว็บจริง

Backend อนุญาต origin สมาชิกเดิม (`FRONTEND_ORIGIN`) และ `POS2_ORIGIN` สำหรับกรณีใช้ frontend แยก origin ค่า default development ของ POS2 คือ `http://localhost:5174` หากใช้ preview port 4174 ต้องกำหนด `POS2_ORIGIN` ให้ตรงด้วย

## ตรวจสอบ

ตรวจความพร้อมฐานข้อมูลด้วย `http://localhost:3001/api/pos2/health` (หรือผ่าน proxy ที่ port 5174) ต้องได้ HTTP 200 และ `status: ready` หากตาราง/คอลัมน์ยังไม่ครบจะได้ HTTP 503 พร้อม `POS2_SCHEMA_NOT_READY` ส่วน `/api/pos2/status` ใช้ตรวจว่าโมดูลทำงานอยู่เท่านั้น ไม่ตรวจฐานข้อมูล

หาก `/shift` หรือ `/bills` ล้มเหลวเพราะฐานข้อมูลยังไม่ครบ ให้รันจาก repository root:

```powershell
npm.cmd run migrate -w backend
npm.cmd run generate -w backend
# restart backend แล้วตรวจ /api/pos2/health อีกครั้ง
```

ต้องรันทั้งสองคำสั่งสำเร็จก่อนเปิดใช้งาน รุ่นกะขายต้องมี migration `202612280001_pos2_shifts` ด้วย ห้ามใช้ `prisma migrate reset` กับฐานข้อมูลร้าน

```powershell
npm.cmd test
npm.cmd run test:pos2
npm.cmd run build
npm.cmd run build:pos-v2
```

`test:pos2` สร้าง PostgreSQL schema ทดสอบแบบสุ่ม ทดสอบ migration, ราคาฝั่ง server, session แยก, การส่งซ้ำ, การแก้ไขพร้อมกัน, คิวครัว, สั่งผ่าน QR และรับเงิน แล้วลบเฉพาะ schema ทดสอบ ไม่ reset หรือ migrate schema ร้าน

ตรวจหน้าจอจริงด้วย Electron ที่ติดตั้งอยู่ใน `pos` ได้ โดยใช้ 3 terminal:

```powershell
# Terminal 1 จาก root: เปิด backend และ schema ทดสอบชั่วคราว
node --env-file=backend/.env backend/scripts/check-pos2.mjs --serve
# Terminal 2 จาก root
$env:VITE_API_URL='http://localhost:3102'
npm.cmd run dev -w frontend -- --host 127.0.0.1
# Terminal 3 จาก root
$env:ELECTRON_RUN_AS_NODE=$null
.\pos\node_modules\.bin\electron.cmd .\pos-v2\scripts\check-ui.cjs
# จบงาน: ปิด server ทดสอบแบบเก็บกวาด schema
$pos2Qa = Get-Content .tmp/pos2-qa-state.json | ConvertFrom-Json
Invoke-RestMethod -Method Post -Uri $pos2Qa.stopUrl
```

สคริปต์หน้าจอใช้เฉพาะบัญชีทดสอบใน schema ชั่วคราว ตรวจตั้งแต่จัดการเมนูถึงปิดบิล และเก็บภาพ/PDF ที่ `.tmp/pos2-ui/` ควรเริ่ม schema ใหม่ก่อนรันหน้าจอซ้ำ

## ขอบเขตรุ่นนี้

ยังไม่มีการยกเลิกรายการที่ส่งแล้ว ย้าย/รวมโต๊ะ แยกจ่าย คูปองสมาชิก รายงานปิดกะ หรือภาษี บนเว็บใช้หน้าต่างพิมพ์ browser สำหรับบิลหลัก ส่วนแอป Huawei/Android พิมพ์ตรงผ่าน JP80H Bluetooth LE ได้ ครัวใช้หน้าจอคิว

Backend และ frontend มี Git repository ของตนเอง ต้อง commit การแก้ไขทั้งสองแห่งแยกจาก repository root

การชำระใช้ปุ่ม เงินสด / เงินโอน / เงินสดและเงินโอน พร้อมคำนวณเงินทอน ต้อง deploy migration `202612240001_pos2_mixed_payment` ก่อนใช้งาน

POS 0.1.4 โหลดรายการโต๊ะครั้งแรกและเมื่อกดโหลดข้อมูล ไม่ polling ทั้งรายการหรือบิลที่เลือก แตะโต๊ะเดิมเพื่อโหลดบิลล่าสุด และปุ่มรับชำระตรวจข้อมูลใหม่อีกครั้ง หน้าลูกค้าใช้ SSE รับแจ้งสถานะแล้วดึงเฉพาะโต๊ะของตน ไม่มี polling ทุก 10 วินาที

SSE รุ่นนี้ใช้ backend process เดียว หาก deploy หลาย instance ต้องเพิ่ม shared event broker ก่อนใช้งานแบบหลาย instance และ reverse proxy ต้องไม่ buffer เส้นทาง `/api/pos2/order/:token/events`

Kitchen 0.1.6: fixed-height queue rows on the left and a selected order on the right; filter ALL / NEW / PREPARING. The action stays visible for long orders. Each kitchen order has a permanent queue number (continues across days). Deploy backend migration `202612240002_pos2_kitchen_queue` first.

Add-on categories (0.1.7): migration `202612250001_pos2_addon_categories` adds FREE/PAID groups. Included pork add-ons require the pork main package; server validates staff and customer orders. Free add-ons remain in order/kitchen history but are omitted from payable bill lines and both web/native receipts. Add or edit groups in /pos-v2/manage. Existing bill and kitchen snapshots are preserved.

Printing 0.1.8: opening commits trigger one automatic ENTRY print (QR + MAIN packages only); successful checkout triggers one RECEIPT print (paid lines, tender and change). Browser calls its print dialog; Android sends directly to the selected BLE printer. Native Canvas/StaticLayout renders at 576 physical dots with integer-dot QR modules. Print attempt keys prevent automatic duplicates; failed printing never rolls back a committed bill or payment. Requires migration `202612250002_pos2_print_documents`.

Menu photos: Admins can upload/replace/remove Add-on photos in /pos-v2/manage. Customer QR cards display lazy-loaded 4:3 photos. Uses existing PostgreSQL and migration `202612260001_pos2_menu_images`; deploy frontend/backend and the image-upload Nginx location documented in the backend update guide. No APK update is required for this web-only feature.
