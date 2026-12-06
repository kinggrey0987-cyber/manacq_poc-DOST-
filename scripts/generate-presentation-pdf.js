const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');

const outputPath = path.join(__dirname, '..', 'AQUATRACE_POC_PRESENTATION_GUIDE.pdf');

const doc = new PDFDocument({
  size: 'LETTER',
  margins: { top: 40, bottom: 40, left: 46, right: 46 },
  bufferPages: true,
});

const stream = fs.createWriteStream(outputPath);
doc.pipe(stream);

const NAVY = '#082f49';
const BLUE = '#0284c7';
const TEAL = '#0f766e';
const DARK = '#1e293b';
const MUTED = '#475569';
const BORDER = '#cbd5e1';
const LIGHT = '#f8fafc';
const GREEN = '#047857';
const ORANGE = '#c2410c';

function heading(text, y) {
  doc.save();
  doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(11.5).text(text, 46, y);
  doc.strokeColor(BLUE).lineWidth(1.5).moveTo(46, y + 15).lineTo(566, y + 15).stroke();
  doc.restore();
  return y + 23;
}

function drawStepCard(y, badge, title, whatToShow, whatToSay, accentColor = BLUE) {
  const boxHeight = 82;
  doc.save();
  doc.rect(46, y, 520, boxHeight).fillAndStroke('#ffffff', BORDER);
  doc.rect(46, y, 5, boxHeight).fill(accentColor);

  doc.fillColor(accentColor).font('Helvetica-Bold').fontSize(8).text(badge.toUpperCase(), 60, y + 7);
  doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(10).text(title, 60, y + 18);

  doc.fillColor(DARK).font('Helvetica-Bold').fontSize(8).text('What to click & point at:', 60, y + 34);
  doc.fillColor(MUTED).font('Helvetica').fontSize(7.9).text(whatToShow, 60, y + 45, { width: 245, lineGap: 1.4 });

  doc.fillColor(DARK).font('Helvetica-Bold').fontSize(8).text('What to say to the panel:', 318, y + 34);
  doc.fillColor(MUTED).font('Helvetica-Oblique').fontSize(7.9).text(whatToSay, 318, y + 45, { width: 238, lineGap: 1.4 });

  doc.restore();
  return y + boxHeight + 9;
}

// ================= PAGE 1 =================
doc.rect(46, 38, 520, 22).fill('#e0f2fe');
doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(8.5)
  .text('AQUATRACE PRESENTATION & LIVE DEMO SCRIPT  •  PLAIN ENGLISH SPEAKER GUIDE', 54, 45);

doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(17.5)
  .text('How to Present AquaTrace Live (5–7 Minutes)', 46, 68);
doc.fillColor(MUTED).font('Helvetica').fontSize(9)
  .text('Prepared for Rieny P. Hulleza  •  CHMSU Talisay Campus  •  DOST-Aligned Marine Cold-Chain Project', 46, 90);

// Before You Start box
doc.rect(46, 108, 520, 68).fillAndStroke(LIGHT, BORDER);
doc.fillColor(GREEN).font('Helvetica-Bold').fontSize(8.5).text('BEFORE YOU START (2-MINUTE CHECKLIST)', 56, 115);
doc.fillColor(DARK).font('Helvetica').fontSize(8.2);
doc.text('1. Open http://localhost:3000 in your browser (starts on the Sign-In screen with 1-click demo accounts).', 56, 128);
doc.text('2. Make sure the top bar is set to English and Online once signed in.', 56, 140);
doc.text('3. Opening line: "AquaTrace supports catch forecasting and custody traceability. Plant-reported spoilage is recorded at receipt; loss rates are shown only for batches with an assessment, and no unsupported baseline is assumed."', 56, 152, { width: 500 });

let y = heading('Part 1: Sign-In & Cooperative Screen (E.B. Magalona Dock Officer)', 190);

y = drawStepCard(
  y,
  'Show 1 • Sign-In Screen → Click Ramil Alingasa (coop.magalona)',
  'Role-Based Security & Bilingual Switch',
  'Click the E.B. Magalona Cooperative card to sign in. Point out that MSME and Government tabs are locked out. Click the top-right Hiligaynon button once to show the whole screen in Hiligaynon, then switch back.',
  '"Each user only sees their own port and tools. Local dock officers can also switch the entire screen into natural Hiligaynon so there is zero language barrier."',
  BLUE
);

y = drawStepCard(
  y,
  'Show 2 • Right Forecast Card + Catch Form',
  'Own-Port Ice Prep & QR Batch Label',
  'Point at the E.B. Magalona Dock Forecast card showing how much ice to pre-chill before dawn. Log a 60 kg Blue Swimming Crab catch (Grade A), show the live 90.0 kg slurry preview, and submit to pop up the printable QR Batch Label.',
  '"Before boats arrive, the port knows how much ice slurry to prepare. Once weighed, the system creates a scannable QR ticket for every batch."',
  ORANGE
);

y = drawStepCard(
  y,
  'Show 3 • Top-Right Online / Offline Toggle',
  'Zero-Internet Dock Logging & Automatic Sync',
  'Click Online to enter Offline mode. Log a 75 kg Milkfish catch and show that it remains available for catch logging and custody. Explain that forecasts are currently limited to crab and oyster profiles. Show the Pending Sync badge and QR label, then reconnect and point out the auto-sync confirmation.',
  '"Coastal ports lose cell signal often. AquaTrace stores catches safely on the device with a valid QR code, then uploads everything automatically once signal returns."',
  GREEN
);

y = heading('Part 2: Processing Plant Screen (Switch Demo Role → msme.negroscrab)', y + 4);

y = drawStepCard(
  y,
  'Show 4 • Top Bar Switch Demo Role → Engr. Roberto Gaston',
  '7-Day Harvest Forecast & Read-Only Advisory',
  'Click Switch Demo Role in the top bar and pick Negros Blue Crab Exports. Point to the top 3 cards (Projected Catch, Ice Slurry, Cold Boxes), toggle 7-Day Forward Outlook vs Actual vs Predicted, and note the BFAR Advisory badge.',
  '"Processing plants see a 7-day forecast for their assigned port so they can schedule ice, vans, and shifts early—and automatically follow government coastal advisories."',
  BLUE
);

// ================= PAGE 2 =================
doc.addPage();
let y2 = 42;

y2 = drawStepCard(
  y2,
  'Show 5 • QR Scanner & Cold-Chain Custody Card',
  'Live Tracking & High-Temperature Spoilage Alert',
  'Point at Camera QR (or click any recent batch card). Advance a Landed batch to Pre-Chilled at 2.1°C. Next, enter 6.4°C to trigger the red BREACH >4°C tag and automatic spoilage warning alert.',
  '"Plants can scan any crate with a webcam or one tap to verify every handoff. If a crate warms above 4°C, the system immediately flags a thermal breach and alerts staff to add ice."',
  ORANGE
);

y2 = heading('Part 3: Government Screen (Switch Demo Role → bfar.region6)', y2 + 4);

y2 = drawStepCard(
  y2,
  'Show 6 • Top Bar Switch Demo Role → Dir. Remia Aparri (BFAR)',
  'Live Open-Meteo Tides + PAGASA Storm Authority',
  'Click Live Open-Meteo Tides + Moon to pull real free sea-level tide and moon data. Next, click PAGASA Gale / Storm Override to trigger the red safety banner and 0 kg forecast halt (switch briefly to MSME to show it reacted!). Return to Normal Amihan.',
  '"Only BFAR regulators can broadcast official storm warnings. When they trigger a gale warning, all forecasts immediately drop to zero so plants halt ice prep and boats stay safe ashore."',
  TEAL
);

y2 = drawStepCard(
  y2,
  'Show 7 • Receipt Assessment Dashboard & 14-Day Chart',
  'Plant-Reported Spoiled / Rejected Weight',
  'Scroll to the receipt assessment cards and trend. Explain that the loss rate is reported spoiled/rejected kilograms divided by landed kilograms from assessed batches. Older unassessed batches are excluded; no baseline or savings estimate is shown.',
  '"These are plant-reported intake measurements, not independently verified outcomes. A baseline comparison can be added only after a reliable source and comparable measurements are available."',
  GREEN
);

y2 = drawStepCard(
  y2,
  'Show 8 • 4-Town Table, SMS Outbox & CSV Export',
  'Corridor Catch Share & Official Reports',
  'Show the 4-town table (E.B. Magalona, Silay, Victorias, Cadiz), filter the Searchable Text Alert (SMS) Outbox by English or Hiligaynon, and point to the Export Registry CSV button.',
  '"Government analysts can compare production across all four towns, audit every automated text alert sent to boats and plants, and download an instant spreadsheet report."',
  BLUE
);

y2 = heading('Quick Answers for Panel Questions (Plain English)', y2 + 6);

const qas = [
  {
    q: 'Q: Why does this work offline and cost zero pesos to run?',
    a: 'All data is stored in a free local database on the computer, offline catches are held safely in browser memory, moon phases are computed mathematically, and live tide heights use the free Open-Meteo Marine service.'
  },
  {
    q: 'Q: Why can\'t a fisherfolk or factory turn off a Storm Warning?',
    a: 'Role-Based Access Control separates duties: cooperatives log catches at their own port, plants update cold-chain stages only for their batches, and only BFAR regulators control official storm halts.'
  },
  {
    q: 'Q: How does the system predict catches for the next 7 days?',
    a: 'It combines the last 7 days of catches (giving extra weight to the latest 3 days) with tide strength, moon phase, and coastal weather—then converts expected kilos into exact ice slurry and 50L cold boxes.'
  },
  {
    q: 'Q: What are the honest limitations since this is a single-subject project?',
    a: 'Text alerts are logged in an in-app outbox instead of paid telecom SMS credits, and crate temperatures are keyed in during dock/plant checks rather than streamed from paid Bluetooth fridge sensors.'
  },
];

qas.forEach((item, idx) => {
  const h = 44;
  const fill = idx % 2 === 0 ? LIGHT : '#ffffff';
  doc.rect(46, y2, 520, h).fillAndStroke(fill, BORDER);
  doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(8.4).text(item.q, 56, y2 + 7, { width: 500 });
  doc.fillColor(MUTED).font('Helvetica').fontSize(7.9).text(item.a, 56, y2 + 19, { width: 500, lineGap: 1.4 });
  y2 += h + 6;
});

const total = doc.bufferedPageRange().count;
for (let i = 0; i < total; i++) {
  doc.switchToPage(i);
  doc.save();
  doc.strokeColor(BORDER).lineWidth(0.5).moveTo(46, 748).lineTo(566, 748).stroke();
  doc.fillColor(MUTED).font('Helvetica').fontSize(7.5);
  doc.text('AquaTrace Live POC Presentation Guide (RBAC + Free Marine Telemetry)  •  Northern Negros Corridor', 46, 755);
  doc.text(`Page ${i + 1} of ${total}`, 500, 755, { align: 'right', width: 66 });
  doc.restore();
}

doc.end();

stream.on('finish', () => {
  console.log('Generated:', outputPath);
});
