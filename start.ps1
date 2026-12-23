# Coffee TH - arranque local sin migraciones ni datos de demostracion.
# Uso: ./start.ps1 | ./start.ps1 -Build | ./start.ps1 -Check
# -Production conserva el despliegue explicito del servicio Windows.
param(
    [switch]$Production,
    [switch]$Build,
    [switch]$Check
)

$ErrorActionPreference = 'Stop'
if ($Production -and ($Build -or $Check)) {
    throw 'Usa -Production por separado: instala o actualiza el servicio y aplica migraciones.'
}
if ($Production) {
    & (Join-Path $PSScriptRoot 'deploy/deploy.ps1')
    exit $LASTEXITCODE
}
if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
    throw 'Instala Node.js y npm antes de iniciar Coffee TH.'
}

Push-Location $PSScriptRoot
try {
    if ($Check) {
        & npm run doctor
    } else {
        if ($Build) {
            & npm run build
            if ($LASTEXITCODE -ne 0) { throw 'La compilacion fallo; Coffee TH no se inicio.' }
        }
        & npm start
    }
    $coffeeExitCode = $LASTEXITCODE
} finally {
    Pop-Location
}
exit $coffeeExitCode
