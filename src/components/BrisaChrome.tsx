import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';

export function SemPilhaLogo({ showDot = false, compact = false }: { showDot?: boolean; compact?: boolean }) {
  return (
    <div className="flex items-center gap-2 select-none">
      {!compact && (
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--sp-accent)]/40 bg-[#182024]">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M4.5 9.5a11 11 0 0 1 15 0" stroke="var(--sp-accent)" strokeWidth="2" strokeLinecap="round" opacity="0.55" />
            <path d="M7.5 12.5a6.8 6.8 0 0 1 9 0" stroke="var(--sp-accent-glow)" strokeWidth="2" strokeLinecap="round" />
            <rect x="9" y="13.5" width="6" height="8" rx="2" fill="#1D2327" stroke="var(--sp-accent)" strokeWidth="1.6" />
            <circle cx="12" cy="17.2" r="1.2" fill="var(--sp-accent)" />
          </svg>
        </span>
      )}
      <span className="flex items-center gap-1.5 text-[20px] font-extrabold tracking-tight text-white">
        SemPilha
        {showDot && (
          <span className="inline-block h-2 w-2 rounded-full bg-[var(--sp-accent)] shadow-[0_0_8px_var(--sp-accent)]" />
        )}
      </span>
    </div>
  );
}

/** Compat alias kept for any leftover imports during transition. */
export const BrisaLogo = SemPilhaLogo;

export function ToggleSwitch({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description: string;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      role="switch"
      aria-checked={checked}
      className="w-full flex items-center justify-between gap-4 py-4 text-left cursor-pointer"
    >
      <div>
        <div className="text-[15px] font-semibold text-white">{label}</div>
        <div className="text-[13px] text-[var(--sp-muted)] mt-0.5">{description}</div>
      </div>
      <span
        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors ${
          checked
            ? 'bg-[var(--sp-accent)] border-[var(--sp-accent)]'
            : 'bg-[#151a1e] border-[var(--sp-border)]'
        }`}
      >
        <span
          className={`inline-block h-5 w-5 transform rounded-full transition-transform ${
            checked ? 'translate-x-6 bg-[var(--sp-ink)]' : 'translate-x-1 bg-[#cbd5e1]'
          }`}
        />
      </span>
    </button>
  );
}

interface HoldButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  onTrigger: () => void;
  repeat?: boolean;
  repeatIntervalMs?: number;
  children: ReactNode;
}

export function HoldButton({
  onTrigger,
  repeat = false,
  repeatIntervalMs = 170,
  onClick,
  children,
  ...rest
}: HoldButtonProps) {
  const delayRef = useRef<number | null>(null);
  const intervalRef = useRef<number | null>(null);
  const triggeredByHoldRef = useRef(false);

  const clearTimers = () => {
    if (delayRef.current !== null) {
      window.clearTimeout(delayRef.current);
      delayRef.current = null;
    }
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  };

  useEffect(() => clearTimers, []);

  return (
    <button
      type="button"
      {...rest}
      onPointerDown={(e) => {
        rest.onPointerDown?.(e);
        if (!repeat || rest.disabled) return;
        triggeredByHoldRef.current = false;
        clearTimers();
        delayRef.current = window.setTimeout(() => {
          triggeredByHoldRef.current = true;
          onTrigger();
          intervalRef.current = window.setInterval(onTrigger, repeatIntervalMs);
        }, 450);
      }}
      onPointerUp={(e) => {
        rest.onPointerUp?.(e);
        clearTimers();
      }}
      onPointerLeave={(e) => {
        rest.onPointerLeave?.(e);
        clearTimers();
      }}
      onPointerCancel={(e) => {
        rest.onPointerCancel?.(e);
        clearTimers();
      }}
      onClick={(e) => {
        onClick?.(e);
        if (triggeredByHoldRef.current) {
          triggeredByHoldRef.current = false;
          return;
        }
        onTrigger();
      }}
    >
      {children}
    </button>
  );
}
