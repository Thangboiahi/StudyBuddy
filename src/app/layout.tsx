import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { NetworkStatusBanner } from '@/components/feedback/NetworkStatusBanner';
import { ThemeProvider } from '@/components/theme/ThemeProvider';
import { ToastProvider } from '@/components/ui/Toast';
import { buildThemePreHydrationScript } from '@/lib/theme';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'AI Study Buddy',
    template: '%s · AI Study Buddy',
  },
  description:
    'AI Study Buddy — Universal Learner Platform supporting independent learners, educators, creators, guardians, and institutions.',
  openGraph: {
    title: 'AI Study Buddy',
    description:
      'AI Study Buddy — Universal Learner Platform supporting independent learners, educators, creators, guardians, and institutions.',
    type: 'website',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: buildThemePreHydrationScript(),
          }}
        />
      </head>
      <body className="min-h-dvh overflow-x-hidden bg-[var(--color-bg)] text-[var(--color-text)] antialiased">
        <ThemeProvider>
          <ToastProvider>
            <NetworkStatusBanner />
            {children}
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
