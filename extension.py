# Import necessary Flask extensions
from flask_sqlalchemy import SQLAlchemy  # For database interactions using SQLAlchemy ORM
from flask_mail import Mail              # For sending emails from the Flask app
from flask_security import Security      # For handling authentication, roles, and security features

# Initialize SQLAlchemy object to handle database operations
db = SQLAlchemy()

mail = Mail()

security = Security()


# ---------------------------------------------------
# Notes:
# 1. Ensure you configure your Flask app before using these extensions.
# 2. db.create_all() can be used to create database tables if not existing.
# 3. Mail requires proper SMTP configuration to work correctly.
# 4. Flask-Security needs User and Role models to function fully.
# ---------------------------------------------------

