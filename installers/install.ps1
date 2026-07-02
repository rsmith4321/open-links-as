# Open Links As… helper installer for Windows.
#
#   Install:   irm https://raw.githubusercontent.com/rsmith4321/open-links-as/main/installers/install.ps1 | iex
#   Uninstall: & ([scriptblock]::Create((irm https://raw.githubusercontent.com/rsmith4321/open-links-as/main/installers/install.ps1))) -Uninstall
#
# Installs a small helper binary plus a Chrome "native messaging host"
# manifest (registered under HKCU, current user only, no admin needed).
param([switch]$Uninstall)

$ErrorActionPreference = "Stop"

$Repo     = "rsmith4321/open-links-as"
$ExtId    = "aoeenbjdbcdkedapimfapfefnooagjbf"
$HostName = "com.rsmith4321.open_links_as"
$AppDir   = Join-Path $env:LOCALAPPDATA "OpenLinksAs"
$Bin      = Join-Path $AppDir "open-links-as-host.exe"
$Manifest = Join-Path $AppDir "$HostName.json"
$RegKey   = "HKCU:\Software\Google\Chrome\NativeMessagingHosts\$HostName"

if ($Uninstall) {
    Remove-Item -Path $RegKey -Force -ErrorAction SilentlyContinue
    Remove-Item -Path $AppDir -Recurse -Force -ErrorAction SilentlyContinue
    Write-Host "Open Links As... helper removed."
    return
}

New-Item -ItemType Directory -Force -Path $AppDir | Out-Null

$arch = if ($env:PROCESSOR_ARCHITECTURE -eq "ARM64") { "arm64" } else { "x64" }
$asset = "open-links-as-host-windows-$arch.exe"
Write-Host "Downloading helper ($arch)..."
Invoke-WebRequest -Uri "https://github.com/$Repo/releases/latest/download/$asset" -OutFile $Bin

@{
    name            = $HostName
    description     = "Opens links in a different Chrome profile for the Open Links As extension"
    path            = $Bin
    type            = "stdio"
    allowed_origins = @("chrome-extension://$ExtId/")
} | ConvertTo-Json | Set-Content -Path $Manifest -Encoding UTF8

New-Item -Path $RegKey -Force | Out-Null
Set-ItemProperty -Path $RegKey -Name "(Default)" -Value $Manifest

Write-Host "Open Links As... helper installed."
Write-Host "If Chrome is running, quit and reopen it, then pick your target profile in the extension's Options page."
