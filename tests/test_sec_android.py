"""
OWASP MASVS — configuração de segurança do app Android (sem precisar do SDK).

STORAGE: nada vai para o backup do Google nem para outro aparelho.
NETWORK: só HTTPS, sem conteúdo misto.
PLATFORM: só a permissão INTERNET, nada exportado além da tela inicial, depuração desligada.
"""
import json
import os
import unittest
import xml.etree.ElementTree as ET

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAIN = os.path.join(RAIZ, "mobile", "android", "app", "src", "main")
A = "{http://schemas.android.com/apk/res/android}"


class TestAndroidMasvs(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.manifesto = ET.parse(os.path.join(MAIN, "AndroidManifest.xml")).getroot()
        cls.app = cls.manifesto.find("application")
        with open(os.path.join(RAIZ, "mobile", "capacitor.config.json"), encoding="utf-8") as f:
            cls.cap = json.load(f)

    def test_storage_sem_backup(self):
        self.assertEqual(self.app.get(A + "allowBackup"), "false")
        self.assertEqual(self.app.get(A + "fullBackupContent"), "false")
        regras = self.app.get(A + "dataExtractionRules")
        self.assertEqual(regras, "@xml/sem_backup")
        xml = ET.parse(os.path.join(MAIN, "res", "xml", "sem_backup.xml")).getroot()
        for secao in ("cloud-backup", "device-transfer"):
            excluidos = {e.get("domain") for e in xml.find(secao).findall("exclude")}
            with self.subTest(secao=secao):
                self.assertTrue({"root", "file", "database", "sharedpref", "external"} <= excluidos)

    def test_network_so_https(self):
        self.assertNotEqual(self.app.get(A + "usesCleartextTraffic"), "true")
        self.assertIsNone(self.app.get(A + "networkSecurityConfig"),
                          "uma configuração de rede própria precisa ser revisada (pode liberar HTTP)")
        self.assertFalse(self.cap["android"].get("allowMixedContent", False))
        self.assertNotIn("server", self.cap, "o app deve carregar os arquivos locais, não um servidor remoto")

    def test_platform_permissoes_minimas(self):
        perms = {p.get(A + "name") for p in self.manifesto.findall("uses-permission")}
        self.assertEqual(perms, {"android.permission.INTERNET"})

    def test_platform_componentes_nao_exportados(self):
        for tag in ("activity", "service", "receiver", "provider"):
            for c in self.app.findall(tag):
                nome = c.get(A + "name")
                with self.subTest(componente=nome):
                    if c.get(A + "exported") == "true":
                        filtros = [a.get(A + "name") for f in c.findall("intent-filter") for a in f.findall("action")]
                        self.assertEqual(filtros, ["android.intent.action.MAIN"], "só a tela inicial pode ser exportada")

    def test_platform_depuracao_desligada(self):
        self.assertFalse(self.cap["android"].get("webContentsDebuggingEnabled", False))
        self.assertNotEqual(self.app.get(A + "debuggable"), "true")


if __name__ == "__main__":
    unittest.main()
