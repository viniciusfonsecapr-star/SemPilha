<div align="center">

![SemPilha — Controle de TV · Android TV, Smart TVs e Projetores](docs/banner-hero-sempilha.jpg)

# SemPilha Controle de TV

**Transforme seu celular Android em um controle remoto completo para TVs e projetores.**  
Funciona por **Wi-Fi**, **infravermelho (IR)** e **Bluetooth**, com **navegação por gestos**, **teclado integrado** e **7 dias grátis sem anúncios**.

<p>
  <a href="https://github.com/viniciusfonsecapr-star/SemPilha-Controle/releases/latest">
    <img src="https://img.shields.io/badge/Vers%C3%A3o-v0.10-4ADE80?style=for-the-badge&logo=android&logoColor=09130D" alt="Versão v0.10" />
  </a>
  <img src="https://img.shields.io/badge/Android-9%2B-1D2327?style=for-the-badge&logo=android&logoColor=4ADE80" alt="Android 9+" />
  <img src="https://img.shields.io/badge/Conex%C3%B5es-Wi--Fi%20%7C%20IR%20%7C%20Bluetooth-1D2327?style=for-the-badge" alt="Wi-Fi, IR e Bluetooth" />
  <img src="https://img.shields.io/badge/Teste-7%20dias%20sem%20an%C3%BAncios-38BDF8?style=for-the-badge" alt="7 dias grátis sem anúncios" />
</p>

<p>
  <a href="https://github.com/viniciusfonsecapr-star/SemPilha-Controle/releases/latest/download/SemPilha-10.apk">
    <img src="https://img.shields.io/badge/BAIXAR%20APK%20AGORA-SemPilha%200.10-4ADE80?style=for-the-badge&logo=googleplay&logoColor=09130D" alt="Baixar APK SemPilha 0.10" />
  </a>
  &nbsp;
  <a href="https://sempilha-site-preview.vercel.app/#controle">
    <img src="https://img.shields.io/badge/SITE%20OFICIAL-SemPilha-38BDF8?style=for-the-badge&logo=vercel&logoColor=09130D" alt="Site Oficial SemPilha" />
  </a>
  &nbsp;
  <a href="https://github.com/viniciusfonsecapr-star/SemPilha-Controle/releases/latest">
    <img src="https://img.shields.io/badge/VER%20RELEASES-Notas%20de%20vers%C3%A3o-2B343A?style=for-the-badge&logo=github&logoColor=FFFFFF" alt="Ver releases" />
  </a>
</p>

</div>

---

<p align="center">
  <img src="docs/logo-horizontal.jpg" alt="Logo SemPilha" width="460" />
</p>

## 💡 O que é o SemPilha Controle de TV?

A pilha acabou bem na hora do filme? O **SemPilha** substitui o controle físico direto no seu celular Android 9+ com uma interface escura confortável para a sala (**Modo Escuro Fosco** `#121619`), resposta rápida e suporte a múltiplos protocolos reais — sem precisar criar conta para controlar sua TV.

- **Sem conta obrigatória:** abra o app, conecte à TV e use na hora.
- **100% das funções grátis:** D-pad, gestos, teclado, atalhos, infravermelho offline e Bluetooth liberados para todos.
- **7 dias grátis sem anúncios:** depois do teste inicial, continue usando grátis com anúncios proporcionais discretos (**Google AdMob**) ou remova todos os anúncios com o **SemPilha Premium** (a partir de **`R$ 4,99/mês`** no plano anual, ou `R$ 7,99/mês`).
- **Atualização transparente:** se você já usava o antigo *Brisa Controle*, o APK mantém o mesmo identificador interno (`brisa.controle`) para atualizar por cima sem perder os aparelhos já pareados na TV.

---

## 📱 Demonstração das Funções

![Tudo em 4 abas rápidas — Controle, Gestos, Teclado e Aparelhos](docs/banner-funcoes.jpg)

A barra inferior fixa concentra tudo o que você usa no dia a dia em **4 abas rápidas**:

| Controle | Gestos | Teclado | Aparelhos |
| :---: | :---: | :---: | :---: |
| ![Aba Controle](docs/preview-controle.jpg) | ![Aba Gestos](docs/preview-gestos.jpg) | ![Aba Teclado](docs/preview-teclado.jpg) | ![Aba Aparelhos](docs/preview-aparelhos.jpg) |
| Anel direcional circular com **OK** central, **VOL / CH** verticais, **Mudo**, controles de **Mídia** e menu **Mais opções** (`Netflix`, `Prime Video`, `YouTube`, favorito HTTPS e `Entradas / HDMI`). | Touchpad amplo pontilhado para navegar sem olhar para o celular: deslize para mover o foco e toque para confirmar. Após os 7 dias grátis, exibe banner proporcional discreto separado abaixo do dock (0 anúncios no Premium). | Busca rápida na TV com campo destacado, **teclado QWERTY escuro integrado**, sugestões locais, colar da área de transferência e alternância para o teclado nativo do Android. | Lista organizada de TVs e projetores salvos, **busca automática na rede Wi-Fi**, etiquetas de conexão (**Wi-Fi**, **Infravermelho**, **Bluetooth**) e gerenciamento de perfis. |

---

## 🔌 Conexões Suportadas & Compatibilidade

![Múltiplas Conexões e Dois Temas Luminosos](docs/banner-conexoes-temas.jpg)

| Protocolo / Aparelho | Tipo | Status | O que funciona |
| :--- | :---: | :---: | :--- |
| **Android TV / Google TV** | Wi-Fi (TLS) | ✅ Completo | Descoberta automática (`_androidtvremote2._tcp`), pareamento seguro por código, setas, OK, Voltar, Início, volume, mídia, teclado IME, atalhos de apps e reconexão automática (`1s, 2s, 4s, 8s`). |
| **TVs e Projetores com IR** | Infravermelho | ✅ Offline | Catálogo embarcado com **297 perfis de TV**, **100 de projetores** e **386 mapas extras** (38 kHz / 40 kHz SIRC), além de entrada manual NEC. Requer emissor IR no celular. |
| **Teclado Bluetooth HID** | Bluetooth | ✅ Completo | Pareamento como teclado HID para aparelhos já vinculados no Android. |
| **Projetores PJLink** | Wi-Fi (TCP) | ✅ Suportado | Controle de energia, estado e áudio na porta `4352` com autenticação MD5. |
| **Samsung Tizen & LG webOS** | Wi-Fi (WSS) | 🧪 Experimental | Conexão direta via WebSocket seguro (`8002` / `3001`) com autorização na tela da TV. |
| **Roku** | — | ℹ️ Política oficial | A Roku restringe comandos ECP de apps de terceiros; use o **catálogo IR** quando o modelo possuir receptor infravermelho. |

---

## 🎨 Personalização & Acessibilidade

| Tema Fósforo Ciano (opcional) | Identidade Visual |
| :---: | :---: |
| <img src="docs/tema-ciano.jpg" alt="Tema Fósforo Ciano" width="320" /> | <img src="docs/logo-vertical.jpg" alt="Logo SemPilha Vertical" width="320" /> |

- **Dois temas luminosos:** alterne em **Ajustes** entre o **Verde Fósforo** (`#4ADE80`) padrão e o **Fósforo Ciano** (`#38BDF8`).
- **Modo gráfico simples:** desativa brilhos e sombras em celulares mais antigos para máxima fluidez.
- **Repetição ao segurar:** segure setas, volume, mídia ou Voltar para avançar rapidamente.
- **Retomar último IR:** opção de reabrir direto no último controle infravermelho usado.
- **Tela inicial dedicada:** identidade escura consistente desde a abertura do app.

<p align="center">
  <img src="docs/splash-screen.jpg" alt="Splash screen SemPilha" width="220" />
</p>

---

## 📲 Como Instalar no Android

<table>
  <tr>
    <td align="center" width="220">
      <img src="docs/qr-download-v010.png" alt="QR Code para baixar SemPilha 0.10" width="180" /><br />
      <sub>Escaneie para baixar o APK</sub>
    </td>
    <td>
      <ol>
        <li>Baixe o arquivo <strong><a href="https://github.com/viniciusfonsecapr-star/SemPilha-Controle/releases/latest/download/SemPilha-10.apk">SemPilha-10.apk</a></strong> (ou aponte a câmera do celular para o QR Code ao lado).</li>
        <li>Toque no arquivo baixado nas notificações ou na pasta <em>Downloads</em>.</li>
        <li>Se o Android pedir permissão para instalar apps desconhecidos, autorize para o navegador ou gerenciador de arquivos usado.</li>
        <li>Abra o <strong>SemPilha</strong> e adicione sua TV por Wi-Fi, IR ou Bluetooth.</li>
      </ol>
      <p><strong>Requisito:</strong> Android 9 (API 28) ou superior.<br />
      <strong>Tamanho:</strong> `14.158.957` bytes (~14,2 MB)<br />
      <strong>Assinatura:</strong> APK Signature Scheme <strong>v3</strong> (mesma chave da versão 0.9 do Brisa Controle).<br />
      <strong>SHA-256:</strong> <code>30236E8FDE422BE3CAE5EB2A54EE3F97968D410BF24666CC86BC3C4048819966</code></p>
    </td>
  </tr>
</table>

> **Migrando do Brisa Controle?** Basta instalar o `SemPilha-10.apk` por cima. Como o identificador `brisa.controle` e o certificado de assinatura foram preservados, seus aparelhos salvos e pareamentos continuam funcionando.

---

## 💎 Modelo Gratuito & Planos Premium (a partir de `R$ 4,99/mês`)

| Plano | Cobrança Total | Valor / mês | Desconto | Economia vs Mensal |
| :--- | :---: | :---: | :---: | :---: |
| **Mensal (1 mês)** | `R$ 7,99` | `R$ 7,99/mês` | — | Sem fidelidade |
| **Trimestral (3 meses)** | `R$ 19,90` | `R$ 6,63/mês` | **-17%** | Economize `R$ 4,07` |
| **Semestral (6 meses)** | `R$ 34,90` | `R$ 5,82/mês` | **-27%** | Economize `R$ 13,04` |
| **Anual (12 meses)** ⭐ | `R$ 59,90` | `R$ 4,99/mês` | **-38%** | Economize `R$ 35,98` |

| Recurso | Teste Inicial (7 dias) | Versão Gratuita (pós-7 dias) | SemPilha Premium |
| :--- | :---: | :---: | :---: |
| Controle Wi-Fi, IR, Bluetooth e PJLink | ✅ | ✅ | ✅ |
| Gestos, Teclado e Atalhos | ✅ | ✅ | ✅ |
| Tema Fósforo Ciano e Modo Simples | ✅ | ✅ | ✅ |
| Anúncios no **Teste gráfico** | 🚫 Nenhum | 🚫 Nenhum | 🚫 Nenhum |
| Anúncios proporcionais discretos (todas as telas pós-7 dias) | 🚫 Nenhum | 🟡 Banner AdMob | 🚫 Nenhum |
| Anúncio intersticial esporádico (fora da tela inicial) | 🚫 Nenhum | 🟡 Cooldown 30s | 🚫 Nenhum |
| Ativação automática via deep link / código `SP1` | — | — | ✅ |

- As assinaturas recorrentes (1, 3, 6 ou 12 meses) são processadas via **Stripe** e validadas automaticamente por uma **Supabase Edge Function** (`sempilha-billing`), emitindo licenças **`SP1`** assinadas com criptografia **ECDSA P-256** (tolerância offline de 3 dias e renovação automática no ciclo contratado).
- Ao concluir o pagamento, o app pode ser ativado em 1 toque via **`sempilha://premium?token=...`** ou colando o código `SP1` em **Ajustes → SemPilha Premium**.

---

## 🔐 Segurança & Privacidade

- **Pareamento autenticado:** comunicação Android TV / Google TV via TLS mútuo com código exibido na tela da TV e chaves guardadas no **Android Keystore**.
- **Sem backup indevido:** `android:allowBackup="false"` evita cópia automática de chaves locais para fora do aparelho.
- **Interface offline:** as telas HTML internas da WebView rodam com `setBlockNetworkLoads(true)`, `setAllowFileAccess(false)` e `setAllowContentAccess(false)`.
- **Travas de produção:** simulações de QA são compiladas desativadas no APK de release (`BuildConfig.DEBUG = false`); nenhum bypass de licença existe na versão publicada.
- **Zero vazamento de credenciais:** chaves privadas e segredos de webhook vivem exclusivamente no schema isolado do backend (`sempilha_private.secrets`), nunca no APK ou no repositório.
- **Uso responsável:** utilize apenas em aparelhos autorizados. A disponibilidade de teclas e recursos depende do modelo da TV e do aplicativo aberto.

---

## 🛠️ Implementação & Código-Fonte

| Camada | Tecnologia | Função |
| :--- | :--- | :--- |
| **App Android** | Java 8 + Android SDK (`minSdk 28`, `targetSdk 34`, `compileSdk 37`) | Protocolos nativos (Android TV TLS, IR, Bluetooth HID, PJLink, WSS), `AdController` e `BillingSync` |
| **Build System** | Gradle `9.4.1` / AGP `9.2.1` | Compilação release (`gradlew assembleRelease` / `.\build.ps1`) + `zipalign` + `apksigner` (v1+v2+v3) |
| **Interface** | WebView local (HTML/CSS/JS offline) | Design system `#121619` / `#4ADE80` / `#38BDF8`, 4 abas fixas e modo gráfico simples |
| **Anúncios** | Google AdMob (`play-services-ads:23.6.0`) | Banners proporcionais em todas as telas pós-7 dias (`Inline Adaptive` máx. `50 dp` em Home/Gestos/Teclado/Busca; `Anchored Adaptive` ~50–60 dp em Controle/Ajustes) + intersticial esporádico fora da Home (cooldown 30s) |
| **Pagamentos** | Stripe Live + Supabase Edge Function (`sempilha-billing`) | Assinaturas recorrentes Stripe Live (Mensal `R$ 7,99`, Trimestral `R$ 19,90`, Semestral `R$ 34,90`, Anual `R$ 59,90` · `R$ 4,99/mês`), webhooks HMAC e tokens `SP1` ECDSA P-256 |
| **Versão Web** | React + Vite + TypeScript | Controle/simulador Web, catálogo IR, QR Code e checkout integrado |

- **Site oficial (SemPilha OS + Controle de TV):** [sempilha-site-preview.vercel.app](https://sempilha-site-preview.vercel.app)
- **Ecossistema — SemPilha OS (sistema/launcher para TV):** [viniciusfonsecapr-star/SemPilha-OS](https://github.com/viniciusfonsecapr-star/SemPilha-OS)
- **Código-fonte unificado (Android + Web + Site + Supabase):** neste repositório ([viniciusfonsecapr-star/SemPilha-Controle](https://github.com/viniciusfonsecapr-star/SemPilha-Controle))
- **Guia de configuração de pagamentos e anúncios (Stripe, Supabase, AdMob/AdSense):** [`docs/CONFIGURAR_PAGAMENTOS_E_ANUNCIOS.md`](docs/CONFIGURAR_PAGAMENTOS_E_ANUNCIOS.md)
- **Canal de atualizações integrado:** `Channel.java` consulta automaticamente as releases deste repositório (`viniciusfonsecapr-star/SemPilha-Controle`).

### Como rodar e testar (repositório único)

**Web (React + Vite):**
```sh
bun install --frozen-lockfile
node scripts/monetization-test.mjs
bun run lint
bun run build
bun run dev
```

**Android (Gradle + AdMob, Windows PowerShell):**
```powershell
Set-Location android
.\test.ps1
node design-test.cjs
node media-test.cjs
.\build.ps1   # executa gradlew assembleRelease + zipalign + apksigner (v1+v2+v3)
```

**Site unificado (`site/`):**
```powershell
node site\verify-site.mjs
```

<div align="center">
  <br />
  <sub>SemPilha Controle de TV · Atualizado em v0.10</sub>
</div>
