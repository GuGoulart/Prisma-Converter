# Política de segurança · Security policy

**Português** · [English](#english)

## Versões com suporte

Só a versão mais recente recebe correções de segurança: a [última release](https://github.com/GuGoulart/Prisma-Converter/releases/latest) dos apps Windows e Android e o [site](https://prisma-converter.prismagbm.workers.dev), que é sempre a versão atual.

## Como reportar uma falha

**Não abra uma issue pública** para falhas de segurança.

1. Use o **reporte privado do GitHub**: [abrir um relatório de vulnerabilidade](https://github.com/GuGoulart/Prisma-Converter/security/advisories/new). Só o mantenedor vê o relatório.
2. Se não conseguir usar o GitHub, mande uma mensagem pelo [LinkedIn](https://www.linkedin.com/in/gugoulart) pedindo um canal privado, sem os detalhes da falha.

Ajuda muito incluir:
- a versão (site, Windows ou Android, e o número da versão);
- os passos para reproduzir, e um arquivo de exemplo se a falha depender de um;
- o impacto que você imagina (o que um atacante conseguiria fazer).

## O que esperar

| Etapa | Prazo |
|---|---|
| Confirmação de que o relatório chegou | até 7 dias |
| Avaliação inicial e severidade | até 14 dias |
| Correção de falha crítica ou alta | até 30 dias |
| Correção de falha média ou baixa | na próxima versão |

Toda falha corrigida ganha um **teste automatizado** que reproduz o ataque, para que não volte. Se quiser, você recebe crédito na nota da versão.

## Escopo

**Dentro do escopo:** o código deste repositório, ou seja, o site, o app Windows, o app Android e os scripts de build e release.

**Fora do escopo:**
- ataques de negação de serviço por volume contra a hospedagem (Cloudflare);
- falhas nos próprios serviços de terceiros (Cloudflare, jsDelivr, Hugging Face, GitHub), que devem ser reportadas a eles;
- engenharia social e ataques que exigem acesso físico a um aparelho já desbloqueado;
- relatórios automáticos sem prova de impacto, como "falta o cabeçalho X" quando ele não se aplica.

## Pesquisa de boa-fé

Se você agir de boa-fé, respeitar a privacidade dos outros, não destruir dados e der um prazo razoável para a correção antes de divulgar, o projeto não vai tomar nenhuma medida contra você.

Como as proteções funcionam: [docs/SEGURANCA.md](docs/SEGURANCA.md).

---

## English

### Supported versions

Only the latest version receives security fixes: the [latest release](https://github.com/GuGoulart/Prisma-Converter/releases/latest) of the Windows and Android apps, and the [website](https://prisma-converter.prismagbm.workers.dev), which is always current.

### Reporting a vulnerability

**Do not open a public issue** for security problems.

1. Use **GitHub private reporting**: [report a vulnerability](https://github.com/GuGoulart/Prisma-Converter/security/advisories/new). Only the maintainer can see it.
2. If you cannot use GitHub, send a message on [LinkedIn](https://www.linkedin.com/in/gugoulart) asking for a private channel, without the details.

Please include the affected version (website, Windows or Android, and version number), steps to reproduce (with a sample file if needed) and the expected impact.

### What to expect

Acknowledgement within 7 days, initial assessment within 14 days, fixes for critical and high issues within 30 days, and medium or low issues in the next release. Every fix comes with an automated test that reproduces the attack. You can be credited in the release notes if you wish.

### Scope

In scope: the code in this repository (website, Windows app, Android app, build and release scripts). Out of scope: volumetric denial of service against the hosting, issues in third-party services themselves, social engineering, attacks requiring physical access to an unlocked device, and automated reports without demonstrated impact.

### Good-faith research

If you act in good faith, respect other people's privacy, do not destroy data and allow reasonable time for a fix before disclosure, the project will take no action against you.
