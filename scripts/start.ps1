$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $repoRoot

$envExample = Join-Path $repoRoot 'apps/backend/.env.example'
$backendEnv = Join-Path $repoRoot 'apps/backend/.env'
$setupMarker = Join-Path $repoRoot '.alcovia-docker-setup'

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
  throw 'Docker Desktop is required. Install and start Docker Desktop, then run npm start again.'
}

docker info *> $null
if ($LASTEXITCODE -ne 0) {
  throw 'Docker is installed but its engine is not running. Start Docker Desktop, then run npm start again.'
}

if (-not (Test-Path $backendEnv)) {
  Copy-Item -LiteralPath $envExample -Destination $backendEnv
  Write-Host 'Created apps/backend/.env from the example configuration.'
}

$composeConfigJson = docker compose -f compose.yaml --profile seed config --format json
if ($LASTEXITCODE -ne 0) {
  throw 'Docker Compose configuration could not be loaded.'
}
$composeConfig = $composeConfigJson | ConvertFrom-Json
$seedFlag = [string]$composeConfig.services.seed.environment.SEED_SAMPLE_DATA
$isFirstSetup = -not (Test-Path $setupMarker)

if ($isFirstSetup) {
  Write-Host 'First run: starting Docker MongoDB and preparing the application.'
  docker compose -f compose.yaml up -d mongo
  if ($LASTEXITCODE -ne 0) {
    throw 'MongoDB container could not be started.'
  }

  $mongoContainerId = docker compose -f compose.yaml ps -q mongo
  $mongoReady = $false
  for ($attempt = 0; $attempt -lt 60; $attempt++) {
    $healthState = docker inspect --format '{{.State.Health.Status}}' $mongoContainerId 2>$null
    if ($healthState -eq 'healthy') {
      $mongoReady = $true
      break
    }
    if ($healthState -eq 'unhealthy') {
      throw 'The Docker MongoDB health check failed.'
    }
    Start-Sleep -Seconds 2
  }
  if (-not $mongoReady) {
    throw 'Docker MongoDB did not become ready within two minutes.'
  }

  if ($seedFlag -match '^(?i:true|1|yes)$') {
    Write-Host 'Seeding sample data as configured in compose.yaml.'
    docker compose -f compose.yaml --profile seed run --build --rm seed
    if ($LASTEXITCODE -ne 0) {
      throw 'Sample data setup failed; fix the reported issue and run npm start again.'
    }
  } else {
    Write-Host 'Sample data seeding is disabled in compose.yaml.'
  }

  New-Item -ItemType File -Path $setupMarker -Force | Out-Null
}

docker compose -f compose.yaml up -d --build
if ($LASTEXITCODE -ne 0) {
  throw 'Docker services could not be started. Check that ports 3000 and 5173–5175 are available.'
}

$apiReady = $false
for ($attempt = 0; $attempt -lt 60; $attempt++) {
  try {
    $health = Invoke-RestMethod -Uri 'http://localhost:3000/health' -TimeoutSec 3
    if ($health.status -eq 'ok') {
      $apiReady = $true
      break
    }
  } catch {
    Start-Sleep -Seconds 2
  }
}
if (-not $apiReady) {
  throw 'The containers started, but the API did not become ready within two minutes.'
}

Start-Process 'http://localhost:5174'
Start-Process 'http://localhost:5175'
Write-Host 'Alcovia is running. Admin: http://localhost:5174  Mocks: http://localhost:5175'
