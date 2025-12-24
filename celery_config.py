from celery.schedules import crontab
import sys

# Celery Broker and Backend Configuration
broker_url = "redis://localhost:6379/0"
result_backend = "redis://localhost:6379/1"
timezone = "Asia/Kolkata"
enable_utc = True

# Windows compatibility - use solo pool instead of prefork
if sys.platform == 'win32':
    worker_pool = 'solo'
    worker_concurrency = 1
else:
    worker_pool = 'prefork'
    worker_concurrency = 4

# Celery Beat Task Schedule
beat_schedule = {
    # Daily alert - every minute for development testing (change to hour=18, minute=0 for production)
    'daily-alert': {
        'task': 'dispatch_daily_notification',
        'schedule': crontab(minute='*/1'),  # Every minute for development testing
        # Production: crontab(hour=18, minute=0)  # Daily at 6 PM
    },
    
    # Monthly user reports - every minute (task checks admin settings for day and time)
    'monthly-user-report': {
        'task': 'dispatch_monthly_user_report',
        'schedule': crontab(minute='*/1'),  # Every minute - task checks if it's the configured day and time
    },
    
    # Monthly overview - First day of each month at 9:00 AM (sends to admins and triggers user reports)
    'monthly-overview': {
        'task': 'dispatch_monthly_summary',
        'schedule': crontab(hour=9, minute=0, day_of_month=1),
    },
}


# Option: Every 30 seconds
#'schedule': 30.0,
