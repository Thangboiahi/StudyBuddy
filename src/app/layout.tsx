import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { NetworkStatusBanner } from '@/components/feedback/NetworkStatusBanner';
import { DemoModeBar } from '@/components/demo/DemoModeBar';
import { ThemeProvider } from '@/components/theme/ThemeProvider';
import { ToastProvider } from '@/components/ui/Toast';
import { buildThemePreHydrationScript } from '@/lib/theme';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'Study Buddy — by DD oodle',
    template: '%s | Study Buddy',
  },
  description:
    'Study Buddy by DD oodle — Universal learning, assessment, and educational infrastructure platform supporting independent learners, educators, creators, guardians, and institutions.',
  openGraph: {
    title: 'Study Buddy — by DD oodle',
    description:
      'Study Buddy by DD oodle — Universal learning, assessment, and educational infrastructure platform supporting independent learners, educators, creators, guardians, and institutions.',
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
            <DemoModeBar />
            {children}
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
