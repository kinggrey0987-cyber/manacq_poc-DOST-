'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { AlertCircle, Camera, Scan } from 'lucide-react';

interface QrScannerProps {
  onScanSuccess: (batchCode: string) => void;
  onClose?: () => void;
}

export const QrScanner: React.FC<QrScannerProps> = ({ onScanSuccess, onClose }) => {
  const containerId = 'aquatrace-qr-reader';
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>('Initializing camera stream...');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    const html5QrCode = new Html5Qrcode(containerId);
    scannerRef.current = html5QrCode;

    const handleDecoded = (decodedText: string) => {
      if (!isMounted) return;
      let extractedCode = decodedText.trim();
      try {
        const parsed = JSON.parse(decodedText);
        if (parsed && parsed.batchCode) {
          extractedCode = String(parsed.batchCode);
        }
      } catch {
        // Raw string batch code
      }

      onScanSuccess(extractedCode);
      if (html5QrCode.isScanning) {
        html5QrCode.stop().catch(() => undefined);
      }
      if (onClose) onClose();
    };

    const startScanner = async () => {
      try {
        const cameras = await Html5Qrcode.getCameras();
        if (!cameras || cameras.length === 0) {
          if (isMounted) {
            setErrorMsg(
              'No webcam detected on this device. Use the batch code search box or quick-pick cards below.'
            );
          }
          return;
        }

        // Prefer rear camera on mobile devices, fallback to first camera on laptop
        const preferredCamera =
          cameras.find((c) => /back|rear|environment/i.test(c.label)) || cameras[0];

        await html5QrCode.start(
          preferredCamera.id,
          { fps: 10, qrbox: { width: 200, height: 200 } },
          handleDecoded,
          () => {
            // Ignore per-frame decode misses
          }
        );

        if (isMounted) {
          setStatusMessage(`Camera active (${preferredCamera.label || 'Webcam'}) — Aim at AquaTrace QR label`);
        }
      } catch (err: any) {
        if (isMounted) {
          const msg = err?.message || String(err);
          if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('notallowed')) {
            setErrorMsg('Camera permission denied. Allow camera access or use batch code search below.');
          } else {
            setErrorMsg(`Webcam unavailable (${msg}). Use one-click batch selection or search below.`);
          }
        }
      }
    };

    startScanner();

    return () => {
      isMounted = false;
      if (scannerRef.current && scannerRef.current.isScanning) {
        scannerRef.current.stop().catch(() => undefined);
      }
    };
  }, [onScanSuccess, onClose]);

  return (
    <div className="bg-slate-900 rounded-xl p-4 text-white space-y-2 border border-slate-700">
      <div className="flex items-center justify-between text-xs text-sky-300 font-semibold">
        <span className="flex items-center gap-1.5">
          <Camera className="w-4 h-4" />
          <span>html5-qrcode Live Scanner</span>
        </span>
        <span className="text-[10px] text-slate-400">localhost & HTTPS enabled</span>
      </div>

      {errorMsg ? (
        <div className="bg-amber-950/60 border border-amber-700/70 rounded-lg p-3 text-xs text-amber-200 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      ) : (
        <>
          <div
            id={containerId}
            className="w-full min-h-[210px] rounded-lg overflow-hidden bg-black border border-slate-700"
          />
          <p className="text-[11px] text-slate-300 flex items-center justify-center gap-1.5 pt-1">
            <Scan className="w-3.5 h-3.5 text-sky-400 animate-pulse" />
            <span>{statusMessage}</span>
          </p>
        </>
      )}
    </div>
  );
};
