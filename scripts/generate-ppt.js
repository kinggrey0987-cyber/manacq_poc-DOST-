const path = require('path');
const PptxGenJS = require('pptxgenjs');

const pptx = new PptxGenJS();
pptx.layout = 'LAYOUT_WIDE'; // 13.33 x 7.5 in
pptx.author = 'Rieny P. Hulleza (BSIS-4A, CHMSU Talisay)';
pptx.company = 'Carlos Hilado Memorial State University - Talisay Campus';
pptx.title = 'AquaTrace: DOST-Aligned Harvest Forecasting & Cold Chain Traceability POC';

// Color Palette
const NAVY = '082F49';
const OCEAN = '0284C7';
const TEAL = '0F766E';
const CRAB = 'EA580C';
const SLATE = '1E293B';
const MUTED = '475569';
const LIGHT = 'F8FAFC';
const BORDER = 'CBD5E1';
const WHITE = 'FFFFFF';
const GREEN = '059669';
const RED = 'DC2626';

function addHeader(slide, tag, title) {
  slide.background = { color: WHITE };
  slide.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 13.33, h: 0.14, fill: { color: OCEAN } });
  slide.addText(tag.toUpperCase(), {
    x: 0.6,
    y: 0.32,
    w: 10,
    h: 0.28,
    fontSize: 10,
    bold: true,
    color: OCEAN,
    fontFace: 'Calibri',
  });
  slide.addText(title, {
    x: 0.6,
    y: 0.58,
    w: 12.1,
    h: 0.55,
    fontSize: 24,
    bold: true,
    color: NAVY,
    fontFace: 'Calibri',
  });
  slide.addShape(pptx.ShapeType.line, {
    x: 0.6,
    y: 1.18,
    w: 12.13,
    h: 0,
    line: { color: BORDER, width: 1.2 },
  });
}

function addFooter(slide, pageNum) {
  slide.addShape(pptx.ShapeType.line, {
    x: 0.6,
    y: 7.05,
    w: 12.13,
    h: 0,
    line: { color: BORDER, width: 0.75 },
  });
  slide.addText('AquaTrace DOST-PCAARRD / PCIEERD Proof of Concept  •  Rieny P. Hulleza (BSIS-4A, CHMSU Talisay)', {
    x: 0.6,
    y: 7.12,
    w: 10.5,
    h: 0.25,
    fontSize: 9.5,
    color: MUTED,
    fontFace: 'Calibri',
  });
  slide.addText(`Slide ${pageNum} / 10`, {
    x: 11.3,
    y: 7.12,
    w: 1.43,
    h: 0.25,
    fontSize: 9.5,
    bold: true,
    color: NAVY,
    align: 'right',
    fontFace: 'Calibri',
  });
}

function addCard(slide, x, y, w, h, accentColor, heading, bodyLines) {
  slide.addShape(pptx.ShapeType.rect, {
    x,
    y,
    w,
    h,
    fill: { color: LIGHT },
    line: { color: BORDER, width: 1 },
  });
  slide.addShape(pptx.ShapeType.rect, {
    x,
    y,
    w: 0.08,
    h,
    fill: { color: accentColor },
  });
  slide.addText(heading, {
    x: x + 0.22,
    y: y + 0.14,
    w: w - 0.35,
    h: 0.35,
    fontSize: 13.5,
    bold: true,
    color: NAVY,
    fontFace: 'Calibri',
  });
  slide.addText(bodyLines, {
    x: x + 0.22,
    y: y + 0.52,
    w: w - 0.35,
    h: h - 0.64,
    fontSize: 11.5,
    color: SLATE,
    valign: 'top',
    fontFace: 'Calibri',
  });
}

// ==================== SLIDE 1: TITLE ====================
{
  const s = pptx.addSlide();
  s.background = { color: NAVY };
  s.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 13.33, h: 0.22, fill: { color: OCEAN } });
  s.addShape(pptx.ShapeType.rect, { x: 0.8, y: 1.05, w: 5.5, h: 0.4, fill: { color: '0C4A6E' }, line: { color: '38BDF8', width: 1 } });
  s.addText('DOST-PCAARRD & DOST-PCIEERD ALIGNED POC', {
    x: 0.9,
    y: 1.1,
    w: 5.3,
    h: 0.3,
    fontSize: 11,
    bold: true,
    color: '7DD3FC',
    align: 'center',
    fontFace: 'Calibri',
  });

  s.addText('AquaTrace', {
    x: 0.8,
    y: 1.75,
    w: 11.5,
    h: 0.9,
    fontSize: 48,
    bold: true,
    color: WHITE,
    fontFace: 'Calibri',
  });

  s.addText(
    'A Web-Based Harvest Forecasting and Cold Chain Traceability System\nfor High-Value Marine Products in Negros Occidental',
    {
      x: 0.8,
      y: 2.75,
      w: 11.5,
      h: 1.1,
      fontSize: 22,
      color: 'BAE6FD',
      fontFace: 'Calibri',
    }
  );

  s.addShape(pptx.ShapeType.rect, { x: 0.8, y: 4.35, w: 11.7, h: 1.75, fill: { color: '0C4A6E' }, line: { color: '0284C7', width: 1 } });
  s.addText(
    [
      { text: 'Proponent: ', options: { bold: true, color: '7DD3FC' } },
      { text: 'Rieny P. Hulleza (BSIS-4A, Carlos Hilado Memorial State University - Talisay Campus)\n', options: { color: WHITE } },
      { text: 'Target Corridor: ', options: { bold: true, color: '7DD3FC' } },
      { text: 'Northern Negros Occidental (E.B. Magalona, Silay City, Victorias City, Cadiz City)\n', options: { color: WHITE } },
      { text: 'Target Commodities: ', options: { bold: true, color: '7DD3FC' } },
      { text: 'Blue Swimming Crab & Oyster, plus POC demo examples: Milkfish, Tilapia, and Shrimp/Prawn', options: { color: WHITE } },
    ],
    {
      x: 1.05,
      y: 4.55,
      w: 11.2,
      h: 1.4,
      fontSize: 13.5,
      lineSpacingMultiple: 1.35,
      fontFace: 'Calibri',
    }
  );
  s.addNotes('Introduce AquaTrace as a DOST-aligned Proof of Concept. Milkfish, tilapia, and shrimp are presentation examples with illustrative, unvalidated settings.');
}

// ==================== SLIDE 2: PROBLEM STATEMENT ====================
{
  const s = pptx.addSlide();
  addHeader(s, '01 • Problem Context', 'Why Northern Negros Needs AquaTrace');

  addCard(
    s,
    0.6,
    1.45,
    3.85,
    4.9,
    RED,
    'Losses Not Yet Measured',
    [
      { text: '• Spoiled or rejected weight must be measured at plant receipt before a loss rate can be reported.\n\n', options: { breakLine: true } },
      { text: '• Existing received batches without an intake assessment remain unmeasured.\n\n', options: { breakLine: true } },
      { text: '• AquaTrace records the assessment, reason, time, and receiving operator for each completed batch.', options: { breakLine: true } },
    ]
  );

  addCard(
    s,
    4.74,
    1.45,
    3.85,
    4.9,
    CRAB,
    'Zero-Signal Coastal Ports',
    [
      { text: '• Artisanal landing docks frequently experience dead or weak cellular reception.\n\n', options: { breakLine: true } },
      { text: '• Online-only web apps fail at the port, forcing dock officers back to paper notebooks.\n\n', options: { breakLine: true } },
      { text: '• Paper logs break cold-chain traceability needed by export buyers.', options: { breakLine: true } },
    ]
  );

  addCard(
    s,
    8.88,
    1.45,
    3.85,
    4.9,
    OCEAN,
    'DOST Program Alignment',
    [
      { text: '• DOST-PCAARRD: Reducing post-harvest losses in marine & aquaculture commodities.\n\n', options: { breakLine: true } },
      { text: '• DOST-PCIEERD: Practical ICT, forecasting, and cold-chain tools for local MSMEs.\n\n', options: { breakLine: true } },
      { text: '• Language Barrier: Built bilingual (English & Hiligaynon) for local dock officers.', options: { breakLine: true } },
    ]
  );

  addFooter(s, 2);
  s.addNotes('Explain that there is no verified baseline or measured spoilage rate yet. AquaTrace now captures plant receipt assessments so future reporting can use recorded outcomes.');
}

// ==================== SLIDE 3: GEOGRAPHIC CORRIDOR & COMMODITIES ====================
{
  const s = pptx.addSlide();
  addHeader(s, '02 • Scope & Partners', 'Northern Negros Corridor & Target Commodities');

  const rows = [
    [
      { text: 'Municipality / Port', options: { bold: true, fill: { color: NAVY }, color: WHITE } },
      { text: 'Partnered Fisherfolk Cooperative', options: { bold: true, fill: { color: NAVY }, color: WHITE } },
      { text: 'Designated Processing MSME', options: { bold: true, fill: { color: NAVY }, color: WHITE } },
      { text: 'Primary Focus', options: { bold: true, fill: { color: NAVY }, color: WHITE } },
    ],
    ['E.B. Magalona\n(Tomongtong Port)', 'E.B. Magalona Coastal Fisherfolk Assoc.', 'Negros Blue Crab Exports Inc.', 'Blue Crab Capital (Export Grade A)'],
    ['Silay City\n(Mambulac Fish Port)', 'Silay Bay Crabbers Coop', 'Silay Cold-Chain Seafoods', 'Fresh-Chill Staging & Crabs'],
    ['Victorias City\n(Daan Banwa Port)', 'Victorias Oyster & Marine Producers', 'Victorias Marine Cannery', 'Oyster Depuration & Canning'],
    ['Cadiz City\n(Banquerohan Port)', 'Cadiz Reef Artisanal Coop', 'Cadiz Fresh-Chill Processors', 'Commercial Marine Landing Hub'],
  ];

  s.addTable(rows, {
    x: 0.6,
    y: 1.45,
    w: 12.13,
    colW: [2.4, 3.4, 3.23, 3.1],
    fontSize: 11.5,
    border: { pt: 1, color: BORDER },
    fill: { color: WHITE },
    valign: 'middle',
    rowH: [0.45, 0.72, 0.72, 0.72, 0.72],
  });

  addCard(
    s,
    0.6,
    5.15,
    5.9,
    1.65,
    CRAB,
    'Blue Swimming Crab (Portunus pelagicus — Kasag)',
    'High spoilage risk • Ice Slurry Ratio: 1.5 kg per kg catch • Calibration β = 1.05 (strong lunar & tidal foraging response).'
  );
  addCard(
    s,
    6.83,
    5.15,
    5.9,
    1.65,
    TEAL,
    'Oyster (Crassostrea iredalei — Talaba)',
    'Stationary filter-feeder • Ice Slurry Ratio: 1.0 kg per kg catch • Calibration β = 0.92 (steady bed/raft yield).'
  );

  addFooter(s, 3);
  s.addNotes('Explain the crab and oyster example settings. Milkfish, tilapia, and shrimp profiles are POC-only and their settings are illustrative, not validated.');
}

// ==================== SLIDE 4: DOST FORM 2B MATHEMATICAL MODEL ====================
{
  const s = pptx.addSlide();
  addHeader(s, '03 • Scientific Engine', 'DOST Form No. 2B Forecasting & Cold-Chain Formulas');

  s.addShape(pptx.ShapeType.rect, {
    x: 0.6,
    y: 1.4,
    w: 12.13,
    h: 0.95,
    fill: { color: 'F0FDF4' },
    line: { color: '86EFAC', width: 1.5 },
  });
  s.addText('Ŷ  =  α · (WMA_catch) · β · (Ti · Lp) · γ · (Ws)', {
    x: 0.6,
    y: 1.52,
    w: 12.13,
    h: 0.45,
    fontSize: 22,
    bold: true,
    color: '15803D',
    align: 'center',
    fontFace: 'Consolas',
  });
  s.addText('Lightweight, explainable mathematical forecasting — runs 100% locally with zero cloud AI cost', {
    x: 0.6,
    y: 1.98,
    w: 12.13,
    h: 0.28,
    fontSize: 11,
    color: '166534',
    align: 'center',
    fontFace: 'Calibri',
  });

  const formulaRows = [
    [
      { text: 'Variable', options: { bold: true, fill: { color: NAVY }, color: WHITE } },
      { text: 'Meaning', options: { bold: true, fill: { color: NAVY }, color: WHITE } },
      { text: 'Values & Role', options: { bold: true, fill: { color: NAVY }, color: WHITE } },
    ],
    ['WMA_catch', '7-Day Weighted Moving Average', 'Weights [5%, 5%, 10%, 10%, 20%, 25%, 25%] — 70% weight on last 3 days'],
    ['Ti', 'Tidal Range Index', '0.85 (Neap Tide)  •  1.00 (Moderate)  •  1.22 (Spring Tide)'],
    ['Lp', 'Lunar Phase Coefficient', '1.18 (Full / New Moon peak crab movement)  •  0.95 (Quarter Moon)'],
    ['Ws', 'PAGASA Weather Severity', '1.05 (Calm)  •  0.80 (Moderate Amihan)  •  0.00 (Gale Override → 0 kg)'],
    ['Cold-Chain Sizing', 'Ice Slurry, 50L Boxes & Alerts', 'Ice = Catch × 1.5 (Crab), 1.0 (Oyster/demo examples)  |  Boxes = ceil(kg / 25)  |  Simulated alert ≥ 150 kg'],
    ['POC Demo Profiles', 'Milkfish, Tilapia & Shrimp/Prawn', 'Forecast coefficients and 1.0× ice settings are illustrative placeholders, not validated operational guidance.'],
  ];

  s.addTable(formulaRows, {
    x: 0.6,
    y: 2.55,
    w: 12.13,
    colW: [2.2, 3.2, 6.73],
    fontSize: 11,
    border: { pt: 1, color: BORDER },
    fill: { color: WHITE },
    valign: 'middle',
    rowH: [0.42, 0.56, 0.56, 0.56, 0.56, 0.62, 0.62],
  });

  addFooter(s, 4);
  s.addNotes('Walk through each variable in plain English: recent 3-day momentum, tide strength, lunar cycle, PAGASA weather breaker, and cold-box math.');
}

// ==================== SLIDE 5: FREE LIVE TELEMETRY + BFAR GALE AUTHORITY ====================
{
  const s = pptx.addSlide();
  addHeader(s, '04 • Hybrid Telemetry', 'Free Open-Meteo Tides + Human-in-the-Loop BFAR Warnings');

  addCard(
    s,
    0.6,
    1.45,
    3.85,
    3.3,
    TEAL,
    'Free Open-Meteo Marine API',
    '• Zero API keys, zero cost.\n\n• Pulls 7-day hourly sea-level height & wave height for all 4 Northern Negros ports.\n\n• Automatically classifies Neap, Moderate, and Spring Tides from daily meter range.'
  );

  addCard(
    s,
    4.74,
    1.45,
    3.85,
    3.3,
    OCEAN,
    'Offline Astronomical Moon Math',
    '• Pure mathematical lunar synodic cycle (29.53 days).\n\n• Computes exact Moon Phase and illumination % locally.\n\n• Works 100% offline with zero paid astronomy APIs.'
  );

  addCard(
    s,
    8.88,
    1.45,
    3.85,
    3.3,
    RED,
    'BFAR / MAO Storm Authority',
    '• Only BFAR Regulators can trigger PAGASA Gale Warning (Ws = 0.00).\n\n• Prevents false-positive fishing halts from automated weather glitches.\n\n• Immediately halts MSME & Co-op forecasts to 0 kg and records a simulated alert in the outbox.'
  );

  s.addShape(pptx.ShapeType.rect, {
    x: 0.6,
    y: 5.05,
    w: 12.13,
    h: 1.7,
    fill: { color: 'EFF6FF' },
    line: { color: '93C5FD', width: 1 },
  });
  s.addText('Why This Matters for MSME Processing Plants During a Storm:', {
    x: 0.85,
    y: 5.2,
    w: 11.6,
    h: 0.35,
    fontSize: 13,
    bold: true,
    color: NAVY,
    fontFace: 'Calibri',
  });
  s.addText(
    'When BFAR announces a Gale Warning and incoming supply drops to 0.0 kg, MSME plants immediately pause seawater ice-slurry production (saving electricity & ice), cancel empty refrigerated van dispatches along the coastal highway, and avoid pressuring fisherfolk to sail.',
    {
      x: 0.85,
      y: 5.6,
      w: 11.6,
      h: 0.95,
      fontSize: 11.5,
      color: SLATE,
      fontFace: 'Calibri',
    }
  );

  addFooter(s, 5);
  s.addNotes('Explain why tides & moon phases are automated for free, while PAGASA Gale Warnings require BFAR human-in-the-loop approval.');
}

// ==================== SLIDE 6: RBAC & 3 ROLE MODULES ====================
{
  const s = pptx.addSlide();
  addHeader(s, '05 • Security & Access Control', 'Role-Based Access Control (RBAC) & 9 Seeded Accounts');

  addCard(
    s,
    0.6,
    1.45,
    3.85,
    3.7,
    OCEAN,
    'Cooperative Officer (4 Accounts)',
    '• Scoped strictly to own port (e.g. coop.magalona → E.B. Magalona).\n• Logs catches online/offline + prints QR labels.\n• Views own-port forecast & ice prep.\n• Blocked (403) from MSME & BFAR tools.'
  );

  addCard(
    s,
    4.74,
    1.45,
    3.85,
    3.7,
    CRAB,
    'MSME Plant Operator (4 Accounts)',
    '• Scoped to assigned plant (e.g. msme.negroscrab).\n• Views 7-day forecast & ice readiness.\n• Scans QR & advances custody stages.\n• Blocked (403) from forging catches or altering other plants.'
  );

  addCard(
    s,
    8.88,
    1.45,
    3.85,
    3.7,
    TEAL,
    'BFAR / MAO Regulator (bfar.region6)',
    '• Corridor-wide view across all 4 LGUs.\n• Exclusive authority to toggle PAGASA Gale Warnings & Live Marine mode.\n• Audits spoilage KPIs, SMS outbox & CSV.\n• Read-only on catches & custody.'
  );

  s.addShape(pptx.ShapeType.rect, {
    x: 0.6,
    y: 5.4,
    w: 12.13,
    h: 1.35,
    fill: { color: LIGHT },
    line: { color: BORDER, width: 1 },
  });
  s.addText('Real Backend Enforcement + Fast Demo Switching', {
    x: 0.85,
    y: 5.52,
    w: 11.6,
    h: 0.3,
    fontSize: 12.5,
    bold: true,
    color: NAVY,
    fontFace: 'Calibri',
  });
  s.addText(
    'Uses scrypt password hashing and HMAC-SHA256 signed HTTP-only cookies (401/403 API enforcement) plus a 1-Click "Switch Demo Role" dropdown for smooth live presentations.',
    {
      x: 0.85,
      y: 5.88,
      w: 11.6,
      h: 0.7,
      fontSize: 11.5,
      color: MUTED,
      fontFace: 'Calibri',
    }
  );

  addFooter(s, 6);
  s.addNotes('Point out that every API route checks HTTP-only session cookies and enforces both role permissions and municipality/plant ownership.');
}

// ==================== SLIDE 7: OFFLINE-FIRST PWA & QR TRACEABILITY ====================
{
  const s = pptx.addSlide();
  addHeader(s, '06 • Core Workflows', 'Offline-First Dock Logging & End-to-End QR Traceability');

  addCard(
    s,
    0.6,
    1.45,
    5.9,
    2.45,
    OCEAN,
    '1. Offline-First IndexedDB & PWA Shell',
    '• Works when shoreline mobile signal drops.\n• Queues catches locally per logged-in user and still generates valid scannable QR batch labels.\n• Automatically syncs to SQLite without duplicates when Online mode returns.'
  );

  addCard(
    s,
    6.83,
    1.45,
    5.9,
    2.45,
    GREEN,
    '2. Bilingual English / Hiligaynon Interface',
    '• Instant EN | HIL toggle in the top bar translates forms, table headers, status badges (Naka-dungka → Ginpabugnaw → Ginalulan → Nabaton), and simulated SMS alert records.'
  );

  addCard(
    s,
    0.6,
    4.15,
    5.9,
    2.6,
    CRAB,
    '3. Webcam QR Scanner & Print-Isolated Labels',
    '• Real webcam QR scanning via html5-qrcode (plus instant batch-code search & 1-click fallback).\n• Print button isolates only the official DOST QR ticket for thermal/sticker printing.'
  );

  addCard(
    s,
    6.83,
    4.15,
    5.9,
    2.6,
    RED,
    '4. 4-Stage Custody & >4.0°C Thermal Breach Alerts',
    '• Tracks LANDED → PRE_CHILLED → IN_TRANSIT → RECEIVED.\n• If a chilled batch exceeds 4.0°C, AquaTrace flags a red BREACH >4°C alert and logs a simulated SPOILAGE RISK alert.'
  );

  addFooter(s, 7);
  s.addNotes('Walk through the end-to-end journey of a single crate from offline dock logging to QR scanning and thermal breach detection.');
}

// ==================== SLIDE 8: TECH STACK ====================
{
  const s = pptx.addSlide();
  addHeader(s, '07 • Architecture & Tools', '100% Free, Self-Contained Full-Stack Architecture');

  const stackRows = [
    [
      { text: 'Layer', options: { bold: true, fill: { color: NAVY }, color: WHITE } },
      { text: 'Technologies Used', options: { bold: true, fill: { color: NAVY }, color: WHITE } },
      { text: 'Purpose in AquaTrace', options: { bold: true, fill: { color: NAVY }, color: WHITE } },
    ],
    ['Full-Stack Framework', 'Next.js 14.2 (App Router), React 18, TypeScript 5.6', 'Unified UI + REST API route handlers with strict compile-time safety'],
    ['Styling & Charts', 'Tailwind CSS 3.4, Lucide React, Recharts 2.13', 'Responsive coastal UI, 7-day forecast curves & 14-day spoilage charts'],
    ['Database & ORM', 'SQLite (dev.db) + Prisma ORM 5.22', 'Zero-server relational database pre-seeded with 38 days of Negros data'],
    ['Offline & PWA', 'Browser IndexedDB (idb 8.0) + Service Worker', 'Local catch queue at dead-zone ports + offline app-shell caching'],
    ['QR Traceability', 'qrcode.react 4.0 + html5-qrcode', 'Digital batch passport generation and live webcam QR scanning'],
    ['Auth & Telemetry', 'Node crypto (scrypt + HMAC) + Open-Meteo Marine', 'Free RBAC session security + free live 7-day tidal & lunar telemetry'],
  ];

  s.addTable(stackRows, {
    x: 0.6,
    y: 1.45,
    w: 12.13,
    colW: [2.3, 4.3, 5.53],
    fontSize: 11,
    border: { pt: 1, color: BORDER },
    fill: { color: WHITE },
    valign: 'middle',
    rowH: [0.42, 0.68, 0.68, 0.68, 0.68, 0.68, 0.68],
  });

  addFooter(s, 8);
  s.addNotes('Emphasize that every tool is free and self-contained—zero external cloud fees or paid API keys.');
}

// ==================== SLIDE 9: VERIFICATION & IMPACT METRICS ====================
{
  const s = pptx.addSlide();
  addHeader(s, '08 • Evaluation & Results', 'Receipt Assessment Reporting & Automated Verification');

  // 4 Big KPI Tiles
  const kpis = [
    { label: 'Plant Receipt Loss Rate', val: 'Measured at intake', sub: 'Reported spoiled kg ÷ assessed landed kg', color: GREEN },
    { label: 'Historical Baseline', val: 'Not configured', sub: 'No verified source available', color: RED },
    { label: 'TypeScript & Build', val: '0 Errors', sub: '17 Next.js routes compiled cleanly', color: OCEAN },
    { label: 'RBAC + E2E Test Suite', val: '100% Pass', sub: '5/5 multi-role test groups passed', color: TEAL },
  ];

  kpis.forEach((k, idx) => {
    const x = 0.6 + idx * 3.1;
    s.addShape(pptx.ShapeType.rect, { x, y: 1.45, w: 2.85, h: 1.7, fill: { color: LIGHT }, line: { color: BORDER, width: 1 } });
    s.addShape(pptx.ShapeType.rect, { x, y: 1.45, w: 2.85, h: 0.08, fill: { color: k.color } });
    s.addText(k.label, { x: x + 0.15, y: 1.62, w: 2.55, h: 0.3, fontSize: 10.5, bold: true, color: MUTED, fontFace: 'Calibri' });
    s.addText(k.val, { x: x + 0.15, y: 1.98, w: 2.55, h: 0.55, fontSize: 28, bold: true, color: k.color, fontFace: 'Calibri' });
    s.addText(k.sub, { x: x + 0.15, y: 2.6, w: 2.55, h: 0.4, fontSize: 10, color: SLATE, fontFace: 'Calibri' });
  });

  addCard(
    s,
    0.6,
    3.45,
    12.13,
    3.25,
    NAVY,
    'Verified End-to-End Test Coverage (tests/e2e-api-test.js)',
    [
      { text: '1. Unauthenticated Blocking (401): Protected endpoints reject requests without a signed session cookie.\n', options: { breakLine: true } },
      { text: '2. Cooperative Isolation (403): E.B. Magalona officer logs & views own-port forecasts, blocked from Cadiz/MSME/BFAR.\n', options: { breakLine: true } },
      { text: '3. MSME Cross-Plant Guard (403): Cadiz MSME blocked from modifying Negros Blue Crab batches; >4°C thermal breach creates a simulated outbox alert.\n', options: { breakLine: true } },
      { text: '4. BFAR Authority & Live Open-Meteo: Gale Warning immediately drops MSME & Co-op forecasts to 0.0 kg; Live Marine mode verified.\n', options: { breakLine: true } },
      { text: '5. Dynamic Date & PWA Assets: Today-anchored forward 7-day schedules, manifest.json, sw.js, and icons all return HTTP 200.', options: { breakLine: true } },
    ]
  );

  addFooter(s, 9);
  s.addNotes('Show the receipt measurement method and explain that unassessed historical batches are excluded. Do not claim a baseline reduction or preserved commercial volume.');
}

// ==================== SLIDE 10: HONEST SCOPE & SUMMARY ====================
{
  const s = pptx.addSlide();
  addHeader(s, '09 • Conclusion', 'Honest POC Scope Boundaries & Future Roadmap');

  addCard(
    s,
    0.6,
    1.45,
    5.9,
    4.9,
    CRAB,
    'Honest POC Scope (Single-Subject Boundaries)',
    [
      { text: '• Simulated SMS Outbox: Transactional English & Hiligaynon alerts are persisted and searchable in SQLite rather than billed to a paid telecom SMS gateway.\n\n', options: { breakLine: true } },
      { text: '• Manual Temperature Input: Cold-chain °C readings are recorded by QA officers at checkpoints rather than streamed from paid Bluetooth IoT sensors.\n\n', options: { breakLine: true } },
      { text: '• Local Deployment: Runs self-contained on localhost with SQLite & IndexedDB at ₱0 hosting cost.', options: { breakLine: true } },
    ]
  );

  addCard(
    s,
    6.83,
    1.45,
    5.9,
    4.9,
    GREEN,
    'Future Production Scaling (DOST Phase 2)',
    [
      { text: '• Hardware & Telecom Integration: Connect Semaphore/Twilio SMS gateway and low-cost ESP32 temperature probes inside 50L insulated boxes.\n\n', options: { breakLine: true } },
      { text: '• NAMRIA Harbor Calibration: Import annual Philippine Tide & Current Tables for sub-meter port precision.\n\n', options: { breakLine: true } },
      { text: '• Multi-Commodity Readiness: Validate and calibrate the Milkfish, Tilapia, and Shrimp demo profiles with domain experts before operational use.', options: { breakLine: true } },
    ]
  );

  addFooter(s, 10);
  s.addNotes('Close confidently by acknowledging honest single-subject POC boundaries and how the modular design scales to real DOST deployment.');
}

const outPath = path.join(__dirname, '..', 'AQUATRACE_DOST_POC_PRESENTATION.pptx');
pptx.writeFile({ fileName: outPath }).then(() => {
  console.log('✅ Generated PowerPoint:', outPath);
});
