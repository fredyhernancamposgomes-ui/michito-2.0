$ErrorActionPreference = 'Continue'
$pkgs = @(
  @{id='Python.Python.3.12';       name='Python 3.12'},
  @{id='ImageMagick.ImageMagick';  name='ImageMagick 7'},
  @{id='Gyan.FFmpeg';              name='FFmpeg'},
  @{id='7zip.7zip';                name='7-Zip'},
  @{id='GitHub.GitLFS';            name='Git LFS'},
  @{id='GitHub.cli';               name='GitHub CLI'},
  @{id='Tiled.Tiled';              name='Tiled'},
  @{id='KDE.Krita';                name='Krita'},
  @{id='Audacity.Audacity';        name='Audacity'},
  @{id='LMMS.LMMS';                name='LMMS'}
)
foreach ($p in $pkgs) {
  Write-Output ""
  Write-Output "===== $($p.name) ($($p.id)) ====="
  $out = winget install --id $p.id --exact --silent --accept-package-agreements --accept-source-agreements 2>&1
  $out | Select-Object -Last 8
  if ($LASTEXITCODE -eq 0) { Write-Output "RESULT: OK" } else { Write-Output "RESULT: FALLO (exit $LASTEXITCODE)" }
}
Write-Output ""
Write-Output "===== FIN ======"
