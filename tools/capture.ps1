param(
  [string[]]$Pages = @("dashboard", "quiz", "stats", "settings", "tutor")
)

$ErrorActionPreference = "Continue"
$root = Split-Path $PSScriptRoot -Parent
Set-Location $root

node node_modules/vite/bin/vite.js build
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

$edge = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
$tmp = Join-Path $root ".tmp"
New-Item -ItemType Directory -Force -Path $tmp | Out-Null

$routes = @{
  dashboard = @("/", "1440,1100")
  vocabulary = @("/vocabulary", "1440,1100")
  study = @("/study", "1440,1100")
  review = @("/review", "1440,1100")
  quiz = @("/quiz", "1440,1100")
  stats = @("/stats", "1440,1500")
  settings = @("/settings", "1440,1500")
  tutor = @("/tutor", "1440,900")
  "dashboard-mobile" = @("/", "390,900")
}

foreach ($name in $Pages) {
  $route = $routes[$name]
  if (-not $route) { continue }
  Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -like "*--headless*" } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  Start-Sleep -Milliseconds 700

  $profile = Join-Path $tmp "cap-$name"
  $shot = Join-Path $tmp "shot-$name.png"
  $err = Join-Path $tmp "cap-$name.err.log"
  $out = Join-Path $tmp "cap-$name.out.log"
  Remove-Item $shot, $err, $out -ErrorAction SilentlyContinue
  $url = "http://127.0.0.1:5178$($route[0])"
  $size = $route[1]
  $arguments = @(
    "--headless=new",
    "--no-sandbox",
    "--disable-gpu",
    "--hide-scrollbars",
    "--force-device-scale-factor=1",
    "--window-size=$size",
    "--virtual-time-budget=8000",
    "--user-data-dir=$profile",
    "--screenshot=$shot",
    $url
  )
  $proc = Start-Process -FilePath $edge -ArgumentList $arguments -Wait -PassThru -NoNewWindow -RedirectStandardError $err -RedirectStandardOutput $out
  Start-Sleep -Milliseconds 500
  if (Test-Path $shot) {
    $len = (Get-Item $shot).Length
    Write-Output "$name OK ($len bytes)"
  } else {
    Write-Output "$name FAILED exit=$($proc.ExitCode)"
    Get-Content $err -Tail 6 -ErrorAction SilentlyContinue | ForEach-Object { "  $_" }
  }
}
