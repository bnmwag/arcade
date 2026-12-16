# Installs arcade, 1v1 games in the terminal:
#   irm https://arcade.bnm.st/install.ps1 | iex
# Run it again to update.
$ErrorActionPreference = "Stop"

$repo = "bnmwag/arcade"

if (-not [Environment]::Is64BitOperatingSystem) {
	Write-Host "Sorry, arcade needs 64-bit Windows."
	return
}

# `arcade update` passes the folder it runs from.
$dir = if ($env:ARCADE_INSTALL_DIR) { $env:ARCADE_INSTALL_DIR } else { Join-Path $env:LOCALAPPDATA "Programs\arcade" }
$exe = Join-Path $dir "arcade.exe"
$old = Join-Path $dir "arcade.old.exe"
New-Item -ItemType Directory -Force -Path $dir | Out-Null

Write-Host "Downloading arcade for Windows..."
$ProgressPreference = "SilentlyContinue"
Invoke-WebRequest -UseBasicParsing -Uri "https://github.com/$repo/releases/latest/download/arcade-windows-x64.exe" -OutFile "$exe.download"
# Windows can't overwrite a running program, but it can rename one. The old copy goes away on
# the next update.
Remove-Item -Force $old -ErrorAction SilentlyContinue
if (Test-Path $exe) { Move-Item -Force $exe $old }
Move-Item -Force "$exe.download" $exe
Unblock-File $exe

# Put the folder on the user's PATH for new windows, and for this one.
$userPath = [Environment]::GetEnvironmentVariable("Path", "User")
if (-not $userPath) { $userPath = "" }
if (($userPath -split ";") -notcontains $dir) {
	$newPath = if ($userPath) { "$userPath;$dir" } else { $dir }
	[Environment]::SetEnvironmentVariable("Path", $newPath, "User")
}
if (($env:Path -split ";") -notcontains $dir) {
	$env:Path = "$env:Path;$dir"
}

Write-Host "Done. Start it with: arcade"
