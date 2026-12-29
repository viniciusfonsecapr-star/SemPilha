# Configurar Pagamentos e Anúncios — SemPilha Controle de TV

Este guia documenta a arquitetura real de monetização do **SemPilha Controle de TV** (Web + Android), os recursos provisionados no **Stripe Sandbox** e no **Supabase**, os pontos exatos para trocar IDs de teste de anúncios pelos IDs de produção e o roteiro de **Go-Live**.

> [!CAUTION]
> **Nunca** grave segredos (signing secret de webhook do Stripe, chaves secretas de API de teste/produção do Stripe, chave privada ECDSA PKCS#8 ou JWT de `service_role`) no repositório, em documentação ou em logs. Todos os segredos de backend residem exclusivamente em `sempilha_private.secrets` no Supabase.

---

## 1. Arquitetura de Monetização e Billing

### Regras de produto (Web e Android)
1. **Teste grátis de 7 dias sem anúncios:**
   - Calculado a partir de `firstSeenAt` salvo localmente (`localStorage` na Web, preferências no Android).
   - Proteção anti-rollback de relógio usando `effectiveNow = Math.max(now, maxSeenAt, firstSeenAt)`: atrasar a data do aparelho não estende o trial.
2. **Versão gratuita pós-dia 7:**
   - 100% das funções de controle remoto continuam liberadas gratuitamente.
   - Exibe um banner discreto na parte inferior (Web: `AdBannerSlot.tsx`; Android: `AdController.java` com AdMob).
   - **Nunca** exibe anúncios na aba **Gestos** (touchpad) nem durante o **Teste de qualidade gráfica** (`graphicsTest`).
   - No Android, quando o banner nativo do AdMob carrega (`onAdLoaded`), a WebView é notificada via `setNativeAdActive(true)` para ocultar o banner HTML fallback (`#adWrap`) e evitar banner duplo.
3. **SemPilha Premium — `R$ 4,99/mês`:**
   - Assinatura mensal recorrente via Stripe Checkout (Payment Link), com cancelamento a qualquer momento.
   - Remove definitivamente os anúncios enquanto a assinatura estiver ativa.
4. **QA / Simulação:**
   - Em **Ajustes**, há o seletor **Auto 7d / Trial / Pós-7d / Premium** para validar todos os estados visualmente sem esperar 7 dias.

### Fluxo ponta a ponta

```mermaid
sequenceDiagram
    participant App as App Android / Web
    participant Stripe as Stripe Checkout (Payment Link)
    participant Edge as Supabase Edge Function (sempilha-billing)
    participant DB as Supabase Postgres

    App->>Stripe: Abre Payment Link (R$ 4,99/mês)
    Stripe->>Edge: POST /webhook (Stripe-Signature HMAC-SHA256)
    Edge->>DB: Upsert em public.sempilha_subscriptions
    Stripe-->>App: Redireciona para /success?session_id={CHECKOUT_SESSION_ID}
    App->>Edge: GET /token?session_id=cs_...
    Edge->>DB: Consulta status + current_period_end + refresh_id
    Edge-->>App: Token SP1 assinado (ECDSA P-256)
    Note over App: Android abre sempilha://premium?token=...<br/>ou usuário cola o código SP1
    App->>Edge: POST /refresh { token } (quando <= 3 dias de exp ou expirado)
    Edge->>DB: Revalida refresh_id (rid)
    Edge-->>App: Novo token SP1 renovado (ou 403/404 se inativa)
```

### Tokens `SP1` e renovação automática
- Formato: `SP1.<payloadB64Url>.<sig64B64Url>`
- Algoritmo: **ECDSA P-256 (SHA-256)**; assinatura verificada offline tanto na Web (`crypto.subtle`) quanto no Android (`Monetization.java`).
- **Chave pública SPKI Base64 embarcada nos clientes** (pública, não é segredo):
  ```text
  MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAExQGHjY7/CREMzW3iWI4hT4D5L8bXLH15imFnkDCoVBEtS71UHOl5Tx2nZBIUiClNSag1yDDjbgfUREX5c0t34w==
  ```
- **Tolerância (grace period):** `exp = current_period_end + 3 dias` (`GRACE_MS = 3 * 86_400_000`). Caso `current_period_end` ainda não tenha chegado no webhook, assume-se `now + 30 dias + 3 dias`.
- **Renovação automática mensal (`/refresh`):**
  - Cada assinatura tem um `refresh_id` salvo em `public.sempilha_subscriptions` e incluído no payload do token como `rid`.
  - Sempre que o token está a **3 dias ou menos de expirar** (ou já expirou), Web (`App.tsx`) e Android (`BillingSync.java` no `onStart`) enviam `POST /refresh` com `{ "token": "<token SP1>" }`.
  - `200 OK`: atualiza o token salvo com a nova data de expiração.
  - `403` / `404`: assinatura cancelada/inativa/não encontrada — remove o token e volta ao estado normal (respeitando o trial ou exibindo anúncios).
  - Erro de rede: mantém o token atual silenciosamente para não punir usuário offline.
- **Ativação no Android:** deep link `sempilha://premium?token=...` (tratado em `Main.java` / `BillingSync.java`, com `android:launchMode="singleTask"`). A página `/success` também oferece botão **Copiar código** para colar manualmente no app ou na Web.
- **Ativação na Web:** leitura automática de `?sempilha_token=SP1...` ou `?session_id=cs_...` (polling em `/token?session_id=...`), além da colagem manual do código `SP1` no modal Premium.

---

## 2. Ambiente Atual — Stripe Sandbox e Supabase

### Stripe Sandbox (`livemode: false`)

| Recurso | Identificador / Valor |
| --- | --- |
| Conta (`stripe_context`) | `acct_1UrEbRA5zJMr0OTU` |
| Produto | `prod_VtOxAc9erHHqd6` (`SemPilha Premium`, `tax_code: "txcd_10103100"`) |
| Webhook | `we_1UrcA8A5zJMr0OTUNYdToPFX` (`https://grfolmnvxacyjvnuywzs.supabase.co/functions/v1/sempilha-billing/webhook`) |
| Redirecionamento pós-checkout | `https://grfolmnvxacyjvnuywzs.supabase.co/functions/v1/sempilha-billing/success?session_id={CHECKOUT_SESSION_ID}` |

#### Planos recorrentes provisionados (`tax_behavior: "inclusive"`, sem `automatic_tax`)

| Plano | Ciclo | Preço ID | Payment Link ID | Valor Total | Equiv./mês | Desconto | URL Checkout (Sandbox) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Mensal** | 1 mês | `price_1Url2YA5zJMr0OTUUx1PbdK3` | `plink_1Url39A5zJMr0OTU8kthm13C` | `R$ 7,99` | `R$ 7,99/mês` | — | `https://buy.stripe.com/test_aFa6oGa2PfBO6ih8AycV204` |
| **Trimestral** | 3 meses | `price_1Url2ZA5zJMr0OTUVO3wV1G6` | `plink_1Url39A5zJMr0OTUUWNdIzyH` | `R$ 19,90` | `R$ 6,63/mês` | **-17%** (R$ 4,07) | `https://buy.stripe.com/test_eVq28q7UH9dqbCBdUScV205` |
| **Semestral** | 6 meses | `price_1Url2ZA5zJMr0OTUqqUhtmH4` | `plink_1Url3AA5zJMr0OTUlA6T4TYi` | `R$ 34,90` | `R$ 5,82/mês` | **-27%** (R$ 13,04) | `https://buy.stripe.com/test_7sY3cu0sf75i7mldUScV206` |
| **Anual** ⭐ | 12 meses | `price_1Url2aA5zJMr0OTUA128hsMv` | `plink_1Url3BA5zJMr0OTU4sQRQ6cr` | `R$ 59,90` | `R$ 4,99/mês` | **-38%** (R$ 35,98) | `https://buy.stripe.com/test_9B600i8YLahufSR2cacV207` |

### Supabase (`grfolmnvxacyjvnuywzs`)

- **URL do projeto:** `https://grfolmnvxacyjvnuywzs.supabase.co`
- **Edge Function `sempilha-billing`** (`verify_jwt: false`, `ACTIVE`):
  `https://grfolmnvxacyjvnuywzs.supabase.co/functions/v1/sempilha-billing`
- **Rotas expostas:**

| Método | Rota | Finalidade |
| --- | --- | --- |
| `GET` | `/health` (ou raiz) | Verifica presença das 3 chaves (`hasPrivateKey`, `hasPublicKey`, `hasWebhookSecret`). |
| `POST` | `/webhook` | Recebe eventos do Stripe com verificação HMAC-SHA256 (`Stripe-Signature`, tolerância de 300s). |
| `GET` | `/token?session_id=cs_...` | Emite o token `SP1` quando a sessão estiver paga/ativa (`202` enquanto pendente, `403` se inativa). |
| `POST` | `/refresh` | Revalida a assinatura pelo `rid` do token (assinatura ECDSA checada mesmo se `exp` já venceu) e renova o `SP1`. |
| `GET` | `/success?session_id=cs_...` | Página HTML de ativação com polling em `/token`, botão **Ativar no App Android** (`sempilha://premium?token=...`) e cópia manual. |

- **Eventos de webhook tratados:**
  - `checkout.session.completed`
  - `customer.subscription.created`
  - `customer.subscription.updated`
  - `customer.subscription.deleted`
  - `invoice.paid`
  - `invoice.payment_failed`
- **Banco de dados:**
  - `sempilha_private.secrets`: armazena `sempilha_private_key_pkcs8_b64`, `sempilha_public_key_spki_b64` e `stripe_webhook_secret`.
  - `public.sempilha_subscriptions`: armazena status, `current_period_end`, `cancel_at_period_end` e `refresh_id` (com RLS ativo).
  - RPC `public.sempilha_get_secret(p_key text)`: leitura restrita usada pela Edge Function.

---

## 3. Limitação do Stripe Tax no Brasil

Durante o provisionamento no Stripe Sandbox, as chamadas `GetTaxSettings` e `GetTaxRegistrations` retornaram:

> `"Stripe Tax isn't yet supported for your country"`

Por causa dessa limitação do Stripe Tax para contas sediadas no Brasil:
- **Não** ative `automatic_tax` ao criar Payment Links ou Checkout Sessions nesta conta (a API falha/recusa para países sem suporte).
- O Produto foi configurado com `tax_code: "txcd_10103100"` e o Preço com `tax_behavior: "inclusive"` (`R$ 4,99` já com tributos incluídos), mantendo compatibilidade caso o suporte fiscal seja habilitado no futuro.
- Documentação oficial do Stripe para acompanhar suporte e configuração:
  [https://docs.stripe.com/tax/set-up](https://docs.stripe.com/tax/set-up)

---

## 4. Os 3 pontos para trocar os IDs de teste de anúncios pelos de produção

Atualmente, os projetos usam exclusivamente os **IDs de teste oficiais do Google** (seguros para desenvolvimento e QA):

| # | Plataforma / Arquivo | Chave / Constante | Valor de teste atual | O que colocar em produção |
| --- | --- | --- | --- | --- |
| 1 | Android — `AndroidManifest.xml` (em `build/showcase/android/` e espelho na raiz `BrisaControle/`) | `com.google.android.gms.ads.APPLICATION_ID` | `ca-app-pub-3940256099942544~3347511713` | App ID real do app no painel do **Google AdMob**. |
| 2 | Android — `src/AdController.java` (em `build/showcase/android/` e espelho na raiz `BrisaControle/`) | Banner Ad Unit ID | `ca-app-pub-3940256099942544/6300978111` | Bloco de anúncios **Banner** real criado no **Google AdMob**. |
| 3 | Web — `.env` em `build/showcase/` (modelo em `.env.example`) | `VITE_ADSENSE_CLIENT` e `VITE_ADSENSE_SLOT` | Vazias (usa banner house) | `ca-pub-...` e ID numérico do bloco de anúncio no **Google AdSense**. |

> [!TIP]
> Na Web, enquanto `VITE_ADSENSE_CLIENT` ou `VITE_ADSENSE_SLOT` estiverem vazias, o componente `AdBannerSlot.tsx` exibe automaticamente o banner próprio (*house ad*) convidando a assinar o SemPilha Premium. Assim que ambas forem definidas no `.env` e o build for refeito, o script `adsbygoogle.js` é carregado automaticamente.

---

## 5. Passo a passo para ir para produção (Go-Live)

1. **Ativar a conta Stripe no modo Live** e concluir verificação cadastral/bancária.
2. **Ativar meios de pagamento no Stripe Dashboard:**
   - Habilite **Cartão** e, conforme elegibilidade da conta/recorrência desejada, **Pix** e/ou **Boleto** em *Settings → Payment methods*.
3. **Recriar os recursos no modo Live (`livemode: true`):**
   - **Produto:** `SemPilha Premium` com `tax_code: "txcd_10103100"`.
   - **Preço:** `BRL`, `499` (`R$ 4,99`), recorrente mensal (`month`), `tax_behavior: "inclusive"`.
   - **Webhook:** apontando para `https://grfolmnvxacyjvnuywzs.supabase.co/functions/v1/sempilha-billing/webhook`, assinando os eventos `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid` e `invoice.payment_failed`.
   - **Payment Link:** **sem** `automatic_tax`, com `allow_promotion_codes: true` (opcional) e `after_completion` redirecionando para:
     `https://grfolmnvxacyjvnuywzs.supabase.co/functions/v1/sempilha-billing/success?session_id={CHECKOUT_SESSION_ID}`.
4. **Atualizar o segredo do webhook no Supabase (nunca no repositório):**
   - Copie o **Signing Secret** do webhook **Live** no painel do Stripe e atualize a linha `stripe_webhook_secret` na tabela `sempilha_private.secrets` pelo SQL Editor / dashboard seguro do Supabase.
   - Confirme em `GET https://grfolmnvxacyjvnuywzs.supabase.co/functions/v1/sempilha-billing/health` que `ok`, `hasPrivateKey`, `hasPublicKey` e `hasWebhookSecret` retornam `true`.
   - Não é necessário regenerar o par de chaves ECDSA `SP1` (a menos que haja suspeita de vazamento da chave privada).
5. **Trocar as URLs de checkout nos clientes:**
   - **Web:** configure `VITE_STRIPE_CHECKOUT_URL` no `.env` de produção (ou atualize `DEFAULT_BILLING_CONFIG.checkoutUrl` em `build/showcase/src/lib/monetization.ts`).
   - **Android:** atualize `Monetization.CHECKOUT_URL` em `build/showcase/android/src/Monetization.java` e espelhe em `BrisaControle/src/Monetization.java`.
6. **Trocar os 3 IDs de anúncios** da seção 4 pelos IDs reais de produção (AdMob + AdSense).
7. **Fazer build e validar:**
   - **Web:** `node scripts/monetization-test.mjs`, `bun run lint` e `bun run build`.
   - **Android (Windows PowerShell, requer JDK 17 + SDK Android):** `.\test.ps1`, `node design-test.cjs`, `node media-test.cjs` e `.\build.ps1` (executa `.\gradlew.bat assembleRelease --no-daemon` e verifica a assinatura do `BrisaControle-10.apk`).
   - Antes de publicar na Play Store, troque a assinatura local `build/debug.jks` por sua keystore de release segura (mantida fora do repositório) e mantenha `applicationId = "brisa.controle"` para não quebrar atualizações de usuários antigos.
8. **Fazer uma compra real de teste** (`R$ 4,99`) no modo Live, confirmar ativação via `/success` + deep link `sempilha://premium?token=...`, validar ausência de anúncios e depois cancelar/reembolsar pelo Stripe Dashboard se necessário.
