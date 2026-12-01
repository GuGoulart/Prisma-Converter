; ─────────────────────────────────────────────────────────────────────────────
; Instalador do Prisma para Windows (Inno Setup 6.1+)
;
; Gera duas variantes a partir deste mesmo arquivo (ver build.ps1):
;   Prisma-Setup-Leve.exe      -> oferece BAIXAR o LibreOffice durante a instalação
;   Prisma-Setup-Completo.exe  -> o instalador do LibreOffice já vem dentro (/DCompleto)
;
; Defines recebidos do build.ps1:
;   AppVersion, LibreOfficeVersion, LibreOfficeUrl, LibreOfficeSha256, [Completo, LibreOfficeMsi]
; ─────────────────────────────────────────────────────────────────────────────

#ifndef AppVersion
  #define AppVersion "1.0.0"
#endif
#ifndef LibreOfficeVersion
  #define LibreOfficeVersion ""
#endif
#ifndef LibreOfficeUrl
  #define LibreOfficeUrl ""
#endif
#ifndef LibreOfficeUrlArquivo
  #define LibreOfficeUrlArquivo ""
#endif
#ifndef LibreOfficeSha256
  #define LibreOfficeSha256 ""
#endif
;; SEC-07: o instalador nunca baixa o LibreOffice sem conferir o SHA-256 oficial
#if LibreOfficeUrl != "" && LibreOfficeSha256 == ""
  #error "LibreOfficeSha256 vazio: o build.ps1 precisa passar o hash oficial do MSI"
#endif
#ifdef Completo
  #define Variante "Completo"
#else
  #define Variante "Leve"
#endif

[Setup]
AppId={{6F2B8F4E-6C1D-4B7A-9E4F-5A1C2D3E4F50}
AppName=Prisma Converter
AppVersion={#AppVersion}
AppVerName=Prisma Converter {#AppVersion}
AppPublisher=GuGoulart
AppPublisherURL=https://github.com/GuGoulart/Prisma-Converter
AppSupportURL=https://github.com/GuGoulart/Prisma-Converter/issues
DefaultDirName={autopf}\Prisma
DefaultGroupName=Prisma
DisableProgramGroupPage=yes
OutputDir=..\..\dist\installer
OutputBaseFilename=Prisma-Setup-{#Variante}
SetupIconFile=..\..\static\logo.ico
UninstallDisplayIcon={app}\Prisma.exe
UninstallDisplayName=Prisma Converter
LicenseFile=..\..\LICENSE
Compression=lzma2/max
SolidCompression=yes
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
; Admin é necessário para instalar o LibreOffice para todos os usuários
PrivilegesRequired=admin
WizardStyle=modern
WizardSizePercent=120
CloseApplications=yes

[Languages]
Name: "ptbr"; MessagesFile: "compiler:Languages\BrazilianPortuguese.isl"
Name: "en"; MessagesFile: "compiler:Default.isl"
Name: "es"; MessagesFile: "compiler:Languages\Spanish.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"

[Files]
Source: "..\..\dist\Prisma\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
#ifdef Completo
Source: "{#LibreOfficeMsi}"; DestDir: "{tmp}"; DestName: "LibreOffice.msi"; Flags: deleteafterinstall nocompression; Check: DeveInstalarLibreOffice
#endif

[Icons]
Name: "{autoprograms}\Prisma"; Filename: "{app}\Prisma.exe"
Name: "{autodesktop}\Prisma"; Filename: "{app}\Prisma.exe"; Tasks: desktopicon

[Run]
; Instalação silenciosa do LibreOffice. REGISTER_NO_MSO_TYPES=1: não "rouba" a
; associação de .docx/.xlsx/.pptx caso o usuário use o Microsoft Office.
Filename: "msiexec.exe"; \
  Parameters: "/i ""{tmp}\LibreOffice.msi"" /qn /norestart ALLUSERS=1 CREATEDESKTOPLINK=0 REGISTER_NO_MSO_TYPES=1 ISCHECKFORPRODUCTUPDATES=0 QUICKSTART=0 RebootYesNo=No"; \
  StatusMsg: "Instalando o LibreOffice (pode levar alguns minutos)..."; \
  Flags: waituntilterminated runhidden; Check: DeveInstalarLibreOffice
Filename: "{app}\Prisma.exe"; Description: "{cm:LaunchProgram,Prisma}"; Flags: nowait postinstall skipifsilent

[UninstallRun]
Filename: "{sys}\taskkill.exe"; Parameters: "/F /IM Prisma.exe"; Flags: runhidden; RunOnceId: "FecharPrisma"

[UninstallDelete]
; Arquivos temporários de conversão (o histórico e a chave ficam, caso reinstale)
Type: filesandordirs; Name: "{localappdata}\Prisma\uploads"
Type: filesandordirs; Name: "{localappdata}\Prisma\downloads"

[Code]
var
  PaginaLibreOffice: TWizardPage;
  RbInstalar, RbPular: TNewRadioButton;
  LibreJaInstalado, OfficeInstalado, FalhaDownload: Boolean;
#ifndef Completo
  PaginaDownload: TDownloadWizardPage;
#endif

function LibreOfficeInstalado: Boolean;
begin
  Result := FileExists(ExpandConstant('{commonpf64}\LibreOffice\program\soffice.exe')) or
            FileExists(ExpandConstant('{commonpf32}\LibreOffice\program\soffice.exe')) or
            RegKeyExists(HKLM, 'SOFTWARE\LibreOffice\UNO\InstallPath');
end;

function DeveInstalarLibreOffice: Boolean;
begin
  Result := (not LibreJaInstalado) and (not FalhaDownload) and
            (RbInstalar <> nil) and RbInstalar.Checked;
end;

{ Cria um texto com quebra de linha automática e avança o "cursor" vertical }
function AdicionarTexto(Pagina: TWizardPage; var Topo: Integer; Texto: String;
  Recuo: Integer; Negrito: Boolean): TNewStaticText;
var
  L: TNewStaticText;
begin
  L := TNewStaticText.Create(Pagina);
  L.Parent := Pagina.Surface;
  L.Left := Recuo;
  L.Top := Topo;
  L.Width := Pagina.SurfaceWidth - Recuo;
  L.WordWrap := True;
  L.AutoSize := True;
  if Negrito then
    L.Font.Style := [fsBold];
  L.Caption := Texto;
  Topo := L.Top + L.Height + ScaleY(6);
  Result := L;
end;

function AdicionarOpcao(Pagina: TWizardPage; var Topo: Integer; Titulo: String): TNewRadioButton;
var
  R: TNewRadioButton;
begin
  R := TNewRadioButton.Create(Pagina);
  R.Parent := Pagina.Surface;
  R.Left := 0;
  R.Top := Topo;
  R.Width := Pagina.SurfaceWidth;
  R.Height := ScaleY(20);
  R.Font.Style := [fsBold];
  R.Caption := Titulo;
  Topo := R.Top + R.Height + ScaleY(2);
  Result := R;
end;

#ifndef Completo
function AoProgredirDownload(const Url, FileName: String; const Progress, ProgressMax: Int64): Boolean;
begin
  Result := True;
end;
#endif

procedure InitializeWizard;
var
  Topo: Integer;
  Intro: String;
begin
  LibreJaInstalado := LibreOfficeInstalado;
  OfficeInstalado := RegKeyExists(HKCR, 'Word.Application\CLSID');
  FalhaDownload := False;

  PaginaLibreOffice := CreateCustomPage(wpSelectTasks,
    'Conversão de documentos do Office',
    'Escolha como o Prisma vai converter Word, Excel e PowerPoint.');

  Topo := 0;
  Intro := 'Para converter DOCX, XLSX e PPTX em PDF ou imagem, o Prisma usa o LibreOffice (gratuito). ' +
           'Todas as outras ferramentas (áudio, vídeo, PDF, imagens, QR Code...) funcionam sem ele.';
  if OfficeInstalado then
    Intro := Intro + #13#10 + 'O Microsoft Office foi encontrado neste PC e já pode ser usado — o LibreOffice é opcional.';
  AdicionarTexto(PaginaLibreOffice, Topo, Intro, 0, False);

#ifdef Completo
  RbInstalar := AdicionarOpcao(PaginaLibreOffice, Topo,
    'Instalar o LibreOffice que veio junto (recomendado)');
  AdicionarTexto(PaginaLibreOffice, Topo,
    '✓ Funciona na hora, sem precisar de internet' + #13#10 +
    '✓ Versão testada com esta versão do Prisma ({#LibreOfficeVersion})' + #13#10 +
    '✗ Ocupa cerca de 1 GB a mais no disco e a instalação demora alguns minutos',
    ScaleX(20), False);
#else
  RbInstalar := AdicionarOpcao(PaginaLibreOffice, Topo,
    'Baixar e instalar o LibreOffice agora (recomendado)');
  AdicionarTexto(PaginaLibreOffice, Topo,
    '✓ A conversão de Word/Excel/PowerPoint já funciona ao terminar' + #13#10 +
    '✓ O instalador do Prisma continua pequeno' + #13#10 +
    '✗ Baixa cerca de 350 MB agora (precisa de internet) e demora mais para instalar',
    ScaleX(20), False);
#endif

  RbPular := AdicionarOpcao(PaginaLibreOffice, Topo, 'Não instalar agora');
  AdicionarTexto(PaginaLibreOffice, Topo,
    '✓ Instalação mais rápida e mais leve' + #13#10 +
    '✓ Boa escolha se você já usa o Microsoft Office' + #13#10 +
    '✗ Sem Office, DOCX/XLSX/PPTX → PDF ficam indisponíveis até instalar o LibreOffice ' +
    '(o Prisma avisa e mostra o link)',
    ScaleX(20), False);

  RbInstalar.Checked := not OfficeInstalado;
  RbPular.Checked := OfficeInstalado;

#ifndef Completo
  PaginaDownload := CreateDownloadPage('Baixando o LibreOffice',
    'Aguarde enquanto o LibreOffice é baixado do site oficial.', @AoProgredirDownload);
#endif
end;

function ShouldSkipPage(PageID: Integer): Boolean;
begin
  { Se o LibreOffice já existe, nem pergunta }
  Result := (PageID = PaginaLibreOffice.ID) and LibreJaInstalado;
end;

function NextButtonClick(CurPageID: Integer): Boolean;
begin
  Result := True;
#ifndef Completo
  if (CurPageID = wpReady) and DeveInstalarLibreOffice then
  begin
    PaginaDownload.Clear;
    PaginaDownload.Add('{#LibreOfficeUrl}', 'LibreOffice.msi', '{#LibreOfficeSha256}');
    PaginaDownload.Show;
    try
      try
        try
          PaginaDownload.Download;
        except
          { Link 'stable' saiu do ar (versão nova lançada): tenta o arquivo permanente }
          if PaginaDownload.AbortedByUser then
            RaiseException(GetExceptionMessage);
          Log('Download stable falhou, tentando arquivo: ' + GetExceptionMessage);
          PaginaDownload.Clear;
          PaginaDownload.Add('{#LibreOfficeUrlArquivo}', 'LibreOffice.msi', '{#LibreOfficeSha256}');
          PaginaDownload.Download;
        end;
      except
        FalhaDownload := True;
        if not PaginaDownload.AbortedByUser then
          SuppressibleMsgBox('Não foi possível baixar o LibreOffice:' + #13#10 + GetExceptionMessage + #13#10#13#10 +
            'O Prisma será instalado mesmo assim. Você pode instalar o LibreOffice depois em https://pt-br.libreoffice.org',
            mbError, MB_OK, IDOK);
      end;
    finally
      PaginaDownload.Hide;
    end;
  end;
#endif
end;

function UpdateReadyMemo(Space, NewLine, MemoUserInfoInfo, MemoDirInfo, MemoTypeInfo,
  MemoComponentsInfo, MemoGroupInfo, MemoTasksInfo: String): String;
begin
  Result := MemoDirInfo + NewLine + NewLine;
  if MemoTasksInfo <> '' then
    Result := Result + MemoTasksInfo + NewLine + NewLine;
  Result := Result + 'LibreOffice:' + NewLine + Space;
  if LibreJaInstalado then
    Result := Result + 'já instalado neste PC'
  else if RbInstalar.Checked then
#ifdef Completo
    Result := Result + 'será instalado (incluído neste instalador)'
#else
    Result := Result + 'será baixado (~350 MB) e instalado'
#endif
  else
    Result := Result + 'não será instalado';
end;
