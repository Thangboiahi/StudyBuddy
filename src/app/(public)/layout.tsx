import type { ReactNode } from 'react';
import { PublicFooter } from '@/components/public/PublicFooter';
import { PublicHeader } from '@/components/public/PublicHeader';

export default function PublicLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main-content" className="sb-skip-link">
        Skip to main content
      </a>

      <PublicHeader />

      <div id="main-content" className="flex-1">
        {children}
      </div>

      <PublicFooter />
    </div>
  );
}
