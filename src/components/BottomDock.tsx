import { Hand, Keyboard, MonitorSmartphone, Smartphone } from 'lucide-react';

export type DockTab = 'controle' | 'gestos' | 'teclado' | 'aparelhos';

export function BottomDock({
  active,
  onSelect,
}: {
  active: DockTab;
  onSelect: (tab: DockTab) => void;
}) {
  const items: { id: DockTab; label: string; Icon: typeof Smartphone }[] = [
    { id: 'controle', label: 'Controle', Icon: Smartphone },
    { id: 'gestos', label: 'Gestos', Icon: Hand },
    { id: 'teclado', label: 'Teclado', Icon: Keyboard },
    { id: 'aparelhos', label: 'Aparelhos', Icon: MonitorSmartphone },
  ];

  return (
    <nav
      aria-label="Navegação principal"
      className="fixed bottom-0 left-0 right-0 z-40 flex justify-center pointer-events-none"
    >
      <div className="sp-dock pointer-events-auto w-full max-w-[440px] grid grid-cols-4 px-2 pt-2 pb-2.5">
        {items.map(({ id, label, Icon }) => {
          const isActive = active === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelect(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-1 py-1 rounded-xl transition cursor-pointer ${
                isActive ? 'text-[var(--sp-accent)]' : 'text-[var(--sp-muted)] hover:text-white'
              }`}
            >
              {isActive && (
                <span className="absolute -top-2 h-[3px] w-7 rounded-full bg-[var(--sp-accent)] shadow-[0_0_10px_var(--sp-accent)]" />
              )}
              <Icon
                className={`w-[22px] h-[22px] ${
                  isActive ? 'drop-shadow-[0_0_8px_var(--sp-accent-ring)]' : ''
                }`}
                strokeWidth={isActive ? 2.2 : 1.7}
              />
              <span className={`text-[11px] leading-none ${isActive ? 'font-bold' : 'font-medium'}`}>
                {label}
              </span>
              {isActive && (
                <span className="h-1 w-1 rounded-full bg-[var(--sp-accent)] mt-0.5 shadow-[0_0_6px_var(--sp-accent)]" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
