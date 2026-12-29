import { useEffect } from 'react';
import { Sparkles } from 'lucide-react';
import {
  DEFAULT_AD_CONFIG,
  type AdProviderConfig,
  type MonetizationSnapshot,
} from '../lib/monetization';

type WindowWithAdSense = Window & { adsbygoogle?: unknown[] };

/**
 * Espaço reservado e não intrusivo para anúncios na versão gratuita após o 7º dia.
 * - Oculto durante os 7 dias iniciais (`TRIAL_ACTIVE`).
 * - Oculto para assinantes/compradores (`PREMIUM_ACTIVE`).
 * - Oculto na aba `Gestos` (evita toques acidentais olhando para a TV).
 */
export function AdBannerSlot({
  snapshot,
  hidden = false,
  config = DEFAULT_AD_CONFIG,
  onUpgrade,
}: {
  snapshot: MonetizationSnapshot;
  hidden?: boolean;
  config?: AdProviderConfig;
  onUpgrade: () => void;
}) {
  const isAdSenseReady =
    config.provider === 'adsense' && Boolean(config.adsenseClient && config.adsenseSlot);

  useEffect(() => {
    if (hidden || !snapshot.showAds || !isAdSenseReady || !config.adsenseClient) return;

    try {
      const existing = document.head.querySelector('script[data-sempilha-adsense="true"]');
      if (!existing) {
        const script = document.createElement('script');
        script.async = true;
        script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(config.adsenseClient)}`;
        script.crossOrigin = 'anonymous';
        script.setAttribute('data-sempilha-adsense', 'true');
        document.head.appendChild(script);
      }

      const w = window as WindowWithAdSense;
      w.adsbygoogle = w.adsbygoogle || [];
      w.adsbygoogle.push({});
    } catch {
      // Ignora erros de bloqueador de anúncios / carregamento de script externo.
    }
  }, [hidden, snapshot.showAds, isAdSenseReady, config.adsenseClient, config.adsenseSlot]);

  if (hidden || !snapshot.showAds) return null;

  return (
    <aside
      aria-label="Espaço publicitário"
      className="w-full rounded-2xl border border-[var(--sp-border)] bg-[#161b1f] px-3 py-2 flex items-center justify-between gap-2.5 min-h-[52px]"
    >
      {isAdSenseReady ? (
        <ins
          className="adsbygoogle block flex-1 min-h-[40px]"
          style={{ display: 'block' }}
          data-ad-client={config.adsenseClient}
          data-ad-slot={config.adsenseSlot}
          data-ad-format="horizontal"
          data-full-width-responsive="true"
        />
      ) : (
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider bg-[var(--sp-border)] text-[var(--sp-muted)]">
              {config.houseHeadline}
            </span>
            {snapshot.isSimulated && (
              <span className="text-[10px] font-medium text-amber-300">Simulação pós-7d</span>
            )}
          </div>
          <p className="text-[12px] text-[#cbd5e1] truncate mt-0.5">{config.houseBody}</p>
        </div>
      )}

      <button
        type="button"
        onClick={onUpgrade}
        className="shrink-0 inline-flex items-center gap-1 rounded-xl border border-[var(--sp-accent)]/50 bg-[var(--sp-accent-dim)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--sp-accent)] hover:brightness-110 cursor-pointer"
      >
        <Sparkles className="w-3.5 h-3.5" />
        {config.houseCta}
      </button>
    </aside>
  );
}
