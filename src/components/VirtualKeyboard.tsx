import { useState } from 'react';
import { ArrowUp, CornerDownLeft, Delete, Mic } from 'lucide-react';
import { HoldButton } from './BrisaChrome';

const ALPHA_ROWS = [
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm'],
];

const SYMBOL_ROWS = [
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
  ['@', '#', '$', '_', '&', '-', '+', '(', ')'],
  ['*', '"', "'", ':', ';', '!', '?'],
];

export function VirtualKeyboard({
  disabled = false,
  onInsert,
  onBackspace,
  onSubmit,
  onRequestSystemKeyboard,
}: {
  disabled?: boolean;
  onInsert: (ch: string) => void;
  onBackspace: () => void;
  onSubmit: () => void;
  onRequestSystemKeyboard: () => void;
}) {
  const [shift, setShift] = useState(true);
  const [symbols, setSymbols] = useState(false);

  const rows = symbols ? SYMBOL_ROWS : ALPHA_ROWS;

  const tapChar = (raw: string) => {
    if (disabled) return;
    const out = !symbols && shift ? raw.toUpperCase() : raw;
    onInsert(out);
    if (!symbols && shift) setShift(false);
  };

  return (
    <div
      className={`w-full rounded-2xl border border-[var(--sp-border)] bg-[#14191d] p-2 space-y-1.5 select-none ${
        disabled ? 'opacity-45 pointer-events-none' : ''
      }`}
    >
      {/* Row 1 */}
      <div className="grid grid-cols-10 gap-1">
        {rows[0].map((ch) => (
          <button
            key={ch}
            type="button"
            onClick={() => tapChar(ch)}
            className="h-10 rounded-lg border border-[var(--sp-border)] bg-[#1d2327] text-[15px] font-semibold text-white active:bg-[var(--sp-accent-dim)] active:border-[var(--sp-accent)] cursor-pointer"
          >
            {!symbols && shift ? ch.toUpperCase() : ch}
          </button>
        ))}
      </div>

      {/* Row 2 */}
      <div className="grid grid-cols-9 gap-1 px-2">
        {rows[1].map((ch) => (
          <button
            key={ch}
            type="button"
            onClick={() => tapChar(ch)}
            className="h-10 rounded-lg border border-[var(--sp-border)] bg-[#1d2327] text-[15px] font-semibold text-white active:bg-[var(--sp-accent-dim)] active:border-[var(--sp-accent)] cursor-pointer"
          >
            {!symbols && shift ? ch.toUpperCase() : ch}
          </button>
        ))}
      </div>

      {/* Row 3 */}
      <div className="grid grid-cols-[1.4fr_repeat(7,1fr)_1.4fr] gap-1">
        <button
          type="button"
          onClick={() => {
            if (symbols) setSymbols(false);
            else setShift((s) => !s);
          }}
          aria-label="Maiúsculas"
          className={`h-10 rounded-lg border flex items-center justify-center cursor-pointer ${
            shift && !symbols
              ? 'border-[var(--sp-accent)] bg-[var(--sp-accent-dim)] text-[var(--sp-accent)]'
              : 'border-[var(--sp-border)] bg-[#232a2f] text-white'
          }`}
        >
          <ArrowUp className="w-4 h-4" />
        </button>

        {rows[2].map((ch) => (
          <button
            key={ch}
            type="button"
            onClick={() => tapChar(ch)}
            className="h-10 rounded-lg border border-[var(--sp-border)] bg-[#1d2327] text-[15px] font-semibold text-white active:bg-[var(--sp-accent-dim)] active:border-[var(--sp-accent)] cursor-pointer"
          >
            {!symbols && shift ? ch.toUpperCase() : ch}
          </button>
        ))}

        <HoldButton
          repeat
          onTrigger={onBackspace}
          aria-label="Apagar"
          className="h-10 rounded-lg border border-[var(--sp-border)] bg-[#232a2f] text-white flex items-center justify-center active:border-[var(--sp-accent)] cursor-pointer"
        >
          <Delete className="w-4 h-4" />
        </HoldButton>
      </div>

      {/* Row 4 */}
      <div className="grid grid-cols-[1.5fr_0.9fr_0.9fr_3.6fr_0.9fr_1.6fr] gap-1">
        <button
          type="button"
          onClick={() => setSymbols((s) => !s)}
          className="h-10 rounded-lg border border-[var(--sp-border)] bg-[#232a2f] text-[12px] font-bold text-[#cbd5e1] cursor-pointer"
        >
          {symbols ? 'ABC' : '?123'}
        </button>
        <button
          type="button"
          onClick={() => onInsert(',')}
          className="h-10 rounded-lg border border-[var(--sp-border)] bg-[#1d2327] text-[15px] font-semibold text-white cursor-pointer"
        >
          ,
        </button>
        <button
          type="button"
          onClick={onRequestSystemKeyboard}
          aria-label="Abrir teclado ou voz do sistema"
          className="h-10 rounded-lg border border-[var(--sp-border)] bg-[#1d2327] text-[var(--sp-muted)] flex items-center justify-center hover:text-[var(--sp-accent)] cursor-pointer"
        >
          <Mic className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => onInsert(' ')}
          aria-label="Espaço"
          className="h-10 rounded-lg border border-[var(--sp-border)] bg-[#1d2327] text-[12px] font-medium text-[var(--sp-muted)] cursor-pointer"
        >
          espaço
        </button>
        <button
          type="button"
          onClick={() => onInsert('.')}
          className="h-10 rounded-lg border border-[var(--sp-border)] bg-[#1d2327] text-[15px] font-semibold text-white cursor-pointer"
        >
          .
        </button>
        <button
          type="button"
          onClick={onSubmit}
          aria-label="Enviar busca"
          className="h-10 rounded-lg bg-[var(--sp-accent)] text-[var(--sp-ink)] font-bold flex items-center justify-center shadow-[0_0_14px_var(--sp-accent-ring)] active:brightness-110 cursor-pointer"
        >
          <CornerDownLeft className="w-5 h-5" strokeWidth={2.5} />
        </button>
      </div>
    </div>
  );
}
