# SemPilha 0.10 · Android

Aplicativo nativo Android 9+ para **TVs e projetores** (rebrand do Brisa Controle mantendo `package="brisa.controle"` para atualizar instalações anteriores sem perder pareamentos TLS salvos na TV).

## Novidades da interface SemPilha

- **Identidade visual escura fosca** (`#121619` / `#1D2327` / `#2B343A`) com destaque **fósforo verde** (`#4ADE80` / `#5CEB95`) e opção de **Tema Fósforo Ciano** (`#38BDF8`) em **Ajustes**.
- **Barra inferior fixa com 4 abas:** **Controle** (D-pad circular fosforescente, VOL/CH verticais, Mudo e Mídia), **Gestos** (touchpad pontilhado amplo), **Teclado** (campo de busca + teclado QWERTY escuro integrado + alternância para teclado nativo) e **Aparelhos** (`Seus aparelhos`, busca na rede e badges Wi-Fi / Infravermelho / Bluetooth).
- **Atalhos e recursos preservados:** Netflix, Prime Video, YouTube, Favorito HTTPS e Entradas/HDMI ficam no menu `☰ Mais opções`, junto de Reconectar Wi-Fi, Códigos IR, Repetir ao segurar, Teste de qualidade gráfica e SemPilha Premium.
- **7 dias grátis sem anúncios + SemPilha Premium:** motor `Monetization.java` com proteção contra recuo de relógio, banner discreto após o 7º dia (oculto em **Gestos** e no teste gráfico), verificação criptográfica ECDSA P-256 de códigos `SP1` e seletor de QA em **Ajustes**.

## Protocolos reais mantidos

- **Android TV / Google TV:** NSD (`_androidtvremote2._tcp`), TLS mútuo com pareamento por código, teclado IME e reconexão automática (`1s, 2s, 4s, 8s`).
- **Infravermelho offline:** 297 entradas de TV, 100 de projetores e 386 mapas extras (38 kHz / 40 kHz SIRC).
- **Samsung Tizen (WSS 8002), LG webOS (SSAP WSS 3001), Projetores PJLink (TCP 4352) e Bluetooth HID.**
- **Canal de atualização:** `Channel.java` aceita releases tanto `SemPilha-N.apk` quanto `BrisaControle-N.apk`.

## Compilar e testar (Windows PowerShell)

```powershell
.\test.ps1
node design-test.cjs
node media-test.cjs
.\build.ps1
```

Requer JDK 17, SDK Android 34, Build Tools 34, Node.js e Playwright com Chrome (para `design-test.cjs` e `media-test.cjs`). O APK local assinado é gerado e verificado em `BrisaControle-10.apk` usando `build/debug.jks` (não publicado).

Licenças em `LICENSE-IRDB`, `LICENSE-androidtvremote2`, `LICENSE-protobuf`, `LICENSE-slf4j` e `LICENSE-websocket`.
