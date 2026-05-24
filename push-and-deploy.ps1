# CalculatorX — push to GitHub (run after creating repo on github.com/new)
param(
    [Parameter(Mandatory = $true)]
    [string]$GitHubUsername
)

$git = "C:\Program Files\Git\bin\git.exe"
$repo = "https://github.com/$GitHubUsername/CalculatorX.git"

Set-Location $PSScriptRoot

& $git remote remove origin 2>$null
& $git remote add origin $repo
& $git push -u origin main

Write-Host ""
Write-Host "Code pushed! Now deploy on Render:" -ForegroundColor Green
Write-Host "1. https://dashboard.render.com/select-repo?type=blueprint"
Write-Host "2. Connect GitHub repo: CalculatorX"
Write-Host "3. Click Apply (uses render.yaml)"
Write-Host ""
