'use client';

import React from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { CatchBatchItem } from '@/lib/types';
import { Language, translations } from '@/lib/i18n';
import { getCommodity } from '@/lib/commodities';
import {
  Printer,
  X,
  ShieldCheck,
  Thermometer,
  Anchor,
  Scale,
  Award,
  CheckCircle2,
  Box,
  Snowflake,
} from 'lucide-react';

interface QrTicketModalProps {
  batch: CatchBatchItem | null;
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
}

export const QrTicketModal: React.FC<QrTicketModalProps> = ({
  batch,
  isOpen,
  onClose,
  lang,
}) => {
  if (!isOpen || !batch) return null;
  const t = translations[lang];
  const commodity = getCommodity(batch.species);

  const qrPayload = JSON.stringify({
    system: 'AquaTrace-DOST',
    batchCode: batch.batchCode,
    species: batch.species,
    demoOnly: commodity.demoOnly,
    weightKg: batch.weightKg,
    grade: batch.grade,
    dockMunicipality: batch.dockMunicipality,
    boatId: batch.boatId,
    iceSlurryKg: batch.iceSlurryKg,
    coldBoxes: batch.coldBoxes,
    loggedAt: batch.loggedAt,
    verifier: 'CHMSU-DOST-PCAARRD-SECURE-STAMP',
  });

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-in fade-in duration-200 print-only-modal-backdrop">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200 print-only-ticket">
        {/* Header */}
        <div className="bg-gradient-to-r from-ocean-700 via-sky-700 to-ocean-800 text-white p-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-sky-300" />
            </div>
            <div>
              <h3 className="font-bold text-sm tracking-wide leading-tight">
                {t.batchTicketTitle}
              </h3>
              <p className="text-[11px] text-sky-200 leading-tight">
                DOST-PCAARRD / PCIEERD • Northern Negros Corridor
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-sky-200 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          <div className="flex flex-col sm:flex-row items-center gap-6 pb-6 border-b border-dashed border-slate-300">
            {/* Scannable QR Code */}
            <div className="flex flex-col items-center bg-slate-50 p-4 rounded-xl border border-slate-200 shadow-inner">
              <QRCodeSVG
                value={qrPayload}
                size={148}
                level="M"
                includeMargin={false}
                className="rounded-lg shadow-sm"
              />
              <span className="text-[10px] font-mono text-slate-700 mt-2 font-bold tracking-wider">
                {batch.batchCode}
              </span>
            </div>

            {/* Commodity & Weight */}
            <div className="flex-1 space-y-2 text-left w-full">
              <div>
                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
                  {lang === 'en' ? 'Commodity' : 'Klase'}
                </span>
                <p className="text-base font-extrabold text-slate-800 flex items-center gap-1.5">
                  <span>{commodity.icon} {commodity.name}</span>
                  <span className="text-xs font-semibold text-ocean-700 bg-ocean-50 px-2 py-0.5 rounded-full border border-ocean-200">
                    {commodity.localName}
                  </span>
                </p>
                <p className="text-xs italic text-slate-500 font-serif">
                  {commodity.scientificName}
                </p>
                {commodity.demoOnly && (
                  <p className="mt-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-900">
                    POC DEMO — handling and forecast settings are illustrative, not validated for operational use.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <div className="bg-sky-50/70 p-2 rounded-lg border border-sky-100">
                  <span className="text-[10px] font-bold text-sky-800 uppercase flex items-center gap-1">
                    <Scale className="w-3 h-3" /> {lang === 'en' ? 'Net Weight' : 'Kabug-aton'}
                  </span>
                  <p className="text-lg font-black text-sky-950">
                    {batch.weightKg.toFixed(1)} <span className="text-xs font-normal">kg</span>
                  </p>
                </div>

                <div className="bg-amber-50/70 p-2 rounded-lg border border-amber-100">
                  <span className="text-[10px] font-bold text-amber-800 uppercase flex items-center gap-1">
                    <Award className="w-3 h-3" /> {lang === 'en' ? 'Grade' : 'Grado'}
                  </span>
                  <p className="text-xs font-bold text-amber-950 truncate">
                    {batch.grade === 'GRADE_A' ? 'Grade A (Export)' : 'Grade B (Local)'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Metadata Grid */}
          <div className="grid grid-cols-2 gap-3 py-4 text-xs">
            <div>
              <span className="text-slate-400 font-medium block text-[11px]">
                {lang === 'en' ? 'Dock Municipality' : 'Dungkaan'}
              </span>
              <p className="font-semibold text-slate-800 flex items-center gap-1">
                <Anchor className="w-3.5 h-3.5 text-slate-500" />
                <span>{batch.dockMunicipality}</span>
              </p>
              <span className="text-[10px] text-slate-500">{batch.cooperative?.name || 'Coastal Coop'}</span>
            </div>

            <div>
              <span className="text-slate-400 font-medium block text-[11px]">
                {lang === 'en' ? 'Fishing Vessel' : 'Bangka'}
              </span>
              <p className="font-semibold text-slate-800 truncate">
                {batch.boatId}
              </p>
              <span className="text-[10px] text-slate-500">Target MSME: {batch.msme?.name || 'Local MSME'}</span>
            </div>

            <div>
              <span className="text-slate-400 font-medium block text-[11px]">
                {lang === 'en' ? 'Ice Slurry Requirement' : 'Kinahanglan nga Yelo'}
              </span>
              <p className="font-semibold text-sky-800 flex items-center gap-1">
                <Snowflake className="w-3.5 h-3.5 text-sky-600" />
                <span>{batch.iceSlurryKg} kg slurry</span>
              </p>
            </div>

            <div>
              <span className="text-slate-400 font-medium block text-[11px]">
                {lang === 'en' ? 'Cold Boxes (50L)' : '50L Cold Box'}
              </span>
              <p className="font-semibold text-amber-800 flex items-center gap-1">
                <Box className="w-3.5 h-3.5 text-amber-600" />
                <span>{batch.coldBoxes} units needed</span>
              </p>
            </div>
          </div>

          {/* Instructions */}
          <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200 text-[11px] text-slate-600">
            {t.scanInstruction}
          </div>
        </div>

        {/* Modal Actions */}
        <div className="bg-slate-100 px-6 py-3.5 flex items-center justify-between border-t border-slate-200 no-print">
          <button
            onClick={handlePrint}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 transition-colors shadow-sm"
          >
            <Printer className="w-4 h-4 text-slate-600" />
            <span>{t.printTicket}</span>
          </button>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-ocean-600 text-white text-xs font-bold hover:bg-ocean-700 transition-colors shadow-sm"
          >
            {t.closeTicket}
          </button>
        </div>
      </div>
    </div>
  );
};
