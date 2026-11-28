const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');

const outputPath = path.join(__dirname, '..', 'AQUATRACE_POC_PRESENTATION_GUIDE.pdf');

const doc = new PDFDocument({
  size: 'LETTER',
  margins: { top: 42, bottom: 42, left: 46, right: 46 },
  bufferPages: true,
});

const stream = fs.createWriteStream(outputPath);
doc.pipe(stream);

const NAVY = '#082f49';
const BLUE = '#0284c7';
const DARK = '#1e293b';
const MUTED = '#475569';
const BORDER = '#cbd5e1';
const LIGHT = '#f8fafc';
const GREEN = '#047857';
const ORANGE = '#c2410c';

function heading(text, y) {
  doc.save();
  doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(12).text(text, 46, y);
  doc.strokeColor(BLUE).lineWidth(1.5).moveTo(46, y + 16).lineTo(566, y + 16).stroke();
  doc.restore();
  return y + 24;
}

function drawStepCard(y, badge, title, whatToShow, whatToSay, accentColor = BLUE) {
  const boxHeight = 82;
  doc.save();
  doc.rect(46, y, 520, boxHeight).fillAndStroke('#ffffff', BORDER);
  doc.rect(46, y, 5, boxHeight).fill(accentColor);

  // Badge + Title
  doc.fillColor(accentColor).font('Helvetica-Bold').fontSize(8.5).text(badge.toUpperCase(), 60, y + 8);
  doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(10).text(title, 60, y + 19);

  // Columns: What to Show vs What to Say
  doc.fillColor(DARK).font('Helvetica-Bold').fontSize(8).text('What to click & point at:', 60, y + 36);
  doc.fillColor(MUTED).font('Helvetica').fontSize(8).text(whatToShow, 60, y + 47, { width: 245, lineGap: 1.5 });

  doc.fillColor(DARK).font('Helvetica-Bold').fontSize(8).text('What to say to the panel:', 318, y + 36);
  doc.fillColor(MUTED).font('Helvetica-Oblique').fontSize(8).text(whatToSay, 318, y + 47, { width: 238, lineGap: 1.5 });

  doc.restore();
  return y + boxHeight + 10;
}

// ================= PAGE 1 =================
doc.rect(46, 40, 520, 22).fill('#e0f2fe');
doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(8.5)
  .text('AQUATRACE POC PRESENTATION & LIVE DEMO SCRIPT  •  PLAIN ENGLISH SPEAKER GUIDE', 54, 47);

doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(18)
  .text('How to Present AquaTrace Live (5–7 Minutes)', 46, 72);
doc.fillColor(MUTED).font('Helvetica').fontSize(9.5)
  .text('Prepared for Rieny P. Hulleza  •  CHMSU Talisay Campus  •  DOST-Aligned Marine Cold-Chain Project', 46, 95);

// Before You Start box
doc.rect(46, 114, 520, 62).fillAndStroke(LIGHT, BORDER);
doc.fillColor(GREEN).font('Helvetica-Bold').fontSize(9).text('BEFORE YOU START (2-MINUTE CHECKLIST)', 56, 122);
doc.fillColor(DARK).font('Helvetica').fontSize(8.5);
doc.text('1. Open your browser and go to http://localhost:3000 before your turn.', 56, 136);
doc.text('2. Make sure the top bar is set to Cooperative, English, Online, and Normal Amihan weather.', 56, 149);
doc.text('3. Opening line: "Fisherfolk in Northern Negros lose up to 32% of crabs and oysters before processing due to uncoordinated ice preparation and weak coastal signal. AquaTrace solves this with offline catch logging, harvest forecasting, and QR tracking."', 56, 162, { width: 500 });

let y = heading('Part 1: Cooperative Screen (Fisherfolk & Landing Dock Officer)', 194);

y = drawStepCard(
  y,
  'Show 1 • Top Navigation Bar',
  'Bilingual Switch (English & Hiligaynon)',
  'Point to the top-right language switch button. Click it once to turn the screen into Hiligaynon, then switch back to English (or keep Hiligaynon).',
  '"Local dock officers and fisherfolk can use the system in natural Hiligaynon so there is zero language barrier at the port."',
  BLUE
);

y = drawStepCard(
  y,
  'Show 2 • Catch Logging Form & Ice Preview',
  'Log a Crab Catch & Generate QR Label',
  'Pick Blue Swimming Crab, type 60 kg, choose E.B. Magalona, and select Grade A. Point at the blue box showing 90.0 kg ice slurry and 3 cold boxes. Click Submit to open the QR Ticket, then close it.',
  '"As soon as the catch is weighed, the system tells the dock exactly how much ice slurry and how many 50-liter cold boxes are needed, and prints a traceable QR label."',
  ORANGE
);

y = drawStepCard(
  y,
  'Show 3 • Top-Right Online / Offline Toggle',
  'Zero-Internet Dock Logging & Auto-Sync',
  'Click Online to switch into Offline mode. Log an Oyster catch (75 kg, Cadiz City) and show the Pending Sync badge. Click Offline to return Online and point at the green auto-sync banner.',
  '"Coastal docks often lose cell signal. AquaTrace saves catches safely on the device with a QR ticket, then automatically uploads everything the moment signal returns."',
  GREEN
);

y = heading('Part 2: MSME Plant Screen (Seafood Processing Facilities)', y + 6);

y = drawStepCard(
  y,
  'Show 4 • Top Role Bar → MSME Plant',
  '7-Day Harvest Forecast Chart & Ice Readiness',
  'Click MSME Plant in the top bar. Point to the 3 top cards (Projected Catch, Ice Slurry Needed, Cold Boxes). Toggle the chart between 7-Day Forward Outlook and Actual vs. Predicted, and switch Crab vs. Oyster.',
  '"Processing plants no longer guess tomorrow\'s supply. Using 7-day catch trends, tides, moon phase, and weather, they can prepare ice and refrigerated vans 4 to 8 hours early."',
  BLUE
);

// ================= PAGE 2 =================
doc.addPage();
let y2 = 44;

y2 = drawStepCard(
  y2,
  'Show 5 • Weather & Tide Simulator Panel',
  'Peak Tide Surge & Storm Safety Override',
  'Click Spring Tide + Full Moon Peak and point at the rising harvest forecast and the orange high-volume dispatch alert. Next, click PAGASA Gale / Storm Override and show the red warning banner and 0 kg yield. Switch back to Normal Amihan.',
  '"During full-moon spring tides, the system warns plants early of big deliveries. During a PAGASA storm warning, it immediately halts forecasts to zero and sends safety text alerts to all boats."',
  ORANGE
);

y2 = drawStepCard(
  y2,
  'Show 6 • QR Scanner & Chain-of-Custody Card',
  'Live Tracking & Spoilage Temperature Alert',
  'Point at Camera QR (or click any recent batch card). Advance a Landed batch to Pre-Chilled at 2.1°C. Then enter 6.4°C to trigger the red BREACH >4°C tag and automatic spoilage warning alert.',
  '"Plants can scan any crate using a webcam or click-to-inspect to verify every handoff from boat to factory. If a crate warms above 4°C, the system immediately alerts staff to add ice."',
  BLUE
);

y2 = heading('Part 3: BFAR & MAO Screen (Government & Provincial Analytics)', y2 + 6);

y2 = drawStepCard(
  y2,
  'Show 7 • Spoilage Cards & 14-Day Chart',
  '32% Baseline Spoilage vs. AquaTrace Savings',
  'Click BFAR & MAO in the top bar. Point to the top 4 summary cards showing spoilage dropping from 32% down to under 5%, total kilos saved, and Peso value preserved, plus the 14-day comparison bar chart.',
  '"This proves the economic impact for DOST and BFAR: cutting post-harvest spoilage from 32% down to under 5% saves thousands of kilos of crabs and oysters—worth over a million pesos."',
  GREEN
);

y2 = drawStepCard(
  y2,
  'Show 8 • Town Table, SMS Outbox & CSV Button',
  'Corridor Catch Share & Official Reports',
  'Scroll down to the 4-town table (E.B. Magalona, Silay, Victorias, Cadiz). Use the search/language dropdown on the SMS Alert Outbox to show English and Hiligaynon alerts, then point to Export Registry CSV.',
  '"Municipal officers can monitor catch volume per town, audit every automated text alert sent to fisherfolk and plants, and download an instant spreadsheet report."',
  BLUE
);

y2 = heading('Quick Answers for Panel Questions (Plain English)', y2 + 8);

const qas = [
  {
    q: 'Q: Why does this work offline without expensive cloud servers?',
    a: 'When a dock has no signal, the browser temporarily stores the catch right on the phone or tablet. Once internet returns, it sends everything automatically to the main local database with zero lost records.'
  },
  {
    q: 'Q: How does the system predict how many crabs or oysters will arrive tomorrow?',
    a: 'It takes the past 7 days of catches (giving extra weight to the most recent 3 days) and adjusts for the tide height, moon phase, and PAGASA coastal weather—using the exact DOST Form 2B formula.'
  },
  {
    q: 'Q: What if the dock tablet has no webcam for scanning QR codes?',
    a: 'The webcam scanner works automatically on secure local computers and phones, but operators can also type the batch code or click any batch straight from the list in one tap.'
  },
  {
    q: 'Q: Is this a real working system or just sample mockups?',
    a: 'Every button, chart, QR label, offline sync, and text alert log is 100% live and saved in a real database pre-loaded with 30 days of Negros Occidental catch data and a 7-day tide schedule.'
  },
];

qas.forEach((item, idx) => {
  const h = 44;
  const fill = idx % 2 === 0 ? LIGHT : '#ffffff';
  doc.rect(46, y2, 520, h).fillAndStroke(fill, BORDER);
  doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(8.5).text(item.q, 56, y2 + 7, { width: 500 });
  doc.fillColor(MUTED).font('Helvetica').fontSize(8).text(item.a, 56, y2 + 19, { width: 500, lineGap: 1.5 });
  y2 += h + 6;
});

// Page footers
const total = doc.bufferedPageRange().count;
for (let i = 0; i < total; i++) {
  doc.switchToPage(i);
  doc.save();
  doc.strokeColor(BORDER).lineWidth(0.5).moveTo(46, 748).lineTo(566, 748).stroke();
  doc.fillColor(MUTED).font('Helvetica').fontSize(7.5);
  doc.text('AquaTrace Live POC Presentation Guide  •  Northern Negros Coastal Corridor', 46, 755);
  doc.text(`Page ${i + 1} of ${total}`, 500, 755, { align: 'right', width: 66 });
  doc.restore();
}

doc.end();

stream.on('finish', () => {
  console.log('Generated:', outputPath);
});
