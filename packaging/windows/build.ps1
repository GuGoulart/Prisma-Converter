<#
.SYNOPSIS
  Gera os instaladores do Prisma para Windows.

.DESCRIPTION
  1. Baixa o FFmpeg (versão FIXA, com SHA-256 conferido)
  2. Empacota o app com PyInstaller  -> dist\Prisma\Prisma.exe
  3. Descobre a versão estável mais recente do LibreOffice e o SHA-256 OFICIAL dela
     (publicado pela The Document Foundation; nunca calculado a partir do próprio download)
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
# Build "essentials" do gyan.dev (mp3/aac/opus/vorbis/x264/vp9), VERSÃO FIXA.
# O SHA-256 abaixo foi conferido em duas fontes independentes: o digest do asset no
# GitHub (GyanD/codexffmpeg) e o .sha256 publicado em gyan.dev. Para atualizar, troque
# a versão e o hash juntos. Para usar outro FFmpeg: -FfmpegDir C:\caminho
$FfmpegVersao = "9.1"
$FfmpegSha256 = "b9bbbb3acece000cbeec994f856649354e52c773807841e78908374b24d658fd"
if (-not $FfmpegDir) {
    $zip = Join-Path $Cache "ffmpeg.zip"
    $destino = Join-Path $Cache "ffmpeg"
    $marca = Join-Path $destino "VERSAO.txt"
    $emCache = (Test-Path (Join-Path $destino "ffmpeg.exe")) -and (Test-Path $marca) -and
               ((Get-Content $marca -Raw).Trim() -eq "$FfmpegVersao $FfmpegSha256")
    if (-not $emCache) {
        $nome = "ffmpeg-$FfmpegVersao-essentials_build.zip"
        $urls = @("https://github.com/GyanD/codexffmpeg/releases/download/$FfmpegVersao/$nome",
                  "https://www.gyan.dev/ffmpeg/builds/packages/$nome")
        $baixou = $false
        foreach ($u in $urls) {
            try {
                Write-Host "Baixando FFmpeg $FfmpegVersao`: $u"
                Invoke-WebRequest $u -OutFile $zip -Headers @{ "User-Agent" = "prisma-build" }
                $hash = (Get-FileHash $zip -Algorithm SHA256).Hash.ToLower()
                if ($hash -ne $FfmpegSha256) {
                    Remove-Item $zip -Force
                    throw "SHA-256 do FFmpeg não confere (esperado $FfmpegSha256, veio $hash)"
                }
                $baixou = $true; break
            } catch { Write-Warning "Falhou ($u): $_" }
        }
        if (-not $baixou) { throw "Não foi possível baixar um FFmpeg $FfmpegVersao íntegro" }
        $tmp = Join-Path $Cache "ffmpeg_tmp"
        Remove-Item $tmp, $destino -Recurse -Force -ErrorAction SilentlyContinue
        Expand-Archive $zip $tmp
        New-Item -ItemType Directory -Force $destino | Out-Null
        Get-ChildItem $tmp -Recurse -Include ffmpeg.exe, ffprobe.exe | Copy-Item -Destination $destino
        Set-Content $marca "$FfmpegVersao $FfmpegSha256"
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

# SHA-256 OFICIAL, publicado pela The Document Foundation ao lado do MSI. Os dois
# instaladores usam esse valor: o Completo confere o MSI embutido agora, e o Leve confere
# o arquivo que baixar na máquina do usuário. Sem hash oficial, o build para.
$LoSha = ""
foreach ($u in @("$LoUrl.sha256", "$LoUrlArquivo.sha256")) {
    try {
        $txt = (Invoke-WebRequest $u -UseBasicParsing -Headers @{ "User-Agent" = "prisma-build" }).Content
        if ($txt -is [byte[]]) { $txt = [Text.Encoding]::ASCII.GetString($txt) }
        $m = [regex]::Match($txt, '\b([0-9a-fA-F]{64})\b')
        if ($m.Success) { $LoSha = $m.Groups[1].Value.ToLower(); break }
    } catch { Write-Warning "Checksum indisponível ($u): $_" }
}
if ($LoSha -notmatch '^[0-9a-f]{64}$') { throw "Não consegui o SHA-256 oficial do LibreOffice $LoVersao" }
Write-Host "SHA-256 oficial: $LoSha"

$LoMsi = Join-Path $Cache $LoArquivo
if (-not $SemCompleto) {
    if (-not (Test-Path $LoMsi)) {
        Write-Host "Baixando $LoArquivo (~350 MB)..."
        Invoke-WebRequest $LoUrl -OutFile "$LoMsi.part"
        Move-Item "$LoMsi.part" $LoMsi
    }
    $hashMsi = (Get-FileHash $LoMsi -Algorithm SHA256).Hash.ToLower()
    if ($hashMsi -ne $LoSha) {
        Remove-Item $LoMsi -Force
        throw "SHA-256 do MSI do LibreOffice não confere com o oficial (veio $hashMsi)"
    }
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
