# SemPilha Controle de TV 0.10 · Android

Aplicativo nativo Android 9+ para **TVs e projetores** (rebrand do Brisa Controle mantendo `applicationId = "brisa.controle"` para atualizar instalações anteriores sem perder pareamentos TLS salvos na TV).

## Novidades da interface SemPilha

- **Identidade visual escura fosca** (`#121619` / `#1D2327` / `#2B343A`) com destaque **fósforo verde** (`#4ADE80` / `#5CEB95`) e opção de **Tema Fósforo Ciano** (`#38BDF8`) em **Ajustes**.
- **Barra inferior fixa com 4 abas:** **Controle** (D-pad circular fosforescente, VOL/CH verticais, Mudo e Mídia), **Gestos** (touchpad pontilhado amplo), **Teclado** (campo de busca + teclado QWERTY escuro integrado + alternância para teclado nativo) e **Aparelhos** (`Seus aparelhos`, busca na rede e badges Wi-Fi / Infravermelho / Bluetooth).
- **Atalhos e recursos preservados:** Netflix, Prime Video, YouTube, Favorito HTTPS e Entradas/HDMI ficam no menu `☰ Mais opções`, junto de Reconectar Wi-Fi, Códigos IR, Repetir ao segurar, Teste de qualidade gráfica e SemPilha Premium.
- **7 dias grátis sem anúncios + SemPilha Premium (`R$ 4,99/mês`):**
  - Motor `Monetization.java` com proteção anti-rollback (`effectiveNow`), verificação criptográfica ECDSA P-256 de tokens `SP1` (tolerância de 3 dias) e seletor de QA em **Ajustes**.
  - **Anúncios nativos via Google AdMob** (`src/AdController.java`, SDK `play-services-ads`): banner discreto após o 7º dia, sempre oculto em **Gestos** e no teste gráfico. Quando o banner nativo carrega, o fallback HTML da WebView é ocultado automaticamente.
  - **Assinatura mensal via Stripe + Supabase** (`src/BillingSync.java`): integração com a Edge Function `sempilha-billing`, deep link `sempilha://premium?token=...` e renovação automática mensal (`/refresh`).
  - Veja o guia completo em [CONFIGURAR_PAGAMENTOS_E_ANUNCIOS.md](build/showcase/docs/CONFIGURAR_PAGAMENTOS_E_ANUNCIOS.md) (arquitetura, Stripe Sandbox, limitação Stripe Tax no Brasil, Go-Live e pontos exatos para trocar os IDs de teste do Google).

## Protocolos reais mantidos

- **Android TV / Google TV:** NSD (`_androidtvremote2._tcp`), TLS mútuo com pareamento por código, teclado IME e reconexão automática (`1s, 2s, 4s, 8s`).
- **Infravermelho offline:** 297 entradas de TV, 100 de projetores e 386 mapas extras (38 kHz / 40 kHz SIRC).
- **Samsung Tizen (WSS 8002), LG webOS (SSAP WSS 3001), Projetores PJLink (TCP 4352) e Bluetooth HID.**
- **Canal de atualização:** `Channel.java` consulta `viniciusfonsecapr-star/SemPilha` e aceita releases tanto `SemPilha-N.apk` quanto `BrisaControle-N.apk`.

## Compilar e testar (Gradle + AdMob, Windows PowerShell)

```powershell
.\test.ps1
node design-test.cjs
node media-test.cjs
.\build.ps1
```

O script `.\build.ps1` fixa `JAVA_HOME` (JDK 17) e o SDK Android local, executa `.\gradlew.bat assembleRelease --no-daemon` (AGP `9.2.1` / Gradle `9.4.1`, `minSdk = 28`, `targetSdk = 34`, `compileSdk = 37`), alinha com `zipalign -f -p 4`, assina com **v1 + v2 + v3** em `BrisaControle-10.apk` e valida a assinatura com `apksigner.jar verify --verbose --print-certs`.

Requer JDK 17, SDK Android local, Node.js e Playwright com Chrome (para `design-test.cjs` e `media-test.cjs`). A keystore local `build/debug.jks` não é publicada; substitua por uma keystore de release segura antes de enviar à Play Store.

Licenças em `LICENSE-IRDB`, `LICENSE-androidtvremote2`, `LICENSE-protobuf`, `LICENSE-slf4j` e `LICENSE-websocket`.
