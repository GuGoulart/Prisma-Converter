# Prisma no Docker

Roda o Prisma em qualquer sistema com Docker (Linux, macOS, Windows), sem instalar
Python, LibreOffice ou FFmpeg. Tudo é processado **dentro do contêiner, no seu computador**:
nenhum arquivo vai para a internet.

São duas imagens:

| Imagem | O que é | Endereço |
|---|---|---|
| **Completa** (`Dockerfile`) | A mesma versão do app Windows: todas as ferramentas, inclusive Word/PowerPoint → PDF (LibreOffice), OCR, transcrição e download por link | http://localhost:5000 |
| **Web** (`docker/site.Dockerfile`) | O mesmo site publicado, servido por um nginx local. O processamento acontece no navegador | http://localhost:8080 |

## Como usar

```bash
git clone https://github.com/GuGoulart/Prisma-Converter.git
cd Prisma-Converter

docker compose up -d                    # versão completa
docker compose --profile site up -d     # versão completa + versão web
```

Para parar: `docker compose down`. Para apagar também os dados (chave da sessão,
modelo de transcrição baixado): `docker compose down -v`.

O primeiro build da versão completa demora alguns minutos e a imagem fica com cerca de 2 GB,
por causa do LibreOffice. A versão web fica com cerca de 60 MB.

## Segurança

| Proteção | Como |
|---|---|
| Só o seu computador acessa | As portas ficam presas a `127.0.0.1` no `docker-compose.yml` |
| Sem root | A versão completa roda como o usuário `prisma` (uid 10001); a web usa o `nginx-unprivileged` |
| Sistema de arquivos só leitura | `read_only: true`; só `/data` (volume) e `/tmp` (memória) aceitam escrita |
| Sem privilégios do Linux | `cap_drop: [ALL]` e `no-new-privileges` |
| Limites | Memória (4 GB / 128 MB) e número de processos (512 / 64) |
| Dependências conferidas | `pip install --require-hashes`: um pacote adulterado é recusado |
| Servidor de produção | Waitress, em vez do servidor de desenvolvimento do Flask |
| Mesmos cabeçalhos do site | O nginx usa a CSP e os cabeçalhos gerados do próprio `web/build.py` |
| Host desconhecido recusado | A versão completa responde 403 para outros nomes de host (proteção contra DNS rebinding) |
| Arquivos temporários | Apagados 15 minutos depois da conversão, como no app Windows |

O CI (`.github/workflows/docker.yml`) constrói as duas imagens a cada mudança, sobe os
contêineres com essas restrições, converte arquivos de verdade e confere os cabeçalhos.

### Acessar de outro aparelho da rede

**O Prisma não tem login.** Abrir a porta para a rede deixa qualquer pessoa dela usar o
seu Prisma. Se mesmo assim quiser:

1. troque `127.0.0.1:5000:5000` por `5000:5000` no `docker-compose.yml`;
2. libere o nome ou IP usado no navegador: `PRISMA_ALLOWED_HOSTS=192.168.0.10` em `environment`;
3. de preferência, coloque na frente um proxy com HTTPS e senha (Caddy, Traefik, nginx).

Nunca exponha o Prisma direto na internet.

## Configurações

| Variável | Padrão | Para quê |
|---|---|---|
| `MAX_UPLOAD_MB` | `2048` | Tamanho máximo de cada envio |
| `PRISMA_ALLOWED_HOSTS` | vazio | Nomes de host extras aceitos, separados por vírgula |

## Onde ficam os dados

No volume `prisma-dados`, montado em `/data`: a chave da sessão, o perfil do LibreOffice,
o modelo da transcrição (baixado da Hugging Face no primeiro uso) e os arquivos temporários.
O **histórico** fica no navegador (IndexedDB), como nas outras versões.
