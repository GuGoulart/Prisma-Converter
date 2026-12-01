<#
  Encerra SOMENTE os servidores do Prisma: processos Python escutando em 127.0.0.1
  cuja rota /health responde {"service": "prisma-converter"}. Não depende da porta
  (o Prisma escolhe outra se a 5000 estiver ocupada) e nunca mata outros programas
  nem o navegador.
#>
$ErrorActionPreference = "SilentlyContinue"
$encerrados = 0
$pids = Get-Process -Name python, pythonw, Prisma -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Id
$conexoes = Get-NetTCPConnection -State Listen -LocalAddress 127.0.0.1 |
    Where-Object { $pids -contains $_.OwningProcess }
foreach ($c in $conexoes) {
    try {
        $r = Invoke-RestMethod "http://127.0.0.1:$($c.LocalPort)/health" -TimeoutSec 2
        if ($r.service -eq "prisma-converter") {
            Stop-Process -Id $c.OwningProcess -Force
            Write-Host "Prisma encerrado (porta $($c.LocalPort), PID $($c.OwningProcess))"
            $encerrados++
        }
    } catch {}
}
if ($encerrados -eq 0) { Write-Host "Nenhum servidor do Prisma estava rodando." }
