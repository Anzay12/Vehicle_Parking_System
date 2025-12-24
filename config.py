import os
from datetime import timedelta


class ApplicationConfig:
    # Core Flask Settings
    SECRET_KEY = os.environ.get('SECRET_KEY', 'default-secret-key-update-for-live-environment')
    SQLALCHEMY_DATABASE_URI = 'sqlite:///parking.db'
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    
    # Flask-Security Settings
    SECURITY_PASSWORD_SALT = os.environ.get('SECURITY_PASSWORD_SALT', 'development-salt-for-testing')
    SECURITY_PASSWORD_HASH = 'bcrypt'  # Used for authentication, stored in session
    
    SECURITY_CONFIRMABLE = False        # Disable email confirmation
    SECURITY_RECOVERABLE = False        # Disable password recovery
    SECURITY_SEND_REGISTER_EMAIL = False # Disable registration emails

    SECURITY_LOGIN_WITHOUT_CONFIRMATION = True
    SECURITY_CHANGEABLE = True
    SECURITY_RECOVERABLE = False
    
    # Session-based auth (no tokens)
    SECURITY_TOKEN_AUTHENTICATION_HEADER = None
    SECURITY_TOKEN_AUTHENTICATION_KEY = None
    
    # Session settings
    PERMANENT_SESSION_LIFETIME = timedelta(hours=2)  # Session timeout after 2 hours
    SESSION_COOKIE_SECURE = False                    # Cookies for sessions
    SESSION_COOKIE_HTTPONLY = True                   # Secure session cookies
    SESSION_COOKIE_SAMESITE = 'Lax'                 # CSRF protection for sessions

    # Email Settings for MailHog
    MAIL_SERVER = 'localhost'
    MAIL_PORT = 1025
    MAIL_USE_TLS = False
    MAIL_USE_SSL = False
    MAIL_USERNAME = ''
    MAIL_PASSWORD = ''
    MAIL_DEFAULT_SENDER = 'admin@smartpark.com'


    # Redis Cache Settings
    CACHE_TYPE = 'RedisCache'
    CACHE_REDIS_HOST = 'localhost'
    CACHE_REDIS_PORT = 6379
    CACHE_REDIS_DB = 0
    CACHE_DEFAULT_TIMEOUT = 300  # in seconds

