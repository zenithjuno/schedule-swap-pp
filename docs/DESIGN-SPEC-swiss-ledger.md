# Design & Implementation Spec — Direction A: Swiss Academic Ledger

> **Status:** Approved Direction (Desktop-First)  
> **Reference Mockup:** `private/ux-preview/mockup-a-swiss-ledger.html`  
> **Workflow:** Claude implements → Antigravity audits & verifies visually + technically → User approves  
> **Scope:** UI/UX overhaul of `index.html`, `css/app.css`, and page renderers in `js/` (`main.js`, `base.js`, `plan.js`, `pick.js`, `subs.js`, `records.js`, `docs.js`, `data.js`). Zero business-logic or storage-schema changes.

---

## 1. Creative North Star & Anti-AI Mandate

**North Star:** *Swiss Academic Ledger* — เครื่องมือจัดตารางสอนและแลกคาบระดับปฏิบัติการที่มีความคมชัดแบบสมุดตารางวิชาการสไตล์สวิส (แรงบันดาลใจจาก Notion Calendar + Linear + Float + ตารางเวลาพิมพ์ระบบ Offset)

### 1.1 Desktop-First Mandate
- ผู้ใช้หลักทำงานบน **Desktop / Laptop (`1280px–1920px+`)** เป็นหลัก
- **ไม่ต้องทำ Mobile-First layout, ไม่ต้องมี Mobile Bottom Navigation Bar, และไม่ต้องทำ Mobile Card-Stacking ที่ซับซ้อน**
- รองรับหน้าต่างขนาดเล็กสุดระดับ Laptop เล็ก (`1024px–1279px`) ด้วยการปรับความกว้างคอลัมน์และ `overflow-x: auto` เฉพาะตารางกว้าง (9 คาบ) ให้ใช้งานได้ไม่พัง

### 1.2 Hard Anti-AI Bans (ห้ามทำเด็ดขาด)
1. **ห้ามใช้คู่สี AI Default** — ล้างโทนครีมอุ่น `#f2f0e9`, เขียวเข้ม `#12302b`, ทอง `#e9c46a` ออกจากทั้งระบบ
2. **ห้ามใช้ `box-shadow` ฟุ้งๆ บนพื้นทำงาน (Zero drop shadows on workspace surfaces)** — ยกเว้น `<dialog>` และ `.toast` ที่ลอยอยู่เหนือเนื้อหา การแบ่งขอบเขตทั้งหมดใช้เส้น `1px solid` ที่คมชัดเท่านั้น (ห้ามทำ ghost card ที่มีทั้งขอบ 1px และเงาฟุ้ง)
3. **ห้ามใช้แถบสีหนาด้านซ้าย/ขวา (`border-left` / `border-right` > 1px)** บนการ์ด แถวรายการ หรือแถบแจ้งเตือน (เช่น `box-shadow: inset 3px 0 0` หรือ `border-left: 3px solid` ในโค้ดเดิม ให้เอาออกทั้งหมด)
4. **ห้ามมี Pill / Badge Soup** — เลิกใช้ `.chip` มน 999px และ `.tag` หลายสีซ้อนกันในตาราง ให้ใช้ **Geometric Status Dot (`7px × 7px`, radius `1px`) + ข้อความสีสื่อความหมาย** แทน
5. **ห้ามมี Kicker / Eyebrow ตัวพิมพ์เล็กเหนือหัวข้อ (`<h1>`/`<h2>`)** และห้ามใช้ `repeating-linear-gradient` ลายทแยงบนแถบร่าง (`.banner.draft` ให้ใช้กรอบเส้นประ `1px dashed var(--warn)` บนพื้น `var(--warn-tint)` แทน)
6. **ห้ามใช้ Emoji หรือ Unicode แทนไอคอน** — ใช้ SVG เส้นตรงคม `stroke-width: 1.65`, `stroke-linecap: square`, `stroke-linejoin: miter` ชุดเดียวทั้งแอป

---

## 2. Design Tokens (Exact CSS Custom Properties)

กำหนดใน `:root` ของ `css/app.css` ตามนี้:

```css
:root {
  /* Surfaces */
  --ground: #F5F7FA;         /* Cool archival paper ground */
  --surface: #FFFFFF;        /* Primary ledger & table surface */
  --surface-sub: #F9FAFC;    /* Secondary headers, inspector pane, subtle zebra */
  --surface-hover: #F1F5F9;  /* Interactive row / button hover */

  /* Ink Hierarchy */
  --ink: #0F172A;            /* Primary headings & strong values */
  --ink-2: #334155;          /* Body copy & secondary labels */
  --ink-3: #64748B;          /* Metadata, column headers, helper text */
  --ink-4: #94A3B8;          /* Disabled, empty placeholders (—) */

  /* Structural Rules (1px hairlines) */
  --rule: #DCE2EA;           /* Standard grid & row divider */
  --rule-strong: #B8C4D4;    /* Control borders, sticky headers, outer frames */
  --rule-dark: #0F172A;      /* Total rows & high-contrast print headers */

  /* Primary Brand — Prussian Academic Ink */
  --accent: #1B4378;
  --accent-hover: #13325C;
  --accent-tint: #EDF3FA;
  --accent-rule: #B6CBE6;

  /* Semantic Signal Colors (archival print ink tones) */
  --ok: #15663C;      --ok-tint: #ECF7F0;    --ok-rule: #A9D9BD;   /* อนุมัติแล้ว / ย้ายเข้า / ลดภาระ */
  --warn: #9A4E0B;    --warn-tint: #FEF6EC;  --warn-rule: #E8C79B; /* เสนอ / ภาระเพิ่ม / ข้อควรระวัง */
  --wait: #1D4E89;    --wait-tint: #EEF4FC;  --wait-rule: #B3CBE8; /* รออนุมัติ / ข้อมูลสำคัญ */
  --bad: #A62626;     --bad-tint: #FDF1F0;   --bad-rule: #E6B5B2;  /* ยังไม่มีคนแทน / ย้ายออก / สอนซ้อน / ลบ */

  /* Geometry (deliberately sharp) */
  --r-xs: 2px;
  --r-sm: 4px;

  /* Typography */
  --font: "IBM Plex Sans Thai", "Sukhumvit Set", "Leelawadee UI", "Thonburi", system-ui, -apple-system, sans-serif;
  --mono: "IBM Plex Mono", ui-monospace, Menlo, Consolas, monospace;
  --paper-font: "TH Sarabun New", "Sarabun", "Thonburi", serif;

  /* Shell Metrics */
  --topbar-h: 48px;
}
```

### 2.1 Typography & Offline Resilience
- โหลด Google Fonts `IBM Plex Sans Thai` (400, 500, 600, 700) และ `IBM Plex Mono` (400, 500, 600) ใน `index.html` แบบ `display=swap` พร้อม fallback ฟอนต์ไทยระบบ (`Sukhumvit Set`, `Leelawadee UI`, `Thonburi`) เพื่อให้เปิดแบบ offline แล้วยังอ่านคมชัดไม่เพี้ยน
- **ใช้ `--mono` + `font-variant-numeric: tabular-nums` เฉพาะข้อมูลตัวเลข/การวัด**: เลขคาบ (`01–09`), วันที่ย่อ (`18 พ.ย.`), รหัสครู (`0407`), ตัวเลขภาระ (`3 → 4`), อันดับ/คะแนน (`#1 · 102`), เบอร์โทร — ห้ามใช้กับประโยคภาษาไทยทั่วไป
- **TH Sarabun New (`--paper-font`)** สงวนไว้เฉพาะเอกสาร พพ.1-1 และงานพิมพ์เช่นเดิม
- **Browser Surfaces:** กำหนด `::selection` (`background: var(--accent); color: #fff`), `caret-color: var(--accent)`, `:focus-visible` (`2px solid var(--accent); outline-offset: 2px`), และ custom scrollbar สี `#CBD5E1` ขนาด `8px`

---

## 3. Shell & Navigation Architecture (`index.html`, `js/main.js`)

เปลี่ยนจาก Left Sidebar (`224px`) เป็น **Top Compact Rail (`48px`, `position: sticky; top: 0`)** เพื่อคืนพื้นที่แนวนอนให้ตาราง 9 คาบและหน้าเปรียบเทียบครู

| ตำแหน่งใน Topbar | องค์ประกอบ | พฤติกรรม |
|---|---|---|
| **ซ้าย** | Brand Mark (`22×22px` สี `--accent`) + `แลกคาบ` + `พิษณุโลกพิทยาคม` + เส้นคั่นแนวตั้ง `1px` | คลิกกลับ `#plan` |
| **กลาง** | 5 เมนูหลักเรียงแนวนอนเต็มความสูง `48px`: `จัดคาบที่ลา` · `รายการ` (แสดง count badge สี่เหลี่ยมเล็กเมื่อมีรายการค้าง) · `ตารางสอน` · `ใบขอแลกคาบ` · `ข้อมูล` | Active tab ใช้ข้อความสี `--accent` (weight `600`) + เส้นขีดล่าง `2px solid var(--accent)` |
| **ขวา (Global Context Bar)** | 1) ปุ่มเลือกครูผู้ลา (`ผู้ลา: ชื่อครู ▾`) — เปลี่ยนผู้ลาได้จากทุกหน้า<br>2) ป้ายภาคเรียน (`ภาคเรียน 2/2569`, ถ้า archived แสดง `อ่านอย่างเดียว`)<br>3) จุดเตือนสำรองข้อมูล (ถ้า >30 วันหรือยังไม่เคยสำรอง แสดงจุดสี `--warn` + tooltip ลิงก์ไป `#data`)<br>4) ลิงก์ `เว็บเดิม ↗` (`legacy/`) ขนาดเล็กสี `--ink-3` | อยู่ครบทุกหน้า ไม่ต้องใส่ปุ่มเลือกผู้ลาซ้ำซ้อนบนหัวทุกหน้า (ยกเว้นหน้า `#timetable` / `#form` ที่มีตัวเลือก "ดูของครูคนอื่น" แยกเฉพาะหน้า) |

- **Read-Only Bar (`#roBar`):** แสดงใต้ Topbar เป็นแถบเต็มความกว้างพื้น `--warn-tint` ขอบล่าง `1px solid var(--warn-rule)` ข้อความสี `--warn`

---

## 4. Component Grammar

### 4.1 Semantic Status Indicators (`.st`)
แทนที่ `.chip` มนทั้งหมดด้วยสี่เหลี่ยมเล็ก `7px × 7px` (`border-radius: 1px`) + ข้อความ `12.5px` weight `600`:
- `ยังไม่มีคนแทน` → `.st-todo` (`--bad`)
- `เสนอ` → `.st-prop` (`--warn`)
- `รออนุมัติ` → `.st-wait` (`--wait`)
- `อนุมัติแล้ว` → `.st-done` (`--ok`)
- `ยกเลิก` → `.st-cancel` (`--ink-4`)

*หมายเหตุ:* `<select class="st-sel">` สำหรับเปลี่ยนสถานะในหน้ารายการ/แผน ให้ปรับเป็นสี่เหลี่ยมมุม `var(--r-sm)` ขอบ `1px` สีตามสถานะ (ไม่ใช้ `border-radius: 999px`)

### 4.2 Capacity Micro-Bar (`.cap-bars`)
ใช้ในตารางหาคนแทน (`#pick`) และจัดคนสอนแทนทั้งวัน (`#subs`) เพื่อให้เห็นภาระงานรายวันของครูในพริบตา:
- แสดงตัวเลข `ก่อน → หลัง คาบ` (monospace) คู่กับแถบช่องสี่เหลี่ยม `5` ช่อง (`9px × 5px`, `gap: 2px`):
  - คาบที่มีอยู่เดิม → สี `--ink-2`
  - คาบที่เพิ่มเข้ามา (≤ เกณฑ์ `DAY_OVERLOAD_THRESHOLD`) → สี `--accent`
  - คาบที่เพิ่มเข้ามาแล้ว **เกินเกณฑ์** (`> DAY_OVERLOAD_THRESHOLD`) → สี `--warn` (และตัวเลขหลังเป็นสี `--warn`)

### 4.3 Controls & Containers
- **Buttons (`.btn`):** สูง `34px` (`.btn-sm` สูง `28px`), มุม `4px`, ขอบ `1px solid var(--rule-strong)`, ไม่มีเงา
- **Segmented Control (`.seg`):** กรอบ `1px solid var(--rule-strong)` มุม `4px` คั่นภายในด้วย `1px solid var(--rule)` ปุ่มที่เลือกพื้น `--accent` ตัวหนังสือขาว
- **Dialogs (`<dialog>`):** กรอบ `1px solid var(--rule-strong)` มุม `4px` เงาเฉพาะ dialog `0 16px 40px rgba(15, 23, 42, 0.16)`
- **Banners:** พื้น tint ตามความหมาย ขอบ `1px solid` (หรือ `1px dashed` สำหรับร่าง/จำลอง) มุม `4px` ไม่มีเงา ไม่มีแถบซ้ายหนา

---

## 5. Page-by-Page Redesign Specification

### 5.1 จัดคาบที่ลา (`#plan` — `js/plan.js`)
- **Layout:** Two-pane structural grid (`264px` left rail + `minmax(0, 1fr)` main canvas) คั่นด้วยเส้น `1px solid var(--rule)` เต็มความสูงหน้าจอ (ไม่ใส่กรอบการ์ดลอย)
- **Left Rail (รอบการลา):**
  - รายการรอบการลาคั่นด้วยเส้น `1px solid var(--rule)` แสดงช่วงวันที่ + อัตราส่วน `3/5 คาบ` + หมายเหตุ
  - **Segmented Progress Bar (4px):** แบ่งสัดส่วนสีตามสถานะจริงของคาบในรอบนั้น (`อนุมัติแล้ว` เขียว / `รออนุมัติ` น้ำเงิน / `เสนอ` ส้ม / `ยังไม่มีคนแทน` แดงจาง)
  - ด้านล่างสุดของ Rail เป็นตัวเลือก `ดูทีละวัน (ไม่สร้างรอบ)`
- **Main Canvas (แต่ละวัน `.day-block`):**
  - Header แถบพื้น `--surface-sub` แสดงวัน-เดือน-ปี, สถานะ `ลาทั้งวัน/บางคาบ · มีคนแทนแล้ว x/y คาบ`, และปุ่ม `จัดคนสอนแทนทั้งวัน` (เมื่อมี ≥2 คาบว่าง)
  - **Interactive 9-Period Strip:** กริด 9 ช่องแบบเส้นตารางคม (`border-top` + `border-left` / `border-right` + `border-bottom`)
    - ช่องที่ยังไม่มีคนแทน (`.st-bg-todo`): **คลิกทั้งช่องเพื่อไปหน้า `#pick/<date>/<p>` ได้ทันที**
    - ช่องที่มีข้อเสนอ/อนุมัติแล้ว: **คลิกเพื่อไปหน้า `#packet/...` ได้ทันที**
    - โหมด `ลาบางคาบ`: เพิ่มปุ่ม toggle มุมบนขวาของแถบวัน (`เลือกคาบที่ลา`) หรือคลิกติ๊กคาบด้วยพื้นที่กดขนาดใหญ่ (`22×22px`) ไม่เบียดชื่อวิชา
  - **Operational Ledger Table (`.ledger-tbl`):** แสดงเฉพาะคาบที่ต้องจัดการ (หรือมีรายการแล้ว) เป็นแถวตารางสะอาดตา: `คาบ (mono)` ∣ `วิชา + ห้อง` ∣ `สถานะ (.st / statusSelect)` ∣ `รายละเอียดคู่แลก` ∣ `ปุ่มดำเนินการ`

### 5.2 หาคนแทน (`#pick` — `js/pick.js`)
- **Top Context Bar (`.pick-bar`):**
  - แถวบน: ปุ่ม `← กลับไปแผน` + `<h1>หาคนแทน</h1>` + กล่อง spec คาบที่ลา (`พ. 18 พ.ย. 69 · คาบ 03 ∣ ค32101 ม.5/2 ∣ ห้อง 324`) + จำนวนตัวเลือกที่พบ
  - แถวล่าง: Segmented control (`แลกคาบ (มีสอนคืน)` / `สอนแทน ไม่ต้องคืน`) + `+ คนนอกสอนแทน` + ช่องค้นหา + ตัวกรองกลุ่มสาระ (ในโหมดสอนแทน) + เรียงลำดับ + ปุ่ม `<details>` ตัวเลือกขั้นสูงแบบ popover/inline
- **Master-Detail Split (`.pick-workspace`):**
  - `grid-template-columns: minmax(0, 1fr) 440px`, `height: calc(100vh - var(--topbar-h) - 118px)` — ฝั่งซ้ายและฝั่งขวา scroll แยกอิสระ
- **Left Pane (Candidate Ledger Table):**
  - คอลัมน์ (โหมดแลกคาบ): `ครูสอนแทน (ชื่อ + รหัส + วิชา)` ∣ `วันสอนคืน (วันที่ + คาบ + ห้อง)` ∣ `ภาระวันนั้น (Capacity Micro-Bar)` ∣ `ข้อควรรู้ (inline semantic list ไม่มี pill)` ∣ `อันดับ / คะแนน (tabular)`
  - คลิกแถว (หรือกด `↑`/`↓` บนคีย์บอร์ด) เปลี่ยนข้อมูลใน Inspector ด้านขวาทันที
- **Right Pane (Sticky Inspector):**
  - **Header:** ชื่อครู, รหัส, เบอร์โทร (`tel:`), ภาระสัปดาห์นี้, คะแนน
  - **Mini Timeline Week Selector (`.wk-strip`):** ปุ่มสัปดาห์เรียงเป็นแถบเดียวกัน (คั่นเส้น `1px`) แสดงวันที่ย่อ + ความสัมพันธ์ (`สัปดาห์ก่อน / สัปดาห์นี้ / สัปดาห์ถัดไป`) + `คะแนน XX` + ไฮไลต์สี `--warn-tint` เมื่อวันนั้นแน่นขึ้นจากคาบที่แลกไว้แล้ว
  - **สิ่งที่จะเปลี่ยน:** กล่อง 2 แถวมีเส้นคั่น แสดงเวลา (`mono`) คู่กับคำอธิบาย 2 ฝ่ายชัดเจน
  - **ผลกระทบภาระสอน:** ตาราง `.mini-tbl` รวมทั้งรายวัน (วันลา / วันคืน) และรายสัปดาห์ไว้ในตารางเดียวให้เปรียบเทียบเร็ว
  - **ข้อควรรู้ + `<details>`:** การเดินเปลี่ยนห้องของนักเรียน, ที่มาของคะแนนจัดอันดับ (receipt), ข้อมูลดิบ
  - **Sticky Action Footer (`.insp-foot`):** ตรึงอยู่ล่างสุดของ Inspector เสมอ มีปุ่มหลัก `บันทึกเป็นข้อเสนอ` + ปุ่มรอง `ดูตารางจำลองสองฝ่าย` (และลิงก์ `บันทึกแบบยกคาบให้ ไม่รับคืน` เป็นปุ่ม text/ghost เล็กๆ ด้านล่าง)

### 5.3 จัดคนสอนแทนทั้งวัน (`#subs` — `js/subs.js`)
- **Desktop 2-Column Layout (`minmax(0, 1fr) 320px`):**
  - **ซ้าย:** แถบกรอง (กลุ่มสาระ + ช่องค้นหา **เปลี่ยนเป็น `data-inp="sbQ"` ให้กรองทันทีขณะพิมพ์** เหมือน `#pick`) + รายการคาบที่ต้องหาคนแทน (`.sb-slot` กรอบ `1px` ไม่มีเงา) แสดง Capacity Micro-Bar + inline notes + คะแนนแบบเดียวกับหน้า `#pick`
  - **ขวา (Sticky Day Summary Rail):** สรุปแผนทั้งวันแบบกะทัดรัด (คาบ 1–9 → ใครถูกเลือกแล้วบ้าง + เตือนถ้าเลือกครูคนเดิมซ้ำหลายคาบในวันเดียว) พร้อมปุ่ม **`บันทึก X คาบเป็นข้อเสนอ`** ตรึงไว้ในแถบสรุปเลย (ไม่ต้องทำแถบ sticky ลอยทับด้านล่างจอ)

### 5.4 รายการแลกคาบ (`#list`) & ตารางไปคุย (`#packet` — `js/records.js`)
- **หน้ารายการ (`#list`):**
  - แถบเครื่องมือบรรทัดเดียว: Segmented `ที่เกี่ยวกับครูคนนี้ / ทุกคน` + แถบกรองสถานะแบบ Tab/Filter button มุม `4px` พร้อมตัวเลขจำนวน (`.num`)
  - แต่ละคู่ครู (`.pair`) เป็น ledger block ขอบ `1px` หัวพื้น `--surface-sub` ไม่มีเงาและไม่มี `border-left` หนา
  - แสดงสถานะด้วย `.st` / `<select class="st-sel">` ที่จัดแนวตรงกันทุกแถว
- **หน้าตารางไปคุย (`#packet`):**
  - แถบร่าง (`.draft-strip`): กรอบ `1px dashed var(--warn)` พื้น `--warn-tint` + ปุ่มเปลี่ยนสถานะยกชุด (`ครูปลายทางตกลงแล้ว → รออนุมัติ`)
  - **ตารางสอนรายสัปดาห์ (`.tt-grid`):** เส้นกริด `1px solid var(--rule)`, หัวตาราง `mono`, คาบที่เปลี่ยนใช้สี tint (`--bad-tint` / `--ok-tint`) + กรอบประด้านใน (`outline: 1px dashed`) + ป้าย `.tt-flag` มุม `2px`
  - คงปุ่มสลับ `หลังแลก / ก่อนแลก`, `คัดลอกข้อความสรุป`, และ `พิมพ์ / บันทึก PDF` ครบถ้วน

### 5.5 ตารางสอน (`#timetable`) & ใบขอแลกคาบ (`#form` — `js/docs.js`)
- **หน้าตารางสอน (`#timetable`):** แถบควบคุมด้านบนเป็นแถบเครื่องมือแนวนอนสะอาด (`ผู้สอน` + `ตามที่อนุมัติแล้ว / รวมข้อเสนอ` + `รอบการลา` + `พิมพ์/PDF`) ต่อด้วยแถบเลือกสัปดาห์ และตาราง `.tt-grid` เต็มความกว้าง
- **หน้าใบขอแลกคาบ (`#form`):**
  - แบ่ง 2 คอลัมน์ (`420px` ฟอร์มกรอกซ้าย + `minmax(0, 1fr)` Preview A4 ขวา)
  - ฝั่งซ้ายจัดแบ่งเป็น 2 แท็บย่อย (`1. เลือกรายการ` / `2. ข้อมูลผู้ลงนามและตรา`) เพื่อลดความยาวหน้า
  - ฝั่งขวาทำ `position: sticky; top: calc(var(--topbar-h) + 16px)` ให้เห็นกระดาษ พพ.1-1 เปลี่ยนตามขณะพิมพ์ได้ตลอดเวลา
  - **ห้ามแก้ `js/formdoc.js`** — คงการวาด Canvas PDF และสร้าง DOCX เดิมไว้ 100%

### 5.6 ข้อมูลและตั้งค่า (`#data` — `js/data.js`)
- แบ่งเนื้อหาออกเป็น **3 แท็บย่อยชัดเจน** บน Desktop (แทนการกอง 7 การ์ดใน 2 คอลัมน์):
  1. `ข้อมูลของฉัน` — สถานะภาคเรียนในเครื่อง, กล่องลากไฟล์เข้า (`.drop`), ส่งออกไฟล์สำรองของฉัน / ไฟล์ข้อมูลโรงเรียน, คัดลอกจากเว็บเดิม
  2. `การจัดอันดับ` — ตั้งค่าคะแนนแลกคาบและสอนแทน (`.set` แสดงเป็นตารางตั้งค่า 2 คอลัมน์คมๆ)
  3. `สำหรับผู้ดูแลและเครื่องมือ` — คู่มือเตรียมภาคเรียนใหม่, แม่แบบ Excel, ตรวจสอบระบบคำนวณ (Self-test), ส่งออกไฟล์ offline `.html`, ภาคเรียนที่เก็บไว้, ล้างข้อมูล

---

## 6. Engineering Guardrails for Claude (ห้ามละเมิด)

1. **Protected Files (ห้ามแก้ไข):**
   - `legacy/index.html` (ต้อง `git diff --exit-code -- legacy/index.html` ผ่าน)
   - `js/core.js` (generated file — ห้ามแก้ตรงๆ)
   - `js/dynamic.js`, `js/modes.js`, `js/formdoc.js` (business logic & document generators — ไม่ต้องแก้)
   - ห้ามเปลี่ยนโครงสร้าง `localStorage` key (`swapApp.preview.v1`) หรือ schema ข้อมูลใดๆ
2. **Event Delegation & Compatibility:**
   - คงระบบ event delegation (`data-act`, `data-chg`, `data-inp`) ใน `js/base.js`
   - ห้ามเพิ่ม external JS library หรือ build step (ยังคงเป็น pure HTML/CSS/Vanilla JS)
3. **Print & Export Integrity:**
   - `@media print` สำหรับ `#timetable`, `#packet`, และ `#form` (full-bleed A4 canvas) ต้องยังพิมพ์และออก PDF ได้สวยเหมือนเดิมหรือคมขึ้น
   - ฟีเจอร์ `exportReady` (สร้างไฟล์ `.html` ใช้งานแบบ offline ใน `js/data.js`) ต้องยังทำงานได้
4. **Mandatory Verification Before Submitting for Review:**
   รันคำสั่งทั้งหมดนี้ให้ผ่านก่อนส่งงานให้ Antigravity ตรวจ:
   ```bash
   node tests/preview-core.cjs
   node tests/preview-dynamic.cjs
   node tests/modes.cjs
   git diff --exit-code -- legacy/index.html
   python3 ~/.codex/skills/gas-html-guard/scripts/gas_html_guard.py . --changed
   python3 ~/.codex/skills/project-bootstrap/scripts/workspace_hygiene.py codemap --root . --check CODEMAP.md
   ```
   *(หากแก้ฟังก์ชันใน `js/` ให้รัน `--write CODEMAP.md` ด้วย และอัปเดต `DESIGN.md` ให้ตรงกับระบบ Swiss Academic Ledger)*

---

## 7. Antigravity Review & User Sign-Off Gate

เมื่อ Claude ทำเสร็จแล้ว Antigravity จะตรวจรับงานบนเบราว์เซอร์จริง (`1280×800` และ `1440×900`) ตามเกณฑ์นี้ก่อนส่งให้ผู้ใช้ตัดสินอนุมัติ:

- [ ] **Anti-AI Visual Audit:** ไม่มีคู่สีครีม-เขียว-ทองหลงเหลือ, ไม่มีเงาฟุ้งบนพื้นทำงาน, ไม่มี `border-left` หนา, ไม่มี pill/tag soup
- [ ] **Layout & Density:** Topbar `48px` ใช้งานได้ครบทุกหน้า, ตาราง 9 คาบใน `#plan` และ `#timetable` ไม่ถูกบีบจนอึดอัดบนจอ `1280px`
- [ ] **Core Flow End-to-End:** ทดสอบเส้นทางจริงด้วยข้อมูลทดสอบ: `#plan` (คลิกคาบ) → `#pick` (เลือกครู + เปลี่ยนสัปดาห์คืน + ปุ่ม Sticky Footer) → `#subs` (กรอง real-time + Summary Rail) → `#list` → `#packet` (ร่าง vs อนุมัติ) → `#timetable` → `#form` (Preview พพ.1-1 sticky + PDF/DOCX) → `#data` (3 แท็บ)
- [ ] **Keyboard & Focus:** `:focus-visible` ชัดเจน, กดคีย์บอร์ดเลือกครูได้
- [ ] **Print Check:** `@media print` ของ `#timetable` และ `#form` ไม่หลุดหน้าหรือมี Topbar ติดไปตอนพิมพ์
- [ ] **All Automated Gates Green:** `tests/*.cjs`, `gas-html-guard`, `CODEMAP.md`, และ `legacy/index.html` สะอาด 100%
