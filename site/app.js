(() => {
  "use strict";

  const CFG = window.SEMPILHA_CONFIG;
  if (!CFG) {
    console.error("sempilha-config.js não carregado.");
    return;
  }

  /* ------------------------------------------------------------------
   * 1. Tema Fósforo Verde / Fósforo Ciano
   * ------------------------------------------------------------------ */
  const themeToggle = document.getElementById("themeToggle");
  const themeLabel = document.getElementById("themeLabel");

  function applyTheme(theme) {
    const isCyan = theme === "ciano";
    document.documentElement.setAttribute("data-theme", isCyan ? "ciano" : "verde");
    if (themeToggle) themeToggle.setAttribute("aria-pressed", String(isCyan));
    if (themeLabel) themeLabel.textContent = isCyan ? "Fósforo Ciano" : "Fósforo Verde";
    try {
      localStorage.setItem("sempilha-theme", isCyan ? "ciano" : "verde");
    } catch (_) {
      // Armazenamento indisponível em navegação restrita.
    }
  }

  let savedTheme = "verde";
  try {
    savedTheme = localStorage.getItem("sempilha-theme") || "verde";
  } catch (_) {
    savedTheme = "verde";
  }
  applyTheme(savedTheme);

  if (themeToggle) {
    themeToggle.addEventListener("click", () => {
      const current = document.documentElement.getAttribute("data-theme");
      applyTheme(current === "ciano" ? "verde" : "ciano");
    });
  }

  /* ------------------------------------------------------------------
   * 1b. Navegação entre visões isoladas (Hub / SemPilha OS / Controle)
   * ------------------------------------------------------------------ */
  const VIEW_HASHES = { hub: "inicio", os: "os", controle: "controle" };
  const viewPanels = Array.from(document.querySelectorAll("[data-view]"));
  const viewButtons = Array.from(document.querySelectorAll("[data-view-btn]"));

  function resolveViewFromHash() {
    const h = (window.location.hash || "").replace(/^#/, "").toLowerCase();
    if (h === "os" || h === "download-os") return "os";
    if (h === "controle" || h === "planos" || h === "ativacao" || h === "download-controle") {
      return "controle";
    }
    return "hub";
  }

  function setActiveView(viewName, { updateHash = true, scroll = true, scrollToId = null } = {}) {
    const target = VIEW_HASHES[viewName] ? viewName : "hub";
    viewPanels.forEach((panel) => {
      const match = panel.getAttribute("data-view") === target;
      panel.hidden = !match;
    });
    viewButtons.forEach((btn) => {
      const match = btn.getAttribute("data-view-btn") === target;
      btn.classList.toggle("is-active", match);
      btn.setAttribute("aria-selected", String(match));
    });

    if (updateHash && window.history && window.history.replaceState) {
      const nextHash = `#${VIEW_HASHES[target]}`;
      if (window.location.hash !== nextHash) {
        window.history.replaceState(null, "", nextHash);
      }
    }

    if (scrollToId) {
      const el = document.getElementById(scrollToId);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    } else if (scroll) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  viewButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      setActiveView(btn.getAttribute("data-view-btn"));
    });
  });

  document.querySelectorAll("[data-go-view]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      setActiveView(el.getAttribute("data-go-view"));
    });
  });

  window.addEventListener("hashchange", () => {
    setActiveView(resolveViewFromHash(), { updateHash: false, scroll: true });
  });

  setActiveView(resolveViewFromHash(), { updateHash: false, scroll: false });

  /* ------------------------------------------------------------------
   * 2. Vincular links de download a partir de sempilha-config.js
   * ------------------------------------------------------------------ */
  function getByPath(obj, path) {
    return path.split(".").reduce((acc, part) => (acc ? acc[part] : undefined), obj);
  }

  document.querySelectorAll("[data-config-href]").forEach((el) => {
    const val = getByPath(CFG, el.getAttribute("data-config-href"));
    if (typeof val === "string" && /^https?:\/\//i.test(val)) {
      el.setAttribute("href", val);
    }
  });

  const ctrlShaEl = document.getElementById("ctrlSha256");
  const ctrlShaVal = getByPath(CFG, "downloads.controle.sha256");
  const ctrlApkName = getByPath(CFG, "downloads.controle.apkName") || "SemPilha-10.apk";
  if (ctrlShaEl && typeof ctrlShaVal === "string" && ctrlShaVal.trim()) {
    ctrlShaEl.textContent = `Get-FileHash .\\${ctrlApkName} -Algorithm SHA256\n${ctrlShaVal.trim()}`;
  }

  /* ------------------------------------------------------------------
   * 3. Galerias interativas (SemPilha OS + SemPilha Controle)
   * ------------------------------------------------------------------ */
  const OS_SCREENS = {
    inicio: {
      src: "assets/os/inicio.jpg",
      alt: "Tela inicial simples do SemPilha OS exibindo os aplicativos favoritos",
      caption: "Modo Simples: até cinco favoritos em destaque e dica no rodapé acompanhando o foco.",
    },
    avancado: {
      src: "assets/os/avancado.jpg",
      alt: "Barra de favoritos do modo Avançado no SemPilha OS",
      caption: "Modo Avançado: segure OK para mover, trocar ou remover um favorito sem desinstalar o app.",
    },
    grande: {
      src: "assets/os/grande.jpg",
      alt: "Grade de aplicativos do SemPilha OS com texto grande ativado",
      caption: "Texto Grande (Aa): aumenta títulos, nomes e dicas, passando a grade de 6 para 5 colunas.",
    },
    painel: {
      src: "assets/os/painel.jpg",
      alt: "Painel rápido do SemPilha OS com rede, som e atalhos",
      caption: "Painel Rápido: no modo Avançado, pressione ↑ nos favoritos para acessar rede, som e entradas.",
    },
    entradas: {
      src: "assets/os/entradas.jpg",
      alt: "Atalhos de entradas HDMI no SemPilha OS",
      caption: "Entradas HDMI: atalhos diretos para alternar entre console, decodificador e outros aparelhos.",
    },
  };

  const CTRL_SCREENS = {
    controle: {
      src: "assets/controle/preview-controle.jpg",
      alt: "Aba Controle do SemPilha Controle de TV com D-pad fosforescente",
      caption: "Aba Controle: D-pad circular fosforescente, VOL/CH verticais, mudo e controles de mídia.",
    },
    gestos: {
      src: "assets/controle/preview-gestos.jpg",
      alt: "Aba Gestos do SemPilha Controle de TV com touchpad pontilhado",
      caption: "Aba Gestos: touchpad pontilhado amplo para navegar sem olhar — com banner discreto proporcional separado abaixo do dock.",
    },
    teclado: {
      src: "assets/controle/preview-teclado.jpg",
      alt: "Aba Teclado do SemPilha Controle de TV com teclado QWERTY integrado",
      caption: "Aba Teclado: campo de busca e teclado QWERTY escuro integrado com opção de teclado nativo.",
    },
    aparelhos: {
      src: "assets/controle/preview-aparelhos.jpg",
      alt: "Aba Aparelhos do SemPilha Controle de TV com busca na rede",
      caption: "Aba Aparelhos: lista de TVs e projetores com badges Wi-Fi, Infravermelho e Bluetooth.",
    },
    ciano: {
      src: "assets/controle/tema-ciano.jpg",
      alt: "Visual do Tema Fósforo Ciano do SemPilha Controle de TV",
      caption: "Tema Fósforo Ciano: opção alternativa de alto contraste disponível em Ajustes.",
    },
  };

  function bindTablistKeyboard(tablist) {
    const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));
    if (tabs.length < 2) return;
    tablist.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      const idx = tabs.indexOf(document.activeElement);
      if (idx === -1) return;
      e.preventDefault();
      const nextIdx =
        e.key === "ArrowRight" ? (idx + 1) % tabs.length : (idx - 1 + tabs.length) % tabs.length;
      tabs[nextIdx].focus();
      tabs[nextIdx].click();
    });
  }

  document.querySelectorAll('[role="tablist"]').forEach(bindTablistKeyboard);

  function bindGallery(attr, map, imgId, captionId) {
    const buttons = Array.from(document.querySelectorAll(`[${attr}]`));
    const img = document.getElementById(imgId);
    const caption = document.getElementById(captionId);
    if (!buttons.length || !img || !caption) return;

    buttons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute(attr);
        const item = map[key];
        if (!item) return;
        buttons.forEach((b) => b.setAttribute("aria-selected", String(b === btn)));
        img.src = item.src;
        img.alt = item.alt;
        caption.textContent = item.caption;
      });
    });
  }

  bindGallery("data-os-tab", OS_SCREENS, "osGalleryImg", "osGalleryCaption");
  bindGallery("data-ctrl-tab", CTRL_SCREENS, "ctrlGalleryImg", "ctrlGalleryCaption");

  /* ------------------------------------------------------------------
   * 4. Planos Premium dinâmicos (preços vazios / configuráveis)
   * ------------------------------------------------------------------ */
  const plansGrid = document.getElementById("plansGrid");
  const planFeedback = document.getElementById("planFeedback");

  function showPlanFeedback(message, kind = "info") {
    if (!planFeedback) return;
    planFeedback.textContent = message;
    planFeedback.className = `feedback-banner is-visible is-${kind}`;
  }

  function isSafeHttpsUrl(value) {
    if (typeof value !== "string") return false;
    try {
      const parsed = new URL(value.trim());
      return parsed.protocol === "https:";
    } catch (_) {
      return false;
    }
  }

  function renderPlans() {
    if (!plansGrid) return;
    plansGrid.innerHTML = "";

    const plans = Array.isArray(CFG.billing && CFG.billing.plans) ? CFG.billing.plans : [];
    plans.forEach((plan) => {
      const card = document.createElement("article");
      card.className = `plan-card${plan.destaque ? " is-featured" : ""}`;
      card.dataset.planId = plan.id;

      const top = document.createElement("div");
      top.className = "plan-top";

      const title = document.createElement("h4");
      title.className = "plan-name";
      title.textContent = plan.nome;
      top.appendChild(title);

      if (plan.badge) {
        const badge = document.createElement("span");
        badge.className = "plan-badge";
        badge.textContent = plan.badge;
        top.appendChild(badge);
      }

      const precoLimpo = typeof plan.preco === "string" ? plan.preco.trim() : "";
      const checkoutValido = isSafeHttpsUrl(plan.checkoutUrl);

      const priceSlot = document.createElement("div");
      priceSlot.className = `plan-price-slot${precoLimpo ? " has-price" : ""}`;

      const priceVal = document.createElement("div");
      priceVal.className = "plan-price-value";
      priceVal.textContent = precoLimpo || "R$\u00A0—";

      const priceCycle = document.createElement("div");
      priceCycle.className = "plan-price-cycle";
      if (precoLimpo) {
        const showEquiv =
          typeof plan.equivalenteMensal === "string" &&
          plan.equivalenteMensal.trim() &&
          plan.id !== "mensal";
        priceCycle.textContent = showEquiv
          ? `${plan.periodicidade} · ${plan.equivalenteMensal.trim()}`
          : plan.periodicidade;
      } else {
        priceCycle.textContent = `Preço a definir (${plan.periodicidade})`;
      }

      priceSlot.append(priceVal, priceCycle);

      if (typeof plan.economia === "string" && plan.economia.trim()) {
        const savingsEl = document.createElement("div");
        const isSaving = /^economize/i.test(plan.economia.trim());
        savingsEl.className = `plan-savings${isSaving ? " is-saving" : ""}`;
        savingsEl.textContent = plan.economia.trim();
        priceSlot.appendChild(savingsEl);
      }

      const desc = document.createElement("p");
      desc.className = "plan-desc";
      desc.textContent = plan.descricao;

      const meta = document.createElement("div");
      meta.className = "plan-meta";
      meta.textContent = plan.cicloLabel;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `btn btn-block ${plan.destaque ? "btn-primary" : "btn-secondary"}`;
      btn.textContent = checkoutValido
        ? precoLimpo
          ? `Assinar ${plan.nome} · ${precoLimpo}`
          : `Assinar ${plan.nome}`
        : `Plano ${plan.nome} em breve`;

      btn.addEventListener("click", () => {
        if (checkoutValido) {
          window.open(plan.checkoutUrl.trim(), "_blank", "noopener,noreferrer");
          showPlanFeedback(
            `Checkout do plano ${plan.nome} aberto em nova aba. Após o pagamento, volte aqui ou use o link recebido para ativar o SemPilha Premium no app.`,
            "success"
          );
        } else {
          showPlanFeedback(
            `O valor e o link Stripe do plano ${plan.nome} (${plan.periodicidade}) ainda estão vazios. Assim que forem definidos em sempilha-config.js, este botão abrirá o checkout automaticamente.`,
            "info"
          );
        }
      });

      card.append(top, priceSlot, desc, meta, btn);
      plansGrid.appendChild(card);
    });
  }

  renderPlans();

  /* ------------------------------------------------------------------
   * 5. Integração Stripe + Supabase `sempilha-billing` + verificação SP1
   * ------------------------------------------------------------------ */
  const activateForm = document.getElementById("activateForm");
  const licenseInput = document.getElementById("licenseInput");
  const activateBtn = document.getElementById("activateBtn");
  const licenseResult = document.getElementById("licenseResult");
  const licenseMessage = document.getElementById("licenseMessage");
  const licenseActions = document.getElementById("licenseActions");

  function b64ToBytes(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function b64UrlToBytes(b64url) {
    if (typeof b64url !== "string" || !/^[A-Za-z0-9_-]+$/.test(b64url)) {
      throw new Error("Base64URL inválido");
    }
    const padded = b64url.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(b64url.length / 4) * 4, "=");
    return b64ToBytes(padded);
  }

  async function verifySp1Token(token) {
    const clean = (token || "").trim();
    if (!clean || clean.length > 2048) return { ok: false, reason: "Código vazio ou grande demais." };

    const parts = clean.split(".");
    if (parts.length !== 3 || parts[0] !== "SP1") {
      return { ok: false, reason: "Formato esperado: SP1.<dados>.<assinatura>." };
    }

    if (!window.crypto || !window.crypto.subtle) {
      return { ok: false, reason: "Seu navegador não suporta verificação criptográfica Web Crypto." };
    }

    try {
      const sig64 = b64UrlToBytes(parts[2]);
      if (sig64.length !== 64) {
        return { ok: false, reason: "Tamanho da assinatura ECDSA inválido." };
      }

      const spkiBytes = b64ToBytes(CFG.billing.publicKeySpkiB64);
      const pubKey = await window.crypto.subtle.importKey(
        "spki",
        spkiBytes,
        { name: "ECDSA", namedCurve: "P-256" },
        false,
        ["verify"]
      );

      const dataBytes = new TextEncoder().encode(parts[1]);
      const valid = await window.crypto.subtle.verify(
        { name: "ECDSA", hash: "SHA-256" },
        pubKey,
        sig64,
        dataBytes
      );

      if (!valid) return { ok: false, reason: "Assinatura criptográfica inválida." };

      const payloadJson = new TextDecoder().decode(b64UrlToBytes(parts[1]));
      const payload = JSON.parse(payloadJson);

      if (payload.v !== 1 || payload.plan !== "premium" || payload.iat == null) {
        return { ok: false, reason: "Dados da licença incompatíveis com o SemPilha Premium." };
      }

      if (payload.exp != null && Date.now() > Number(payload.exp)) {
        return { ok: false, reason: "Esta licença SemPilha Premium está expirada." };
      }

      return { ok: true, token: clean, payload };
    } catch (_) {
      return { ok: false, reason: "Não foi possível validar o código SP1." };
    }
  }

  function renderLicenseResult({ kind, message, token }) {
    if (!licenseResult || !licenseMessage || !licenseActions) return;
    licenseResult.className = `license-result is-visible is-${kind}`;
    licenseMessage.textContent = message;
    licenseActions.innerHTML = "";

    if (token) {
      const deepLink = document.createElement("a");
      deepLink.className = "btn btn-primary btn-sm";
      deepLink.href = `${CFG.billing.deepLinkBase}?token=${encodeURIComponent(token)}`;
      deepLink.textContent = "Abrir e ativar no App Android";

      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "btn btn-secondary btn-sm";
      copyBtn.textContent = "Copiar código SP1";
      copyBtn.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(token);
          copyBtn.textContent = "Código copiado!";
          setTimeout(() => {
            copyBtn.textContent = "Copiar código SP1";
          }, 2200);
        } catch (_) {
          if (licenseInput) {
            licenseInput.value = token;
            licenseInput.select();
          }
          copyBtn.textContent = "Selecionado no campo acima";
        }
      });

      licenseActions.append(deepLink, copyBtn);
    }
  }

  async function redeemSessionId(sessionId) {
    const endpoint = `${CFG.billing.verifyBaseUrl}/token?session_id=${encodeURIComponent(sessionId)}`;
    renderLicenseResult({
      kind: "info",
      message: "Confirmando assinatura junto ao servidor SemPilha…",
    });

    for (let attempt = 0; attempt < 8; attempt++) {
      try {
        const res = await fetch(endpoint, { method: "GET" });
        if (res.status === 200) {
          const data = await res.json();
          if (data && data.active && data.token) {
            const check = await verifySp1Token(data.token);
            if (check.ok) {
              const expText = check.payload.exp
                ? ` Válida até ${new Date(Number(check.payload.exp)).toLocaleDateString("pt-BR")}.`
                : "";
              renderLicenseResult({
                kind: "valid",
                message: `SemPilha Premium confirmado e verificado.${expText}`,
                token: check.token,
              });
              return;
            }
          }
        } else if (res.status === 403 || res.status === 404) {
          renderLicenseResult({
            kind: "error",
            message: "Assinatura não encontrada ou inativa para esta sessão.",
          });
          return;
        }
      } catch (_) {
        renderLicenseResult({
          kind: "error",
          message: "Falha de conexão ao consultar o servidor de licenças. Tente novamente em instantes.",
        });
        return;
      }

      if (attempt < 7) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
    }

    renderLicenseResult({
      kind: "error",
      message: "Pagamento ainda em processamento. Aguarde alguns segundos e clique em Validar novamente.",
    });
  }

  async function handleLicenseValue(rawValue) {
    const clean = (rawValue || "").trim();
    if (!clean) {
      renderLicenseResult({
        kind: "error",
        message: "Informe um session_id (cs_...) ou um código de licença SP1.",
      });
      return;
    }

    if (clean.startsWith("SP1.")) {
      const check = await verifySp1Token(clean);
      if (check.ok) {
        const expText = check.payload.exp
          ? ` Válida até ${new Date(Number(check.payload.exp)).toLocaleDateString("pt-BR")}.`
          : "";
        renderLicenseResult({
          kind: "valid",
          message: `Licença SemPilha Premium válida!${expText}`,
          token: check.token,
        });
      } else {
        renderLicenseResult({ kind: "error", message: check.reason });
      }
      return;
    }

    if (clean.startsWith("cs_") && clean.length <= 128) {
      await redeemSessionId(clean);
      return;
    }

    renderLicenseResult({
      kind: "error",
      message: "Formato não reconhecido. Use um código que comece com cs_ ou SP1.",
    });
  }

  if (activateForm && licenseInput) {
    activateForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (activateBtn) activateBtn.disabled = true;
      try {
        await handleLicenseValue(licenseInput.value);
      } finally {
        if (activateBtn) activateBtn.disabled = false;
      }
    });
  }

  // Retorno automático de checkout (?session_id=cs_... ou ?sempilha_token=SP1...)
  const params = new URLSearchParams(window.location.search);
  const urlToken = params.get("sempilha_token") || params.get("token");
  const urlSession = params.get("session_id");

  if (urlToken && licenseInput) {
    setActiveView("controle", { scroll: false });
    licenseInput.value = urlToken;
    handleLicenseValue(urlToken);
    const panel = document.getElementById("ativacao");
    if (panel) panel.scrollIntoView({ behavior: "smooth", block: "center" });
  } else if (urlSession && urlSession.startsWith("cs_") && licenseInput) {
    setActiveView("controle", { scroll: false });
    licenseInput.value = urlSession;
    handleLicenseValue(urlSession);
    const panel = document.getElementById("ativacao");
    if (panel) panel.scrollIntoView({ behavior: "smooth", block: "center" });
  }
})();
