# Política de Privacidade do Prisma Converter

**Português** · [English](PRIVACY.md)

Última atualização: 2 de dezembro de 2026

## Resumo

- O Prisma **não coleta dados pessoais**. Não tem conta, cadastro, cookies de rastreamento, analytics nem anúncios.
- **Seus arquivos não saem do seu aparelho.** Toda conversão acontece no seu navegador, no seu computador ou no seu celular.
- O que fica guardado (preferências e, se você quiser, o histórico) fica **só no seu aparelho**, e você pode apagar quando quiser.
- Alguns recursos baixam componentes de serviços externos. Esses serviços veem dados técnicos da conexão, como o seu IP, mas **nunca o seu arquivo**. A única exceção é uma opção do app para Windows que vem desligada e que você precisa ligar de propósito (veja a [seção 4](#4-serviços-de-terceiros)).

## 1. Quem é o responsável

O Prisma Converter é um projeto pessoal e de código aberto mantido por **Gustavo Goulart Bretas** ([GitHub](https://github.com/GuGoulart) · [LinkedIn](https://www.linkedin.com/in/gugoulart)). Não há empresa, servidor de processamento ou banco de dados por trás do app.

## 2. Que dados o Prisma coleta

Nenhum. O Prisma não envia para nós nenhuma informação sobre você ou sobre o que você faz no app: nem nome, nem e-mail, nem arquivos, nem estatísticas de uso. Como não guardamos nada, também não temos nada para vender, compartilhar ou vazar.

## 3. O que fica guardado no seu aparelho

| O quê | Onde | Por quanto tempo |
|---|---|---|
| Preferências: tema, idioma e regra do histórico | Armazenamento local do navegador ou do app (`localStorage`) | Até você limpar os dados do site ou desinstalar o app |
| Histórico dos arquivos convertidos | Navegador e Android: banco local do navegador (IndexedDB). Windows: pasta `%LOCALAPPDATA%\Prisma` | Você escolhe em **Histórico**: *ao fechar o app* (padrão), *depois de 1 hora*, *depois de 24 horas* ou *nunca* |

Esses arquivos **não são criptografados**: qualquer pessoa que use o seu aparelho desbloqueado pode abri-los. O app avisa isso na tela de Histórico. Para apagar tudo na hora, use **Histórico → Apagar tudo**, limpe os dados do site no navegador ou desinstale o app. No Android, o app também não entra no backup automático do Google, então o histórico não vai para a nuvem.

## 4. Serviços de terceiros

Algumas funções precisam baixar componentes ou falar com outros serviços. Em todos esses casos o serviço recebe dados técnicos normais de qualquer conexão na internet: endereço IP, tipo de navegador e o horário. **Nenhum deles recebe os seus arquivos**, com uma única exceção, explicada na tabela.

| Serviço | Quando é usado | O que recebe |
|---|---|---|
| **Cloudflare** (hospedagem do site) | Ao abrir o site | Dados técnicos da conexão. Não ativamos logs de acesso nem analytics na hospedagem |
| **jsDelivr** (CDN) | No site e no app Android, ao usar pela primeira vez as ferramentas de vídeo, áudio e algumas de PDF, para baixar o FFmpeg, o leitor de PDF e o motor de IA. Cada arquivo baixado é conferido por SHA-256 antes de rodar | Dados técnicos da conexão |
| **Hugging Face** | Ao usar **Transcrever áudio** pela primeira vez, para baixar o modelo de IA (Whisper). No Windows, só se o modelo não veio no instalador | Dados técnicos da conexão |
| **Google Speech** (só app Windows) | **Somente** se você marcar a opção *"Se a IA local falhar, enviar o áudio para o Google transcrever"* e a IA local falhar. A opção vem desligada | **O áudio é enviado ao Google** nesse caso, sob a [política de privacidade do Google](https://policies.google.com/privacy) |
| **Sites de vídeo** (só app Windows) | Ao usar **Baixar por link**, o app conecta ao site do link que você informou | Dados técnicos da conexão e o link pedido |
| **GitHub** | Ao baixar os instaladores ou o APK | Dados técnicos da conexão |

## 5. LGPD

O Prisma foi feito seguindo os princípios do art. 6º da Lei Geral de Proteção de Dados (Lei 13.709/2018):

- **Necessidade e minimização:** o app não coleta dado pessoal; o processamento é local.
- **Finalidade e adequação:** o arquivo é usado só para a conversão que você pediu.
- **Transparência e livre acesso:** este documento e o código-fonte aberto mostram exatamente o que o app faz.
- **Segurança e prevenção:** proteções contra arquivos maliciosos, cabeçalhos de segurança e testes automatizados. Veja a [documentação de segurança](SEGURANCA.md).

**Seus direitos (art. 18):** como não guardamos nenhum dado seu, não há o que acessar, corrigir, transferir ou apagar do nosso lado. Os dados locais ficam sob o seu controle, como descrito na seção 3. Se tiver qualquer dúvida ou pedido, fale com o responsável por uma [issue no GitHub](https://github.com/GuGoulart/Prisma-Converter/issues) ou pelo [LinkedIn](https://www.linkedin.com/in/gugoulart).

## 6. Crianças

O Prisma não coleta dados de ninguém, de nenhuma idade.

## 7. Mudanças nesta política

Qualquer mudança é publicada neste arquivo, e o histórico completo de versões fica no [GitHub](https://github.com/GuGoulart/Prisma-Converter/commits/main/docs/PRIVACIDADE.md).

---

*Este documento descreve o funcionamento técnico do Prisma e não é uma consultoria jurídica.*
