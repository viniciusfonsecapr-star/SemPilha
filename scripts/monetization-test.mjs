import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { generateKeypair, signLicenseToken } from './sempilha-license-tool.mjs';

import * as mod from '../src/lib/monetization.ts';

const {
  DAY_MS,
  TRIAL_DURATION_MS,
  REFRESH_WINDOW_MS,
  DEFAULT_BILLING_CONFIG,
  DEFAULT_BILLING_PLANS,
  DEFAULT_AD_CONFIG,
  computePlanDiscount,
  evaluateMonetization,
  verifyLicenseToken,
  shouldRefreshLicense,
  extractRefreshCandidate,
  SEMPILHA_PUBLIC_KEY_SPKI_B64,
} = mod;

function toBase64Url(buf) {
  return Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function signTokenWithRid(privateKeyPkcs8B64, payload) {
  const privateKey = crypto.createPrivateKey({
    key: Buffer.from(privateKeyPkcs8B64, 'base64'),
    format: 'der',
    type: 'pkcs8',
  });
  const payloadB64Url = toBase64Url(Buffer.from(JSON.stringify({ v: 1, plan: 'premium', ...payload }), 'utf8'));
  const signature = crypto.sign('sha256', Buffer.from(payloadB64Url, 'ascii'), {
    key: privateKey,
    dsaEncoding: 'ieee-p1363',
  });
  return `SP1.${payloadB64Url}.${toBase64Url(signature)}`;
}

let checks = 0;
function ok(cond, msg) {
  assert.ok(cond, msg);
  checks++;
}

const T0 = Date.UTC(2026, 11, 1, 12, 0, 0);

// 1. Day 0 -> TRIAL_ACTIVE, 7 days, no ads
{
  const snap = evaluateMonetization({ firstSeenAt: T0, maxSeenAt: T0, licenseToken: '', qaOverride: 'auto' }, null, T0);
  ok(snap.tier === 'TRIAL_ACTIVE', 'day 0 tier');
  ok(snap.showAds === false, 'day 0 showAds');
  ok(snap.daysRemaining === 7, 'day 0 daysRemaining');
  ok(snap.isSimulated === false, 'day 0 not simulated');
}

// 2. Day 6.5 -> TRIAL_ACTIVE, 1 day, no ads
{
  const now = T0 + 6.5 * DAY_MS;
  const snap = evaluateMonetization({ firstSeenAt: T0, maxSeenAt: now, licenseToken: '', qaOverride: 'auto' }, null, now);
  ok(snap.tier === 'TRIAL_ACTIVE', 'day 6.5 tier');
  ok(snap.showAds === false, 'day 6.5 showAds');
  ok(snap.daysRemaining === 1, 'day 6.5 daysRemaining');
}

// 3. Day 7.0 -> FREE_WITH_ADS, 0 days, showAds true
{
  const now = T0 + TRIAL_DURATION_MS;
  const snap = evaluateMonetization({ firstSeenAt: T0, maxSeenAt: now, licenseToken: '', qaOverride: 'auto' }, null, now);
  ok(snap.tier === 'FREE_WITH_ADS', 'day 7 tier');
  ok(snap.showAds === true, 'day 7 showAds');
  ok(snap.daysRemaining === 0, 'day 7 daysRemaining');
}

// 4. Clock rollback -> still FREE_WITH_ADS
{
  const rolledBackNow = T0 + DAY_MS;
  const snap = evaluateMonetization(
    { firstSeenAt: T0, maxSeenAt: T0 + 8 * DAY_MS, licenseToken: '', qaOverride: 'auto' },
    null,
    rolledBackNow,
  );
  ok(snap.tier === 'FREE_WITH_ADS', 'rollback tier');
  ok(snap.showAds === true, 'rollback showAds');
  ok(snap.daysRemaining === 0, 'rollback daysRemaining');
}

// 5. ECDSA P-256 verification (valid lifetime, valid expiring, tampered, wrong key, expired)
{
  const pair = generateKeypair();
  const otherPair = generateKeypair();
  const lifetime = signLicenseToken(pair.privateKeyPkcs8B64, { sub: 'vip@sempilha.app', iat: T0, exp: null });
  const expiring = signLicenseToken(pair.privateKeyPkcs8B64, { sub: 'mensal@sempilha.app', iat: T0, exp: T0 + 30 * DAY_MS });
  const expired = signLicenseToken(pair.privateKeyPkcs8B64, { sub: 'velho@sempilha.app', iat: T0, exp: T0 + 5 * DAY_MS });
  const wrongKeyToken = signLicenseToken(otherPair.privateKeyPkcs8B64, { sub: 'fake@sempilha.app', iat: T0, exp: null });

  const vLife = await verifyLicenseToken(lifetime, T0 + 100 * DAY_MS, pair.publicKeySpkiB64);
  ok(vLife && vLife.plan === 'premium' && vLife.sub === 'vip@sempilha.app', 'valid lifetime token');
  const snapLife = evaluateMonetization(
    { firstSeenAt: T0, maxSeenAt: T0 + 100 * DAY_MS, licenseToken: lifetime, qaOverride: 'auto' },
    vLife,
    T0 + 100 * DAY_MS,
  );
  ok(snapLife.tier === 'PREMIUM_ACTIVE' && snapLife.showAds === false, 'premium hides ads after day 7');

  const vExp = await verifyLicenseToken(expiring, T0 + 10 * DAY_MS, pair.publicKeySpkiB64);
  ok(vExp !== null && vExp.exp === T0 + 30 * DAY_MS, 'valid expiring token');

  const vExpired = await verifyLicenseToken(expired, T0 + 6 * DAY_MS, pair.publicKeySpkiB64);
  ok(vExpired === null, 'expired token rejected');

  const vWrongKey = await verifyLicenseToken(wrongKeyToken, T0, pair.publicKeySpkiB64);
  ok(vWrongKey === null, 'wrong key rejected');

  const flipMidChar = (s) => {
    const mid = Math.floor(s.length / 2);
    const next = s[mid] === 'A' ? 'B' : 'A';
    return `${s.slice(0, mid)}${next}${s.slice(mid + 1)}`;
  };
  const parts = lifetime.split('.');
  const badPayload = `${parts[0]}.${flipMidChar(parts[1])}.${parts[2]}`;
  ok((await verifyLicenseToken(badPayload, T0, pair.publicKeySpkiB64)) === null, 'tampered payload rejected');

  const badSig = `${parts[0]}.${parts[1]}.${flipMidChar(parts[2])}`;
  ok((await verifyLicenseToken(badSig, T0, pair.publicKeySpkiB64)) === null, 'tampered sig rejected');

  ok((await verifyLicenseToken('SP1.invalid', T0, pair.publicKeySpkiB64)) === null, 'malformed token rejected');
  ok((await verifyLicenseToken('', T0, pair.publicKeySpkiB64)) === null, 'empty token rejected');
  ok(
    SEMPILHA_PUBLIC_KEY_SPKI_B64 ===
      'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAExQGHjY7/CREMzW3iWI4hT4D5L8bXLH15imFnkDCoVBEtS71UHOl5Tx2nZBIUiClNSag1yDDjbgfUREX5c0t34w==',
    'embedded public key matches expected production/sandbox key',
  );

  // 5b. rid + shouldRefreshLicense + extractRefreshCandidate
  const ridToken = signTokenWithRid(pair.privateKeyPkcs8B64, {
    sub: 'assinante@sempilha.app',
    rid: 'sub_123456',
    iat: T0,
    exp: T0 + 30 * DAY_MS,
  });
  const vRid = await verifyLicenseToken(ridToken, T0 + 10 * DAY_MS, pair.publicKeySpkiB64);
  ok(vRid !== null && vRid.rid === 'sub_123456', 'rid preserved on verifyLicenseToken');
  ok(REFRESH_WINDOW_MS === 3 * DAY_MS, 'refresh window is 3 days');
  ok(shouldRefreshLicense(vRid, T0 + 10 * DAY_MS) === false, 'shouldRefreshLicense false when >3d left');
  ok(shouldRefreshLicense(vRid, T0 + 27 * DAY_MS) === true, 'shouldRefreshLicense true at exactly 3d left');
  ok(shouldRefreshLicense(vRid, T0 + 29 * DAY_MS) === true, 'shouldRefreshLicense true when <3d left');
  ok(shouldRefreshLicense(vLife, T0 + 100 * DAY_MS) === false, 'shouldRefreshLicense false without rid/exp');
  ok(shouldRefreshLicense(null, T0) === false, 'shouldRefreshLicense false for null');

  const expiredRidToken = signTokenWithRid(pair.privateKeyPkcs8B64, {
    sub: 'expirado@sempilha.app',
    rid: 'sub_expired_99',
    iat: T0,
    exp: T0 + 5 * DAY_MS,
  });
  ok(
    (await verifyLicenseToken(expiredRidToken, T0 + 10 * DAY_MS, pair.publicKeySpkiB64)) === null,
    'expired rid token rejected by verifyLicenseToken',
  );
  const candidate = extractRefreshCandidate(expiredRidToken);
  ok(
    candidate !== null && candidate.rid === 'sub_expired_99' && candidate.exp === T0 + 5 * DAY_MS,
    'extractRefreshCandidate decodes expired rid token',
  );
  ok(extractRefreshCandidate('SP1.invalid') === null, 'extractRefreshCandidate rejects malformed token');
  const lifeCandidate = extractRefreshCandidate(lifetime);
  ok(lifeCandidate !== null && lifeCandidate.rid === undefined && lifeCandidate.exp === null, 'extractRefreshCandidate handles lifetime without rid');
}

// 6. QA overrides
{
  for (const [override, tier, showAds] of [
    ['trial', 'TRIAL_ACTIVE', false],
    ['ads', 'FREE_WITH_ADS', true],
    ['premium', 'PREMIUM_ACTIVE', false],
  ]) {
    const snap = evaluateMonetization(
      { firstSeenAt: T0, maxSeenAt: T0 + 10 * DAY_MS, licenseToken: '', qaOverride: override },
      null,
      T0 + 10 * DAY_MS,
    );
    ok(snap.tier === tier && snap.showAds === showAds && snap.isSimulated === true, `qaOverride ${override}`);
  }
}

// 7. Billing & Ad defaults
{
  ok(DEFAULT_BILLING_CONFIG.provider === 'stripe', 'billing provider is stripe');
  ok(DEFAULT_BILLING_CONFIG.priceLabel === 'R$ 7,99/mês', 'billing priceLabel');
  ok(
    DEFAULT_BILLING_CONFIG.checkoutUrl.startsWith('https://buy.stripe.com/'),
    'billing checkoutUrl starts with https://buy.stripe.com/',
  );
  ok(
    typeof DEFAULT_BILLING_CONFIG.verifyEndpoint === 'string' &&
      DEFAULT_BILLING_CONFIG.verifyEndpoint.includes('sempilha-billing'),
    'billing verifyEndpoint includes sempilha-billing',
  );
  ok(DEFAULT_AD_CONFIG.provider === 'house', 'ad provider falls back to house without env');
  ok(DEFAULT_AD_CONFIG.houseBody.includes('R$ 4,99/mês'), 'ad houseBody references R$ 4,99/mês');
  ok(Array.isArray(DEFAULT_BILLING_PLANS) && DEFAULT_BILLING_PLANS.length === 4, '4 billing plans');
  const q = computePlanDiscount(1990, 3, 799);
  const s = computePlanDiscount(3490, 6, 799);
  const a = computePlanDiscount(5990, 12, 799);
  ok(q.savingsCents === 407 && q.discountPercent === 17, 'quarterly discount math');
  ok(s.savingsCents === 1304 && s.discountPercent === 27, 'semiannual discount math');
  ok(a.savingsCents === 3598 && a.discountPercent === 38, 'annual discount math');
  ok(
    DEFAULT_BILLING_PLANS.every((p) => p.checkoutUrl.startsWith('https://buy.stripe.com/')),
    'all 4 plans have Stripe checkout URLs',
  );
  ok(
    DEFAULT_BILLING_PLANS.find((p) => p.id === 'annual')?.recommended === true,
    'annual plan marked recommended',
  );
}

console.log(`Monetization Web OK: ${checks} checks passed`);
