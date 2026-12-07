$ErrorActionPreference = 'Continue'
$base = 'C:\videjuegos proyecto\referencias\juegos-open-source'
New-Item -ItemType Directory -Force -Path $base | Out-Null

function Clonar($nombre, $url, $extra) {
  Write-Output ""
  Write-Output "===== $nombre ====="
  $dest = Join-Path $base $nombre
  if (Test-Path (Join-Path $dest '.git')) { Write-Output "ya existe, se omite"; return }
  $args = @('clone','--depth','1') + $extra + @($url, $dest)
  git @args 2>&1 | Select-Object -Last 5
  if ($LASTEXITCODE -eq 0) { Write-Output "RESULT: OK" } else { Write-Output "RESULT: FALLO ($LASTEXITCODE)" }
}

Clonar 'Mindustry' 'https://github.com/Anuken/Mindustry.git' @()
Clonar 'ShatteredPixelDungeon' 'https://github.com/00-Evan/shattered-pixel-dungeon.git' @()
Clonar 'Stendhal' 'https://github.com/arianne/stendhal.git' @()

# CDDA: solo datos JSON y documentacion (repo enorme)
Write-Output ""
Write-Output "===== Cataclysm-DDA (sparse: data/json + doc) ====="
$cdda = Join-Path $base 'Cataclysm-DDA'
if (-not (Test-Path (Join-Path $cdda '.git'))) {
  git clone --depth 1 --filter=blob:none --sparse 'https://github.com/CleverRaven/Cataclysm-DDA.git' $cdda 2>&1 | Select-Object -Last 5
}
if (Test-Path (Join-Path $cdda '.git')) {
  Push-Location $cdda
  git sparse-checkout set data/json doc 2>&1 | Select-Object -Last 3
  Pop-Location
  Write-Output "RESULT: OK"
} else {
  Write-Output "RESULT: FALLO"
}

Write-Output ""
Write-Output "===== FIN CLONES ====="
Get-ChildItem $base | Select-Object Name
