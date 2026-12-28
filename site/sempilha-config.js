/**
 * Configuração centralizada do ecossistema SemPilha (Site + Downloads + Pagamentos).
 *
 * COMO ATUALIZAR PREÇOS E LINKS DE PAGAMENTO DO SEMPILHA CONTROLE PREMIUM:
 * 1. Preencha o campo `preco` (ex.: "R$ 9,90") em cada plano abaixo.
 * 2. Preencha o campo `checkoutUrl` com o Stripe Payment Link de produção (`https://buy.stripe.com/...`).
 * 3. Mantenha o redirecionamento pós-checkout do Payment Link apontando para:
 *    `${billing.verifyBaseUrl}/success?session_id={CHECKOUT_SESSION_ID}`
 *    (ou para este site com `?session_id={CHECKOUT_SESSION_ID}` para ativar aqui mesmo).
 *
 * IMPORTANTE:
 * - Nunca coloque chaves secretas (`sk_`, `whsec_`, chave privada ECDSA ou service_role) neste arquivo.
 * - O SemPilha OS permanece sempre gratuito; os planos abaixo se aplicam apenas ao SemPilha Controle Premium.
 */
window.SEMPILHA_CONFIG = {
  brand: {
    name: "SemPilha",
    tagline: "Sua TV e seu celular, sem pilha e sem complicação.",
  },

  downloads: {
    os: {
      name: "SemPilha OS",
      version: "v0.9",
      minAndroid: "Android TV / Google TV 6+",
      apkName: "tv.apk",
      apkUrl: "https://github.com/viniciusfonsecapr-star/Sem-Pilha-OS/releases/download/v0.9/tv.apk",
      releaseUrl: "https://github.com/viniciusfonsecapr-star/Sem-Pilha-OS/releases/tag/v0.9",
      repoUrl: "https://github.com/viniciusfonsecapr-star/Sem-Pilha-OS",
      issuesUrl: "https://github.com/viniciusfonsecapr-star/Sem-Pilha-OS/issues",
      previewUrl: "https://viniciusfonsecapr-star.github.io/Sem-Pilha-OS/Previa.html",
      sizeLabel: "54 KB",
      sha256: "ECCA6F8393599DEE5E071F8916F009F8BC8D935F885897C69FBE9164E7F86D35",
    },
    controle: {
      name: "SemPilha Controle de TV",
      version: "v0.10",
      minAndroid: "Android 9+",
      apkName: "SemPilha-10.apk",
      apkUrl: "https://github.com/viniciusfonsecapr-star/SemPilha/releases/download/v0.10/SemPilha-10.apk",
      releaseUrl: "https://github.com/viniciusfonsecapr-star/SemPilha/releases/tag/v0.10",
      repoUrl: "https://github.com/viniciusfonsecapr-star/SemPilha",
      sourceRepoUrl: "https://github.com/viniciusfonsecapr-star/BrisaControle",
      issuesUrl: "https://github.com/viniciusfonsecapr-star/SemPilha/issues",
      sizeLabel: "14,2 MB",
      sha256: "8E543D3E8AB99B6109AB23F6A847E44F28DA9F8259F784E39846282BD302967C",
    },
  },

  billing: {
    // Mesma Edge Function Supabase usada por `BrisaControle/src/Monetization.java` e `BillingSync.java`
    verifyBaseUrl: "https://grfolmnvxacyjvnuywzs.supabase.co/functions/v1/sempilha-billing",
    // Chave PÚBLICA SPKI Base64 (ECDSA P-256) para validar tokens `SP1` no navegador. Não é segredo.
    publicKeySpkiB64:
      "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAExQGHjY7/CREMzW3iWI4hT4D5L8bXLH15imFnkDCoVBEtS71UHOl5Tx2nZBIUiClNSag1yDDjbgfUREX5c0t34w==",
    deepLinkBase: "sempilha://premium",
    trialDays: 7,

    // Preços e Payment Links espelhados de `BrisaControle/src/Monetization.java` e
    // `build/showcase/src/lib/monetization.ts`.
    // ATENÇÃO: as URLs abaixo são links Stripe Sandbox (`test_...`). Troque pelos links Live
    // (`https://buy.stripe.com/...` sem `test_`) no Go-Live.
    plans: [
      {
        id: "mensal",
        nome: "Mensal",
        periodicidade: "por mês",
        cicloLabel: "Cobrança a cada mês",
        descricao: "Flexibilidade total para remover anúncios mês a mês, sem fidelidade.",
        preco: "R$ 7,99",
        equivalenteMensal: "R$ 7,99/mês",
        economia: "Sem fidelidade",
        checkoutUrl: "https://buy.stripe.com/test_aFa6oGa2PfBO6ih8AycV204",
        destaque: false,
        badge: "1 mês",
      },
      {
        id: "trimestral",
        nome: "Trimestral",
        periodicidade: "a cada 3 meses",
        cicloLabel: "Cobrança a cada 3 meses",
        descricao: "Praticidade trimestral para usar o controle sem anúncios na sala.",
        preco: "R$ 19,90",
        equivalenteMensal: "R$ 6,63/mês",
        economia: "Economize R$ 4,07",
        checkoutUrl: "https://buy.stripe.com/test_eVq28q7UH9dqbCBdUScV205",
        destaque: false,
        badge: "-17%",
      },
      {
        id: "semestral",
        nome: "Semestral",
        periodicidade: "a cada 6 meses",
        cicloLabel: "Cobrança a cada 6 meses",
        descricao: "Seis meses contínuos sem anúncios em uma única renovação.",
        preco: "R$ 34,90",
        equivalenteMensal: "R$ 5,82/mês",
        economia: "Economize R$ 13,04",
        checkoutUrl: "https://buy.stripe.com/test_7sY3cu0sf75i7mldUScV206",
        destaque: false,
        badge: "-27%",
      },
      {
        id: "anual",
        nome: "Anual",
        periodicidade: "por ano",
        cicloLabel: "Cobrança a cada 12 meses",
        descricao: "A opção mais prática e econômica para quem usa o SemPilha todos os dias.",
        preco: "R$ 59,90",
        equivalenteMensal: "R$ 4,99/mês",
        economia: "Economize R$ 35,98",
        checkoutUrl: "https://buy.stripe.com/test_9B600i8YLahufSR2cacV207",
        destaque: true,
        badge: "Melhor valor · -38%",
      },
    ],
  },
};
