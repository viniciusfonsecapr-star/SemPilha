# Site Unificado SemPilha (SemPilha OS + SemPilha Controle de TV)

Site estático leve (HTML, CSS e JavaScript puro) pronto para **GitHub Pages** ou hospedagem local, reunindo:

- **SemPilha OS** (launcher para Android TV / Google TV — destacado como **grátis para sempre**, com menção à futura versão paga opcional com funções extras).
- **SemPilha Controle de TV** (versão grátis com 7 dias sem anúncios + banners discretos após esse período, e **SemPilha Premium** com 4 ciclos de cobrança: mensal, trimestral, semestral e anual).
- **Integração de pagamento reaproveitada** do repositório unificado `SemPilha` (`Stripe Payment Links` + Edge Function `sempilha-billing` no Supabase + validação local ECDSA P-256 de licenças `SP1` + deep link `sempilha://premium?token=...`).

## Como preencher os preços e links do Stripe

Edite apenas o arquivo [`sempilha-config.js`](sempilha-config.js) na seção `billing.plans`. Para cada plano (`mensal`, `trimestral`, `semestral`, `anual`), preencha:

- `preco`: texto exibido no cartão (ex.: `"R$ 9,90"`). Enquanto estiver vazio (`""`), o site mostra `R$ —` e `"Preço a definir"`.
- `checkoutUrl`: link de pagamento HTTPS de produção do Stripe (`https://buy.stripe.com/...`). Enquanto estiver vazio (`""`), o botão exibe uma mensagem informativa em vez de quebrar a navegação.

> Nunca adicione chaves secretas (`sk_`, `whsec_`, chave privada ECDSA ou `service_role`) neste repositório.

## Como testar localmente

```powershell
# A partir da raiz do repositório SemPilha
node site\verify-site.mjs
npx serve site
```

## Como publicar no GitHub Pages

1. Suba o conteúdo da pasta `site/` para um repositório GitHub Pages (ou para a pasta `docs/` do repositório principal).
2. Ative **Settings → Pages** apontando para a branch/pasta correspondente.
3. No Stripe, configure o redirecionamento pós-checkout do Payment Link para:
   - `https://grfolmnvxacyjvnuywzs.supabase.co/functions/v1/sempilha-billing/success?session_id={CHECKOUT_SESSION_ID}`
   - ou diretamente para a URL deste site com `?session_id={CHECKOUT_SESSION_ID}` (o site valida e abre `sempilha://premium?token=...`).
