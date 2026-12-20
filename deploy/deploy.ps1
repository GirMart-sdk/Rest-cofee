# Build a separate release before stopping the local Windows service.
# Requires Node 22+, PostgreSQL tools and NSSM. Run as Administrator.
param(
    [string]$NssmPath = "",
    [switch]$SkipSeed,
    [string]$EnvTemplate = ""
)
$ErrorActionPreference = 'Stop'
$ProjectRoot = Split-Path $PSScriptRoot -Parent
$ServiceName = 'HostalCofee'
$SourceEnv = Join-Path $ProjectRoot 'hostal-cofre/server/.env'
$ReleaseRoot = Join-Path $ProjectRoot 'releases'
$LogsDir = Join-Path $ProjectRoot 'logs'
$ReleaseDir = Join-Path $ReleaseRoot (Get-Date -Format 'yyyyMMdd-HHmmss-fff')
$Stopped = $false
$PreviousDirectory = $null
$PreviousParameters = $null
$ServiceCreated = $false

function Assert-Exit([string]$Step) {
    if ($LASTEXITCODE -ne 0) { throw "$Step fallo (codigo $LASTEXITCODE)." }
}
function Invoke-Nssm {
    & $script:Nssm @args | Out-Null
    Assert-Exit 'NSSM'
}
function Read-Setting([string]$Name, [string]$Default = '') {
    foreach ($Line in Get-Content -LiteralPath $SourceEnv) {
        if ($Line -match ('^\s*' + [regex]::Escape($Name) + '\s*=\s*(.*)$')) {
            return $Matches[1].Trim().Trim('"').Trim("'")
        }
    }
    return $Default
}

try {
    $Admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
    if (-not $Admin) { throw 'Ejecuta este script como Administrador.' }
    foreach ($Tool in @('node', 'npm', 'pg_dump', 'pg_restore', 'robocopy')) {
        if (-not (Get-Command $Tool -ErrorAction SilentlyContinue)) { throw "Falta la herramienta $Tool." }
    }
    if ([int]((& node --version).TrimStart('v').Split('.')[0]) -lt 22) { throw 'Se requiere Node.js 22 o superior.' }
    $script:Nssm = if ($NssmPath) { (Resolve-Path -LiteralPath $NssmPath).Path } else { (Get-Command nssm -ErrorAction Stop).Source }
    if (-not (Test-Path -LiteralPath $SourceEnv)) {
        if (-not $EnvTemplate) { $EnvTemplate = Join-Path $PSScriptRoot '.env.production.example' }
        Copy-Item -LiteralPath $EnvTemplate -Destination $SourceEnv
        throw 'Se creo .env. Configura PostgreSQL y credenciales antes de ejecutar de nuevo.'
    }
    New-Item -ItemType Directory -Path $ReleaseDir -Force | Out-Null
    New-Item -ItemType Directory -Path $LogsDir -Force | Out-Null
    Write-Host "Preparando release $ReleaseDir (el servicio actual sigue funcionando)..."
    & robocopy $ProjectRoot $ReleaseDir /E /R:1 /W:1 /NFL /NDL /NJH /NJS /NP /XD $ReleaseRoot '.git' '.agents' '.codex' '.aws' 'node_modules' 'dist' 'backups' 'logs' 'test-results' 'coverage' 'playwright-report' /XF '.env' '.env.*' 'test-token.txt' | Out-Null
    if ($LASTEXITCODE -gt 7) { throw "No se pudo copiar el codigo (robocopy $LASTEXITCODE)." }
    $Server = Join-Path $ReleaseDir 'hostal-cofre/server'
    $Client = Join-Path $ReleaseDir 'hostal-cofre/client'
    Copy-Item -LiteralPath $SourceEnv -Destination (Join-Path $Server '.env')
    # The service and administrators may read secrets; do not grant network users access.
    & icacls (Join-Path $Server '.env') /inheritance:r /grant:r '*S-1-5-18:(F)' '*S-1-5-32-544:(F)' "$([Security.Principal.WindowsIdentity]::GetCurrent().Name):(R)" | Out-Null
    Assert-Exit 'Permisos de .env'
    foreach ($Directory in @($Server, $Client)) {
        Push-Location $Directory
        try { & npm ci --include=dev; Assert-Exit 'npm ci' } finally { Pop-Location }
    }
    Push-Location $Server
    try {
        & npm run db:generate; Assert-Exit 'prisma generate'
        & npm run build; Assert-Exit 'Build servidor'
    } finally { Pop-Location }
    Push-Location $Client
    try { & npm run build; Assert-Exit 'Build interfaz' } finally { Pop-Location }
    Push-Location $Server
    try { & npm run prod:check; Assert-Exit 'Verificacion de release' } finally { Pop-Location }

    Write-Host 'Creando respaldo antes de migrar...'
    & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'backup-db.ps1')
    Assert-Exit 'Respaldo previo'
    $Service = Get-Service -Name $ServiceName -ErrorAction SilentlyContinue
    if ($Service) {
        $PreviousDirectory = (& $script:Nssm get $ServiceName AppDirectory).Trim()
        $PreviousParameters = (& $script:Nssm get $ServiceName AppParameters).Trim()
        Stop-Service -Name $ServiceName -ErrorAction Stop
        $Stopped = $true
    }
    Push-Location $Server
    try {
        & npm run db:deploy; Assert-Exit 'Migraciones'
        if (-not $SkipSeed) {
            Write-Host 'El seed de produccion es explicito: carga el menu real y un administrador con npm run db:seed solo en una instalacion nueva.'
        }
    } finally { Pop-Location }
    if (-not $Service) {
        Invoke-Nssm install $ServiceName (Get-Command node).Source
        $ServiceCreated = $true
    }
    Invoke-Nssm set $ServiceName AppDirectory $Server
    Invoke-Nssm set $ServiceName AppParameters 'dist/index.js'
    Invoke-Nssm set $ServiceName AppStdout (Join-Path $LogsDir 'server-out.log')
    Invoke-Nssm set $ServiceName AppStderr (Join-Path $LogsDir 'server-err.log')
    Invoke-Nssm set $ServiceName AppRotateFiles 1
    Invoke-Nssm set $ServiceName AppRotateOnline 1
    Invoke-Nssm set $ServiceName AppRotateBytes 10485760
    Invoke-Nssm set $ServiceName AppExit Default Restart
    Invoke-Nssm set $ServiceName AppRestartDelay 5000
    Invoke-Nssm set $ServiceName AppStopMethodConsole 10000
    Invoke-Nssm set $ServiceName Start SERVICE_AUTO_START
    Invoke-Nssm set $ServiceName AppEnvironmentExtra 'NODE_ENV=production'
    $Port = Read-Setting 'PORT' '3001'
    $HealthUrl = "http://127.0.0.1:$Port/api/health"
    Start-Service -Name $ServiceName
    $Healthy = $false
    for ($Attempt = 0; $Attempt -lt 15; $Attempt++) {
        try { if ((Invoke-RestMethod -Uri $HealthUrl -TimeoutSec 5).status -eq 'ok') { $Healthy = $true; break } } catch {}
        Start-Sleep -Seconds 2
    }
    if (-not $Healthy) { throw 'La nueva version no supero la verificacion de PostgreSQL y API.' }
    Write-Host "Servicio local listo: $(Read-Setting 'CORS_ORIGIN' 'http://localhost:3001')" -ForegroundColor Green
    Write-Host 'No se necesita dominio. Configura las tareas de respaldo y monitor con setup-backup-task.ps1 y setup-monitor-task.ps1.'
    Write-Host "Release activa: $ReleaseDir. Version anterior conservada: $PreviousDirectory"
} catch {
    Write-Error $_ -ErrorAction Continue
    if ($Stopped -and $PreviousDirectory) {
        Stop-Service -Name $ServiceName -Force -ErrorAction SilentlyContinue
        & $script:Nssm set $ServiceName AppDirectory $PreviousDirectory | Out-Null
        & $script:Nssm set $ServiceName AppParameters $PreviousParameters | Out-Null
        Start-Service -Name $ServiceName -ErrorAction SilentlyContinue
        Write-Warning 'Se restablecio la ruta del servicio anterior. La base no se restaura automaticamente: revisa migraciones y respaldo antes de continuar.'
    } elseif ($ServiceCreated) {
        Stop-Service -Name $ServiceName -Force -ErrorAction SilentlyContinue
    }
    exit 1
}
