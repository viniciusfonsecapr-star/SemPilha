export const TRIAL_DAYS = 7;
export const DAY_MS = 24 * 60 * 60 * 1000;
export const TRIAL_DURATION_MS = TRIAL_DAYS * DAY_MS;
export const REFRESH_WINDOW_MS = 3 * DAY_MS;

const ENV: Record<string, string | undefined> =
  (typeof import.meta !== 'undefined' &&
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env) ||
  {};
const IS_PROD = Boolean(ENV.PROD);

/**
 * Chave pública ECDSA P-256 (SPKI DER em Base64) usada para verificar tokens `SP1`.
 * Apenas a chave pública fica embarcada no cliente. A chave privada deve residir
 * exclusivamente no backend/webhook de pagamento (ex.: Stripe, Mercado Pago, Asaas).
 */
export const SEMPILHA_PUBLIC_KEY_SPKI_B64 =
  'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAExQGHjY7/CREMzW3iWI4hT4D5L8bXLH15imFnkDCoVBEtS71UHOl5Tx2nZBIUiClNSag1yDDjbgfUREX5c0t34w==';

export type QaMonetizationOverride = 'auto' | 'trial' | 'ads' | 'premium';
export type EntitlementTier = 'TRIAL_ACTIVE' | 'FREE_WITH_ADS' | 'PREMIUM_ACTIVE';

export interface StoredMonetization {
  firstSeenAt: number;
  maxSeenAt: number;
  licenseToken: string;
  qaOverride: QaMonetizationOverride;
}

export interface VerifiedLicense {
  v: 1;
  plan: 'premium';
  sub?: string;
  rid?: string;
  iat: number;
  exp: number | null;
}

export interface MonetizationSnapshot {
  tier: EntitlementTier;
  showAds: boolean;
  daysRemaining: number;
  trialEndsAt: number;
  isSimulated: boolean;
  licenseSubject?: string;
  licenseExpiresAt?: number | null;
}

export interface AdProviderConfig {
  provider: 'house' | 'adsense' | 'custom';
  adsenseClient?: string;
  adsenseSlot?: string;
  houseHeadline: string;
  houseBody: string;
  houseCta: string;
}

export type BillingPlanId = 'monthly' | 'quarterly' | 'semiannual' | 'annual';

export interface BillingPlan {
  id: BillingPlanId;
  months: number;
  title: string;
  priceCents: number;
  priceLabel: string;
  monthlyEquivalentLabel: string;
  savingsCents: number;
  savingsLabel: string;
  discountPercent: number;
  badge: string;
  checkoutUrl: string;
  recommended?: boolean;
}

export interface BillingProviderConfig {
  provider: 'external_link' | 'stripe' | 'mercadopago' | 'play_billing';
  /** URL de checkout HTTPS padrão (mensal). */
  checkoutUrl: string;
  /** Endpoint opcional HTTPS para validação/revogação online de licença. */
  verifyEndpoint?: string;
  priceLabel: string;
  planLabel: string;
  /** Lista de planos recorrentes (1, 3, 6 e 12 meses) com descontos progressivos. */
  plans: BillingPlan[];
}

export function computePlanDiscount(
  priceCents: number,
  months: number,
  monthlyBaseCents: number = 799,
): { monthlyEquivalentCents: number; savingsCents: number; discountPercent: number } {
  if (months <= 0 || monthlyBaseCents <= 0) {
    return { monthlyEquivalentCents: priceCents, savingsCents: 0, discountPercent: 0 };
  }
  const baseTotal = monthlyBaseCents * months;
  const savingsCents = Math.max(0, baseTotal - priceCents);
  const discountPercent =
    savingsCents > 0 ? Math.round((savingsCents / baseTotal) * 100) : 0;
  const monthlyEquivalentCents = Math.round(priceCents / months);
  return { monthlyEquivalentCents, savingsCents, discountPercent };
}

function formatBrl(cents: number): string {
  return `R$ ${(cents / 100).toFixed(2).replace('.', ',')}`;
}

function makePlan(
  id: BillingPlanId,
  months: number,
  title: string,
  priceCents: number,
  checkoutUrl: string,
  badge: string,
  recommended: boolean = false,
): BillingPlan {
  const { monthlyEquivalentCents, savingsCents, discountPercent } = computePlanDiscount(
    priceCents,
    months,
    799,
  );
  return {
    id,
    months,
    title,
    priceCents,
    priceLabel: formatBrl(priceCents),
    monthlyEquivalentLabel: `${formatBrl(monthlyEquivalentCents)}/mês`,
    savingsCents,
    savingsLabel: savingsCents > 0 ? `Economize ${formatBrl(savingsCents)}` : 'Sem fidelidade',
    discountPercent,
    badge,
    checkoutUrl,
    recommended,
  };
}

const ADSENSE_CLIENT = ENV.VITE_ADSENSE_CLIENT?.trim() || '';
const ADSENSE_SLOT = ENV.VITE_ADSENSE_SLOT?.trim() || '';

/**
 * Configuração padrão de anúncios — pronta para plugar AdSense / GAM
 * sem alterar os componentes de UI.
 */
export const DEFAULT_AD_CONFIG: AdProviderConfig = {
  provider: ADSENSE_CLIENT && ADSENSE_SLOT ? 'adsense' : 'house',
  adsenseClient: ADSENSE_CLIENT,
  adsenseSlot: ADSENSE_SLOT,
  houseHeadline: 'Publicidade',
  houseBody: 'Apoie o SemPilha ou remova anúncios a partir de R$ 4,99/mês.',
  houseCta: 'Remover anúncios',
};

const MONTHLY_URL =
  ENV.VITE_STRIPE_CHECKOUT_URL_MONTHLY?.trim() ||
  ENV.VITE_STRIPE_CHECKOUT_URL?.trim() ||
  'https://buy.stripe.com/test_aFa6oGa2PfBO6ih8AycV204';

export const DEFAULT_BILLING_PLANS: BillingPlan[] = [
  makePlan('monthly', 1, 'Mensal', 799, MONTHLY_URL, '1 mês'),
  makePlan(
    'quarterly',
    3,
    'Trimestral',
    1990,
    ENV.VITE_STRIPE_CHECKOUT_URL_QUARTERLY?.trim() ||
      'https://buy.stripe.com/test_eVq28q7UH9dqbCBdUScV205',
    '-17%',
  ),
  makePlan(
    'semiannual',
    6,
    'Semestral',
    3490,
    ENV.VITE_STRIPE_CHECKOUT_URL_SEMIANNUAL?.trim() ||
      'https://buy.stripe.com/test_7sY3cu0sf75i7mldUScV206',
    '-27%',
  ),
  makePlan(
    'annual',
    12,
    'Anual',
    5990,
    ENV.VITE_STRIPE_CHECKOUT_URL_ANNUAL?.trim() ||
      'https://buy.stripe.com/test_9B600i8YLahufSR2cacV207',
    'Melhor valor · -38%',
    true,
  ),
];

/**
 * Configuração padrão de pagamento — assinaturas recorrentes (1, 3, 6 e 12 meses)
 * via Stripe + Supabase Edge Function.
 */
export const DEFAULT_BILLING_CONFIG: BillingProviderConfig = {
  provider: 'stripe',
  checkoutUrl: MONTHLY_URL,
  verifyEndpoint:
    ENV.VITE_BILLING_ENDPOINT?.trim() ||
    'https://grfolmnvxacyjvnuywzs.supabase.co/functions/v1/sempilha-billing',
  priceLabel: 'R$ 7,99/mês',
  planLabel: 'A partir de R$ 4,99/mês · Cancele quando quiser',
  plans: DEFAULT_BILLING_PLANS,
};

const STORAGE_KEY = 'sempilha.monetization.v1';

function fromBase64(b64: string): Uint8Array<ArrayBuffer> {
  if (typeof atob === 'function') {
    const bin = atob(b64);
    const bytes = new Uint8Array(new ArrayBuffer(bin.length));
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }
  const buf = Buffer.from(b64, 'base64');
  const bytes = new Uint8Array(new ArrayBuffer(buf.length));
  bytes.set(buf);
  return bytes;
}

function fromBase64Url(b64url: string): Uint8Array<ArrayBuffer> {
  if (!/^[A-Za-z0-9\-_]+$/.test(b64url)) {
    throw new Error('Base64URL inválido');
  }
  const pad = b64url.length % 4 === 0 ? '' : '='.repeat(4 - (b64url.length % 4));
  return fromBase64(b64url.replace(/-/g, '+').replace(/_/g, '/') + pad);
}

function getSubtleCrypto(): SubtleCrypto | null {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) {
    return globalThis.crypto.subtle;
  }
  return null;
}

/**
 * Verifica um token `SP1.<payloadB64Url>.<sig64B64Url>` assinado via ECDSA P-256 (SHA-256).
 * Retorna os dados da licença se válido e dentro da validade, ou `null` caso contrário.
 */
export async function verifyLicenseToken(
  token: string,
  effectiveNow: number = Date.now(),
  publicKeySpkiB64: string = SEMPILHA_PUBLIC_KEY_SPKI_B64,
): Promise<VerifiedLicense | null> {
  try {
    const clean = token.trim();
    if (!clean || clean.length > 2048) return null;
    const parts = clean.split('.');
    if (parts.length !== 3 || parts[0] !== 'SP1') return null;

    const [, payloadB64Url, sigB64Url] = parts;
    const subtle = getSubtleCrypto();
    if (!subtle) return null;

    const sigBytes = fromBase64Url(sigB64Url);
    if (sigBytes.byteLength !== 64) return null;

    const spkiBytes = fromBase64(publicKeySpkiB64);
    const key = await subtle.importKey(
      'spki',
      spkiBytes,
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify'],
    );

    const dataBytes = new TextEncoder().encode(payloadB64Url);
    const valid = await subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      key,
      sigBytes,
      dataBytes,
    );
    if (!valid) return null;

    const payloadBytes = fromBase64Url(payloadB64Url);
    const parsed = JSON.parse(new TextDecoder().decode(payloadBytes)) as Partial<VerifiedLicense>;
    if (parsed.v !== 1 || parsed.plan !== 'premium') return null;
    if (typeof parsed.iat !== 'number' || !Number.isFinite(parsed.iat)) return null;
    if (parsed.exp !== null && parsed.exp !== undefined) {
      if (typeof parsed.exp !== 'number' || !Number.isFinite(parsed.exp)) return null;
      if (effectiveNow > parsed.exp) return null;
    }

    return {
      v: 1,
      plan: 'premium',
      sub: typeof parsed.sub === 'string' ? parsed.sub : undefined,
      rid: typeof parsed.rid === 'string' ? parsed.rid : undefined,
      iat: parsed.iat,
      exp: parsed.exp ?? null,
    };
  } catch {
    return null;
  }
}

/**
 * Retorna `true` quando uma licença verificada possui `rid` e está expirada
 * ou dentro da janela de renovação automática (<= 3 dias de `exp`).
 */
export function shouldRefreshLicense(
  verified: VerifiedLicense | null,
  now: number = Date.now(),
): boolean {
  return (
    Boolean(verified?.rid) &&
    verified !== null &&
    verified.exp !== null &&
    verified.exp - now <= REFRESH_WINDOW_MS
  );
}

/**
 * Decodifica o payload Base64URL de um token `SP1` mesmo quando `exp` já expirou,
 * permitindo verificar se há `rid` para tentar renovação via `/refresh`.
 */
export function extractRefreshCandidate(
  token: string,
): { rid?: string; exp?: number | null } | null {
  try {
    const clean = token.trim();
    if (!clean || clean.length > 2048) return null;
    const parts = clean.split('.');
    if (parts.length !== 3 || parts[0] !== 'SP1') return null;

    const payloadBytes = fromBase64Url(parts[1]);
    const parsed = JSON.parse(new TextDecoder().decode(payloadBytes)) as Partial<VerifiedLicense>;
    if (!parsed || typeof parsed !== 'object') return null;

    const exp =
      typeof parsed.exp === 'number' && Number.isFinite(parsed.exp)
        ? parsed.exp
        : parsed.exp === null
          ? null
          : undefined;

    return {
      rid: typeof parsed.rid === 'string' && parsed.rid.trim() ? parsed.rid : undefined,
      exp,
    };
  } catch {
    return null;
  }
}

/**
 * Resgata o token `SP1` associado a uma Checkout Session do Stripe (`GET /token?session_id=...`).
 */
export async function redeemCheckoutSession(
  sessionId: string,
  verifyEndpoint: string = DEFAULT_BILLING_CONFIG.verifyEndpoint || '',
): Promise<{ status: 'active' | 'pending' | 'inactive' | 'error'; token?: string }> {
  const cleanSession = sessionId.trim();
  const baseUrl = verifyEndpoint.trim().replace(/\/+$/, '');
  if (!cleanSession || !baseUrl) return { status: 'error' };

  try {
    const res = await fetch(
      `${baseUrl}/token?session_id=${encodeURIComponent(cleanSession)}`,
      { method: 'GET', headers: { Accept: 'application/json' } },
    );
    let body: { pending?: unknown; active?: unknown; status?: unknown; token?: unknown } | null =
      null;
    try {
      body = (await res.json()) as {
        pending?: unknown;
        active?: unknown;
        status?: unknown;
        token?: unknown;
      };
    } catch {
      body = null;
    }

    if (res.ok && typeof body?.token === 'string' && body.token.startsWith('SP1.')) {
      return { status: 'active', token: body.token };
    }
    if (body?.pending === true || body?.status === 'pending' || res.status === 202 || res.status === 404) {
      return { status: 'pending' };
    }
    if (body?.active === false || body?.status === 'inactive' || res.status === 403) {
      return { status: 'inactive' };
    }
    return { status: 'error' };
  } catch {
    return { status: 'error' };
  }
}

/**
 * Solicita renovação de um token `SP1` com `rid` (`POST /refresh`).
 * Retorna `'inactive'` apenas em HTTP 403/404; falhas de rede/5xx retornam `'error'`
 * para preservar o acesso offline em tolerância.
 */
export async function refreshSubscriptionToken(
  token: string,
  verifyEndpoint: string = DEFAULT_BILLING_CONFIG.verifyEndpoint || '',
): Promise<{ status: 'active' | 'inactive' | 'error'; token?: string }> {
  const cleanToken = token.trim();
  const baseUrl = verifyEndpoint.trim().replace(/\/+$/, '');
  if (!cleanToken || !baseUrl) return { status: 'error' };

  try {
    const res = await fetch(`${baseUrl}/refresh`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ token: cleanToken }),
    });

    if (res.status === 403 || res.status === 404) {
      return { status: 'inactive' };
    }
    if (!res.ok) {
      return { status: 'error' };
    }

    const body = (await res.json()) as { status?: unknown; token?: unknown };
    if (typeof body?.token === 'string' && body.token.startsWith('SP1.')) {
      return { status: 'active', token: body.token };
    }
    return { status: 'error' };
  } catch {
    return { status: 'error' };
  }
}

/**
 * Avalia de forma determinística o estado de monetização do usuário.
 * Usa `effectiveNow = Math.max(now, maxSeenAt)` para impedir extensão artificial
 * do período grátis de 7 dias ao atrasar o relógio do sistema.
 */
export function evaluateMonetization(
  record: StoredMonetization,
  verifiedLicense: VerifiedLicense | null,
  now: number = Date.now(),
): MonetizationSnapshot {
  const effectiveNow = Math.max(now, record.maxSeenAt, record.firstSeenAt);
  const trialEndsAt = record.firstSeenAt + TRIAL_DURATION_MS;
  const elapsed = effectiveNow - record.firstSeenAt;
  const rawRemaining = Math.max(0, TRIAL_DURATION_MS - elapsed);
  const daysRemaining = rawRemaining > 0 ? Math.min(TRIAL_DAYS, Math.ceil(rawRemaining / DAY_MS)) : 0;

  if (!IS_PROD && record.qaOverride === 'trial') {
    return {
      tier: 'TRIAL_ACTIVE',
      showAds: false,
      daysRemaining: Math.max(1, daysRemaining || TRIAL_DAYS),
      trialEndsAt: now + TRIAL_DURATION_MS,
      isSimulated: true,
    };
  }
  if (!IS_PROD && record.qaOverride === 'ads') {
    return {
      tier: 'FREE_WITH_ADS',
      showAds: true,
      daysRemaining: 0,
      trialEndsAt: now - 1000,
      isSimulated: true,
    };
  }
  if (!IS_PROD && record.qaOverride === 'premium') {
    return {
      tier: 'PREMIUM_ACTIVE',
      showAds: false,
      daysRemaining: 0,
      trialEndsAt,
      isSimulated: true,
      licenseSubject: 'simulação@sempilha.app',
      licenseExpiresAt: null,
    };
  }

  if (
    verifiedLicense &&
    (verifiedLicense.exp === null || effectiveNow <= verifiedLicense.exp)
  ) {
    return {
      tier: 'PREMIUM_ACTIVE',
      showAds: false,
      daysRemaining: 0,
      trialEndsAt,
      isSimulated: false,
      licenseSubject: verifiedLicense.sub,
      licenseExpiresAt: verifiedLicense.exp,
    };
  }

  if (elapsed < TRIAL_DURATION_MS) {
    return {
      tier: 'TRIAL_ACTIVE',
      showAds: false,
      daysRemaining,
      trialEndsAt,
      isSimulated: false,
    };
  }

  return {
    tier: 'FREE_WITH_ADS',
    showAds: true,
    daysRemaining: 0,
    trialEndsAt,
    isSimulated: false,
  };
}

export function loadMonetization(now: number = Date.now()): StoredMonetization {
  const fallback: StoredMonetization = {
    firstSeenAt: now,
    maxSeenAt: now,
    licenseToken: '',
    qaOverride: 'auto',
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      saveMonetization(fallback);
      return fallback;
    }
    const parsed = JSON.parse(raw) as Partial<StoredMonetization>;
    const firstSeenAt =
      typeof parsed.firstSeenAt === 'number' && Number.isFinite(parsed.firstSeenAt)
        ? parsed.firstSeenAt
        : now;
    const prevMax =
      typeof parsed.maxSeenAt === 'number' && Number.isFinite(parsed.maxSeenAt)
        ? parsed.maxSeenAt
        : firstSeenAt;
    const qaOverride: QaMonetizationOverride =
      !IS_PROD &&
      (parsed.qaOverride === 'trial' ||
        parsed.qaOverride === 'ads' ||
        parsed.qaOverride === 'premium')
        ? parsed.qaOverride
        : 'auto';
    const next: StoredMonetization = {
      firstSeenAt,
      maxSeenAt: Math.max(prevMax, now, firstSeenAt),
      licenseToken: typeof parsed.licenseToken === 'string' ? parsed.licenseToken : '',
      qaOverride,
    };
    if (next.maxSeenAt !== prevMax || parsed.firstSeenAt !== firstSeenAt) {
      saveMonetization(next);
    }
    return next;
  } catch {
    return fallback;
  }
}

export function saveMonetization(next: StoredMonetization): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}
