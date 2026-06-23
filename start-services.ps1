# start-services.ps1
# Starts PostgreSQL and Redis natively in the background

$ToolsDir = "C:\Users\Harikrishnan V\.gemini\antigravity-ide\tools"
$PostgresData = "$ToolsDir\postgres_data"

Write-Host "Starting Redis..." -ForegroundColor Cyan
Start-Process -FilePath "$ToolsDir\redis\redis-server.exe" -WindowStyle Hidden

Write-Host "Starting PostgreSQL..." -ForegroundColor Cyan
Start-Process -FilePath "$ToolsDir\pgsql\bin\postgres.exe" -ArgumentList "-D `"$PostgresData`"" -WindowStyle Hidden

Write-Host "Services started successfully!" -ForegroundColor Green
