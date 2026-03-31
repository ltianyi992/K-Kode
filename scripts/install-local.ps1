Write-Host "Linking K kode into your local npm bin..." -ForegroundColor Cyan
npm.cmd link
if ($LASTEXITCODE -ne 0) {
  throw "npm link failed"
}

Write-Host ""
Write-Host "K kode linked successfully." -ForegroundColor Green
Write-Host "Next steps:" -ForegroundColor Cyan
Write-Host "1. Set your API key:" -ForegroundColor Gray
Write-Host '   $env:MOONSHOT_API_KEY="your-key"' -ForegroundColor White
Write-Host "2. Start kk from any terminal:" -ForegroundColor Gray
Write-Host "   kk" -ForegroundColor White
