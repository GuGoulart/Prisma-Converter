"""
O Prisma.exe (app de janela) não pode abrir consoles piscando ao chamar ffmpeg & cia.
"""
import os
import subprocess
import sys
import unittest

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

SCRIPT = r"""
import subprocess, sys
sys.path.insert(0, sys.argv[1])
vistos = []
orig = subprocess.Popen.__init__
def gravador(self, *a, **kw):
    vistos.append(kw.get("creationflags", 0))
    orig(self, *a, **kw)
subprocess.Popen.__init__ = gravador
from core.desktop import ocultar_janelas_de_console, CREATE_NO_WINDOW
ocultar_janelas_de_console()
ocultar_janelas_de_console()                       # idempotente
subprocess.run([sys.executable, "-c", "pass"])     # chamada comum
subprocess.run([sys.executable, "-c", "pass"], creationflags=0x200)  # quem define o próprio flag manda
print(vistos == [CREATE_NO_WINDOW, 0x200], vistos)
"""


@unittest.skipUnless(os.name == "nt", "Só existe no Windows")
class TestSemConsole(unittest.TestCase):
    def test_subprocessos_sem_janela(self):
        r = subprocess.run([sys.executable, "-c", SCRIPT, RAIZ], capture_output=True, text=True, timeout=120,
                           env=dict(os.environ, PRISMA_DATA_DIR=os.path.join(RAIZ, "build", "teste_janelas")))
        self.assertTrue(r.stdout.strip().startswith("True"), r.stdout + r.stderr[-800:])


if __name__ == "__main__":
    unittest.main()
