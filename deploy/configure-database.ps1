# Introduce credenciales localmente; no las incluye en argumentos de procesos.
$ErrorActionPreference = 'Stop'
$ProjectRoot = Split-Path $PSScriptRoot -Parent
$Helper = Join-Path $ProjectRoot 'hostal-cofre/server/scripts/configure-database.mjs'
$configOutput = & node $Helper --defaults
if ($LASTEXITCODE -ne 0) { throw 'No se pudo leer la configuracion de conexion.' }
$defaults = $configOutput | ConvertFrom-Json

function Read-Default([string]$Label, [string]$Default) {
    $value = Read-Host "$Label [$Default]"
    if ([string]::IsNullOrWhiteSpace($value)) { return $Default }
    return $value.Trim()
}

Write-Host 'Coffee TH - conexion PostgreSQL (Enter conserva el valor mostrado).'
$fields = @{
    host = Read-Default 'Host' $defaults.host
    port = Read-Default 'Puerto' $defaults.port
    username = Read-Default 'Usuario PostgreSQL' $defaults.username
    database = Read-Default 'Base existente' $defaults.database
}
Write-Host 'La clave se solicita de forma protegida. Escribe tu clave PostgreSQL y pulsa Enter.'
$securePassword = Read-Host 'Clave de ese usuario PostgreSQL (no la de acceso a Coffee TH)' -AsSecureString
if ($null -eq $securePassword -or $securePassword.Length -eq 0) {
    if ($null -ne $securePassword) { $securePassword.Dispose() }
    Write-Host 'No se recibio una clave. Ejecuta npm run db:configure y escribe la clave PostgreSQL antes de pulsar Enter.' -ForegroundColor Yellow
    exit 1
}
$buffer = [IntPtr]::Zero
$previousEncoding = $OutputEncoding
try {
    $buffer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
    $fields.password = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($buffer)
    $OutputEncoding = [System.Text.UTF8Encoding]::new($false)
    $fields | ConvertTo-Json -Compress | & node $Helper
    $coffeeExit = $LASTEXITCODE
} finally {
    if ($buffer -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($buffer) }
    $fields.Remove('password')
    $securePassword.Dispose()
    $OutputEncoding = $previousEncoding
}
exit $coffeeExit
