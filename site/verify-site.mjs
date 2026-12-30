import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

import { fileURLToPath } from "node:url";

const siteDir = path.dirname(fileURLToPath(import.meta.url));

const requiredAssets = [
  "assets/os/simbolo.svg",
  "assets/os/banner.png",
  "assets/os/inicio.jpg",
  "assets/os/avancado.jpg",
  "assets/os/grande.jpg",
  "assets/os/painel.jpg",
  "assets/os/entradas.jpg",
  "assets/os/qr-download-v09.png",
  "assets/controle/banner-hero-sempilha.jpg",
  "assets/controle/preview-controle.jpg",
  "assets/controle/preview-gestos.jpg",
  "assets/controle/preview-teclado.jpg",
  "assets/controle/preview-aparelhos.jpg",
  "assets/controle/tema-ciano.jpg",
  "assets/controle/banner-conexoes-temas.jpg",
  "assets/controle/qr-download-v010.png",
  "assets/controle/logo-horizontal.jpg",
];

const errors = [];
const assert = (cond, msg) => {
  if (!cond) errors.push(msg);
};

// 1. Verificar imagens
for (const rel of requiredAssets) {
  const full = path.join(siteDir, rel);
  if (!fs.existsSync(full)) {
    errors.push(`Imagem ausente: ${rel}`);
  } else {
    const stat = fs.statSync(full);
    assert(stat.size > 0, `Imagem vazia: ${rel}`);
  }
}

// 2. Verificar arquivos principais e ausência de preços fixos / segredos
const textFiles = ["index.html", "styles.css", "app.js", "sempilha-config.js", "README.md"];
const combined = {};
for (const f of textFiles) {
  const content = fs.readFileSync(path.join(siteDir, f), "utf8");
  combined[f] = content;
  assert(
    !/\bsk_(live|test)_[A-Za-z0-9]{10,}|\bwhsec_[A-Za-z0-9]{10,}|BEGIN [A-Z ]*PRIVATE KEY|\bsb_secret_[A-Za-z0-9]{10,}/i.test(content),
    `Possível segredo encontrado em ${f}`
  );
}

// 3. Avaliar sempilha-config.js em sandbox
const sandbox = { window: {} };
vm.runInNewContext(combined["sempilha-config.js"], sandbox);
const cfg = sandbox.window.SEMPILHA_CONFIG;
assert(Boolean(cfg), "SEMPILHA_CONFIG não definido");

if (cfg) {
  assert(
    cfg.downloads?.os?.apkUrl ===
      "https://github.com/viniciusfonsecapr-star/SemPilha-OS/releases/download/v0.9/tv.apk",
    "URL de download do SemPilha OS incorreta"
  );
  assert(
    cfg.downloads?.controle?.apkUrl ===
      "https://github.com/viniciusfonsecapr-star/SemPilha-Controle/releases/download/v0.10/SemPilha-10.apk",
    "URL de download do SemPilha Controle incorreta"
  );
  assert(
    typeof cfg.billing?.verifyBaseUrl === "string" &&
      cfg.billing.verifyBaseUrl.includes("sempilha-billing"),
    "Endpoint sempilha-billing ausente"
  );
  assert(
    cfg.billing?.deepLinkBase === "sempilha://premium",
    "Deep link sempilha://premium ausente"
  );

  const expectedPlans = {
    mensal: "R$ 7,99",
    trimestral: "R$ 19,90",
    semestral: "R$ 34,90",
    anual: "R$ 59,90",
  };
  const plans = cfg.billing?.plans || [];
  assert(plans.length === 4, `Esperado 4 planos, encontrado ${plans.length}`);
  for (const [id, expectedPrice] of Object.entries(expectedPlans)) {
    const plan = plans.find((p) => p.id === id);
    assert(Boolean(plan), `Plano '${id}' ausente`);
    if (plan) {
      assert(
        plan.preco === expectedPrice,
        `Plano '${id}' deveria ter preco '${expectedPrice}', encontrado '${plan.preco}'`
      );
      assert(
        typeof plan.checkoutUrl === "string" &&
          plan.checkoutUrl.startsWith("https://buy.stripe.com/") &&
          !plan.checkoutUrl.includes("/test_"),
        `Plano '${id}' sem checkoutUrl Stripe Live válido`
      );
    }
  }
}

// 4. Verificar referências obrigatórias em index.html e app.js
assert(
  combined["index.html"].includes("grátis para sempre") ||
    combined["index.html"].includes("Grátis para sempre"),
  "Falta destaque de 'grátis para sempre' em index.html"
);
assert(
  combined["index.html"].includes('data-view="hub"') &&
    combined["index.html"].includes('data-view="os"') &&
    combined["index.html"].includes('data-view="controle"'),
  "Faltam as 3 visões isoladas (hub, os, controle) em index.html"
);
assert(
  combined["index.html"].includes("Quero um sistema para minha TV") &&
    combined["index.html"].includes("Quero um controle de TV"),
  "Faltam os botões interativos principais do menu em index.html"
);
assert(
  combined["index.html"].includes("banner-hero-sempilha.jpg"),
  "Banner horizontal banner-hero-sempilha.jpg ausente no Hub"
);
assert(
  combined["styles.css"].includes("text-wrap: balance") &&
    combined["styles.css"].includes("scroll-margin-top"),
  "Faltam regras de tipografia/ancoragem (text-wrap: balance / scroll-margin-top) em styles.css"
);
const imgTags = combined["index.html"].match(/<img\b[^>]*>/g) || [];
for (const tag of imgTags) {
  assert(/\bwidth="\d+"/.test(tag) && /\bheight="\d+"/.test(tag), `Imagem sem width/height: ${tag}`);
  assert(/\balt="/.test(tag), `Imagem sem alt: ${tag}`);
}
assert(
  !/>\s*[^<]*\.\.\.[^<]*</.test(combined["index.html"]),
  "Encontradas reticências '...' no texto visível de index.html (use '…')"
);
assert(
  combined["app.js"].includes("sempilha-billing") ||
    combined["app.js"].includes("verifyBaseUrl"),
  "app.js não usa verifyBaseUrl"
);
assert(
  combined["app.js"].includes("deepLinkBase"),
  "app.js não usa deepLinkBase"
);

assert(
  fs.existsSync(path.join(siteDir, "app-ads.txt")) &&
    fs.readFileSync(path.join(siteDir, "app-ads.txt"), "utf8").includes("pub-3561706587122589"),
  "app-ads.txt ausente ou sem publisher ID do AdMob"
);

if (errors.length > 0) {
  console.error("FALHAS ENCONTRADAS:");
  for (const e of errors) console.error(" - " + e);
  process.exit(1);
}

console.log(
  `OK: ${requiredAssets.length} imagens verificadas, 4 planos com preços oficiais e links Stripe válidos, zero segredos, links GitHub e integração sempilha-billing confirmados.`
);
