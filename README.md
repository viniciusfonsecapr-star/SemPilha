# Brisa Controle 0.4

Aplicativo Android independente em Java, Android 9 ou superior. APK de desenvolvimento assinado em BrisaControle-debug.apk. Distribuição de teste. Use somente em aparelhos autorizados.

## Atualização 0.4

O diagnóstico em Android identificou falha de assinatura no Android Keystore durante o handshake TLS, antes da solicitação do código. A versão atual permite que o provedor TLS do Android faça a codificação da assinatura e utilize a chave RSA não exportável para assinar. As chaves antigas incompatíveis só são substituídas em perfis ainda sem vínculo, ao tentar parear. Os perfis vinculados mantêm a chave e a verificação de identidade. Em caso de erro, confira a etapa na tela. A porta 6467 é de pareamento e a 6466 é de controle. Não envie o código nem o compartilhe.

Em Minhas TVs, escolha Apagar ao lado do perfil ou Apagar todas. Confira a confirmação e use Cancelar se necessário. A exclusão remove apenas os dados locais dos perfis selecionados, inclusive favorito, última seleção IR correspondente e chaves Wi-Fi. O favorito da demonstração, vínculos Bluetooth do sistema e autorizações na TV permanecem. Se o Android recusar a remoção de uma chave, esse perfil é mantido.

## Atalhos do controle

Netflix e Prime Video ficam na primeira linha. YouTube e o espaço reservado ao favorito ficam na segunda. Toque em **+ Favorito**, informe nome e link HTTPS reconhecido pelo app na TV ou use o preenchimento Disney+. Toque em Salvar. Depois, toque para abrir ou segure para editar ou limpar. A preferência é gravada localmente por perfil e removida ao esquecê-lo. A demonstração possui seu próprio favorito e apenas mostra o nome solicitado. Não salve links com tokens ou informações pessoais.

No Wi-Fi, a TV precisa anunciar APP_LINK (512). O controle envia RemoteAppLinkLaunchRequest (campo 90) pelo canal autenticado. Os destinos seguem os [exemplos da integração Android TV Remote](https://www.home-assistant.io/integrations/androidtv_remote/). O envio não confirma abertura. A TV pode ignorar o link, pedir uma escolha ou abrir um navegador dependendo do serviço, região, versão e apps instalados. Não há inventário automático de aplicativos. IR e Bluetooth exibem aviso e não emitem comandos de aplicativo. As demais teclas continuam disponíveis.

Os testes adicionais verificam a negociação, a mensagem Netflix comparada com o esquema de referência, os demais destinos, a rejeição de links inválidos e o ciclo de criação, edição, isolamento e limpeza do favorito em mapa simulado. A gravação pelo Android e o funcionamento em TVs não foram testados em hardware. A prévia BrisaControle.png é uma renderização da demonstração, reproduzível com ./render.ps1 em Windows.

## Sem controle físico

1. **Infravermelho offline**. Toque em Infravermelho · Escolher marca, depois TCL. Comece com o código 1 (RCA, referência 43S446). Aponte o topo do celular para a TV ligada e toque em Vol −. Confira na TV. Se não mudar, toque em Próximo código e teste o 2 (NECext, referência 50S423, igual ao antigo 57E3). Só se funcionar, dê um nome e toque em Funcionou · salvar. O envio não confirma recepção. O assistente permite salvar depois de uma transmissão sem erro. Não há transmissão automática. Use Trocar TV para gerenciar perfis. O perfil antigo permanece disponível. Funciona em modo avião com emissor compatível, sem IP ou pareamento.
2. **Na mesma rede**, toque em Wi-Fi · Buscar TVs. O [NSD do Android](https://developer.android.com/reference/android/net/nsd/NsdManager) procura anúncios _androidtvremote2._tcp. durante 15 segundos e resolve IPv4 privados. A lista é um retrato da busca. Toque na TV. No primeiro uso o pareamento começa sem preencher nome ou IP. Um perfil ainda sem autorização no mesmo IP pode ser reutilizado. Um único perfil vinculado nesse IP é verificado pelo certificado. Para endereços novos com perfis vinculados, escolha o perfil conhecido ou Nova TV. O caminho de descoberta só atualiza o IP de um vínculo após validar a identidade e ativar o controle. A descoberta não prova a identidade. Se não aparecer, use Buscar novamente ou Wi-Fi · IP manual. Para perfis existentes, atualize o IP no próprio perfil para preservar a chave. Digite no celular os seis caracteres hexadecimais exibidos pela TV em até 90 segundos. Confira se o código apareceu na TV pretendida. Se falhar, volte e tente novamente. Precisa de Android TV Remote Service v2 e comunicação TCP nas portas 6467 e 6466. Rede de hóspedes com isolamento pode impedir o acesso. [Fluxo oficial de referência do Google](https://support.google.com/androidtv/answer/6122465?hl=pt-BR).
3. **Bluetooth** exige celular com perfil HID Device e TV que aceite teclado Bluetooth clássico. Autorize a permissão solicitada. Use os ajustes do Android e aprove o vínculo nos dois aparelhos quando solicitado. Retorne à lista de Bluetooth e selecione a TV vinculada. O aplicativo não inicia busca, não aceita confirmações pela TV e só registra o teclado durante a sessão. Alguns modelos precisam que a TV inicie o vínculo e podem não funcionar. Setas e Enter são teclas de teclado, Voltar usa Esc e Início e volume usam controles multimídia. [API HID](https://developer.android.com/reference/android/bluetooth/BluetoothHidDevice).
4. Sem IR, vínculo ou rede, experimente um teclado USB ou o botão local da TV para acessar os ajustes, se o aparelho permitir. Cabo Ethernet pode colocar a TV na mesma rede. Nenhum desses caminhos garante ligar uma TV desligada. Esta versão não inclui tecla de energia.

**Testar demonstração** mostra a tecla e simula o volume sem conectar. Não simula o sistema operacional da TV.

## Perfis e segurança

Cada perfil tem nome, método e endereço ou códigos próprios. Crie perfis separados por local e método. O último controle IR volta ao iniciar uma nova instância do app. Para mudar, toque em Trocar TV. Sessões de rede exigem escolha explícita. O controle é encerrado ao sair da tela ou colocar o aplicativo em segundo plano. A tela do perfil indica as funções esperadas, sem consultar capacidades físicas. Wi-Fi oferece setas, OK, Voltar, Início e volume por teclas Android. Saídas externas e volume fixo podem ignorar comandos.

Wi-Fi usa TLS com chave RSA por UUID no Android Keystore. No primeiro contato a chave da TV é provisória até a prova pelo código de tela e resposta de sucesso. A chave pública fica fixada localmente e precisa coincidir na porta de controle, mesmo após atualizar IP. Mudança de chave requer esquecer e parear novamente. Use uma rede confiável. Apagar exclui chave e perfil locais. Para revogar também na TV, use seus ajustes. Vínculos Bluetooth permanecem nos ajustes do Android. Metadados ficam nas preferências privadas sem backup.

O modo manual NEC aceita nove palavras NEC de 32 bits em ordem de transmissão, bit mais significativo primeiro, separadas por espaço. Ordem cima, esquerda, OK, direita, baixo, voltar, início, volume menos, volume mais. Use hífen para tecla ausente. Há validação de formato, sem identificação automática de modelo ou verificação de função. [API ConsumerIrManager](https://developer.android.com/reference/android/hardware/ConsumerIrManager). Valores de referência publicados por [DDRBoxman para TCL](https://gist.github.com/DDRBoxman/c68b68e41a47338496ba8cbd1bb5d20e) e [francis2110 para LG](https://gist.github.com/francis2110/8f69843dd57ae07dce80). Esses conjuntos experimentais não abrangem todas as TVs da marca, especialmente TCL Android. 

## Compatibilidade e referências

- A marca TCL sozinha não identifica o sistema. A implementação Wi-Fi segue o protocolo observado em [androidtvremote2 0.3.3](https://github.com/tronikos/androidtvremote2), Apache 2.0, reimplementado em Java sem runtime Python. Não é um SDK oficial. Serialização por [Protobuf Java Lite](https://github.com/protocolbuffers/protobuf/tree/v32.1/java), licença BSD. Licenças na raiz. TLS e criptografia usam APIs da plataforma.
- LG webOS via rede não implementado. [Connect SDK Android Core](https://github.com/ConnectSDK/Connect-SDK-Android-Core), Apache 2.0, é uma referência para autorização na tela e armazenamento da chave de cliente. IR LG é independente.
- Samsung Tizen via rede não implementado. [samsung-tv-ws-api](https://github.com/xchwarze/samsung-tv-ws-api), LGPL 3.0, mostra o fluxo WebSocket com autorização e token conforme modelo. Essas duas bibliotecas não estão no APK.
- Roku via rede não implementado. A [documentação oficial ECP](https://developer.roku.com/dev/docs/external-control-api) restringe comandos de aplicativos móveis de terceiros. IR compatível opera sem ECP.

## Compilar e testar no PowerShell

Use JDK 17, Android SDK 34 e Build Tools 34.0.0. Configure ANDROID_HOME ou informe o diretório das ferramentas com -Tools. O script também reconhece a pasta android-tools/build-tools/android-14 na home. Sem cópias locais, baixa a plataforma do Google e protobuf-javalite 4.32.1 do Maven Central com conferência de SHA-256. Requer internet apenas para obter dependências. A chave de debug local não deve ser usada em produção.

    ./build.ps1
    ./test.ps1

O build usa aapt2, javac, D8, zipalign e apksigner verify. Para reproduzir, prefira JDK 17 pois javac 25 gerou incompatibilidade com D8 8.2.2. Testes JVM usam fluxos em memória, chaves descartáveis e pulsos simulados. Cobrem mensagens de pareamento, prova correta e inválida, rejeição, truncamento, timeout injetado, limite de tamanho, negociação, ping, OK, erro remoto, comparação de identidade entre perfis, IP, códigos ausentes/malformados e pulsos NEC. Resultado local de 43 verificações e três quadros de pareamento.

Na TCL UnionTV foram confirmados infravermelho, pareamento Wi-Fi, volume, reconexão e atalhos. Essa validação vale para o aparelho testado. A atividade SearchTest exige android.permission.DUMP e permite verificar a descoberta ou o TLS em loopback. A tag de diagnóstico BrisaBusca registra temporariamente o IP local detectado. Não compartilhe logs sem revisão. Bluetooth ainda não validado em hardware.

O APK de teste BrisaControle-0.4-TCL.apk tem SHA-256 052A2451CEF05134A9A36B90C2F74FA8D20CF98BA517FEB367856625758FAFE5. Uma compilação em outra máquina gera sua própria chave de debug e não substitui um APK assinado com uma chave diferente. A chave privada e o APK não fazem parte da árvore Git.

## Catálogo IR

São 116 perfis em 89 categorias do [Flipper-IRDB](https://github.com/Lucaslhm/Flipper-IRDB/tree/677dcea60a8bcfb4071062bbb6bf518768505628/TVs), CC0 1.0 (LICENSE-IRDB). O arquivo assets/tvs.tsv registra a origem de cada linha. Para regenerar, salve o ZIP do commit indicado em build/ir.zip e execute python catalog.py. O APK já contém a tabela. O importador exige as duas teclas de volume, agrupa por marca, protocolo e par de volume e prefere o controle com mais teclas mapeadas. Categorias podem ser genéricas. Modelos são referências de coleta e a compatibilidade depende da TV. Teclas ausentes aparecem como hífen na tabela e não são transmitidas.

A conversão segue a ordem dos campos dos [codificadores do firmware Flipper](https://github.com/flipperdevices/flipperzero-firmware/tree/dev/lib/infrared/encoder_decoder). Dados do arquivo são little-endian, com campos enviados pelo bit menos significativo primeiro e convertidos para ordem de transmissão no catálogo. NEC, NECext e Samsung32 usam 32 bits a 38 kHz. RCA usa 24 bits a 38 kHz com preâmbulo 4 + 4 ms e complementos de endereço e comando. SIRC usa 40 kHz com três quadros. A faixa do emissor é verificada quando informada pelo Android. Não há ajuste de portadora por modelo nem repetição por pressão contínua. Os testes percorrem todas as teclas cadastradas e conferem duração, estrutura dos pulsos e vetores de referência. Não confirmam a resposta do equipamento.

