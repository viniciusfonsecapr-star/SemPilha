import { useState } from 'react';
import { Check, ExternalLink, KeyRound, ShieldCheck, Sparkles, X } from 'lucide-react';
import {
  DEFAULT_BILLING_CONFIG,
  verifyLicenseToken,
  type BillingPlanId,
  type BillingProviderConfig,
  type MonetizationSnapshot,
} from '../lib/monetization';

export function PremiumModal({
  snapshot,
  billing = DEFAULT_BILLING_CONFIG,
  hasSavedToken,
  onActivateToken,
  onClearToken,
  onClose,
}: {
  snapshot: MonetizationSnapshot;
  billing?: BillingProviderConfig;
  hasSavedToken: boolean;
  onActivateToken: (token: string) => void;
  onClearToken: () => void;
  onClose: () => void;
}) {
  const [tokenDraft, setTokenDraft] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [checking, setChecking] = useState(false);
  const plans = billing.plans ?? DEFAULT_BILLING_CONFIG.plans;
  const defaultPlanId: BillingPlanId =
    plans.find((p) => p.recommended)?.id ?? plans[0]?.id ?? 'monthly';
  const [selectedPlanId, setSelectedPlanId] = useState<BillingPlanId>(defaultPlanId);
  const selectedPlan = plans.find((p) => p.id === selectedPlanId) ?? plans[0];

  const handleCheckout = () => {
    setError('');
    const targetUrl = selectedPlan?.checkoutUrl || billing.checkoutUrl;
    if (targetUrl && targetUrl.startsWith('https://')) {
      window.open(targetUrl, '_blank', 'noopener,noreferrer');
      setInfo(
        'Após concluir a assinatura, seu Premium será ativado automaticamente ao retornar para o SemPilha — ou cole abaixo o código SP1 recebido.',
      );
      return;
    }
    setInfo(
      'Integração de assinatura pronta para Stripe, Mercado Pago ou Google Play Billing. Configure billing.plans para abrir o checkout real.',
    );
  };

  const handleVerify = async () => {
    setError('');
    setInfo('');
    const clean = tokenDraft.trim();
    if (!clean) {
      setError('Cole o código de licença iniciado por SP1.');
      return;
    }
    setChecking(true);
    try {
      const verified = await verifyLicenseToken(clean);
      if (!verified) {
        setError('Código inválido, alterado ou expirado. Confira os caracteres e tente novamente.');
        return;
      }
      onActivateToken(clean);
      setTokenDraft('');
      setInfo('SemPilha Premium ativado com sucesso neste navegador!');
    } finally {
      setChecking(false);
    }
  };

  const licenseRenewalLabel =
    snapshot.tier === 'PREMIUM_ACTIVE' &&
    snapshot.licenseExpiresAt !== null &&
    snapshot.licenseExpiresAt !== undefined
      ? new Date(snapshot.licenseExpiresAt).toLocaleDateString('pt-BR', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
        })
      : null;

  const statusText =
    snapshot.tier === 'PREMIUM_ACTIVE'
      ? snapshot.isSimulated
        ? 'SemPilha Premium Ativo (Simulação)'
        : 'SemPilha Premium Ativo'
      : snapshot.tier === 'TRIAL_ACTIVE'
        ? `Teste grátis sem anúncios: ${snapshot.daysRemaining} dia${snapshot.daysRemaining === 1 ? '' : 's'} restante${snapshot.daysRemaining === 1 ? '' : 's'}`
        : 'Período de 7 dias encerrado · Anúncios ativos';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-3xl border border-[var(--sp-accent)]/40 bg-[#161b1f] p-5 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto sp-scrollbar">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/icon.png"
              alt="SemPilha"
              className="h-12 w-12 rounded-2xl border border-[var(--sp-border)] object-cover"
            />
            <div>
              <h2 className="text-lg font-extrabold text-white flex items-center gap-1.5">
                SemPilha Controle de TV
                <Sparkles className="w-4 h-4 text-[var(--sp-accent)]" />
              </h2>
              <p className="text-[12px] text-[var(--sp-muted)]">{billing.planLabel}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="p-1.5 rounded-full text-[var(--sp-muted)] hover:bg-white/5 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div
          className={`rounded-2xl border px-3.5 py-2.5 text-[13px] font-semibold flex items-center gap-2 ${
            snapshot.tier === 'PREMIUM_ACTIVE'
              ? 'border-[var(--sp-accent)]/60 bg-[var(--sp-accent-dim)] text-[var(--sp-accent)]'
              : snapshot.tier === 'TRIAL_ACTIVE'
                ? 'border-[var(--sp-cyan)]/45 bg-[var(--sp-cyan-dim)] text-[var(--sp-cyan)]'
                : 'border-amber-400/40 bg-amber-500/10 text-amber-300'
          }`}
        >
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <div className="min-w-0">
            <div>{statusText}</div>
            {licenseRenewalLabel && (
              <div className="text-[11px] font-medium opacity-85">
                Renovação / validade atual: {licenseRenewalLabel}
              </div>
            )}
          </div>
        </div>

        <ul className="space-y-2 text-[13px] text-[#e2e8f0]">
          {[
            'Zero anúncios em Controle, Teclado e Aparelhos',
            '100% dos recursos (Wi-Fi, IR, Bluetooth, Gestos) já liberados',
            'Renovação mensal automática · Cancele quando quiser',
            'Ativação automática no retorno do checkout ou via código SP1',
          ].map((item) => (
            <li key={item} className="flex items-start gap-2">
              <Check className="w-4 h-4 text-[var(--sp-accent)] shrink-0 mt-0.5" />
              <span>{item}</span>
            </li>
          ))}
        </ul>

        {snapshot.tier !== 'PREMIUM_ACTIVE' && selectedPlan && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Escolha seu plano">
              {plans.map((plan) => {
                const active = plan.id === selectedPlan.id;
                return (
                  <button
                    key={plan.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setSelectedPlanId(plan.id)}
                    className={`relative rounded-2xl border p-2.5 text-left transition cursor-pointer ${
                      active
                        ? 'border-[var(--sp-accent)] bg-[var(--sp-accent-dim)] shadow-[0_0_12px_var(--sp-accent-dim)]'
                        : 'border-[var(--sp-border)] bg-[#121619] hover:border-[var(--sp-muted)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[12px] font-extrabold text-white">{plan.title}</span>
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[9px] font-extrabold ${
                          plan.recommended
                            ? 'bg-[var(--sp-accent)] text-[var(--sp-ink)]'
                            : plan.discountPercent > 0
                              ? 'bg-[var(--sp-cyan-dim)] text-[var(--sp-cyan)]'
                              : 'bg-white/10 text-[var(--sp-muted)]'
                        }`}
                      >
                        {plan.discountPercent > 0 ? `-${plan.discountPercent}%` : plan.badge}
                      </span>
                    </div>
                    <div className="mt-1 text-[16px] font-black text-white leading-tight">
                      {plan.priceLabel}
                    </div>
                    <div className="text-[11px] font-semibold text-[var(--sp-accent)]">
                      {plan.monthlyEquivalentLabel}
                    </div>
                    <div className="text-[10px] text-[var(--sp-muted)] mt-0.5">
                      {plan.savingsLabel}
                    </div>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleCheckout}
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--sp-accent)] px-4 py-3.5 text-[15px] font-extrabold text-[var(--sp-ink)] shadow-[0_0_20px_var(--sp-accent-ring)] hover:brightness-110 cursor-pointer"
            >
              <span>
                Assinar {selectedPlan.title} · {selectedPlan.priceLabel}
              </span>
              <ExternalLink className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="pt-3 border-t border-[var(--sp-border)] space-y-2.5">
          <label className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--sp-muted)]">
            <KeyRound className="w-3.5 h-3.5 text-[var(--sp-accent)]" />
            Já assinou? Ativar código de licença
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={tokenDraft}
              onChange={(e) => {
                setTokenDraft(e.target.value);
                setError('');
              }}
              placeholder="SP1.eyJ..."
              autoComplete="off"
              className="flex-1 min-w-0 rounded-xl border border-[var(--sp-border)] bg-[#121619] px-3 py-2 text-[13px] font-mono text-white placeholder:text-[#64748b] focus:border-[var(--sp-accent)] focus:outline-none"
            />
            <button
              type="button"
              disabled={checking}
              onClick={handleVerify}
              className="shrink-0 rounded-xl border border-[var(--sp-accent)]/50 bg-[var(--sp-accent-dim)] px-3.5 py-2 text-[13px] font-bold text-[var(--sp-accent)] cursor-pointer disabled:opacity-50"
            >
              {checking ? '...' : 'Ativar'}
            </button>
          </div>
          {error && <p className="text-[12px] text-[#fca5a5]">{error}</p>}
          {info && <p className="text-[12px] text-[var(--sp-accent)] leading-relaxed">{info}</p>}
          {hasSavedToken && (
            <button
              type="button"
              onClick={() => {
                onClearToken();
                setInfo('Licença removida deste navegador.');
              }}
              className="text-[12px] font-medium text-[#fca5a5] hover:underline cursor-pointer"
            >
              Remover licença salva
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
