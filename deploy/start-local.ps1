# Starts the compiled application in this terminal. Does not migrate or seed the database.
$ErrorActionPreference = 'Stop'
$ProjectRoot = Split-Path $PSScriptRoot -Parent
$PreviousNodeEnv = $env:NODE_ENV
Push-Location (Join-Path $ProjectRoot 'hostal-cofre/server')
try {
    $env:NODE_ENV = 'production'
    & npm run prod:check
    if ($LASTEXITCODE -ne 0) { throw 'La verificacion local no paso. Revisa los errores indicados.' }
    & npm run start
    if ($LASTEXITCODE -ne 0) { throw 'El servidor no pudo iniciarse.' }
} finally {
    if ($null -eq $PreviousNodeEnv) { Remove-Item Env:NODE_ENV -ErrorAction SilentlyContinue } else { $env:NODE_ENV = $PreviousNodeEnv }
    Pop-Location
}
