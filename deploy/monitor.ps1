param(
    [string]$HealthUrl = '',
    [string]$ServiceName = 'HostalCofee',
    [ValidateRange(5, 3600)][int]$IntervalSeconds = 30,
    [ValidateRange(1, 20)][int]$MaxFailures = 3
)
$ErrorActionPreference = 'Stop'
$ProjectRoot = Split-Path $PSScriptRoot -Parent
$LogFile = Join-Path $ProjectRoot 'logs/monitor.log'
New-Item -ItemType Directory -Path (Split-Path $LogFile -Parent) -Force | Out-Null
$Port = '3001'
$EnvFile = Join-Path $ProjectRoot 'hostal-cofre/server/.env'
if (Test-Path -LiteralPath $EnvFile) {
    foreach ($Line in Get-Content -LiteralPath $EnvFile) {
        if ($Line -match '^\s*PORT\s*=\s*["'']?(\d+)') { $Port = $Matches[1] }
    }
}
if (-not $HealthUrl) { $HealthUrl = "http://127.0.0.1:$Port/api/health" }
$LiveUrl = $HealthUrl -replace '/api/health$', '/api/live'
function Write-MonitorLog([string]$Message) {
    if ((Test-Path -LiteralPath $LogFile) -and (Get-Item -LiteralPath $LogFile).Length -gt 10MB) {
        Move-Item -LiteralPath $LogFile -Destination ($LogFile + '.previous') -Force
    }
    Add-Content -LiteralPath $LogFile -Value ("[{0}] {1}" -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $Message)
}
Write-MonitorLog 'Monitor iniciado.'
$Failures = 0
$DatabaseFailed = $false
while ($true) {
    $Alive = $false
    try { $Alive = (Invoke-RestMethod -Uri $LiveUrl -TimeoutSec 5).status -eq 'ok' } catch {}
    if ($Alive) {
        $Failures = 0
        $Ready = $false
        try { $Ready = (Invoke-RestMethod -Uri $HealthUrl -TimeoutSec 6).status -eq 'ok' } catch {}
        if (-not $Ready -and -not $DatabaseFailed) { Write-MonitorLog 'ALERTA: PostgreSQL no disponible. No se reinicia Node por un fallo de base de datos.' }
        if ($Ready -and $DatabaseFailed) { Write-MonitorLog 'PostgreSQL recuperado.' }
        $DatabaseFailed = -not $Ready
    } else {
        $Failures++
        Write-MonitorLog "Sin respuesta de la aplicacion: $Failures/$MaxFailures"
        if ($Failures -ge $MaxFailures) {
            try { Restart-Service -Name $ServiceName -Force; Write-MonitorLog 'Servicio reiniciado.' }
            catch { Write-MonitorLog 'ERROR: no se pudo reiniciar el servicio.' }
            $Failures = 0
        }
    }
    Start-Sleep -Seconds $IntervalSeconds
}
