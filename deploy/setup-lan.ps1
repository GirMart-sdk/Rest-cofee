# Run as Administrator on the restaurant server. Does not open PostgreSQL to the LAN.
param(
    [Parameter(Mandatory=$true)][string]$ServerIp,
    [ValidateRange(1,65535)][int]$Port = 3001
)
$ErrorActionPreference = 'Stop'
$Address = [Net.IPAddress]::Parse($ServerIp)
if ($Address.AddressFamily -ne [Net.Sockets.AddressFamily]::InterNetwork -or $ServerIp -notmatch '^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)') { throw 'Usa la IPv4 privada del servidor en el Wi-Fi del restaurante.' }
$ProjectRoot = Split-Path $PSScriptRoot -Parent
$EnvPath = Join-Path $ProjectRoot 'hostal-cofre/server/.env'
$Content = [IO.File]::ReadAllText($EnvPath)
$Settings = @{ APP_MODE='local'; HOST='0.0.0.0'; PORT=[string]$Port; CORS_ORIGIN="http://${ServerIp}:$Port" }
foreach ($Name in $Settings.Keys) {
    if ($Content -match "(?m)^\s*$Name\s*=") { $Content = [regex]::Replace($Content, "(?m)^\s*$Name\s*=.*$", "$Name=$($Settings[$Name])") }
    else { $Content += "`n$Name=$($Settings[$Name])`n" }
}
[IO.File]::WriteAllText($EnvPath, $Content, [Text.UTF8Encoding]::new($false))
if (-not (Get-NetFirewallRule -Name 'HostalCofee-LAN' -ErrorAction SilentlyContinue)) {
    New-NetFirewallRule -Name 'HostalCofee-LAN' -DisplayName 'Hostal Cofre - red local' -Direction Inbound -Action Allow -Protocol TCP -LocalPort $Port -Profile Private -RemoteAddress LocalSubnet | Out-Null
} else {
    Get-NetFirewallRule -Name 'HostalCofee-LAN' | Get-NetFirewallPortFilter | Set-NetFirewallPortFilter -LocalPort $Port | Out-Null
}
Write-Host "Configurado: http://${ServerIp}:$Port"
Write-Host 'Reinicia el servicio despues de configurar. Los QR se generan desde esta direccion.'
Write-Host 'La red Wi-Fi de Windows debe estar marcada como Privada. Reserva la IP del servidor en el router.'
