$ErrorActionPreference = 'Continue'
$ProgressPreference = 'SilentlyContinue'
$dest = 'C:\videjuegos proyecto\referencias\builds'
New-Item -ItemType Directory -Force -Path $dest | Out-Null
$hdr = @{ 'User-Agent' = 'opencode' }

function Bajar($url, $file) {
  $out = Join-Path $dest $file
  if (Test-Path $out) { Write-Output "$file ya existe"; return }
  Write-Output "Bajando $file ..."
  try {
    Invoke-WebRequest -Uri $url -OutFile $out -Headers $hdr -TimeoutSec 1800
    Write-Output "OK $file ($([math]::Round((Get-Item $out).Length/1MB,1)) MB)"
  } catch { Write-Output "FALLO $file : $($_.Exception.Message)" }
}

Bajar 'https://github.com/Anuken/Mindustry/releases/download/v160.8/Mindustry.jar' 'Mindustry.jar'
Bajar 'https://github.com/00-Evan/shattered-pixel-dungeon/releases/download/v4.0.3/ShatteredPD-v4.0.3-Windows.zip' 'ShatteredPD-v4.0.3-Windows.zip'

Write-Output ""
Write-Output "===== CDDA releases disponibles ====="
try {
  $r = Invoke-RestMethod -Uri 'https://api.github.com/repos/CleverRaven/Cataclysm-DDA/releases/latest' -Headers $hdr -TimeoutSec 60
  Write-Output "tag: $($r.tag_name)"
  $r.assets | Where-Object { $_.name -match 'windows|win64|x64' } | ForEach-Object { "  $($_.name)  $([math]::Round($_.size/1MB,1))MB  $($_.browser_download_url)" }
} catch { Write-Output "ERROR CDDA: $($_.Exception.Message)" }

Write-Output "===== FIN DESCARGAS ====="
