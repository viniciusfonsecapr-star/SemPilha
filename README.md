# Brisa Controle 0.10 · Teste

Aplicativo Android 9+ para TV e projetor. Use somente em aparelhos autorizados. Esta versão de teste tem o mesmo identificador e certificado do APK 0.4. Instalá-la sobre a anterior atualiza o aplicativo. O nome diferente do arquivo não cria uma segunda instalação. Não há garantia de reversão sem perda de dados. Para experimentar, prefira outro celular.

**Versão confirmada em aparelho real** — na [0.4](https://github.com/viniciusfonsecapr-star/BrisaControle/releases/tag/v0.4.0), o usuário confirmou IR, pareamento Android TV, volume, reconexão e atalhos na TCL UnionTV. A versão 0.10 passou por testes locais com simulações. A validação dos novos recursos na TV está pendente.

## Pré-versão privada

[Baixar APK 0.10 para testes](https://github.com/viniciusfonsecapr-star/BrisaControle/releases/tag/v0.10.0-teste). A versão web é mantida separadamente na branch principal. Esta branch contém o aplicativo Android.

Em Ajustes, abra Testar qualidade gráfica. Compare Normal e Simples, abra e feche Mais e confirme com Usar este modo. Cancelar sai sem salvar. O teste não envia comandos. Não há modelos confirmados na lista de sugestões automáticas. O defeito visual e a estabilidade da reconexão ainda precisam ser validados fisicamente.

Execute ./test.ps1, node design-test.cjs e node media-test.cjs para validar protocolo, gestos e interface com dados simulados. Os testes de interface usam Playwright com Chrome.

## Distribuição e ajustes

[Canal público separado](https://github.com/viniciusfonsecapr-star/BrisaControle-APK/releases/latest). A atualização para 0.7 precisa ser instalada manualmente uma vez. A partir daí o app verifica o canal público pelo HTTPS do GitHub ao entrar em primeiro plano, com intervalo de seis horas após consulta bem-sucedida. O usuário pode desativar a consulta em Ajustes, buscar agora ou compartilhar o link. O GitHub recebe uma requisição normal de rede sem dados dos perfis. A consulta não exige login. A confirmação de instalação ocorre no Android, sem instalação silenciosa. O IR continua disponível sem internet.

Para distribuir versões futuras, aumente versionCode e versionName, ajuste o nome do arquivo no build e o texto da versão em Ajustes. Use a mesma chave, confira a assinatura e publique apenas o APK e as notas no repositório público BrisaControle-APK. Use uma release estável marcada como latest, tag vX.Y e arquivo BrisaControle-N.apk com N igual ao versionCode. Exemplo para versão 0.8 com código 8, tag v0.8 e arquivo BrisaControle-10.apk. Não publique chaves nem o projeto nesse canal.

Em Ajustes, escolha o modo inicial, a repetição de teclas e a reabertura do último IR. Ao segurar setas, volume ou Voltar por 450 ms, o controle repete a ação até soltar. Voltar usa ritmo mais lento. No modo Toque, deslize e mantenha o dedo na direção. OK e Início continuam unitários.

## Wi-Fi e teclado

A aba Teclado fica ao lado de Anel e Toque. As sugestões são locais e não guardam histórico. Apagar aqui remove texto do rascunho e para ao esvaziar. Para apagar na TV, pressione novamente com o campo vazio. A alteração manual de IP em um perfil já pareado exige confirmação da identidade antes de gravar o novo endereço. Para testar as telas localmente, execute node design-test.cjs com Playwright e Chrome.

Após uma queda do Android TV Remote, o Brisa tenta reconectar ao perfil autenticado com intervalos de 1, 2, 4 e 8 segundos. O tempo de abertura da conexão é adicional. A troca de perfil cancela novas tentativas. Não há reenvio automático de comandos. Ao voltar do segundo plano, a sessão Wi-Fi pode ser retomada se o Android manteve a tela do app em memória. Em Mais, escolha Reconectar Wi-Fi para uma nova tentativa manual. Se o endereço mudou, use a busca e confirme o perfil.

Selecione um campo de busca na TV e toque em Teclado no celular. Digite ou cole até 500 caracteres e toque em Enviar. O app envia texto seguido de Enter. Apagar na TV remove um caractere no campo selecionado. Evite dados sensíveis. O aplicativo não salva nem registra o texto digitado. O envio depende do recurso IME do Android TV Remote e do aplicativo aberto. Em demonstração não há envio. IR, Bluetooth, LG, Samsung e PJLink não usam esse teclado.

## Controles de mídia da 0.8

Retroceder, reproduzir ou pausar e avançar ficam abaixo da navegação. Mantenha pressionado para repetir o avanço ou retrocesso. O player determina o tempo do salto e pode ignorar a tecla. Mudo fica entre os controles de volume. Energia pede confirmação e não garante ligar o aparelho pela rede. Entradas e canais ficam na tela principal quando disponíveis.

Os comandos adicionais usam teclas do Android TV Remote ou códigos documentados em assets/extra.tsv para 386 entradas IR com ao menos uma tecla extra. Não são 386 aparelhos validados. Em perfis antigos sem identificação do modelo, o Brisa usa somente sinais coincidentes dos mapas compatíveis. Perfis manuais, Bluetooth, Samsung e LG via rede não recebem as novas teclas. A demonstração mostra o conjunto completo sem transmitir. Teste opcional de layout e interação com Playwright e Chrome via node media-test.cjs.

## Anel e Toque

[Prévia Anel](Brisa-Anel.png) · [Prévia Toque](Brisa-Toque.png)

Escolha **Testar demonstração** para experimentar sem comunicação externa. A tela usa HTML, CSS e JavaScript incluídos no APK em uma WebView local com rede e acesso a arquivos bloqueados. As prévias usam o mesmo HTML em Chromium, não são fotos nem capturas do telefone. Se a WebView não inicializar, existe uma interface nativa alternativa.

- **Anel** oferece setas, OK e alvos com rótulos para leitor de tela. **Toque** envia uma direção por gesto ou OK ao tocar. A escolha fica salva no celular.
- Toque no nome para trocar de aparelho. **Mais** permite editar o favorito, sair do controle e voltar ao perfil ou aos testes IR.
- Netflix, Prime Video, YouTube e favorito usam Android TV Remote com APP_LINK. O aplicativo precisa reconhecer o destino na TV. Toque no quarto espaço para configurar um link HTTPS, segure para alterar ou limpar. Evite URLs com tokens. Referência de [links de aplicativos](https://www.home-assistant.io/integrations/androidtv_remote/).
- Energia e mudo dependem do aparelho. A indicação de envio não garante a reação do aparelho.

## Infravermelho sem rede

Em **Meus aparelhos**, escolha **TV** ou **Projetor**, depois **Infravermelho · Offline**. Pesquise marca ou modelo, escolha a entrada, aponte para o aparelho ligado e toque em uma tecla disponível. Confira a reação antes de tocar em **Funcionou · salvar**. Se não conhece a marca, escolha **Sem marca · Testar famílias**, avance manualmente e confirme também uma seta quando disponível. Não há disparo automático. Em aparelhos rebatizados, teclas iguais podem ter funções diferentes.

O controle IR mais recente reaparece numa nova abertura. O celular requer emissor físico compatível com [ConsumerIrManager](https://developer.android.com/reference/android/hardware/ConsumerIrManager). Os perfis usam 38 kHz, exceto SIRC a 40 kHz. Algumas entradas oferecem só parte das teclas. A câmera não substitui o emissor.

**Códigos NEC manuais** aceita nove palavras de 32 bits em hexadecimal na ordem de transmissão, separadas por espaço. Use a ordem cima, esquerda, OK, direita, baixo, voltar, início, volume menos e volume mais. Para função ausente use hífen. Depois de salvar, teste o perfil por toque. Não há aprendizagem de sinais pelo telefone.

### Cobertura do catálogo

| Tipo | Entradas | Marcas ou categorias | Combinações distintas de protocolo e teclas |
|---|---:|---:|---:|
| TV | 297 | 99 | 171 |
| Projetor | 100 | 52 | 76 |

As contagens incluem nomes de controles, famílias genéricas e mapas parciais. Entradas de marcas diferentes podem usar códigos idênticos. NEC e NECext são agrupados ao comparar sinais completos. Não são contagens de modelos validados fisicamente.

- Mini e econômicos incluem Artlii YG300, PVO YG300 Pro, Vamvo YG300 Pro Mini, Gaimoo GM300, AuKing Mini, Wanbo T6 Max, Thunrlge X1BQ, WiMiUS, Yaber, Yoton e entradas sem fabricante. Há também Epson, BenQ, Optoma, Sony e outras marcas.
- **Magcubic HY300** usa a tabela CC0 do GM300. As nove posições coincidem com os dados medidos por [YamishoYami no HY300](https://github.com/irplus-remote/irplus-codes.github.io/issues/666). **HY320 Pro** traz somente os dois volumes, associados por [relato de códigos do fabricante](https://fr.amazonforum.com/s/question/0D5at000011GpApCAK/codes). São correspondências experimentais. Não há confirmação específica para HY320 comum nem todas as revisões. Os relatos servem como verificação factual. Não incorporamos arquivos ou código dessas publicações.
- TCL tem registros RCA como 43S446 e 65C635K e NECext como 50S423. Perfis salvos na 0.4 continuam com seus códigos originais.

As tabelas [TV](assets/tvs-models.tsv) e [projetores](assets/projectors-models.tsv) registram o arquivo de origem ou o apelido Magcubic explicado acima. Para reconstruir, baixe [Flipper-IRDB no commit fixado](https://codeload.github.com/Lucaslhm/Flipper-IRDB/zip/677dcea60a8bcfb4071062bbb6bf518768505628) em build/ir.zip e execute `python catalog.py`. Licença CC0 1.0 em LICENSE-IRDB. A tabela tvs.tsv mantém a seleção reduzida para regressão. O importador lê os campos little-endian, aplica a ordem dos bits e aceita algumas capturas NEC brutas quando os tempos e complemento do comando conferem. Referência de protocolos [Flipper](https://github.com/flipperdevices/flipperzero-firmware/tree/dev/lib/infrared/encoder_decoder).

## Controle por rede e Bluetooth

**Android TV e Google TV** — selecione TV ou Projetor e **Wi-Fi · Buscar aparelhos**. A busca NSD de 15 segundos usa _androidtvremote2._tcp. Toque no aparelho escolhido e digite no celular o código exibido na tela. O IP manual é alternativa. Requer Android TV Remote Service v2, IPv4 privado e acesso às portas 6467 e 6466. Android comum, Cast, AirPlay, Miracast e espelhamento não garantem esse serviço. O vínculo TLS guarda a chave da TV após a prova do código. Se mudar o IP, escolha o perfil conhecido na busca para verificar a identidade antes da atualização. Não compartilhe códigos. Referências [Google](https://support.google.com/androidtv/answer/6122465?hl=pt-BR) e [androidtvremote2](https://github.com/tronikos/androidtvremote2), Apache 2.0.

**Samsung Tizen e LG webOS experimentais** — em TV, escolha a plataforma. Informe o IP ou use **Procurar por SSDP**. A consulta multicast de cinco segundos limita-se ao serviço selecionado e só preenche o IP ao tocar no resultado. O anúncio pode estar ausente ou incorreto. Verifique o IP na própria TV. Salve, escolha **Usar controle**, confirme a chave pública na primeira conexão em rede confiável e aprove o pedido na TV. A confiança inicial depende de sua confirmação, sem validação pública de fabricante. Futuras conexões exigem a mesma chave. Não há queda para WebSocket em texto claro. Tokens são cifrados com AES-GCM usando chaves do Android Keystore por perfil. Em caso de recusa ou identidade diferente, confira o aparelho e as permissões antes de considerar novo vínculo.

- [Samsung](src/Samsung.java) usa WSS 8002, samsung.remote.control, autorização na tela e token quando fornecido. Setas, OK, voltar, início e volume. Implementação independente do protocolo observado em [samsung-tv-ws-api](https://github.com/xchwarze/samsung-tv-ws-api), LGPL 3.0, sem incorporar sua biblioteca. [Referência de descoberta](https://github.com/ConnectSDK/Connect-SDK-Android-Samsung-MultiScreen/blob/master/src/com/connectsdk/service/MultiScreenService.java). Não é integração certificada. Alguns firmwares podem exigir outro serviço.
- [LG](src/Lg.java) usa SSAP via WSS 3001, autorização PROMPT, chave de cliente e comandos de volume. Navegação requer segundo canal seguro no mesmo IP e porta, aprovado pela TV. Restrições de permissões ou outro endereço de ponteiro podem deixar só o áudio. Referências [Connect SDK](https://connectsdk.com/en/latest/apis-and/and-webostvservice.html) e [código Android](https://github.com/ConnectSDK/Connect-SDK-Android-Core), Apache 2.0. Nenhuma assinatura de aplicativo de terceiros é reproduzida.
- [Roku](src/Roku.java) apresenta as restrições e o caminho IR. A [documentação oficial](https://developer.roku.com/dev/docs/external-control-api) exclui comandos ECP de aplicativos móveis de terceiros. Sem descoberta ou controle ECP. Sticks sem receptor IR não respondem ao emissor.

**Projetores PJLink** — em Projetor selecione PJLink, informe IP, salve e abra o controle. Digite a senha do equipamento. Cada toque faz uma operação autenticada pela porta TCP 4352. Consulta de estado e mudo de áudio são Classe 1. Ajuste de volume requer SVOL Classe 2. O fluxo aceita apenas o desafio clássico PJLINK 1 com senha, sem envio em sessão aberta. O protocolo legado [PJLink 2.10](https://pjlink.jbmia.or.jp/english/data_cl2/PJLink_5-1.pdf) usa desafio MD5 e não fornece TLS ou verificação da identidade do servidor. Use somente em rede privada confiável e com senha exclusiva. O Brisa não salva a senha. Não há navegação por setas nesse protocolo.

**Bluetooth** — requer vínculo prévio aprovado nos ajustes, telefone com [HID Device](https://developer.android.com/reference/android/bluetooth/BluetoothHidDevice) e aparelho que aceite teclado. Nem todas as teclas são aceitas.

**Apagar** e **Apagar todos** pedem confirmação. Removem somente perfis, favoritos, vínculos locais e chaves do Brisa. Permissões na TV e vínculos Bluetooth do Android continuam sob controle do usuário.

## Compilar e verificar

PowerShell 7 em Windows, JDK 17, SDK Android 34, Build Tools 34 e Node.js. Configure ANDROID_HOME ou use `./build.ps1 -Tools <diretório>`. Execute na pasta do projeto.

    ./build.ps1
    ./test.ps1

O build baixa dependências ausentes em build/ e verifica SHA-256. Usa aapt2, javac, D8, zipalign e apksigner. Saída BrisaControle-10.apk. O debug local usa build/debug.jks. A chave privada não é publicada. Compilar em outra máquina gera uma chave diferente. Em produção use assinatura própria protegida.

Testes de protocolo em memória cobrem pareamento, rejeição, identidade, favoritos, exclusão, tempos IR, mensagens LG e Samsung, restrição do canal LG, leitura SSDP e respostas PJLink. Os gestos usam DOM simulado. Não representam homologação física. Para as prévias, instale Playwright localmente com `npm install --no-save --package-lock=false playwright` e use `./preview.ps1` com Chrome disponível. O navegador carrega o HTML offline.

Dependências redistribuídas no APK com avisos na raiz incluem [Protobuf Java Lite](https://github.com/protocolbuffers/protobuf) BSD, [Java-WebSocket](https://github.com/TooTallNate/Java-WebSocket) MIT e [SLF4J](https://www.slf4j.org/license.html) MIT. JSON-java é usado só nos testes JVM. Nenhum arquivo de chave, credencial de usuário, captura de rede ou instalação de SDK é necessário no repositório.



