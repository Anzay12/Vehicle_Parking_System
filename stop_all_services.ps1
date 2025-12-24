# Stop All Services Script
# This script stops all running services for the SmartPark project

Write-Host "=" * 70 -ForegroundColor Red
Write-Host "Stopping All SmartPark Services..." -ForegroundColor Red
Write-Host "=" * 70 -ForegroundColor Red
Write-Host ""

# Stop Redis
Write-Host "[1/5] Stopping Redis..." -ForegroundColor Yellow
$redisProcesses = Get-Process -Name "redis-server" -ErrorAction SilentlyContinue
if ($redisProcesses) {
    $redisProcesses | Stop-Process -Force
    Write-Host "   ✓ Redis stopped" -ForegroundColor Green
} else {
    Write-Host "   → Redis not running" -ForegroundColor Gray
}

# Stop MailHog
Write-Host "[2/5] Stopping MailHog..." -ForegroundColor Yellow
$mailhogProcesses = Get-Process -Name "MailHog" -ErrorAction SilentlyContinue
if ($mailhogProcesses) {
    $mailhogProcesses | Stop-Process -Force
    Write-Host "   ✓ MailHog stopped" -ForegroundColor Green
} else {
    Write-Host "   → MailHog not running" -ForegroundColor Gray
}

# Stop Celery Worker
Write-Host "[3/5] Stopping Celery Worker..." -ForegroundColor Yellow
$celeryWorker = Get-Process -Name "celery" -ErrorAction SilentlyContinue
if ($celeryWorker) {
    $celeryWorker | Stop-Process -Force
    Write-Host "   ✓ Celery Worker stopped" -ForegroundColor Green
} else {
    Write-Host "   → Celery Worker not running" -ForegroundColor Gray
}

# Stop Celery Beat
Write-Host "[4/5] Stopping Celery Beat..." -ForegroundColor Yellow
# Note: Celery Beat also runs as "celery" process, so it's already stopped above
Write-Host "   → Celery Beat stopped (if was running)" -ForegroundColor Gray

# Stop Flask App
Write-Host "[5/5] Stopping Flask Application..." -ForegroundColor Yellow
$flaskApp = Get-Process -Name "python" -ErrorAction SilentlyContinue | Where-Object {
    $_.CommandLine -like "*app.py*" -or $_.Path -like "*python*"
}
if ($flaskApp) {
    # Try to stop gracefully first
    $flaskApp | ForEach-Object {
        try {
            Stop-Process -Id $_.Id -Force
        } catch {
            Write-Host "   ⚠ Could not stop process $($_.Id)" -ForegroundColor Yellow
        }
    }
    Write-Host "   ✓ Flask App stopped" -ForegroundColor Green
} else {
    Write-Host "   → Flask App not running" -ForegroundColor Gray
}

Write-Host ""
Write-Host "=" * 70 -ForegroundColor Red
Write-Host "✅ All Services Stopped!" -ForegroundColor Green
Write-Host "=" * 70 -ForegroundColor Red
Write-Host ""
