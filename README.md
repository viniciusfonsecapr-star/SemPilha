# Controle para TVs e projetores

A branch `main` reúne as duas versões. Para trabalhar em outra máquina, basta clonar o repositório uma vez. Os projetos têm dependências e processos de compilação separados.

| Projeto | Onde começar | O que oferece |
| --- | --- | --- |
| Web 0.9 | [src/App.tsx](src/App.tsx) | Interface no navegador, perfis locais e simulação de controle e pareamento. |
| Android 0.10 | [Guia Android](android/README.md) | Aplicativo nativo para Android 9 ou superior, com Wi-Fi, infravermelho e Bluetooth conforme o hardware e o protocolo. |

## Obter a versão integrada

```sh
git clone https://github.com/viniciusfonsecapr-star/BrisaControle.git
cd BrisaControle
```

Se já tiver uma cópia, salve mudanças locais antes de executar `git switch main` e `git pull --ff-only origin main`. Acesso ao repositório privado é necessário.

## Web

Com Bun instalado, execute na raiz do repositório.

```sh
bun install --frozen-lockfile
bun run lint
bun run build
bun run dev
```

Acesse http://localhost:3000. A compilação gera `dist/`. O navegador simula funções do aparelho. Para testar comandos reais, use o aplicativo Android em um aparelho autorizado.

## Android

[APK 0.10 para testes privados](https://github.com/viniciusfonsecapr-star/BrisaControle/releases/tag/v0.10.0-teste) · [Canal público de downloads](https://github.com/viniciusfonsecapr-star/BrisaControle-APK/releases/latest)

No Windows com PowerShell 7, JDK 17, Node.js e SDK Android 34, configure ANDROID_HOME e execute a partir da raiz.

```powershell
Set-Location android
./test.ps1
./build.ps1
```

O APK local fica em `android/BrisaControle-10.apk`. Uma compilação em outra máquina gera uma chave de teste diferente. Use o APK assinado da pré-versão para atualizar uma instalação existente sem desinstalar. Nunca envie chaves privadas ou dados de pareamento ao GitHub.

Os testes de interface exigem Playwright e Chrome. Consulte o [guia do Android](android/README.md) para configurações, licenças e limites por plataforma. O modo gráfico simples e a recuperação do Wi-Fi precisam de validação nos aparelhos afetados.

## Manutenção

- O catálogo de TVs fica em [android/assets/tvs.tsv](android/assets/tvs.tsv). Mantenha [public/tvs.tsv](public/tvs.tsv) sincronizado ao alterar os perfis.
- Os perfis de projetor ficam em [android/assets/projectors-models.tsv](android/assets/projectors-models.tsv).
- As branches de teste preservam as versões anteriores. A branch principal já inclui o histórico Android até 0.10 e a configuração do ambiente web.
- Ao relatar um problema, informe plataforma, modelo e etapa. Evite senhas, códigos e endereços pessoais.
