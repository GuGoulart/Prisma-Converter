"""Gera os trechos do nginx (cabeçalhos de segurança e redirecionamentos) a partir do
web/build.py, para o contêiner usar exatamente a mesma configuração do site publicado.

    python gerar_nginx.py <pasta web/> <saída>
"""
import importlib.util
import os
import sys

web, saida = sys.argv[1], sys.argv[2]
spec = importlib.util.spec_from_file_location("web_build", os.path.join(web, "build.py"))
build = importlib.util.module_from_spec(spec)
spec.loader.exec_module(build)


def _valor(v: str) -> str:
    if '"' in v or "\n" in v:
        sys.exit(f"[nginx] valor de cabeçalho inesperado: {v!r}")
    return f'"{v}"'


os.makedirs(saida, exist_ok=True)
with open(os.path.join(saida, "cabecalhos.conf"), "w", encoding="utf-8") as f:
    for nome, valor in build.CABECALHOS.items():
        f.write(f"add_header {nome} {_valor(valor)} always;\n")
with open(os.path.join(saida, "redirecionamentos.conf"), "w", encoding="utf-8") as f:
    for de, para in build.REDIRECIONAMENTOS.items():
        f.write(f"location = {de} {{ return 301 {para}; }}\n")
print(f"[nginx] {len(build.CABECALHOS)} cabeçalhos e {len(build.REDIRECIONAMENTOS)} redirecionamentos")
