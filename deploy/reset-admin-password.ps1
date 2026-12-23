param([string]$Email = 'admin@hostalcofee.com')
$ErrorActionPreference = 'Stop'
$Helper = Join-Path (Split-Path $PSScriptRoot -Parent) 'hostal-cofre/server/scripts/reset-admin-password.mjs'
Write-Host "Coffee TH - restablecer acceso de $Email"
Write-Host 'Usa al menos 12 caracteres con mayuscula, minuscula, numero y simbolo.'
Write-Host 'La clave se introduce de forma protegida y no se guarda en archivos.'
$first = Read-Host 'Nueva clave de Coffee TH' -AsSecureString
$second = Read-Host 'Repite la nueva clave' -AsSecureString
$firstBuffer = [IntPtr]::Zero
$secondBuffer = [IntPtr]::Zero
$previousEncoding = $OutputEncoding
$fields = @{ email = $Email }
try {
    $firstBuffer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($first)
    $secondBuffer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($second)
    $fields.password = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($firstBuffer)
    $fields.confirmation = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($secondBuffer)
    $OutputEncoding = [System.Text.UTF8Encoding]::new($false)
    $fields | ConvertTo-Json -Compress | & node $Helper
    $coffeeExit = $LASTEXITCODE
} finally {
    if ($firstBuffer -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($firstBuffer) }
    if ($secondBuffer -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($secondBuffer) }
    $fields.Remove('password')
    $fields.Remove('confirmation')
    $first.Dispose()
    $second.Dispose()
    $OutputEncoding = $previousEncoding
}
exit $coffeeExit
