# AquaTrace: A Web-Based Harvest Forecasting and Cold Chain Traceability System for High-Value Marine Products in Negros Occidental

**DOST-PCAARRD & DOST-PCIEERD Aligned Full-Stack Proof of Concept (POC)**

---

## 1. Project Metadata & Academic Proponent
- **Project Title:** AquaTrace: A Web-Based Harvest Forecasting and Cold Chain Traceability System for High-Value Marine Products in Negros Occidental
- **Program Alignment:**
  - **DOST-PCAARRD:** Marine & Aquaculture Products, demonstrated with crab, oyster, milkfish, tilapia, and shrimp
  - **DOST-PCIEERD:** Food Processing Technologies & AI/ICT Solutions for MSMEs
- **Proponent:** **Rieny P. Hulleza** (BSIS-4A, Carlos Hilado Memorial State University - Talisay Campus)
- **Target Geographic Corridor:** Northern Negros Occidental Coastal Corridor:
  - **E.B. Magalona:** Blue Crab Capital of Negros Occidental (*Tomongtong Mangrove Eco-Park Port*)
  - **Silay City:** Heritage Coastal Port (*Mambulac Fish Port*)
  - **Victorias City:** Seafood Processing Corridor (*Daan Banwa Port*)
  - **Cadiz City:** Largest Commercial Fish Port in Northern Negros (*Banquerohan Fish Port*)
- **Target Marine Commodities:**
  - **Blue Swimming Crab** (*Portunus pelagicus*) — Local: *Kasag*
  - **Oyster** (*Crassostrea iredalei*) — Local: *Talaba*
  - **Milkfish** (*Chanos chanos*) — Local: *Bangus* — POC demo profile
  - **Tilapia** (*Oreochromis* spp.) — POC demo profile
  - **Shrimp / Prawn** (*Penaeus* spp.) — Local: *Pasayan* — POC demo profile

Milkfish, tilapia, and shrimp are presentation examples only. Their forecast weights and handling settings are illustrative placeholders, not validated operational guidance.

---

## 2. Scientific & Mathematical Model (DOST Form No. 2B)

### Predictive Harvest Yield Engine
The engine computes projected cooperative landing yield ($\hat{Y}$) using:

$$\hat{Y} = \alpha \cdot (\text{WMA}_{\text{catch}}) \cdot \beta \cdot (T_i \cdot L_p) \cdot \gamma \cdot (W_s)$$

Where:
- $\text{WMA}_{\text{catch}}$ = Weighted Moving Average of the last 7 days of cooperative catch volume (kg), weighted more heavily towards the most recent 3 days:
  $$\text{WMA} = \sum_{k=1}^{7} w_k \cdot C_k, \quad \vec{w} = [0.05, 0.05, 0.10, 0.10, 0.20, 0.25, 0.25]$$
- $T_i$ = **Tidal Range Index**:
  - `0.85`: Neap Tide (minimal water movement)
  - `1.00`: Moderate Tide
  - `1.22`: Spring Tide (peak tidal movement, maximum crab foraging)
- $L_p$ = **Lunar Phase Coefficient**:
  - `1.18`: New Moon / Full Moon (peak crab activity and nocturnal foraging)
  - `0.95`: Quarter Moon
- $W_s$ = **PAGASA Coastal Weather Severity**:
  - `1.05`: Calm / Fair Coastal Conditions
  - `0.80`: Moderate Habagat / Amihan (swells $\le 2.0$m)
  - `0.00`: **PAGASA Gale / Storm Warning Override** (completely halts forecast yield to $0.0$ kg, triggers emergency coastal safety broadcast)
- $\alpha, \beta, \gamma$ = Commodity Calibration Weights:
  - **Blue Swimming Crab (*Portunus pelagicus*):** $\alpha = 1.0, \beta = 1.05, \gamma = 1.0$
  - **Oyster (*Crassostrea iredalei*):** $\alpha = 1.0, \beta = 0.92, \gamma = 1.0$
  - **Milkfish, Tilapia, and Shrimp:** $\alpha = \beta = \gamma = 1.0$ for demonstration only; these values are not calibrated.

The shared tide, lunar, and weather factors are retained to demonstrate the POC workflow. Their suitability for each commodity has not been validated.

### Cold-Chain Readiness & Ice-Slurry Formulas (MSME Operations)
- **Required Ice Slurry (kg):**
  - Blue Swimming Crabs: $\text{Projected Yield (kg)} \times 1.5$
  - Oysters: $\text{Projected Yield (kg)} \times 1.0$
  - Milkfish, tilapia, and shrimp: $\text{Projected Yield (kg)} \times 1.0$ as illustrative demo settings only
- **Standard 50L Insulated Cold Boxes Needed:**
  $$\lceil \text{Projected Yield (kg)} / 25 \rceil$$
- **Dispatch Lead-Time Alert:**
  Logs a simulated SMS alert and dashboard notification to partnered MSMEs when projected volume exceeds **150 kg**. No message is sent through an SMS carrier.

---

## 3. System Architecture & Tech Stack

```
┌────────────────────────────────────────────────────────┐
│                   Next.js 14+ App Router               │
│               TypeScript + Tailwind CSS                │
└───────────────┬────────────────────────┬───────────────┘
                │                        │
       Client Browser               Server API
 ┌─────────────────────────┐  ┌─────────────────────────┐
 │ • React 18 UI           │  │ • /api/catches           │
 │ • Bilingual EN/HIL      │  │ • /api/catches/sync      │
 │ • IndexedDB (idb) Cache │  │ • /api/catches/[id]/stat │
 │ • Recharts Visualizer   │  │ • /api/forecast          │
 │ • qrcode.react Labels   │  │ • /api/analytics/spoil   │
 └──────────────┬──────────┘  │ • /api/settings/gale-warn│
                │             └────────────┬────────────┘
                │ Background Sync          │ Prisma ORM
                └──────────────────────────┼────────────┐
                                           │            │
                              ┌────────────┴────────┐   │
                              │  SQLite Database    │   │
                              │  (dev.db)           │   │
                              │  30-Day Negros Seed │   │
                              └─────────────────────┘   │
```

- **Framework:** Next.js 14.2 (App Router) with TypeScript & Tailwind CSS.
- **Database:** SQLite via Prisma ORM (`prisma/schema.prisma`). Pre-seeded with 30 days of sample Northern Negros catch batches and environmental scenarios (`prisma/seed.js`); demo-product rows are explicitly marked as POC examples.
- **Offline Storage:** Browser `IndexedDB` (`idb` library) for landing dock areas with zero cellular reception, paired with an auto-sync queue.
- **Charts & QR Codes:** `recharts` for 7-day predictive yield curves and 14-day plant-reported receipt assessment charts; `qrcode.react` for scannable digital passport batch tickets.

---

## 4. Three Role-Based Modules

### 1. Cooperative Edition (Fisherfolk & Landing Dock Officers)
- **Bilingual Interface:** Instant English / Hiligaynon toggle (*"Log Catch"* / *"I-rekord ang Dakop"*, *"Offline Queue"* / *"Naka-save Offline"*).
- **Catch Logging Form:** Select a catalog commodity, enter net weight (kg), landing dock, fisherfolk/boat, quality grade, and cold-chain details. Milkfish, tilapia, and shrimp are selectable POC examples with visible illustrative-setting warnings.
- **Offline-First Mode:** Toggle between Online and Offline. In offline mode, catches are saved to browser `IndexedDB`. When reconnected, a 1-click sync pushes catches to the SQLite database without duplicate tickets.
- **Scannable QR Ticket:** Official DOST AquaTrace batch label with embedded digital passport, dock origin, and verification hash.

### 2. MSME Cold-Chain Edition (Seafood Processing Plants)
- **PAGASA Gale Warning Switch:** Emergency switch that immediately drops forecast yield to 0 kg ($W_s = 0.00$), triggers flashing coastal hazard banners, and logs emergency SMS alerts.
- **7-Day Harvest Yield Forecast:** Interactive chart comparing landings vs. predicted yield by commodity and municipality. POC demo profiles are identified and are not validated operational forecasts.
- **Cold-Chain Readiness Card:** Real-time computation of required ice slurry (kg), 50L cold boxes, and refrigerated van capacity.
- **Interactive QR Batch Scanner & Chain-of-Custody Ledger:** Inspect any batch, advance stage (`Landed` $\to$ `Pre-Chilled` $\to$ `In-Transit` $\to$ `Received at Plant`), record temperature logs ($^\circ\text{C}$), and verify ice condition.
- **Plant Receipt Assessment:** At receipt, record inspected spoiled/rejected kilograms and an inspection note. The assessment is linked to the receiving audit entry; older batches without one remain unmeasured.
- **Simulated SMS Broadcast Log:** Records demo lead-time notifications to processing plants; messages are not transmitted to phone numbers.

### 3. Institutional Analytics (BFAR Region VI & Municipal Agriculture Offices)
- **Municipal Catch Distribution:** Share and volume breakdown across E.B. Magalona, Silay City, Victorias City, and Cadiz City.
- **Receipt Assessment Analytics:** Reports plant-entered spoiled/rejected weight and rate, calculated as reported spoiled/rejected kg divided by landed kg from assessed received batches. These reports are not independently verified. Unassessed batches are excluded; no baseline or preserved-volume/economic-savings claim is shown.
- **Export Registry CSV:** Instant download of the full corridor catch registry for government reporting.

---

## 5. Local Setup & Execution

### Prerequisites
- Node.js 18+ (tested on Node 20 & 24)
- npm 9+

### Commands
```bash
# 1. Install dependencies
npm install

# 2. Sync database schema to SQLite
npx prisma db push

# 3. Seed 30 days of Northern Negros data
node prisma/seed.js

# 4. Start the application
npm run dev
# Or run production build:
npm run build && npm start
```

Open `http://localhost:3000` in your web browser.
