import { useMemo } from 'react';
import { irFrequency, irPulses, totalPulseDurationMs } from '../lib/wire';

export function IrPulseChart({
  protocol,
  hexCode,
  label,
}: {
  protocol: string;
  hexCode: string;
  label?: string;
}) {
  const { pulses, freqKHz, durationMs, bars } = useMemo(() => {
    const p = irPulses(protocol, hexCode);
    const total = p.reduce((acc, v) => acc + v, 0);
    // Display the first frame if multi-frame (e.g. SIRC has 3 frames)
    const slice = protocol.startsWith('SIRC') ? p.slice(0, Math.min(p.length, 42)) : p;
    const sliceTotal = slice.reduce((acc, v) => acc + v, 0) || 1;
    let cursor = 0;
    const built = slice.map((duration, idx) => {
      const x = (cursor / sliceTotal) * 100;
      const w = (duration / sliceTotal) * 100;
      cursor += duration;
      return { x, w: Math.max(w, 0.35), mark: idx % 2 === 0 };
    });
    return {
      pulses: p,
      freqKHz: irFrequency(protocol) / 1000,
      durationMs: totalPulseDurationMs(p),
      bars: built,
      totalUs: total,
    };
  }, [protocol, hexCode]);

  return (
    <div className="rounded-2xl border border-[#74e0c6]/20 bg-[#06181f]/90 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] mb-2">
        <div className="font-semibold text-[#65f2c6]">
          {label ? `${label} · ` : ''}0x{hexCode.toUpperCase()}
        </div>
        <div className="text-[#9eb9b5]">
          {protocol} · {freqKHz} kHz · {pulses.length} pulsos · {durationMs} ms
        </div>
      </div>
      <div className="w-full h-11 rounded-xl bg-[#031015] border border-[#74e0c6]/15 overflow-hidden px-1.5 py-2 flex items-end">
        <svg className="w-full h-full" viewBox="0 0 100 28" preserveAspectRatio="none" aria-label="Forma de onda infravermelha">
          <line x1="0" y1="25" x2="100" y2="25" stroke="rgba(158,185,181,0.22)" strokeWidth="0.6" />
          {bars.map((bar, i) =>
            bar.mark ? (
              <rect
                key={i}
                x={bar.x}
                y="3"
                width={bar.w}
                height="22"
                fill="#65f2c6"
                opacity="0.9"
              />
            ) : (
              <rect
                key={i}
                x={bar.x}
                y="22"
                width={bar.w}
                height="3"
                fill="rgba(101,242,198,0.25)"
              />
            ),
          )}
        </svg>
      </div>
      <div className="mt-2 text-[11px] text-[#8ba8a4] flex items-center justify-between">
        <span>Início: {pulses[0]} µs / {pulses[1]} µs</span>
        <span>Fim: {pulses[pulses.length - 1]} µs</span>
      </div>
    </div>
  );
}
