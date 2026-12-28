![SemPilha — Controle para TVs e projetores](docs/banner-play-store.jpg)

# SemPilha — Controle Remoto para TVs e Projetores

A pilha acabou bem na hora do filme? Esqueça isso. O **SemPilha** transforma seu celular Android ou navegador em um controle remoto completo para **TVs e projetores**, com **Wi-Fi, infravermelho (IR) e Bluetooth**, navegação por **gestos**, **teclado integrado** e **7 dias grátis sem anúncios** (seguidos de versão gratuita com anúncios discretos ou assinatura **SemPilha Premium** por **R$ 4,99/mês** sem anúncios).

> **Compatibilidade:** o APK Android mantém `package="brisa.controle"` (`applicationId = "brisa.controle"`) para atualizar instalações anteriores do Brisa Controle preservando pareamentos TLS/Wi-Fi salvos na TV.

| Controle | Gestos | Teclado | Aparelhos |
| :---: | :---: | :---: | :---: |
| ![Controle](docs/preview-controle.jpg) | ![Gestos](docs/preview-gestos.jpg) | ![Teclado](docs/preview-teclado.jpg) | ![Aparelhos](docs/preview-aparelhos.jpg) |

## Frentes do repositório (`main`)

| Projeto | Onde começar | O que oferece |
| --- | --- | --- |
| Web 1.0 | [src/App.tsx](src/App.tsx) | Interface React/Vite no navegador com 4 abas, teclado QWERTY virtual, Tema Fósforo Ciano, Modo OLED, Modo Fácil, QR Code, AdSense opcional e checkout Stripe + Supabase. |
| Android 0.10 | [Guia Android](android/README.md) | Aplicativo nativo Android 9+ compilado via **Gradle** com **Google AdMob**, Wi-Fi (Android TV / Google TV TLS, Samsung Tizen, LG webOS, PJLink), IR offline (297 TVs + 100 projetores) e Bluetooth HID. |

## Paleta Oficial

| Token | Hex | Uso |
| --- | --- | --- |
| Fundo principal | `#121619` | Background base fosco |
| Superfície | `#1D2327` | Cards, botões e teclas |
| Dock inferior | `#161B1F` | Barra de 4 abas e cabeçalhos |
| Borda sutil | `#2B343A` | Divisórias e contornos |
| Fósforo primário | `#4ADE80` | Acentos, Wi-Fi, aba ativa e Enter |
| Fósforo brilho | `#5CEB95` | Glow, OK e Energia |
| Fósforo ciano | `#38BDF8` | Badge Bluetooth e tema alternativo |

## Monetização: 7 dias sem anúncios + SemPilha Premium (`R$ 4,99/mês`)

1. **Período inicial (7 dias):** 100% dos recursos e zero anúncios a partir do primeiro uso, com proteção anti-rollback do relógio (`effectiveNow` / `maxSeenAt`).
2. **Versão gratuita (pós-7 dias):** exibe um banner discreto acima da barra de 4 abas em **Aparelhos**, **Controle** e **Teclado** (nunca em **Gestos** e nunca durante o teste gráfico). Na Web usa Google AdSense quando `VITE_ADSENSE_CLIENT` e `VITE_ADSENSE_SLOT` estão configurados (senão banner *house*); no Android usa **Google AdMob** (`play-services-ads`).
3. **SemPilha Premium (`R$ 4,99/mês`):** assinatura mensal via **Stripe** + **Supabase Edge Function** (`sempilha-billing`), emitindo tokens `SP1` assinados via ECDSA P-256 com tolerância de 3 dias, renovação automática mensal (`/refresh`) e ativação no Android via deep link `sempilha://premium?token=...`:
   - **Web:** variáveis em `.env` (veja `.env.example`: `VITE_STRIPE_CHECKOUT_URL`, `VITE_BILLING_ENDPOINT`, `VITE_ADSENSE_CLIENT`, `VITE_ADSENSE_SLOT`) e [src/lib/monetization.ts](src/lib/monetization.ts).
   - **Android:** [android/src/Monetization.java](android/src/Monetization.java), `android/src/BillingSync.java` e `android/src/AdController.java`.
   - **Simulação de QA:** em **Ajustes**, use o seletor **Auto 7d / Trial / Pós-7d / Premium** para testar todos os estados imediatamente.
   - **Documentação completa (Stripe Sandbox, Go-Live e IDs de produção):** [Configurar Pagamentos e Anúncios](docs/CONFIGURAR_PAGAMENTOS_E_ANUNCIOS.md).

## Como rodar e testar

### Web
```sh
bun install --frozen-lockfile
node scripts/monetization-test.mjs
bun run lint
bun run build
bun run dev
```

### Android (Gradle + AdMob, Windows PowerShell)
```powershell
Set-Location android
.\test.ps1
node design-test.cjs
node media-test.cjs
.\build.ps1   # executa .\gradlew.bat assembleRelease --no-daemon e verifica o APK
```

## Manutenção
- Mantenha `android/assets/tvs.tsv` sincronizado byte a byte com `public/tvs.tsv`.
- Veja [Configurar Pagamentos e Anúncios](docs/CONFIGURAR_PAGAMENTOS_E_ANUNCIOS.md), [ASO e Paleta](docs/aso-e-paleta.md), [Tema Fósforo Ciano](docs/tema-ciano.jpg) e a [Especificação de Design](docs/superpowers/specs/2026-12-27-sempilha-rebrand-monetizacao-design.md).
