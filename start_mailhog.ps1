# Start MailHog Script
# This script starts MailHog email testing server

$separator = "=" * 70
Write-Host $separator -ForegroundColor Cyan
Write-Host "Starting MailHog Email Server..." -ForegroundColor Cyan
Write-Host $separator -ForegroundColor Cyan
Write-Host ""

# Check if MailHog is already running
$mailhogCheck = Get-Process -Name "MailHog" -ErrorAction SilentlyContinue
if ($mailhogCheck) {
    Write-Host "   [OK] MailHog is already running (PID: $($mailhogCheck.Id))" -ForegroundColor Green
    Write-Host ""
    Write-Host "   Web UI:   http://localhost:8025" -ForegroundColor Cyan
    Write-Host "   SMTP:     localhost:1025" -ForegroundColor Cyan
    Write-Host ""
} else {
    Write-Host "   -> Starting MailHog..." -ForegroundColor Yellow
    
    # Try to find MailHog in common locations
    $mailhogPath = $null
    
    # Check if MailHog is in PATH
    if (Get-Command MailHog -ErrorAction SilentlyContinue) {
        $mailhogPath = "MailHog"
    }
    # Check in tools folder (project directory)
    elseif (Test-Path "$PWD\tools\mailhog.exe") {
        $mailhogPath = "$PWD\tools\mailhog.exe"
    }
    # Check in common installation locations
    elseif (Test-Path "C:\tools\MailHog.exe") {
        $mailhogPath = "C:\tools\MailHog.exe"
    }
    elseif (Test-Path "$env:USERPROFILE\Downloads\MailHog_windows_amd64.exe") {
        $mailhogPath = "$env:USERPROFILE\Downloads\MailHog_windows_amd64.exe"
    }
    
    if ($mailhogPath) {
        Write-Host "   -> Found MailHog at: $mailhogPath" -ForegroundColor Gray
        Write-Host "   -> Starting in new window..." -ForegroundColor Cyan
        
        Start-Process powershell -ArgumentList "-NoExit", "-Command", "Write-Host 'MailHog Email Server' -ForegroundColor Green; Write-Host ''; Write-Host 'Web UI: http://localhost:8025' -ForegroundColor Cyan; Write-Host 'SMTP: localhost:1025' -ForegroundColor Cyan; Write-Host ''; Write-Host 'Press Ctrl+C to stop' -ForegroundColor Yellow; Write-Host ''; & '$mailhogPath'"
        
        Start-Sleep -Seconds 2
        
        Write-Host "   [OK] MailHog started successfully!" -ForegroundColor Green
        Write-Host ""
        Write-Host "   Web UI:   http://localhost:8025" -ForegroundColor Cyan
        Write-Host "   SMTP:     localhost:1025" -ForegroundColor Cyan
        Write-Host ""
        Write-Host "   -> Open http://localhost:8025 in your browser to view emails" -ForegroundColor Yellow
    } else {
        Write-Host "   [WARNING] MailHog not found!" -ForegroundColor Red
        Write-Host ""
        Write-Host "   Please download MailHog from:" -ForegroundColor Yellow
        Write-Host "   https://github.com/mailhog/MailHog/releases" -ForegroundColor Cyan
        Write-Host ""
        Write-Host "   Or place MailHog.exe in one of these locations:" -ForegroundColor Yellow
        Write-Host "   - $PWD\tools\mailhog.exe" -ForegroundColor White
        Write-Host "   - C:\tools\MailHog.exe" -ForegroundColor White
        Write-Host "   - Add to PATH" -ForegroundColor White
        Write-Host ""
    }
}

Write-Host $separator -ForegroundColor Cyan
Write-Host ""

