# Revisão técnica do Brisa Controle 0.7

Referência de revisão: [Everything Claude Code, agente de revisão](https://github.com/affaan-m/everything-claude-code/blob/main/agents/code-reviewer.md). A referência foi consultada como roteiro de qualidade, sem instalar ou executar o projeto externo. Escopo de 47 arquivos versionados no commit 76fe6d2, agrupados por função. Não houve conexão de controle com aparelhos.

## Achados prioritários

| Prioridade | Evidência na 0.7 | Consequência e ação proposta |
|---|---|---|
| Alta | Main.java, edição manual do IP, linha 306 | O novo endereço substitui o anterior antes de validar a identidade. A chave continua protegida, mas um erro de digitação perde o endereço útil. Guardar a alteração apenas após conexão validada, como no fluxo de descoberta. |
| Alta | Main.java, onStop e onStart, linhas 121–130 | A tela é descartada ao sair do app. Apenas o identificador da sessão Android TV fica em memória. Rotação ou recriação do processo pode perder a retomada. Testar recriação e guardar somente o identificador do perfil autorizado. |
| Média | Tv.java, control, linha 107 e Wire.java, retryDelay | 65 segundos sem dados provocam timeout mesmo sem diagnóstico da rede. Após sessão longa a contagem de tentativas reinicia. Simular TV ociosa, Wi-Fi interrompido e retorno. Não há evidência de que seja a causa do relato na TCL. |
| Média | Main.java, fila de teclas e assets/remote.html, repetição | O temporizador para ao soltar, mas uma fila de envios lentos pode continuar a executar. Limitar repetições pendentes por sessão e testar envio bloqueado. |
| Média | Search.java, onServiceLost, linha 36 | Um aparelho que sai da rede permanece na lista até nova busca. Remover a entrada correspondente sem afetar os outros resultados. |
| Média | Main.java, transmit, linha 248 | O envio IR é síncrono na interface. Testar latência em aparelhos lentos e serializar o envio fora da interface, descartando repetições vencidas. |
| Média | Panel.java e Main.java, inicialização da WebView | A alternativa nativa cobre exceções de construção, mas não há recuperação de falha posterior do processo WebView. Simular indisponibilidade do componente. |
| Antes da distribuição ampla | build.ps1 e canal de atualização | APK assinado com chave de desenvolvimento. Preservar a chave fora do Git e planejar continuidade de assinatura antes de distribuição em loja. O canal usa HTTPS e o instalador Android verifica a assinatura. O app não confere o hash do download por conta própria. |

## Verificações por conjunto

- **Ciclo de vida e rede** — revisão estática da seleção, retomada, TLS, validação de chave, descoberta, cliente WebSocket e fechamento. Testes de protocolo em memória incluem rejeição, perda de fluxo e limites de repetição. Não cobrem o ciclo de vida Android completo.
- **LG, Samsung, PJLink e Roku** — mensagens e respostas simuladas, destino do canal LG, autorização e limites da plataforma. Sem comprovação de compatibilidade física. A primeira confirmação de chave depende do usuário e de rede confiável.
- **IR, Bluetooth e catálogo** — verificação automatizada de formato e duração de pulsos das tabelas. Repetição e envio HID precisam de teste com receptores reais. A presença de um nome comercial não prova compatibilidade.
- **Interface** — execução offline da tela local do controle em Chromium nas larguras 320 e 390. Testes simulados de clique, gestos, cancelamento e repetição. As telas Android nativas ainda precisam de inspeção visual em dispositivo com a 0.7.
- **Distribuição, recursos e documentação** — conferência do manifesto, dependências, recursos, scripts de build, filtros de arquivos e avisos de licença. O arquivo baixado anonimamente coincidiu byte a byte com o APK local assinado. Não é uma auditoria jurídica nem uma certificação de segurança.

Os testes retornaram 53 verificações do núcleo, três quadros de pareamento, 120 perfis reduzidos, 3.163 verificações de integrações e tabelas, além dos testes de gestos. Essas contagens representam asserções, não aparelhos testados. Os achados estão documentados para correção futura, sem alteração do APK nesta revisão.

