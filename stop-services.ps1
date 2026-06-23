# stop-services.ps1
# Stops PostgreSQL and Redis cleanly

Write-Host "Stopping PostgreSQL..." -ForegroundColor Cyan
Stop-Process -Name "postgres" -Force -ErrorAction SilentlyContinue

Write-Host "Stopping Redis..." -ForegroundColor Cyan
Stop-Process -Name "redis-server" -Force -ErrorAction SilentlyContinue

Write-Host "Services stopped." -ForegroundColor Green
