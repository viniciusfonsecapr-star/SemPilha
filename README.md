![Brisa Controle com anel direcional e painel de toque](docs/brisa.png)

# Brisa Controle

Transforme o celular Android em um controle para TVs e projetores. Use o anel direcional, deslize no painel de toque ou digite uma busca no celular quando a TV oferecer suporte. Salve um perfil para cada aparelho e alterne entre eles sem configurar tudo de novo.

**[Baixar para Android](https://github.com/viniciusfonsecapr-star/BrisaControle-APK/releases/latest)**　·　[Notas de versão](https://github.com/viniciusfonsecapr-star/BrisaControle-APK/releases)　·　[Guia da versão 0.8](docs/guia.md)

Android 9 ou superior • Distribuição de teste • Interface em português

## Primeiros passos

1. Baixe o APK pelo canal oficial. Para atualizar, instale sobre a versão existente sem apagar os dados.
2. Abra **Meus aparelhos** e escolha **TV** ou **Projetor**. Para conhecer a interface sem conectar, escolha **Testar demonstração**.
3. Selecione o método compatível com seu aparelho. Autorize apenas equipamentos que você reconhece.

| Se você tem… | Experimente… |
|---|---|
| Android TV ou Google TV na mesma rede | Busque o aparelho e digite no celular o código da tela. Também é possível informar o IP. |
| Celular com emissor infravermelho | Selecione a marca ou teste uma família de códigos. Confirme o volume e uma seta antes de salvar. Funciona offline. |
| Aparelho que aceita teclado Bluetooth | Faça o vínculo nos ajustes do Android e selecione o aparelho no Brisa. O celular precisa oferecer HID. |
| Samsung Tizen, LG webOS ou projetor PJLink | Confira os protocolos experimentais no guia. As teclas disponíveis variam. |

## Um controle para cada jeito de navegar

- **Anel e Toque** — mantenha uma seta pressionada ou deslize e segure para continuar navegando. Voltar e volume também repetem.
- **Teclado** — selecione o campo na Android TV e envie o texto pelo celular. Alguns aplicativos limitam essa função.
- **Atalhos** — Netflix, Prime Video, YouTube e um favorito por perfil em aparelhos Android TV Remote compatíveis.
- **Ajustes** — escolha o modo inicial, a repetição ao segurar e a verificação de novas versões.

Os comandos de mídia ficam abaixo do anel. Segure para avançar ou retroceder. O aplicativo de vídeo determina o salto. Energia pede confirmação e Mudo fica entre os dois botões de volume quando disponíveis.

A versão 0.4 teve uso confirmado em uma TCL UnionTV. As imagens mostram a demonstração da 0.8. As verificações desta versão são locais, sem validação física de todos os recursos ou modelos.

## Para quem desenvolve

A branch principal conserva o código 0.4. Para compilar os recursos atuais, selecione a branch de teste 0.8 antes de seguir o guia. O [código da versão 0.8](https://github.com/viniciusfonsecapr-star/BrisaControle/tree/teste/0.8) inclui o controle Android, o catálogo IR, os adaptadores de rede e os testes. A [referência 0.4](https://github.com/viniciusfonsecapr-star/BrisaControle/tree/v0.4.0) preserva a versão anterior. Consulte o [guia de compilação e compatibilidade](docs/guia.md) e a [revisão técnica](docs/revisao.md).

O canal público distribui APKs e notas. Chaves de assinatura e dados de usuários não fazem parte do projeto. Para relatar falhas, informe modelo, versão do app, conexão e etapa do erro. Não inclua códigos de pareamento, senhas ou registros pessoais.



