param(
  [string]$ProjectName = "juyi-demo"
)
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

Write-Host "[1/3] 构建最新单文件包 (dist/聚义.html + dist/pages/index.html)..." -ForegroundColor Cyan
node build.mjs
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "[2/3] 检查 Cloudflare Wrangler 登录态..." -ForegroundColor Cyan
$whoamiOut = npx -y wrangler whoami 2>&1
if ($LASTEXITCODE -ne 0 -or ($whoamiOut -match "not authenticated|You are not logged in")) {
  Write-Host "首次部署需要先在浏览器登录 Cloudflare（只需一次，之后永远免登录一键发版）..." -ForegroundColor Yellow
  npx -y wrangler login
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

Write-Host "[3/3] 正在发布到 Cloudflare Pages ($ProjectName)..." -ForegroundColor Cyan
npx -y wrangler pages deploy dist/pages --project-name $ProjectName --commit-dirty=true
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
Write-Host "发布完成！外部体验者直接刷新 https://$ProjectName.pages.dev 即可游玩最新版。" -ForegroundColor Green
