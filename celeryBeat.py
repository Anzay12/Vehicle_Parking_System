# Celery Beat Scheduler Configuration
# This file is used to run Celery Beat for scheduled tasks

# Import the Flask application instance
from app import application
# Import the Celery instance (already initialized in app.py)
from app import celery_instance as celery_app

# Ensure Flask app context is available
with application.app_context():
    pass

if __name__ == '__main__':
    """
    To run Celery Beat scheduler, use one of these commands:
    
    1. Run Beat only:
       celery -A celeryBeat beat --loglevel=info
    
    2. Run Worker + Beat together:
       celery -A celeryBeat worker --beat --loglevel=info
    
    3. Run in background (Windows):
       celery -A celeryBeat beat --loglevel=info --detach
    
    Note: Make sure Redis is running before starting Celery Beat
    """
    print("=" * 60)
    print("Celery Beat Scheduler Configuration")
    print("=" * 60)
    print("\nTo start Celery Beat, run one of these commands:")
    print("\n1. Beat only:")
    print("   celery -A celeryBeat beat --loglevel=info")
    print("\n2. Worker + Beat together:")
    print("   celery -A celeryBeat worker --beat --loglevel=info")
    print("\n3. Check scheduled tasks:")
    print("   celery -A celeryBeat inspect scheduled")
    print("\n" + "=" * 60)
    print("\nNote: Make sure Redis is running!")
    print("Check Redis: redis-cli ping")
    print("=" * 60)


