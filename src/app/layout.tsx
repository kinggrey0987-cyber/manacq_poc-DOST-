import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'AquaTrace: DOST Harvest Forecasting & Cold Chain Traceability System',
  description:
    'A Web-Based Harvest Forecasting and Cold Chain Traceability System for High-Value Marine Products in Negros Occidental (DOST-PCAARRD & DOST-PCIEERD Aligned POC by Rieny P. Hulleza, CHMSU Talisay)',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <meta name="theme-color" content="#0369a1" />
        <link rel="icon" href="/favicon.ico" sizes="any" />
      </head>
      <body className="antialiased min-h-screen flex flex-col">{children}</body>
    </html>
  );
}
