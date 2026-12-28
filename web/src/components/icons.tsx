import type { ReactNode } from 'react';
import { shortAddr, shortHash } from '../lib/format';

type IconProps = { size?: number; className?: string };

const base = (size: number) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.7,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
});

export function IconShield({ size = 20, className }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <path d="M12 3 4.5 6v5.5c0 4.4 3.1 8.2 7.5 9.5 4.4-1.3 7.5-5.1 7.5-9.5V6L12 3Z" />
      <path d="M9.2 12.2l2 2 3.7-4.1" />
    </svg>
  );
}

export function IconLock({ size = 16, className }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

export function IconUnlock({ size = 16, className }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 7.5-2" />
    </svg>
  );
}

export function IconCheck({ size = 16, className }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <path d="M5 12.5l4.2 4.2L19 7" />
    </svg>
  );
}

export function IconX({ size = 16, className }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

export function IconArrowRight({ size = 16, className }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <path d="M4 12h15M13 6l6 6-6 6" />
    </svg>
  );
}

export function IconExternal({ size = 14, className }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <path d="M14 4h6v6M20 4l-9 9M10 6H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4" />
    </svg>
  );
}

export function IconKey({ size = 16, className }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <circle cx="8" cy="15" r="4" />
      <path d="M10.8 12.2 20 3M15 8l3 3M17.5 5.5l2.5 2.5" />
    </svg>
  );
}

export function IconPlus({ size = 16, className }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function IconSpinner({ size = 16, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={`spin ${className ?? ''}`} aria-hidden>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2.4" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function LogoMark({ size = 30 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden>
      <rect x="1" y="1" width="38" height="38" rx="11" fill="#0B1D18" stroke="#C9A86A" strokeWidth="1.4" />
      <path d="M20 8.5 11 12v7.2c0 5.3 3.7 9.9 9 11.3 5.3-1.4 9-6 9-11.3V12l-9-3.5Z" stroke="#C9A86A" strokeWidth="1.5" strokeLinejoin="round" />
      <rect x="16.2" y="18.6" width="7.6" height="6" rx="1.4" stroke="#F7F3EA" strokeWidth="1.4" />
      <path d="M17.9 18.6v-1.7a2.1 2.1 0 0 1 4.2 0v1.7" stroke="#F7F3EA" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export function Badge({
  tone,
  children,
}: {
  tone: 'pass' | 'fail' | 'pending' | 'neutral' | 'gold' | 'ink';
  children: ReactNode;
}) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

export function HandleChip({ handle, full = false }: { handle: string; full?: boolean }) {
  return (
    <span className="handle-chip" title={handle}>
      <IconLock size={12} />
      <span className="mono">{full ? handle : shortHash(handle)}</span>
    </span>
  );
}

export function AddrChip({ address, you = false }: { address: string; you?: boolean }) {
  return (
    <span className="addr-chip">
      <span className="mono">{shortAddr(address)}</span>
      {you && <em>you</em>}
    </span>
  );
}
