$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
if (-not (Test-Path -LiteralPath '.env')) {
    Copy-Item -LiteralPath '.env.example' -Destination '.env'
    $randomBytes = [byte[]]::new(48)
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    $rng.GetBytes($randomBytes)
    $rng.Dispose()
    $secretValue = [Convert]::ToBase64String($randomBytes)
    $envText = [System.IO.File]::ReadAllText((Join-Path $PSScriptRoot '.env'))
    $envText = $envText.Replace('replace-with-at-least-32-random-characters', $secretValue)
    [System.IO.File]::WriteAllText((Join-Path $PSScriptRoot '.env'), $envText)
}
$env:npm_config_cache = Join-Path $PSScriptRoot '.npm-cache'
if (-not (Test-Path -LiteralPath 'node_modules/vite')) {
    & npm.cmd install --offline=false --no-audit --no-fund
    if ($LASTEXITCODE -ne 0) { throw 'npm install failed. Check your Internet connection and npm settings.' }
}
& npm.cmd run build
if ($LASTEXITCODE -ne 0) { throw 'React build failed.' }
$env:MONGOMS_DOWNLOAD_DIR = Join-Path $PSScriptRoot '.mongo-binaries'
& npm.cmd run start
if ($LASTEXITCODE -ne 0) { throw 'Server failed to start. Check MongoDB and .env.' }
