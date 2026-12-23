# Run from a PowerShell outside the project after closing editors/terminals
# that keep the project directory open. Does not rename databases or Git remotes.
[CmdletBinding(SupportsShouldProcess)]
param()

$ErrorActionPreference = 'Stop'
$SourceDirectory = [IO.Path]::GetFullPath('D:\Rest-COFEE')
$DestinationDirectory = [IO.Path]::GetFullPath('D:\Coffie_TH')
if ($SourceDirectory -ne 'D:\Rest-COFEE' -or $DestinationDirectory -ne 'D:\Coffie_TH') {
    throw 'Rutas de proyecto inesperadas.'
}
if (-not (Test-Path -LiteralPath $SourceDirectory)) {
    if (Test-Path -LiteralPath (Join-Path $DestinationDirectory 'package.json')) {
        Write-Host "El destino ya existe: $DestinationDirectory. No se modifico nada."
        return
    }
    throw 'No se encontro el proyecto de origen.'
}
if (Test-Path -LiteralPath $DestinationDirectory) { throw 'El destino ya existe; no se sobrescribira.' }
if ((Get-Item -LiteralPath $SourceDirectory -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) {
    throw 'El origen es un enlace; se cancela.'
}
$PackageFile = Join-Path $SourceDirectory 'package.json'
if (-not (Test-Path -LiteralPath $PackageFile)) { throw 'El origen no contiene el proyecto esperado.' }
if ((Get-Content -LiteralPath $PackageFile -Raw | ConvertFrom-Json).name -ne 'coffee-th') {
    throw 'El paquete no corresponde a Coffee TH.'
}
if (-not $PSCmdlet.ShouldProcess($SourceDirectory, "Renombrar a $DestinationDirectory y reiniciar la aplicacion si esta abierta")) { return }

# Release this shell's current directory before the rename.
Set-Location -LiteralPath 'D:\'
$Port = 3001
$EnvFile = Join-Path $SourceDirectory 'hostal-cofre/server/.env'
foreach ($Line in Get-Content -LiteralPath $EnvFile) {
    if ($Line -match '^\s*PORT\s*=\s*["'']?(\d+)') { $Port = [int]$Matches[1] }
}
$Connection = @(Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue)
$AppProcesses = @()
foreach ($OwnerId in @($Connection | Select-Object -ExpandProperty OwningProcess -Unique)) {
    $AppProcess = Get-CimInstance Win32_Process -Filter "ProcessId = $OwnerId"
    if ($AppProcess.Name -ne 'node.exe' -or $AppProcess.CommandLine -notmatch 'start-local\.mjs') {
        throw "El puerto $Port pertenece a un proceso no reconocido; no se detuvo."
    }
    $AppProcesses += $AppProcess
}
foreach ($AppProcess in $AppProcesses) {
    Stop-Process -Id $AppProcess.ProcessId
    Wait-Process -Id $AppProcess.ProcessId -Timeout 10 -ErrorAction SilentlyContinue
}

$ActiveDirectory = $SourceDirectory
$RenameError = $null
try {
    Rename-Item -LiteralPath $SourceDirectory -NewName 'Coffie_TH'
    $ActiveDirectory = $DestinationDirectory
} catch { $RenameError = $_.Exception.Message }

if ($AppProcesses.Count) {
    $LogsDirectory = Join-Path $ActiveDirectory 'logs'
    New-Item -ItemType Directory -Path $LogsDirectory -Force | Out-Null
    Start-Process -FilePath (Get-Command node.exe).Source `
        -ArgumentList @('hostal-cofre/server/scripts/start-local.mjs') `
        -WorkingDirectory $ActiveDirectory -WindowStyle Hidden `
        -RedirectStandardOutput (Join-Path $LogsDirectory 'relocation-start-out.log') `
        -RedirectStandardError (Join-Path $LogsDirectory 'relocation-start-error.log') | Out-Null
    $Healthy = $false
    for ($Attempt = 0; $Attempt -lt 15; $Attempt++) {
        try {
            if ((Invoke-RestMethod -Uri "http://127.0.0.1:$Port/api/health" -TimeoutSec 3).status -eq 'ok') {
                $Healthy = $true
                break
            }
        } catch {}
        Start-Sleep -Seconds 1
    }
    if (-not $Healthy) { Write-Warning "El proceso no confirmo salud. Revisa $LogsDirectory antes de volver a iniciarlo." }
}
if ($RenameError) {
    throw "No se pudo renombrar: $RenameError Cierra los programas que mantienen abierta la carpeta y repite desde D:\."
}

$BrandFile = Join-Path $DestinationDirectory 'docs/BRAND.md'
$BrandText = [IO.File]::ReadAllText($BrandFile)
# Keep documentation accents intact by replacing the exact pending sentence.
$PendingSentence = 'El intento del 23 de diciembre qued' + [char]0x00F3 + ' bloqueado por un proceso que mantiene abierta la carpeta; el cambio f' + [char]0x00ED + 'sico sigue pendiente.'
$BrandText = $BrandText.Replace($PendingSentence, 'La carpeta principal se renombro a Coffie_TH mediante deploy/rename-project.ps1.')
[IO.File]::WriteAllText($BrandFile, $BrandText, [Text.UTF8Encoding]::new($false))
Write-Host "Listo: $DestinationDirectory"
Write-Host 'Abre esa carpeta en el editor. Si la aplicacion estaba detenida, ejecuta npm start desde la nueva ubicacion.'
