# Kotoba 言葉 · 一键启动（Windows）
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

Write-Host ""
Write-Host "  言葉 Kotoba · ローカル自習室" -ForegroundColor Magenta
Write-Host "  ─────────────────────────────" -ForegroundColor DarkGray
Write-Host ""

$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) {
  Write-Host "未找到 Node.js。请先安装 Node.js 24.0 或更高版本：https://nodejs.org/" -ForegroundColor Red
  Read-Host "按回车退出"
  exit 1
}

$version = (& node -v).Trim()
$major = [int]($version.TrimStart("v").Split(".")[0])
if ($major -lt 22) {
  Write-Host "当前 Node.js 版本为 $version，需要 24.0+。" -ForegroundColor Red
  Read-Host "按回车退出"
  exit 1
}
Write-Host "Node.js $version ✓" -ForegroundColor Green

if (-not (Test-Path "node_modules")) {
  Write-Host "首次运行，正在安装依赖（如失败可改用 npm install --ignore-scripts）…" -ForegroundColor Yellow
  npm install --no-audit --no-fund
  if ($LASTEXITCODE -ne 0) {
    Write-Host "依赖安装失败。" -ForegroundColor Red
    Read-Host "按回车退出"
    exit 1
  }
}

if (-not (Test-Path "dist/index.html")) {
  Write-Host "正在构建前端…" -ForegroundColor Yellow
  npm run build
  if ($LASTEXITCODE -ne 0) {
    Write-Host "构建失败。" -ForegroundColor Red
    Read-Host "按回车退出"
    exit 1
  }
}

if (-not (Test-Path "data/app.db")) {
  Write-Host "首次启动，正在导入词库（约 1 秒）…" -ForegroundColor Yellow
}

$port = 5178
Write-Host ""
Write-Host "启动后请打开： http://127.0.0.1:$port" -ForegroundColor Cyan
Write-Host "按 Ctrl+C 停止服务。" -ForegroundColor DarkGray
Write-Host ""

Start-Job -ScriptBlock {
  Start-Sleep -Seconds 2
  Start-Process "http://127.0.0.1:5178"
} | Out-Null

$env:PORT = "$port"
npm start
