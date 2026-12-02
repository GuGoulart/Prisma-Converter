# Segurança e conformidade do Prisma Converter

Este documento mostra como o Prisma se relaciona com quatro referências de segurança e privacidade:
- **OWASP Top 10:2025** e **OWASP MASVS**, os padrões abertos de segurança de aplicações web e mobile;
- **LGPD**, a lei brasileira de proteção de dados;
- **ISO/IEC 27001:2022**, a norma de gestão de segurança da informação.

Cada afirmação aponta para o código, a configuração ou o teste automatizado que a comprova.

> **Sobre certificações:** o Prisma é um projeto pessoal de código aberto. Ele **não é certificado** ISO 27001 (a certificação vale para organizações e exige auditoria externa) e não passou por auditoria independente de OWASP ou LGPD. O que está aqui é um mapeamento honesto, feito pelo próprio autor, das práticas adotadas em relação a essas referências.

**Sumário:** [Visão geral](#visão-geral) · [OWASP Top 10](#owasp-top-102025) · [OWASP MASVS (Android)](#owasp-masvs-app-android) · [OWASP ZAP](#varredura-contínua-com-owasp-zap) · [LGPD](#lgpd) · [ISO 27001](#controles-inspirados-na-isoiec-270012022) · [Limitações conhecidas](#limitações-conhecidas)

## Visão geral

A decisão de segurança mais importante do Prisma é de arquitetura: **o arquivo nunca sai do aparelho**. Não existe servidor que receba arquivos, banco de dados ou conta de usuário. Isso elimina categorias inteiras de risco, como vazamento em massa, roubo de contas e acesso indevido a arquivos de outras pessoas.

O que sobra é o risco de **arquivos maliciosos** atacarem o próprio app. Por isso o projeto passou por uma auditoria interna (itens `SEC-01` a `SEC-24`) e por uma rodada de ataques reais por upload. Cada proteção tem teste automatizado, e o CI roda tudo a cada commit.

## OWASP Top 10:2025

| Categoria | Como o Prisma trata | Evidência |
|---|---|---|
| **A01 Quebra de controle de acesso** | Não há contas nem arquivos de outras pessoas para acessar. O servidor local do app Windows só escuta em `127.0.0.1`, confere Host e Origin e exige token CSRF em toda rota que recebe arquivo ou muda estado. Nomes de arquivo são sanitizados contra *path traversal* | [`test_sec_csrf.py`](../tests/test_sec_csrf.py), [`test_security.py`](../tests/test_security.py) |
| **A02 Configuração incorreta de segurança** | Content-Security-Policy restritiva, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, HSTS e isolamento entre origens (COOP/CORP) no site. App Android sem backup e com depuração desligada | [`test_sec_headers.py`](../tests/test_sec_headers.py), [`test_sec_cabecalhos_web.py`](../tests/test_sec_cabecalhos_web.py), [`test_sec_android.py`](../tests/test_sec_android.py), [OWASP ZAP](#varredura-contínua-com-owasp-zap) |
| **A03 Falhas na cadeia de suprimentos** | Dependências Python travadas com hash (`--require-hashes`) e auditadas com `pip-audit`; `npm audit` no site e no app Android; Dependabot; GitHub Actions fixadas por commit (SHA); FFmpeg e LibreOffice do instalador conferidos por SHA-256; motores baixados da CDN conferidos por SHA-256 antes de rodar | [`testes.yml`](../.github/workflows/testes.yml), [`dependabot.yml`](../.github/dependabot.yml), [`web/engine/cdn.js`](../web/engine/cdn.js) |
| **A04 Falhas criptográficas** | Criptografia de arquivos com AES-256-GCM autenticado (senha errada ou arquivo adulterado são detectados). Site só por HTTPS, com HSTS | [`test_sec_crypto.py`](../tests/test_sec_crypto.py) |
| **A05 Injeção** | Dados de terceiros nunca viram fórmula ativa em CSV/XLSX (`=HYPERLINK(...)`). FFmpeg e LibreOffice são chamados com lista de argumentos, sem shell. FFmpeg só lê arquivos locais (`-protocol_whitelist file,pipe`), o que impede SSRF por playlist | [`test_sec_formula.py`](../tests/test_sec_formula.py), [`test_sec_ffmpeg.py`](../tests/test_sec_ffmpeg.py), bandit no CI |
| **A06 Design inseguro** | Processamento local por padrão; todo arquivo é tratado como hostil; limites definidos no design: 120 megapixels por imagem, diretório central do ZIP conferido antes de abrir, limites de páginas, tamanho e tarefas simultâneas | [`test_sec_ataques.py`](../tests/test_sec_ataques.py), [`test_sec_zipbomb.py`](../tests/test_sec_zipbomb.py), [`test_sec_recursos.py`](../tests/test_sec_recursos.py) |
| **A07 Falhas de autenticação** | Não se aplica: o Prisma não tem login. O servidor local do Windows usa token CSRF por sessão | [`test_sec_csrf.py`](../tests/test_sec_csrf.py) |
| **A08 Falhas de integridade de software e dados** | Releases com `SHA256SUMS` e atestado de proveniência (`gh attestation verify`); APK assinado; documentos do Office abertos com macros desligadas e templates remotos, OLE e imagens externas removidos antes | [`release-windows.yml`](../.github/workflows/release-windows.yml), [`release-android.yml`](../.github/workflows/release-android.yml), [`test_sec_office.py`](../tests/test_sec_office.py) |
| **A09 Falhas de registro e alerta** | Por privacidade, o Prisma não registra o que você faz. Os alertas de segurança vêm do processo: CI reprova o commit em teste de segurança quebrado, dependência vulnerável ou achado do bandit; o ZAP roda semanalmente contra o site | [`testes.yml`](../.github/workflows/testes.yml), [`zap.yml`](../.github/workflows/zap.yml) |
| **A10 Tratamento incorreto de condições excepcionais** | Em dúvida, o Prisma recusa (*fail closed*): arquivo suspeito vira o aviso "Arquivo recusado por segurança", nunca uma conversão parcial. Mensagens de erro não expõem caminhos nem detalhes internos | [`test_sec_downloader.py`](../tests/test_sec_downloader.py), [`test_sec_tipos.py`](../tests/test_sec_tipos.py) |

## OWASP MASVS (app Android)

| Categoria | Situação | Evidência |
|---|---|---|
| **STORAGE** | `allowBackup="false"` e regras de extração de dados vazias: nada vai para o backup do Google. O histórico fica no app, sem senha, com aviso na tela e regra de apagamento escolhida pelo usuário | [`AndroidManifest.xml`](../mobile/android/app/src/main/AndroidManifest.xml), [`test_sec_android.py`](../tests/test_sec_android.py) |
| **CRYPTO** | AES-256-GCM autenticado na ferramenta de criptografia | [`test_sec_crypto.py`](../tests/test_sec_crypto.py) |
| **AUTH** | Não se aplica (sem contas) | — |
| **NETWORK** | Só HTTPS (tráfego em texto claro e conteúdo misto desligados); componentes baixados conferidos por SHA-256 | [`capacitor.config.json`](../mobile/capacitor.config.json), [`test_sec_android.py`](../tests/test_sec_android.py) |
| **PLATFORM** | Só a permissão `INTERNET`; `FileProvider` não exportado; depuração do WebView desligada | [`test_sec_android.py`](../tests/test_sec_android.py) |
| **CODE** | `targetSdk` atual; dependências auditadas com `npm audit` a cada release | [`release-android.yml`](../.github/workflows/release-android.yml) |
| **RESILIENCE** | Não aplicado de propósito: o código é aberto, então ofuscação não protegeria nada | — |
| **PRIVACY** | Nenhum SDK de analytics, anúncio ou rastreamento | [Política de Privacidade](PRIVACIDADE.md) |

## Varredura contínua com OWASP ZAP

O workflow [`zap.yml`](../.github/workflows/zap.yml) roda o **OWASP ZAP Baseline** contra o site publicado toda semana e sob demanda. A varredura é passiva: navega pelo site e analisa as respostas, sem atacar.

As regras ficam em [`.zap/rules.tsv`](../.zap/rules.tsv). A falta de cabeçalhos essenciais (CSP, `nosniff`, proteção contra *clickjacking*, HSTS) **reprova** a varredura; os demais achados aparecem no relatório, que fica salvo como artefato da execução.

Achado conhecido e aceito: a CSP permite `style-src 'unsafe-inline'`, porque a interface usa estilos em linha. O risco é baixo, já que `script-src` não permite código em linha, e está documentado em `rules.tsv`.

## LGPD

| Princípio (art. 6º) | Como o Prisma atende |
|---|---|
| Finalidade, adequação e necessidade | O arquivo é usado só para a conversão pedida, no próprio aparelho. Nenhum dado pessoal é coletado |
| Livre acesso e transparência | [Política de Privacidade](PRIVACIDADE.md) em linguagem simples, com todos os serviços de terceiros listados, e código aberto |
| Qualidade dos dados | Não se aplica: não há base de dados |
| Segurança e prevenção | Proteções contra arquivos maliciosos e testes automatizados ([acima](#owasp-top-102025)) |
| Não discriminação | Não há perfilamento nem decisão automatizada sobre pessoas |
| Responsabilização e prestação de contas | Este documento, o [`SECURITY.md`](../SECURITY.md) e o histórico público do repositório |

Também ajudam na privacidade:
- **Remoção de metadados:** fotos e vídeos convertidos saem sem GPS, marca e modelo do aparelho ([`test_sec_ataques.py`](../tests/test_sec_ataques.py)).
- **Envio para a nuvem só com consentimento:** o único caso em que um arquivo pode sair do aparelho é a transcrição pelo Google no app Windows, que vem desligada e precisa ser marcada pelo usuário ([`test_sec_transcricao.py`](../tests/test_sec_transcricao.py)).
- **Retenção controlada pelo usuário:** o histórico é apagado ao fechar o app por padrão, e existe o botão "Apagar tudo".

## Controles inspirados na ISO/IEC 27001:2022

O Prisma **não é certificado** ISO 27001. A tabela abaixo mostra quais controles do Anexo A inspiraram práticas do projeto, como referência para quem avalia o software.

| Controle do Anexo A | Prática no Prisma |
|---|---|
| 5.23 Segurança no uso de serviços em nuvem | Hospedagem estática na Cloudflare, sem logs de acesso nem analytics ativados |
| 5.24 a 5.26 Gestão de incidentes | Canal privado e prazos de resposta no [`SECURITY.md`](../SECURITY.md) |
| 5.32 Direitos de propriedade intelectual | Licença GPL v3 e licenças das fontes (SIL OFL) incluídas |
| 5.34 Privacidade e proteção de dados pessoais | [Política de Privacidade](PRIVACIDADE.md) e processamento local |
| 8.8 Gestão de vulnerabilidades técnicas | Dependabot, `pip-audit`, `npm audit` e OWASP ZAP |
| 8.9 Gestão de configuração | Cabeçalhos, CSP e manifesto Android versionados e conferidos por testes |
| 8.10 Exclusão de informações | Regra de apagamento do histórico e botão "Apagar tudo" |
| 8.12 Prevenção de vazamento de dados | Arquivo não sai do aparelho; metadados de localização removidos |
| 8.24 Uso de criptografia | AES-256-GCM autenticado; HTTPS com HSTS |
| 8.25 a 8.28 Desenvolvimento e codificação seguros | Auditoria `SEC-01` a `SEC-24`, análise estática com bandit, nenhuma chamada com `shell=True` |
| 8.29 Testes de segurança | Testes automatizados de ataque no CI e varredura com ZAP |
| 8.31 Separação de ambientes | Prévias por branch antes de publicar no endereço principal |
| 8.32 Gestão de mudanças | Todo código passa por Git e CI; releases com tag, checksum e atestado de proveniência |

## Limitações conhecidas

- **O histórico não é criptografado.** Quem usa o aparelho desbloqueado pode abrir os arquivos guardados; o app avisa isso na tela.
- **A CSP permite estilos em linha** (`style-src 'unsafe-inline'`). Veja a seção do ZAP.
- **O app Android não tem CSP própria.** Ele roda arquivos locais empacotados no APK; a CSP do site vale só para o site.
- **Não houve auditoria externa.** Todas as verificações são feitas pelo autor e pelos testes automatizados. Relatórios de terceiros são bem-vindos pelo [`SECURITY.md`](../SECURITY.md).
