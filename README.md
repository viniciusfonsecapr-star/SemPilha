<div align="center">

![SemPilha — Controle de TV · Android TV, Smart TVs e Projetores](docs/banner-hero-sempilha.jpg)

# SemPilha Controle de TV (Código-Fonte Android + Web)

A pilha acabou bem na hora do filme? O **SemPilha** transforma seu celular Android ou navegador em um controle remoto completo para **TVs e projetores**, com **Wi-Fi, infravermelho (IR) e Bluetooth**, navegação por **gestos**, **teclado integrado** e **7 dias grátis sem anúncios** (seguidos de versão gratuita com anúncios discretos ou assinatura **SemPilha Premium** por **R$ 4,99/mês** sem anúncios).

**[Baixar APK mais recente (`SemPilha-10.apk`)](https://github.com/viniciusfonsecapr-star/SemPilha/releases/latest/download/SemPilha-10.apk)** · **[Repositório público de downloads (`SemPilha`)](https://github.com/viniciusfonsecapr-star/SemPilha)**

</div>

> **Compatibilidade:** o APK Android mantém `package="brisa.controle"` (`applicationId = "brisa.controle"`) e a mesma assinatura **v3** para atualizar instalações anteriores do *Brisa Controle* preservando pareamentos TLS/Wi-Fi salvos na TV.

![Tudo em 4 abas rápidas](docs/banner-funcoes.jpg)

| Controle | Gestos | Teclado | Aparelhos |
| :---: | :---: | :---: | :---: |
| ![Controle](docs/preview-controle.jpg) | ![Gestos](docs/preview-gestos.jpg) | ![Teclado](docs/preview-teclado.jpg) | ![Aparelhos](docs/preview-aparelhos.jpg) |

![Múltiplas Conexões e Dois Temas Luminosos](docs/banner-conexoes-temas.jpg)

## Frentes do repositório (`main`)

| Projeto | Onde começar | O que oferece |
| --- | --- | --- |
| **Web 1.0** | [src/App.tsx](src/App.tsx) | Interface React/Vite no navegador com 4 abas, teclado QWERTY virtual, Tema Fósforo Ciano, Modo OLED, Modo Fácil, QR Code, AdSense opcional e checkout Stripe + Supabase. |
| **Android 0.10** | [Guia Android](android/README.md) | Aplicativo nativo Android 9+ compilado via **Gradle** (`9.4.1` / AGP `9.2.1`) com **Google AdMob**, Wi-Fi (Android TV / Google TV TLS, Samsung Tizen, LG webOS, PJLink), IR offline (297 TVs + 100 projetores) e Bluetooth HID. |
| **Billing Backend** | [supabase/functions/sempilha-billing/index.ts](supabase/functions/sempilha-billing/index.ts) | Código de referência da Edge Function (sem segredos) para webhooks Stripe, emissão e renovação de tokens `SP1` ECDSA P-256 e página `/success`. |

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
2. **Versão gratuita (pós-7 dias):** exibe um banner discreto acima da barra de 4 abas em **Aparelhos**, **Controle** e **Teclado** (nunca em **Gestos** e nunca durante o teste gráfico). Na Web usa Google AdSense quando `VITE_ADSENSE_CLIENT` e `VITE_ADSENSE_SLOT` estão configurados (senão banner *house*); no Android usa **Google AdMob** (`play-services-ads:23.6.0`).
3. **SemPilha Controle de TV Premium (4 planos recorrentes):**
   - **Mensal (1 mês):** `R$ 7,99` (`R$ 7,99/mês`)
   - **Trimestral (3 meses):** `R$ 19,90` (`R$ 6,63/mês` · **-17%**, economia de `R$ 4,07`)
   - **Semestral (6 meses):** `R$ 34,90` (`R$ 5,82/mês` · **-27%**, economia de `R$ 13,04`)
   - **Anual (12 meses):** `R$ 59,90` (`R$ 4,99/mês` · **-38%**, economia de `R$ 35,98`)
   - Processado via **Stripe** + **Supabase Edge Function** (`sempilha-billing`), emitindo tokens `SP1` ECDSA P-256 com tolerância de 3 dias e renovação automática conforme `current_period_end`.
4. **Hardening de produção:** o seletor de simulação QA fica habilitado **somente** em builds de desenvolvimento (`BuildConfig.DEBUG` no Android e `import.meta.env.DEV` / `!PROD` na Web).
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
.\build.ps1   # executa gradlew assembleRelease + zipalign + apksigner (v1+v2+v3)
```

## Manutenção e Referências
- Mantenha `android/assets/tvs.tsv` sincronizado byte a byte com `public/tvs.tsv`.
- O canal de atualização (`android/src/Channel.java`) aponta para `viniciusfonsecapr-star/SemPilha` e aceita assets `SemPilha-N.apk` e `BrisaControle-N.apk`.
- Veja [Configurar Pagamentos e Anúncios](docs/CONFIGURAR_PAGAMENTOS_E_ANUNCIOS.md), [ASO e Paleta](docs/aso-e-paleta.md), [QR Code de download](docs/qr-download-v010.png) e a [Especificação de Design](docs/superpowers/specs/2026-12-27-sempilha-rebrand-monetizacao-design.md).
