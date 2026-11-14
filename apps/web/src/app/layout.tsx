import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
// Fonts are self-hosted: the app makes no requests to font services.
import '@fontsource-variable/lexend';
import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/fredoka';
import '@fontsource-variable/nunito';
import './globals.css';
import { AppErrors } from '@/components/app-errors';

export const metadata: Metadata = {
  title: 'Sparkplay',
  description: 'Make your own games by talking with Pixel.',
};

export const viewport: Viewport = {
  themeColor: '#11132a',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh antialiased">
        <AppErrors />
        {children}
      </body>
    </html>
  );
}
