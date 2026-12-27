import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';

export function BrisaLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <svg
        width={compact ? 24 : 28}
        height={compact ? 22 : 26}
        viewBox="0 0 28 26"
        fill="none"
        aria-hidden="true"
      >
        <path d="M5 23L11.5 3" stroke="#65F2C6" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M11.5 23L18 3" stroke="#45E4B6" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M18 23L24.5 3" stroke="#24C99E" strokeWidth="3.2" strokeLinecap="round" />
      </svg>
      <div className="leading-tight">
        <div className="text-[19px] font-bold tracking-tight text-[#f3fbf9]">Brisa</div>
        {compact && (
          <div className="text-[11px] font-medium tracking-wide text-[#9eb9b5] -mt-0.5">
            Controle
          </div>
        )}
      </div>
    </div>
  );
}

export function BrisaWaves() {
  return (
    <svg
      className="brisa-wave-bg"
      viewBox="0 0 1440 120"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="brisaWave1" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#0d4f4a" stopOpacity="0.55" />
          <stop offset="50%" stopColor="#35dfb0" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#0b3a3e" stopOpacity="0.5" />
        </linearGradient>
        <linearGradient id="brisaWave2" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#0b2f35" stopOpacity="0.85" />
          <stop offset="55%" stopColor="#1fa688" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#65f2c6" stopOpacity="0.35" />
        </linearGradient>
      </defs>
      <path
        d="M0,36 C280,108 580,10 880,68 C1140,118 1310,60 1440,34 L1440,120 L0,120 Z"
        fill="url(#brisaWave1)"
      />
      <path
        d="M0,78 C320,24 620,124 940,70 C1180,30 1330,72 1440,56 L1440,120 L0,120 Z"
        fill="url(#brisaWave2)"
      />
    </svg>
  );
}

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
        <div className="text-[15px] font-semibold text-[#f3fbf9]">{label}</div>
        <div className="text-[13px] text-[#9eb9b5] mt-0.5">{description}</div>
      </div>
      <span
        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors ${
          checked
            ? 'bg-[#65f2c6] border-[#65f2c6]'
            : 'bg-[#1a343d] border-[#3d5e66]'
        }`}
      >
        <span
          className={`inline-block h-5 w-5 transform rounded-full transition-transform ${
            checked ? 'translate-x-6 bg-[#062428]' : 'translate-x-1 bg-[#d8e8e6]'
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
