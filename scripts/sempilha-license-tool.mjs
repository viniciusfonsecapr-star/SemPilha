#!/usr/bin/env node
/**
 * Utilitário de geração de chaves ECDSA P-256 e emissão de tokens SemPilha Premium (`SP1`).
 *
 * Uso:
 *   node scripts/sempilha-license-tool.mjs --gen-keypair
 *     Imprime a chave pública SPKI (Base64) para embutir em `src/lib/monetization.ts`
 *     e `android/src/Monetization.java`, e a chave privada PKCS8 (Base64) para guardar
 *     EM SEGREDO fora do repositório (ex.: variável de ambiente no webhook de pagamento).
 *
 *   SEMPILHA_PRIVATE_KEY_PKCS8_B64="..." node scripts/sempilha-license-tool.mjs --sign [--sub email] [--days 30]
 *     Emite um token `SP1.<payloadB64Url>.<sig64B64Url>` vitalício (sem --days) ou com expiração.
 */
import crypto from 'node:crypto';

function toBase64Url(buf) {
  return Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function generateKeypair() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', {
    namedCurve: 'prime256v1',
  });
  return {
    publicKeySpkiB64: publicKey.export({ type: 'spki', format: 'der' }).toString('base64'),
    privateKeyPkcs8B64: privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64'),
  };
}

export function signLicenseToken(privateKeyPkcs8B64, { sub = 'cliente@sempilha.app', exp = null, iat = Date.now() } = {}) {
  const privateKey = crypto.createPrivateKey({
    key: Buffer.from(privateKeyPkcs8B64, 'base64'),
    format: 'der',
    type: 'pkcs8',
  });
  const payload = { v: 1, plan: 'premium', sub, iat, exp };
  const payloadB64Url = toBase64Url(Buffer.from(JSON.stringify(payload), 'utf8'));
  const signature = crypto.sign('sha256', Buffer.from(payloadB64Url, 'ascii'), {
    key: privateKey,
    dsaEncoding: 'ieee-p1363',
  });
  return `SP1.${payloadB64Url}.${toBase64Url(signature)}`;
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}` || process.argv[1]?.endsWith('sempilha-license-tool.mjs')) {
  const args = process.argv.slice(2);
  if (args.includes('--gen-keypair')) {
    const pair = generateKeypair();
    console.log(JSON.stringify(pair, null, 2));
  } else if (args.includes('--sign')) {
    const priv = process.env.SEMPILHA_PRIVATE_KEY_PKCS8_B64;
    if (!priv) {
      console.error('Defina SEMPILHA_PRIVATE_KEY_PKCS8_B64 no ambiente para assinar tokens.');
      process.exit(1);
    }
    const subIdx = args.indexOf('--sub');
    const daysIdx = args.indexOf('--days');
    const sub = subIdx >= 0 && args[subIdx + 1] ? args[subIdx + 1] : 'cliente@sempilha.app';
    const days = daysIdx >= 0 && args[daysIdx + 1] ? Number(args[daysIdx + 1]) : null;
    const now = Date.now();
    const exp = days && Number.isFinite(days) && days > 0 ? now + Math.round(days * 86_400_000) : null;
    console.log(signLicenseToken(priv, { sub, iat: now, exp }));
  } else {
    console.log('Uso: --gen-keypair | --sign [--sub nome] [--days N]');
  }
}
