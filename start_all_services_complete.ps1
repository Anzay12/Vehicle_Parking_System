# Complete Service Startup Script with MailHog
# This script starts all required services for the SmartPark project

Write-Host "=" * 70 -ForegroundColor Cyan
Write-Host "SmartPark - Complete Service Startup (All Services)" -ForegroundColor Cyan
Write-Host "=" * 70 -ForegroundColor Cyan
Write-Host ""

# Get current directory
$projectDir = $PWD.Path
Write-Host "Project Directory: $projectDir" -ForegroundColor Gray
Write-Host ""

# ============================================
# 1. START REDIS
# ============================================
Write-Host "[1/5] Starting Redis Server..." -ForegroundColor Yellow
try {
    $redisCheck = redis-cli ping 2>&1
    if ($redisCheck -eq "PONG") {
        Write-Host "   ✓ Redis is already running" -ForegroundColor Green
    } else {
        Write-Host "   → Starting Redis in new window..." -ForegroundColor Cyan
        Start-Process powershell -ArgumentList "-NoExit", "-Command", "Write-Host 'Redis Server' -ForegroundColor Green; Write-Host 'Press Ctrl+C to stop' -ForegroundColor Yellow; redis-server"
        Start-Sleep -Seconds 2
        Write-Host "   ✓ Redis started" -ForegroundColor Green
    }
} catch {
    Write-Host "   ⚠ Redis not found in PATH" -ForegroundColor Yellow
    Write-Host "   Please install Redis or start it manually" -ForegroundColor Yellow
    Write-Host "   Download: https://redis.io/download" -ForegroundColor Cyan
}

Write-Host ""

# ============================================
# 2. START MAILHOG
# ============================================
Write-Host "[2/5] Starting MailHog..." -ForegroundColor Yellow
try {
    $mailhogCheck = Get-Process -Name "MailHog" -ErrorAction SilentlyContinue
    if ($mailhogCheck) {
        Write-Host "   ✓ MailHog is already running (PID: $($mailhogCheck.Id))" -ForegroundColor Green
    } else {
        Write-Host "   → Starting MailHog in new window..." -ForegroundColor Cyan
        # Try to find MailHog in common locations
        $mailhogPath = $null
        if (Get-Command MailHog -ErrorAction SilentlyContinue) {
            $mailhogPath = "MailHog"
        } elseif (Test-Path "C:\tools\MailHog.exe") {
            $mailhogPath = "C:\tools\MailHog.exe"
        } elseif (Test-Path "$env:USERPROFILE\Downloads\MailHog_windows_amd64.exe") {
            $mailhogPath = "$env:USERPROFILE\Downloads\MailHog_windows_amd64.exe"
        }
        
        if ($mailhogPath) {
            Start-Process powershell -ArgumentList "-NoExit", "-Command", "Write-Host 'MailHog Email Server' -ForegroundColor Green; Write-Host 'Web UI: http://localhost:8025' -ForegroundColor Cyan; Write-Host 'SMTP: localhost:1025' -ForegroundColor Cyan; Write-Host 'Press Ctrl+C to stop' -ForegroundColor Yellow; & '$mailhogPath'"
            Start-Sleep -Seconds 2
            Write-Host "   ✓ MailHog started" -ForegroundColor Green
            Write-Host "   → Web UI: http://localhost:8025" -ForegroundColor Cyan
        } else {
            Write-Host "   ⚠ MailHog not found" -ForegroundColor Yellow
            Write-Host "   Please download from: https://github.com/mailhog/MailHog/releases" -ForegroundColor Cyan
            Write-Host "   Or start manually: MailHog.exe" -ForegroundColor Cyan
        }
    }
} catch {
    Write-Host "   ⚠ Could not start MailHog: $_" -ForegroundColor Yellow
}

Write-Host ""

# ============================================
# 3. START CELERY WORKER
# ============================================
Write-Host "[3/5] Starting Celery Worker..." -ForegroundColor Yellow
$celeryWorker = Get-Process -Name "celery" -ErrorAction SilentlyContinue | Where-Object {
    $_.CommandLine -like "*worker*" -or $_.MainWindowTitle -like "*worker*"
}
if ($celeryWorker) {
    Write-Host "   ✓ Celery Worker is already running (PID: $($celeryWorker.Id))" -ForegroundColor Green
} else {
    Write-Host "   → Starting Celery Worker in new window..." -ForegroundColor Cyan
    Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$projectDir'; Write-Host 'Celery Worker' -ForegroundColor Green; Write-Host 'Press Ctrl+C to stop' -ForegroundColor Yellow; .\venv\Scripts\Activate.ps1; celery -A celeryBeat worker --loglevel=info --pool=solo"
    Start-Sleep -Seconds 3
    Write-Host "   ✓ Celery Worker started" -ForegroundColor Green
}

Write-Host ""

# ============================================
# 4. START CELERY BEAT
# ============================================
Write-Host "[4/5] Starting Celery Beat..." -ForegroundColor Yellow
$celeryBeat = Get-Process -Name "celery" -ErrorAction SilentlyContinue | Where-Object {
    $_.CommandLine -like "*beat*" -or $_.MainWindowTitle -like "*beat*"
}
if ($celeryBeat) {
    Write-Host "   ✓ Celery Beat is already running (PID: $($celeryBeat.Id))" -ForegroundColor Green
} else {
    Write-Host "   → Starting Celery Beat in new window..." -ForegroundColor Cyan
    Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$projectDir'; Write-Host 'Celery Beat Scheduler' -ForegroundColor Green; Write-Host 'Press Ctrl+C to stop' -ForegroundColor Yellow; .\venv\Scripts\Activate.ps1; celery -A celeryBeat beat --loglevel=info"
    Start-Sleep -Seconds 2
    Write-Host "   ✓ Celery Beat started" -ForegroundColor Green
}

Write-Host ""

# ============================================
# 5. START FLASK APPLICATION
# ============================================
Write-Host "[5/5] Starting Flask Application..." -ForegroundColor Yellow
$flaskApp = Get-Process -Name "python" -ErrorAction SilentlyContinue | Where-Object {
    $_.CommandLine -like "*app.py*" -or $_.MainWindowTitle -like "*app.py*"
}
if ($flaskApp) {
    Write-Host "   ✓ Flask App is already running (PID: $($flaskApp.Id))" -ForegroundColor Green
} else {
    Write-Host "   → Starting Flask App in new window..." -ForegroundColor Cyan
    Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$projectDir'; Write-Host 'Flask Application' -ForegroundColor Green; Write-Host 'Server: http://127.0.0.1:5000' -ForegroundColor Cyan; Write-Host 'Press Ctrl+C to stop' -ForegroundColor Yellow; .\venv\Scripts\Activate.ps1; python app.py"
    Start-Sleep -Seconds 2
    Write-Host "   ✓ Flask App started" -ForegroundColor Green
}

Write-Host ""
Write-Host "=" * 70 -ForegroundColor Cyan
Write-Host "✅ All Services Started!" -ForegroundColor Green
Write-Host "=" * 70 -ForegroundColor Cyan
Write-Host ""
Write-Host "Service URLs:" -ForegroundColor Yellow
Write-Host "  • Flask App:    http://127.0.0.1:5000" -ForegroundColor White
Write-Host "  • Redis:        localhost:6379" -ForegroundColor White
Write-Host "  • MailHog UI:   http://localhost:8025" -ForegroundColor White
Write-Host "  • MailHog SMTP: localhost:1025" -ForegroundColor White
Write-Host ""
Write-Host "To stop all services:" -ForegroundColor Yellow
Write-Host "  • Press Ctrl+C in each window, or" -ForegroundColor White
Write-Host "  • Run: .\stop_all_services.ps1" -ForegroundColor White
Write-Host ""
Write-Host "=" * 70 -ForegroundColor Cyan

