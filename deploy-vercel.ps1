# Vercel setup + production deploy (project already linked in .vercel/). Reads secrets from backend/.env, never prints them.
Set-Location $PSScriptRoot
$lines = Get-Content backend\.env
$uri = ($lines | Where-Object { $_ -like 'MONGODB_URI=*' }) -replace '^MONGODB_URI=', ''
$bytes = New-Object byte[] 48; [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
$jwt = [Convert]::ToBase64String($bytes)
Write-Host 'Adding MONGODB_URI...'
npx vercel env add MONGODB_URI production --value $uri --sensitive --force --yes
Write-Host 'Adding JWT_SECRET...'
npx vercel env add JWT_SECRET production --value $jwt --sensitive --force --yes
Write-Host 'Deploying...'
npx vercel --prod --yes
Write-Host 'DEPLOY SCRIPT FINISHED'
