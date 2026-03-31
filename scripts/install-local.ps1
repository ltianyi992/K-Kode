function Write-GlobalCmdShim {
  param(
    [Parameter(Mandatory = $true)]
    [string]$Path,
    [Parameter(Mandatory = $true)]
    [string]$PackageName
  )

  $content = @"
@ECHO OFF
SETLOCAL
node "%~dp0\node_modules\$PackageName\dist\cli.js" %*
"@

  Set-Content -LiteralPath $Path -Value $content -Encoding ASCII -NoNewline
}

Write-Host "Linking K kode into your local npm bin..." -ForegroundColor Cyan
npm.cmd link
if ($LASTEXITCODE -ne 0) {
  throw "npm link failed"
}

$globalBin = (npm.cmd prefix -g).Trim()
if (-not $globalBin) {
  throw "Unable to determine global npm bin directory."
}

$packageName = "k-kode"
$cmdTargets = @("kkode.cmd", "kk.cmd")
$blockedTargets = @("kkode.ps1", "kk.ps1")

foreach ($target in $cmdTargets) {
  Write-GlobalCmdShim -Path (Join-Path $globalBin $target) -PackageName $packageName
}

foreach ($target in $blockedTargets) {
  $fullPath = Join-Path $globalBin $target
  if (Test-Path -LiteralPath $fullPath) {
    Remove-Item -LiteralPath $fullPath -Force
  }
}

Write-Host ""
Write-Host "K kode linked successfully." -ForegroundColor Green
Write-Host "PowerShell-friendly global launchers installed." -ForegroundColor Green
Write-Host "Next steps:" -ForegroundColor Cyan
Write-Host "1. Set your API key:" -ForegroundColor Gray
Write-Host '   $env:MOONSHOT_API_KEY="your-key"' -ForegroundColor White
Write-Host "2. Start K kode from any terminal:" -ForegroundColor Gray
Write-Host "   kkode" -ForegroundColor White
Write-Host "   kk    # compatibility alias" -ForegroundColor DarkGray
