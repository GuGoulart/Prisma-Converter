<#
.SYNOPSIS
  Gera os instaladores do Prisma para Windows.

.DESCRIPTION
  1. Obtém o FFmpeg (do PATH ou baixa o build "essentials" do gyan.dev)
  2. Empacota o app com PyInstaller  -> dist\Prisma\Prisma.exe
  3. Descobre a versão estável mais recente do LibreOffice
  4. Compila com Inno Setup:
       dist\installer\Prisma-Setup-Leve.exe      (baixa o LibreOffice se o usuário quiser)
       dist\installer\Prisma-Setup-Completo.exe  (LibreOffice embutido)

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File packaging\windows\build.ps1 -Version 1.2.0
  powershell -ExecutionPolicy Bypass -File packaging\windows\build.ps1 -SemCompleto   # mais rápido
#>
param(
    [string]$Version = "1.0.0",
    [string]$FfmpegDir = "",
    [switch]$SemCompleto,
    [switch]$PularPyInstaller
)

$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"   # Invoke-WebRequest fica 10x mais rápido
$Raiz = Resolve-Path (Join-Path $PSScriptRoot "..\..")
$Cache = Join-Path $Raiz "build\cache"
New-Item -ItemType Directory -Force $Cache | Out-Null
Set-Location $Raiz

function Etapa($texto) { Write-Host "`n==> $texto" -ForegroundColor Cyan }

# ── 1. FFmpeg ────────────────────────────────────────────────────────────────
Etapa "FFmpeg"
# Por padrão usa sempre o build "essentials" (tem mp3/aac/opus/vorbis/x264/vp9 e é
# bem menor que o "full"). Para usar outro: -FfmpegDir C:\caminhoin
if (-not $FfmpegDir) {
    $zip = Join-Path $Cache "ffmpeg.zip"
    $destino = Join-Path $Cache "ffmpeg"
    if (-not (Test-Path (Join-Path $destino "ffmpeg.exe"))) {
        # Mesmo build "essentials" do gyan.dev, publicado no GitHub (mais estável para CI)
        $urls = @()
        try {
            $rel = Invoke-RestMethod "https://api.github.com/repos/GyanD/codexffmpeg/releases/latest" `
                -Headers @{ "User-Agent" = "prisma-build" }
            $urls += ($rel.assets | Where-Object { $_.name -like "*essentials_build.zip" } |
                      Select-Object -First 1).browser_download_url
        } catch { Write-Warning "API do GitHub indisponível: $_" }
        $urls += "https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip"
        $baixou = $false
        foreach ($u in $urls | Where-Object { $_ }) {
            try {
                Write-Host "Baixando FFmpeg: $u"
                Invoke-WebRequest $u -OutFile $zip -Headers @{ "User-Agent" = "prisma-build" }
                $baixou = $true; break
            } catch { Write-Warning "Falhou ($u): $_" }
        }
        if (-not $baixou) { throw "Não foi possível baixar o FFmpeg" }
        $tmp = Join-Path $Cache "ffmpeg_tmp"
        Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue
        Expand-Archive $zip $tmp
        New-Item -ItemType Directory -Force $destino | Out-Null
        Get-ChildItem $tmp -Recurse -Include ffmpeg.exe, ffprobe.exe | Copy-Item -Destination $destino
        Remove-Item $tmp, $zip -Recurse -Force
    }
    $FfmpegDir = $destino
}
Write-Host "FFmpeg: $FfmpegDir"
$env:PRISMA_FFMPEG_DIR = $FfmpegDir

# ── 2. PyInstaller ───────────────────────────────────────────────────────────
if (-not $PularPyInstaller) {
    Etapa "PyInstaller (pode levar alguns minutos)"
    python -m PyInstaller packaging\windows\prisma.spec --noconfirm --clean `
        --distpath dist --workpath build\pyinstaller
    if ($LASTEXITCODE -ne 0) { throw "PyInstaller falhou" }
}
if (-not (Test-Path "dist\Prisma\Prisma.exe")) { throw "dist\Prisma\Prisma.exe não encontrado" }

# ── 3. LibreOffice (versão estável mais recente) ─────────────────────────────
Etapa "LibreOffice"
$listagem = (Invoke-WebRequest "https://download.documentfoundation.org/libreoffice/stable/" -UseBasicParsing).Content
$versoes = [regex]::Matches($listagem, 'href="(\d+\.\d+\.\d+)/"') | ForEach-Object { $_.Groups[1].Value }
$LoVersao = $versoes | Sort-Object { [version]$_ } | Select-Object -Last 1
if (-not $LoVersao) { throw "Não consegui descobrir a versão do LibreOffice" }
$LoArquivo = "LibreOffice_${LoVersao}_Win_x86-64.msi"
$LoUrl = "https://download.documentfoundation.org/libreoffice/stable/$LoVersao/win/x86_64/$LoArquivo"
# Quando sai uma versão nova, a antiga vai para o 'downloadarchive' (permanente).
# O instalador Leve tenta o link 'stable' e, se falhar, o do arquivo — assim nunca quebra.
$LoUrlArquivo = "https://downloadarchive.documentfoundation.org/libreoffice/old/$LoVersao/win/x86_64/$LoArquivo"
Write-Host "LibreOffice $LoVersao -> $LoUrl"

$LoMsi = Join-Path $Cache $LoArquivo
$LoSha = ""
if (-not $SemCompleto) {
    if (-not (Test-Path $LoMsi)) {
        Write-Host "Baixando $LoArquivo (~350 MB)..."
        Invoke-WebRequest $LoUrl -OutFile "$LoMsi.part"
        Move-Item "$LoMsi.part" $LoMsi
    }
    # O instalador Leve confere o SHA-256 do arquivo que baixar na máquina do usuário
    $LoSha = (Get-FileHash $LoMsi -Algorithm SHA256).Hash.ToLower()
}

# ── 4. Inno Setup ────────────────────────────────────────────────────────────
Etapa "Inno Setup"
$iscc = @(
    "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe",
    "$env:ProgramFiles\Inno Setup 6\ISCC.exe",
    "$env:LOCALAPPDATA\Programs\Inno Setup 6\ISCC.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $iscc) { $iscc = (Get-Command iscc.exe -ErrorAction SilentlyContinue).Source }
if (-not $iscc) { throw "Inno Setup 6 não encontrado. Instale com: winget install JRSoftware.InnoSetup" }

$comum = @("/DAppVersion=$Version", "/DLibreOfficeVersion=$LoVersao", "/DLibreOfficeUrl=$LoUrl", "/DLibreOfficeUrlArquivo=$LoUrlArquivo",
           "/DLibreOfficeSha256=$LoSha", "packaging\windows\prisma.iss")
& $iscc /Q @comum
if ($LASTEXITCODE -ne 0) { throw "Inno Setup (Leve) falhou" }
if (-not $SemCompleto) {
    & $iscc /Q /DCompleto "/DLibreOfficeMsi=$LoMsi" @comum
    if ($LASTEXITCODE -ne 0) { throw "Inno Setup (Completo) falhou" }
}

Etapa "Pronto"
Get-ChildItem dist\installer\*.exe | ForEach-Object {
    "{0,-32} {1,8:N0} MB" -f $_.Name, ($_.Length / 1MB)
}
