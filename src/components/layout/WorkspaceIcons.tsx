import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type WorkspaceIconId =
  | 'home'
  | 'calendar'
  | 'target'
  | 'book'
  | 'library'
  | 'sparkles'
  | 'upload'
  | 'notes'
  | 'bookmark'
  | 'history'
  | 'chart'
  | 'timer'
  | 'award'
  | 'database'
  | 'sliders'
  | 'compass'
  | 'bag'
  | 'layers'
  | 'wallet'
  | 'building'
  | 'clipboard'
  | 'radio'
  | 'code'
  | 'link'
  | 'shield'
  | 'user'
  | 'palette'
  | 'admin'
  | 'search'
  | 'menu'
  | 'panel-collapse'
  | 'panel-expand'
  | 'sun'
  | 'moon'
  | 'chevron-down'
  | 'chevron-right'
  | 'more'
  | 'help'
  | 'play'
  | 'companion';

export interface WorkspaceIconProps {
  readonly id: WorkspaceIconId;
  readonly size?: number;
  readonly className?: string;
}

function renderIconPaths(id: WorkspaceIconId): ReactNode {
  switch (id) {
    case 'home':
      return (
        <>
          <path d="M3 10.5L12 3l9 7.5" />
          <path d="M5 9.5V20a1 1 0 0 0 1 1h4.5v-5.5h3V21H18a1 1 0 0 0 1-1V9.5" />
        </>
      );
    case 'calendar':
      return (
        <>
          <rect x="3" y="4" width="18" height="17" rx="2" />
          <path d="M16 2v4M8 2v4M3 10h18M8 14h3M13 14h3M8 18h3" />
        </>
      );
    case 'target':
      return (
        <>
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="5" />
          <circle cx="12" cy="12" r="1.5" />
        </>
      );
    case 'book':
      return (
        <>
          <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H12v17H6.5A2.5 2.5 0 0 0 4 22V5.5z" />
          <path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H12v17h5.5a2.5 2.5 0 0 1 2.5 2V5.5z" />
        </>
      );
    case 'library':
      return (
        <>
          <path d="M4 4h4v16H4zM10 4h4v16h-4zM16 5.5l3.8-1 2.2 15-3.8 1z" />
        </>
      );
    case 'sparkles':
      return (
        <>
          <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z" />
          <path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16z" />
        </>
      );
    case 'upload':
      return (
        <>
          <path d="M12 15V4M7.5 8.5L12 4l4.5 4.5" />
          <path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
        </>
      );
    case 'notes':
      return (
        <>
          <path d="M6 3h9l4 4v14H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" />
          <path d="M14 3v5h5M9 12h6M9 16h4" />
        </>
      );
    case 'bookmark':
      return <path d="M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4V4z" />;
    case 'history':
      return (
        <>
          <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
          <path d="M3 3v5h5M12 7v5l3 2" />
        </>
      );
    case 'chart':
      return (
        <>
          <path d="M4 19h16M7 16v-4M12 16V7M17 16v-7" />
        </>
      );
    case 'timer':
      return (
        <>
          <circle cx="12" cy="13" r="8" />
          <path d="M12 9v4l2.5 2.5M9.5 2h5M12 2v3" />
        </>
      );
    case 'award':
      return (
        <>
          <circle cx="12" cy="9" r="6" />
          <path d="M8.5 14l-1.5 7 5-2.5 5 2.5-1.5-7" />
        </>
      );
    case 'database':
      return (
        <>
          <ellipse cx="12" cy="6" rx="7" ry="3" />
          <path d="M5 6v6c0 1.66 3.13 3 7 3s7-1.34 7-3V6" />
          <path d="M5 12v6c0 1.66 3.13 3 7 3s7-1.34 7-3v-6" />
        </>
      );
    case 'sliders':
      return (
        <>
          <path d="M4 6h16M4 12h16M4 18h16" />
          <circle cx="8" cy="6" r="2" />
          <circle cx="16" cy="12" r="2" />
          <circle cx="10" cy="18" r="2" />
        </>
      );
    case 'compass':
      return (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M15.5 8.5l-2 5.5-5.5 2 2-5.5 5.5-2z" />
        </>
      );
    case 'bag':
      return (
        <>
          <path d="M5 8h14l-1 12H6L5 8z" />
          <path d="M9 8V6a3 3 0 0 1 6 0v2" />
        </>
      );
    case 'layers':
      return (
        <>
          <path d="M12 3l9 4.5-9 4.5-9-4.5L12 3z" />
          <path d="M3 12l9 4.5 9-4.5M3 16.5L12 21l9-4.5" />
        </>
      );
    case 'wallet':
      return (
        <>
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="M15 12h6M16 9h5M3 9h10" />
        </>
      );
    case 'building':
      return (
        <>
          <path d="M4 21V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v16" />
          <path d="M14 10h5a1 1 0 0 1 1 1v10M2 21h20M8 8h2M8 12h2M8 16h2" />
        </>
      );
    case 'clipboard':
      return (
        <>
          <rect x="5" y="4" width="14" height="17" rx="2" />
          <path d="M9 4V2.5h6V4M9 10h6M9 14h6M9 18h4" />
        </>
      );
    case 'radio':
      return (
        <>
          <circle cx="12" cy="12" r="2" />
          <path d="M8.5 15.5a5 5 0 0 1 0-7M15.5 8.5a5 5 0 0 1 0 7" />
          <path d="M5.5 18.5a9 9 0 0 1 0-13M18.5 5.5a9 9 0 0 1 0 13" />
        </>
      );
    case 'code':
      return <path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 5l-3 14" />;
    case 'link':
      return (
        <>
          <path d="M10 13a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1.5 1.5" />
          <path d="M14 11a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1.5-1.5" />
        </>
      );
    case 'shield':
      return (
        <>
          <path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z" />
          <path d="M9.5 12l2 2 3.5-3.5" />
        </>
      );
    case 'user':
      return (
        <>
          <circle cx="12" cy="8" r="4" />
          <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
        </>
      );
    case 'palette':
      return (
        <>
          <path d="M12 3a9 9 0 1 0 0 18h1.5a2 2 0 0 0 0-4H13a2 2 0 0 1 0-4h4a4 4 0 0 0 4-4c0-3.3-4-6-9-6z" />
          <circle cx="8" cy="10" r="1" />
          <circle cx="12" cy="7.5" r="1" />
          <circle cx="16" cy="10" r="1" />
        </>
      );
    case 'admin':
      return (
        <>
          <path d="M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6l8-4z" />
          <path d="M12 8v4M12 16h.01" />
        </>
      );
    case 'search':
      return (
        <>
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-3.5-3.5" />
        </>
      );
    case 'menu':
      return <path d="M4 7h16M4 12h16M4 17h16" />;
    case 'panel-collapse':
      return (
        <>
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M9 4v16M15 9l-3 3 3 3" />
        </>
      );
    case 'panel-expand':
      return (
        <>
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M9 4v16M13 9l3 3-3 3" />
        </>
      );
    case 'sun':
      return (
        <>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </>
      );
    case 'moon':
      return <path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" />;
    case 'chevron-down':
      return <path d="M6 9l6 6 6-6" />;
    case 'chevron-right':
      return <path d="M9 6l6 6-6 6" />;
    case 'more':
      return (
        <>
          <circle cx="5" cy="12" r="1.5" />
          <circle cx="12" cy="12" r="1.5" />
          <circle cx="19" cy="12" r="1.5" />
        </>
      );
    case 'help':
      return (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M9.5 9.25a2.6 2.6 0 0 1 5.05.9c0 1.7-2.55 2.2-2.55 3.6" />
          <circle cx="12" cy="17" r="0.6" />
        </>
      );
    case 'play':
      return (
        <path d="M7 5.5a1 1 0 0 1 1.5-.86l10 6.5a1 1 0 0 1 0 1.72l-10 6.5A1 1 0 0 1 7 18.5v-13z" />
      );
    case 'companion':
      return (
        <>
          <path d="M20 11.5a7.5 7.5 0 0 1-11.2 6.5L4 19l1-4.3A7.5 7.5 0 1 1 20 11.5z" />
          <path d="M12 8.2l.85 2.15L15 11.2l-2.15.85L12 14.2l-.85-2.15L9 11.2l2.15-.85L12 8.2z" />
        </>
      );
  }
}

export function WorkspaceIcon({
  id,
  size = 18,
  className,
}: WorkspaceIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={cn('shrink-0', className)}
    >
      {renderIconPaths(id)}
    </svg>
  );
}
