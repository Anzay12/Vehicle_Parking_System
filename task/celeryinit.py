from celery import Celery, Task
import sys

# Define FlaskTask outside function for Windows compatibility
class FlaskTask(Task):
    """Custom Task class that runs within Flask application context"""
    _app = None
    
    def __call__(self, *args, **kwargs):
        # This will be set when celery_init_app is called
        if FlaskTask._app is not None:
            with FlaskTask._app.app_context():
                return self.run(*args, **kwargs)
        return self.run(*args, **kwargs)

def celery_init_app(app):
    celery_app = Celery(app.name, task_cls=FlaskTask)
    
    # Explicitly set broker and backend to Redis
    celery_app.conf.broker_url = "redis://localhost:6379/0"
    celery_app.conf.result_backend = "redis://localhost:6379/1"
    celery_app.conf.timezone = "Asia/Kolkata"
    celery_app.conf.enable_utc = True
    
    # Load additional config from celery_config
    celery_app.config_from_object('celery_config')
    
    # Store app reference in FlaskTask for context
    FlaskTask._app = app
    
    # Windows compatibility - set pool to solo
    if sys.platform == 'win32':
        celery_app.conf.worker_pool = 'solo'
        celery_app.conf.worker_concurrency = 1
    
    celery_app.set_default()
    app.extensions["celery"] = celery_app
    return celery_app

