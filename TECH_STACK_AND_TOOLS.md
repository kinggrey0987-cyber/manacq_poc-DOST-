# AquaTrace: Technology Stack & System Architecture Specification

**DOST-PCAARRD & DOST-PCIEERD Aligned Full-Stack Proof of Concept (POC)**

---

## 1. Project & Academic Identity
- **Project Title:** AquaTrace: A Web-Based Harvest Forecasting and Cold Chain Traceability System for High-Value Marine Products in Negros Occidental
- **Proponent:** **Rieny P. Hulleza** (BSIS-4A, Carlos Hilado Memorial State University - Talisay Campus)
- **Target Geographic Corridor:** Northern Negros Occidental Coastal Corridor (E.B. Magalona, Silay City, Victorias City, Cadiz City)
- **Target Marine Commodities:** Blue Swimming Crab (*Portunus pelagicus*), Oyster (*Crassostrea iredalei*), Milkfish (*Chanos chanos*), Tilapia (*Oreochromis* spp.), and Shrimp/Prawn (*Penaeus* spp.)
- **Forecast Availability:** Catch logging and custody tracking support all five products. Forecast profiles are currently configured only for blue swimming crab and oyster.
- **Aligned Programs:**
  - DOST-PCAARRD (Aquaculture & Marine Products)
  - DOST-PCIEERD (Food Processing Technologies & AI/ICT Solutions for MSMEs)

---

## 2. Complete Technology Stack & Tools Inventory

### 2.1 Core Frameworks & Runtime
1. **Node.js (v20+ / v24+):** Asynchronous JavaScript runtime environment powering the server runtime, package tooling, and seed tasks.
2. **Next.js 14.2.18 (App Router):** Modern production framework providing Server-Side Rendering (SSR), React Server Components, server route handlers (`/api/*`), edge routing, and automatic bundle optimization.
3. **React 18.3.1:** Declarative UI library with concurrent rendering, custom hooks (`useState`, `useEffect`, `useCallback`), and client-side hydration.
4. **TypeScript 5.6.3:** Strongly-typed programming language providing compile-time type safety (`tsc --noEmit`), strict interface definitions, and zero runtime type errors.

### 2.2 Styling, Design System & Iconography
5. **Tailwind CSS 3.4.14:** Utility-first CSS framework with an extended DOST-tailored theme:
   - `ocean`: Deep marine and cyan hues.
   - `crab`: Orange/amber tones reflecting crab carapaces.
   - `oyster`: Slate/pearl gray tones.
   - `dost`: Institutional Philippine blue accents.
6. **PostCSS 8.4.47 & Autoprefixer 10.4.20:** Automated CSS post-processing and vendor prefixing for shoreline mobile devices.
7. **Lucide React 0.454.0:** Icon suite for maritime, refrigeration, alert, and navigation indicators.

### 2.3 Persistence & Data Architecture
8. **SQLite (`dev.db`):** Self-contained, zero-configuration, serverless relational database running directly on disk.
9. **Prisma ORM 5.22.0:** Next-generation TypeScript ORM managing migrations, foreign key constraints, connection pooling, and the `@prisma/client` query engine.
10. **Browser IndexedDB (`idb` 8.0.0):** Client-side transactional storage enabling offline catch logging at coastal landing docks with automatic queue synchronization to SQLite.

### 2.4 Data Visualization & QR Traceability
11. **Recharts 2.13.0:** Declarative D3-powered chart framework rendering responsive SVG composed/area charts for 7-day harvest forecasts and 14-day spoilage trends.
12. **qrcode.react 4.0.1:** High-resolution SVG and Canvas QR code generator for printable and scannable digital batch passports.

---

## 3. Scientific & Mathematical Forecasting Engine (DOST Form No. 2B)

$$\hat{Y} = \alpha \cdot (\text{WMA}_{\text{catch}}) \cdot \beta \cdot (T_i \cdot L_p) \cdot \gamma \cdot (W_s)$$

- **$\text{WMA}_{\text{catch}}$:** Weighted Moving Average of last 7 days of cooperative catch volume (kg) with weights $[0.05, 0.05, 0.10, 0.10, 0.20, 0.25, 0.25]$.
- **$T_i$ (Tidal Range Index):** `0.85` (Neap Tide), `1.00` (Moderate Tide), `1.22` (Spring Tide).
- **$L_p$ (Lunar Phase Coefficient):** `1.18` (New/Full Moon peak crab movement), `0.95` (Quarter Moon).
- **$W_s$ (PAGASA Coastal Weather Severity):** `1.05` (Calm/Fair), `0.80` (Moderate Amihan), `0.00` (**PAGASA Gale Warning Override** — halts forecast yield to $0.0$ kg).
- **Calibration Multipliers:**
  - Crabs: $\alpha = 1.0, \beta = 1.05, \gamma = 1.0$ (Ice Slurry: $1.5\times$ catch weight).
  - Oysters: $\alpha = 1.0, \beta = 0.92, \gamma = 1.0$ (Ice Slurry: $1.0\times$ catch weight).
  - Milkfish, tilapia, and shrimp: no forecast coefficients are configured. Their current $1.0\times$ ice ratio is used only for batch ice estimates and should be confirmed against plant procedures.
- **Cold-Chain Readiness:**
  - 50L Cold Storage Boxes: $\lceil \text{Catch (kg)} / 25 \rceil$.
  - Dispatch Lead-Time Alert: Logs a simulated SMS/outbox alert when projected harvest $\ge 150$ kg; messages are not transmitted through an SMS carrier.

---

## 4. Institutional Cooperatives & Processing MSMEs

| Municipality | Partnered Fisherfolk Cooperative | Designated Processing MSME | Specialization |
| :--- | :--- | :--- | :--- |
| **E.B. Magalona** | E.B. Magalona Coastal Fisherfolk Assoc. | Negros Blue Crab Exports Inc. | Blue Swimming Crab Export |
| **Silay City** | Silay Bay Crabbers Coop | Silay Cold-Chain Seafoods | Fresh-Chill Storage & Crabs |
| **Victorias City** | Victorias Oyster & Marine Producers | Victorias Marine Cannery | Oyster Depuration & Canning |
| **Cadiz City** | Cadiz Reef Artisanal Coop | Cadiz Fresh-Chill Processors | Commercial Landing Hub |

---

## 5. Verification & Test Audit
- **TypeScript Strict Check:** Passed (0 errors via `npx tsc --noEmit`).
- **Production Compilation:** Passed (100% clean Next.js build).
- **E2E Test Suite:** 8 / 8 tests passed with 100% success (`node tests/e2e-api-test.js`).
