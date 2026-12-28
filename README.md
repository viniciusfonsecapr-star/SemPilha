![SemPilha — Controle para TVs e projetores](docs/banner-play-store.jpg)

# SemPilha: Controle Remoto TV (Android)

**[Baixar APK mais recente](https://github.com/viniciusfonsecapr-star/BrisaControle-APK/releases/latest)**

Transforme seu celular Android em um controle remoto completo para **TVs e projetores**. Use por **Wi-Fi, infravermelho (IR) ou Bluetooth**, navegue com o anel direcional ou gestos e digite buscas rapidamente pelo teclado integrado.

**Teste grátis por 7 dias sem anúncios.** Após o período inicial, você continua com 100% das funções de controle gratuitamente com anúncios discretos (**Google AdMob**, nunca exibidos na aba **Gestos** nem no teste gráfico), ou pode assinar o **SemPilha Premium (`R$ 4,99/mês`)** para remover os anúncios definitivamente.

> **Atualizando do Brisa Controle?** O aplicativo mantém o mesmo identificador interno (`brisa.controle`) para instalar por cima da versão anterior sem perder seus aparelhos já pareados.

| Controle | Gestos | Teclado | Aparelhos |
| :---: | :---: | :---: | :---: |
| ![Controle](docs/preview-controle.jpg) | ![Gestos](docs/preview-gestos.jpg) | ![Teclado](docs/preview-teclado.jpg) | ![Aparelhos](docs/preview-aparelhos.jpg) |

## Recursos

- **TVs e projetores** em um único aplicativo (Android 9 ou superior).
- **Múltiplas conexões:** Android TV / Google TV por Wi-Fi, catálogo Infravermelho offline, Bluetooth HID, PJLink (projetores), Samsung Tizen e LG webOS (experimentais).
- **4 abas rápidas:** **Controle**, **Gestos**, **Teclado** e **Aparelhos**.
- **Tema Fósforo Ciano** opcional e **Modo gráfico simples** em Ajustes.
- **Assinatura mensal `R$ 4,99/mês` (Stripe + Supabase):** ativação automática via deep link (`sempilha://premium?token=...`) ou código `SP1`, com renovação automática mensal enquanto a assinatura estiver ativa.

## Compilação e configuração de monetização

- O APK é compilado via **Gradle** (`gradlew assembleRelease` / `.\build.ps1`) com o SDK do **Google AdMob** integrado.
- O guia completo de configuração de pagamentos (Stripe Sandbox/Live, Supabase Edge Function `sempilha-billing`), limitação do Stripe Tax no Brasil e troca dos IDs de teste de anúncios está disponível em `docs/CONFIGURAR_PAGAMENTOS_E_ANUNCIOS.md` no repositório principal ([BrisaControle / SemPilha](https://github.com/viniciusfonsecapr-star/BrisaControle)).

Use apenas em aparelhos autorizados. A disponibilidade dos botões e protocolos depende do hardware e do aplicativo aberto na TV.
