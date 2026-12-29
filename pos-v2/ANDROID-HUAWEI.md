# POS V2 สำหรับ Huawei / Android — 0.1.15

ไฟล์ติดตั้ง: `release/8-Sian-POS-V2-Android-0.1.15.apk`

รุ่นนี้รวมหน้าลูกค้าแบบ Nav ล่างและ popup ยืนยันอาหาร ครัวแบบกระชับพร้อมเช็กรายการเฉพาะเครื่อง การป้องกันสแปม และการพิมพ์ที่ปรับแล้ว ดู [รายละเอียดรุ่นนี้](RELEASE-0.1.15.md) และ [ขั้นตอน migration สำหรับกะขาย](RELEASE-0.1.12.md)

ชื่อแอป **8 เซียน POS V2**, application ID `com.eightsian.pos2` ติดตั้งคู่กับ POS รุ่นแรกได้ ไม่ติดตั้งทับและไม่ใช้ข้อมูลเครื่องพิมพ์หรือ session ร่วมกัน

ใช้แนวทาง Android ของรุ่นแรก: ฝัง UI ใน APK, native HTTPS ไป backend, WebView แสดงผล และ native Bluetooth LE สำหรับ JP80H ไม่ใช้ Google Play Services เป้าหมายคือ Huawei ที่ติดตั้ง Android APK ได้ (Android API 26 ขึ้นไป) รวมถึงรุ่นที่โครงการเดิมระบุไว้ เช่น MatePad 11.5S / HarmonyOS 4.x ไม่ใช่รุ่นที่ติดตั้ง Android APK ไม่ได้

## ก่อนติดตั้ง

1. Deploy backend ที่มีโมดูล POS2 พร้อม migration ทั้ง 7 ชุด รวม `202612240001_pos2_mixed_payment` และ `202612240002_pos2_kitchen_queue`, รวม `202612250001_pos2_addon_categories` แล้ว generate Prisma client ดู [คู่มืออัปเดต](UPDATE-AND-USAGE.md)
2. Deploy frontend เดิมที่มีหน้า `/pos-v2/order/:token` เพื่อให้ลูกค้าสแกนใบ QR แล้วเปิดเว็บได้
3. ตั้งค่า backend สำหรับ domain ที่แอปเชื่อม:

```dotenv
FRONTEND_ORIGIN=https://8sianracha.com
POS_ORIGIN=https://api.8sianracha.com
NODE_ENV=production
```

APK เชื่อม `https://api.8sianracha.com/api/pos2/*` ผ่าน native เท่านั้น และส่ง Origin ของ backend ไม่เปิด CORS ให้ `null` หรือ asset origin ส่วน QR ลูกค้าชี้ `https://8sianracha.com/pos-v2/order/...` ไม่ชี้ไป URL ภายในแอป

คำสั่งเตรียม backend จาก root:

```powershell
npm.cmd run generate -w backend
npm.cmd run migrate -w backend
```

บน Windows หาก generate พบ EPERM ให้หยุด backend ที่ใช้ Prisma engine ก่อนแล้วรันใหม่ ไม่ reset ฐานข้อมูล

## ติดตั้งและใช้งาน

1. คัดลอก APK ไปแท็บเล็ตผ่าน USB, Huawei Share หรือช่องทางส่วนตัว แล้วเปิดไฟล์เพื่อติดตั้ง
2. เปิด **8 เซียน POS V2** และเข้าสู่ระบบด้วยบัญชีพนักงาน `PosUser` เดิม role `USER` เข้าเคาน์เตอร์ และ `CHEF` เข้าครัว ต้องเป็นบัญชี active ไม่ต้องสร้างบัญชีใหม่ บัญชีแอดมินไม่ใช้ล็อกอินในแอป POS
3. หน้า **เคาน์เตอร์** ใช้เปิดโต๊ะ เลือกจำนวนคน ส่งเมนูรองเข้าครัว และรับชำระ ส่วนการตั้งแพ็กเกจ/ราคาให้แอดมินทำบนเว็บ `/pos-v2/manage` ด้วยบัญชีแอดมินเดิม
4. หน้า **คิวครัว** ใช้ในเครื่องครัวอีกเครื่องได้ ทั้งสองเครื่องต้องเชื่อมอินเทอร์เน็ตและใช้ backend ชุดเดียวกัน
5. หน้าจอปรับได้ทั้งแนวนอนและแนวตั้ง และคงหน้าจอเปิดระหว่างใช้งาน

Session เก็บในหน่วยความจำ native ไม่บันทึกรหัสผ่านหรือ session ลง JavaScript storage ปิดแอปแล้วเปิดใหม่อาจต้องเข้าสู่ระบบใหม่ ส่วนคำสั่งเปิดบิล/เพิ่มรายการ/รับเงินที่ยังรอยืนยันเก็บ key และ payload ไว้ใน localStorage ของแอป เพื่อส่งตรวจผลด้วย key เดิมหลังเข้าใหม่ ห้ามล้างข้อมูลแอปขณะมีรายการรอยืนยัน

## เครื่องพิมพ์ JP80H

1. เปิด Bluetooth ที่แท็บเล็ตและเครื่องพิมพ์
2. ในแอปเปิด **อุปกรณ์ → ค้นหาเครื่องพิมพ์** และอนุญาต Bluetooth/อุปกรณ์ใกล้เคียงเมื่อระบบถาม Android รุ่นเก่าต้องอนุญาตตำแหน่งเพื่อค้นหา BLE แต่แอปไม่อ่านพิกัด
3. เลือก JP80H แล้วกด **เลือก / เชื่อมต่อ** ตรวจโปรไฟล์ BLE `18F0 / 2AF1` ก่อนบันทึกเครื่อง
4. เลือกว่าจะ **ตัดกระดาษหลังพิมพ์** หรือไม่ แล้วกด **พิมพ์ทดสอบ**
5. เปิดบิลและกด **พิมพ์ใบเสร็จ / QR → พิมพ์ใบเสร็จ** แอปส่งผ่าน native BLE โดยตรง ไม่ใช้หน้าต่างพิมพ์ browser

ใบพิมพ์ใช้ภาพ raster กว้าง 576 จุดสำหรับกระดาษ 78–80 มม. และรูปแบบล่าสุด: QR บนสุด → สแกนเพื่อสั่งอาหาร → โต๊ะ/จำนวนท่าน → พนักงาน 8SIAN → เวลาพิมพ์ปัจจุบัน → แพ็กเกจหลักและเมนูรองที่มีราคา โดยไม่แสดงเมนูฟรี → ยอดชำระรวม

Backend บันทึกงานใน `Pos2PrintJob` ก่อนส่งข้อมูลอุปกรณ์ และบันทึกผลเป็น `SENT`, `FAILED` หรือ `UNKNOWN` การส่งคำขอ claim ด้วย key เดิมไม่สร้างงานใหม่ และ native จะไม่พิมพ์งาน claim ที่เคยรับแล้วซ้ำให้อัตโนมัติ

`SENT` หมายถึง Bluetooth ตอบรับข้อมูล ไม่ยืนยันว่ากระดาษออกครบ หากหลุดหรือไม่ได้รับผลต้องตรวจใบจริงก่อนกดพิมพ์ใหม่ การพิมพ์ซ้ำด้วยตนเองเป็นงานใหม่และไม่รับเงินซ้ำ

รองรับ BLE ตามโปรไฟล์ที่ใช้ในรุ่นแรก ไม่รวม Bluetooth Classic SPP/USB รุ่นนี้ยังไม่มีเปิดลิ้นชักหรือพิมพ์อัตโนมัติหลังรับเงิน ให้สั่งพิมพ์จากปุ่มบิล

## Build และทดสอบ

ใช้ Node.js 22+, JDK 17, Android SDK platform 35 และ build-tools หากมี `.tmp/android-tools` สคริปต์จะใช้เครื่องมือชุดนี้ มิฉะนั้นตั้ง `JAVA_HOME` และ `ANDROID_HOME`

จาก repository root:

```powershell
npm.cmd install
npm.cmd run prepare:android -w pos-v2
npm.cmd run check:android -w pos-v2
npm.cmd run check:android-ble -w pos-v2
npm.cmd test
npm.cmd run test:pos2
npm.cmd run build:pos-v2:android
```

ผล build อยู่ที่ `pos-v2/release/8-Sian-POS-V2-Android-0.1.15.apk` ใช้ signing key ของ POS2 เองที่ `pos-v2/local-data/android-signing` และต้องสำรองโฟลเดอร์นี้อย่างเป็นส่วนตัว รุ่นถัดไปต้องใช้ key เดิมและเพิ่ม versionCode/versionName ก่อนแจกอัปเดต ไม่ใช้ key ของ POS รุ่นแรก ติดตั้ง 0.1.15 ทับ POS V2 รุ่นก่อนหน้าได้

หากต้องเปลี่ยน domain ลูกค้า ตั้ง `POS2_PUBLIC_ORIGIN=https://<frontend-domain>` ก่อน prepare/build ส่วน backend domain กำหนดใน `android/app/src/main/java/com/eightsian/pos2/PosApi.java` แล้ว build ใหม่

ตรวจ UI ที่ฝังใน APK ด้วย native bridge จำลอง (ต้องติดตั้ง Electron ของโฟลเดอร์ `pos` สำหรับเครื่องมือ QA เท่านั้น):

```powershell
# Terminal 1: backend + schema ชั่วคราว
node --env-file=backend/.env backend/scripts/check-pos2.mjs --serve
# Terminal 2: ไม่ต้องเปิด frontend server
$env:ELECTRON_RUN_AS_NODE=$null
.\pos\node_modules\.bin\electron.cmd .\pos-v2\scripts\check-android-ui.cjs
# จบงาน ปิด server และลบเฉพาะ schema ทดสอบ
$pos2Qa = Get-Content .tmp/pos2-qa-state.json | ConvertFrom-Json
Invoke-RestMethod -Method Post -Uri $pos2Qa.stopUrl
```

ภาพทดสอบอยู่ที่ `.tmp/pos2-android-ui/` ครอบคลุม UI assets ใน APK, native API bridge, navigation, pending command recovery, แนวนอน/ตั้ง, ตั้งเครื่องพิมพ์, ตัวเลือกตัดกระดาษ และภาพใบหลักที่อ่าน QR กลับเป็น domain ลูกค้าได้ การทดสอบนี้จำลอง BLE และไม่แทนการตรวจบน Huawei/เครื่องพิมพ์จริง

## ทดสอบบนแท็บเล็ตจริงก่อนใช้หน้าร้าน

- ติดตั้งคู่กับรุ่นแรกและตรวจว่าเปิดแอปถูกตัว
- เข้าสู่ระบบ เปิดโต๊ะหมูกระทะ 3 คน และสั่งเมนูรองจากหน้าเคาน์เตอร์
- เชื่อมเครื่องพิมพ์ ทดสอบภาษาไทยและ QR สแกนด้วยโทรศัพท์อีกเครื่อง ต้องเปิดโต๊ะที่ถูกต้อง
- ตรวจใบหลักเป็น 597 บาท และไม่มีเมนูรองในรายการหรือยอด
- ลูกค้าสั่งเพิ่มจากเว็บ แล้วตรวจว่าหน้าครัวอีกเครื่องเห็นรายการ
- ทดสอบรับเงิน ปิดบิล และตรวจว่า QR เดิมสั่งต่อไม่ได้
- ปิดอินเทอร์เน็ต/หยุดแอประหว่างคำสั่ง แล้วเข้าใหม่และตรวจผลรายการเดิมก่อนสร้างรายการใหม่
- ทดสอบกระดาษหมด/ปิดเครื่องพิมพ์ และตรวจใบเดิมก่อนสั่งพิมพ์ซ้ำ

## พิมพ์อัตโนมัติและความคมชัด 0.1.9

ต้องมี migration `202612250002_pos2_print_documents` เพิ่มด้วย เลือกเครื่องพิมพ์ในหน้าอุปกรณ์ก่อนเริ่มงาน เปิดโต๊ะสำเร็จพิมพ์ ENTRY (QR + แพ็กเกจ) และรับชำระสำเร็จพิมพ์ RECEIPT (หัวร้านแบบ POS1 และอาหารเสียเงินทั้งหมด)

Android วาดอักษรไทยด้วย StaticLayout ลงจุดพิมพ์จริง 576 จุด ไม่ขยายภาพจากความหนาแน่นจอแท็บเล็ต QR ใช้โมดูลจำนวนจุดเต็มและขอบว่าง 4 โมดูล เก็บตัวสร้างข้อมูลใบพิมพ์ที่โหลดแล้วไว้ใช้งานต่อ และแบ่งแถบภาพเพื่อลด byte โดยคงจุดดำ/แถวว่างครบ ยังส่ง BLE แบบเรียงลำดับและรอผลแต่ละชุดเพื่อรักษาข้อมูล

ระบบบันทึกความพยายามก่อนพิมพ์และใช้ key เดิมเมื่อกู้คำสั่งเปิดโต๊ะ/รับเงินเดิม ไม่ส่งพิมพ์อัตโนมัติซ้ำเมื่อผลอุปกรณ์ไม่แน่นอน ความเร็ว/ความเข้มบนกระดาษต้องตรวจเครื่องจริง; การทดสอบจำลองยืนยันเนื้อหา QR และไบต์ภาพ แต่ไม่ยืนยันคุณภาพหัวพิมพ์หรือสัญญาณ Bluetooth ของเครื่องจริง
