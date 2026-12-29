# Especificação de Design — Rebrand SemPilha + Monetização (7 Dias Sem Anúncios + Premium)

**Data:** 2026-12-27  
**Escopo:** Rebrand completo e redesign de UI/UX do projeto **Brisa Controle** para **SemPilha** nas duas frentes da branch `main` (Web React/Vite em `src/` + Android nativo 0.10 em `android/`), somado à arquitetura modular de monetização (teste grátis de 7 dias sem anúncios, slots discretos de anúncios pós-7 dias e desbloqueio pago **SemPilha Premium**).

## 1. Intenção e Compatibilidade
- Manter `package="brisa.controle"` no `AndroidManifest.xml`, `SharedPreferences("tv")`, aliases TLS/AES-GCM do Android Keystore (`Tv.java`, `TokenStore.java`), leitura compatível de `localStorage` (`brisa.*`) na Web e compatibilidade de `Channel.java` aceitando `SemPilha-N.apk` e `BrisaControle-N.apk`.
- Preservar 100% dos protocolos reais existentes (Android TV / Google TV TLS, catálogo IR offline com 297 TVs + 100 projetores + 386 mapas extras, Samsung Tizen WSS 8002, LG webOS SSAP WSS 3001, PJLink TCP 4352 e Bluetooth HID) e manter `android/assets/tvs.tsv` sincronizado byte a byte com `public/tvs.tsv`.

## 2. Identidade Visual e 4 Abas Fixas
- **Paleta oficial:** Fundo `#121619` · Superfície `#1D2327` · Dock `#161B1F` · Borda `#2B343A` · Fósforo primário `#4ADE80` · Glow `#5CEB95` · Ciano Bluetooth / Tema alternativo `#38BDF8` · Texto `#FFFFFF` / `#94A3B8`.
- **Modos visuais:** Fósforo Verde padrão, Tema Fósforo Ciano opcional em Ajustes (`10_variacao_fosforo_ciano_1024.jpg`), Modo Gráfico Simples (`html.simple` / `LAYER_TYPE_SOFTWARE` no Android) e Modo OLED (`#000000` na Web).
- **Dock inferior unificada:** `Controle`, `Gestos`, `Teclado` e `Aparelhos` em Web (`src/`) e Android (`hub.html` + `remote.html`).
  - **Controle (`06`):** topo `SemPilha` + pílula clicável `● Aparelho • Conexão` + Energia `⏻`; D-pad circular fosforescente + `OK`; linha `Voltar / Início / Menu ☰` (abre folha `Mais` com apps Netflix/Prime/YouTube/Favorito, HDMI, Sleep Timer, reconexão, códigos IR, SemPilha Premium e Ajustes); pílulas verticais `VOL` e `CH` com `Mudo` central; controles de mídia `⏪ ⏯ ⏩`.
  - **Gestos (`07`):** touchpad amplo com grade pontilhada, borda dupla fosforescente, chevrons discretos, alvo central luminoso (`"Deslize ou toque"`), linha `Voltar / Início / Teclado`.
  - **Teclado (`08`):** campo `"Digite para buscar na TV..."` (`inputmode="none"` por padrão + botão para alternar teclado do sistema) com botão enviar verde, pílulas `Buscar / Limpar / Colar`, chips locais de sugestões/recentes sem histórico sensível e teclado virtual QWERTY escuro integrado com Enter `#4ADE80` e `⌫` (`#erase`). Em perfis sem IME (ex.: IR puro), exibe aviso contextual sem quebrar a dock.
  - **Aparelhos (`09`):** cabeçalho `SemPilha ●`, `"Seus aparelhos"`, botão `↻` buscar na rede, Ajustes e status Trial/Premium; pílula `"Buscando na rede..."`; cards separados com badge de conexão (`Wi-Fi • Conectado`, `Infravermelho`, `Bluetooth` em ciano `#38BDF8`); botão `"+ Adicionar aparelho"`. Tocar em `Controle/Gestos/Teclado` sem aparelho salvo abre a Demonstração.

## 3. Monetização Freemium e Licenciamento
- **Política:** 100% dos recursos de controle, protocolos, catálogo IR e temas permanecem gratuitos.
- **Estados (`TRIAL_ACTIVE` → `FREE_WITH_ADS` | `PREMIUM_ACTIVE`):**
  - Primeiros 7 dias (`604_800_000` ms) desde `firstSeenAt` sem anúncios, usando `effectiveNow = Math.max(now, maxSeenAt)` contra recuo manual do relógio.
  - Após 7 dias sem licença válida (`FREE_WITH_ADS`): exibe `AdBannerSlot` compacto acima da dock apenas em `Aparelhos`, `Controle` e `Teclado` (oculto em `Gestos` e em `graphicsTest`).
  - `SemPilha Premium` (`PREMIUM_ACTIVE`): remove anúncios definitivamente.
- **Verificação criptográfica (`SP1.<payloadB64Url>.<sig64B64Url>`):** ECDSA P-256 (`SHA-256`). Apenas a chave pública SPKI vai embarcada na Web e no Android (Android converte IEEE P1363 64 bytes para ASN.1 DER para compatibilidade com Java 8 / API 28). Aceita licenças vitalícias (`exp: null`) e com expiração.
- **Checkout plugável:** `checkoutUrl` configurável para Stripe, Mercado Pago/Pix ou futura Play Billing; enquanto não configurado, apresenta tela de pré-lançamento + ativação manual de token `SP1`.
- **Simulador de QA em Ajustes:** `auto | trial | ads | premium`.

## 4. Assets e Validação
- `01_icone_app_1024.jpg` → `android/res/mipmap-{mdpi..xxxhdpi}/ic_launcher.png`, `public/icon.png` (512×512), `public/favicon.png` (64×64).
- `02`–`10` → `public/` e `docs/`.
- Validação obrigatória: `node scripts/monetization-test.mjs`, `bun run lint`, `bun run build`, `android\test.ps1`, `node design-test.cjs`, `node media-test.cjs` e `android\build.ps1`.
