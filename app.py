from flask import Flask, render_template, send_from_directory, send_file, jsonify
from flask_cors import CORS
from flask_security import Security, SQLAlchemyUserDatastore, auth_required, roles_required
from extension import db, mail, security
from database.models import ParkingSpot, Reservation, User, Role
from config import ApplicationConfig as Config
import os
import uuid
from datetime import timedelta
from task.celeryinit import celery_init_app
from cache import cache

def build_app():
    # Set template folder to 'mainn' directory
    application = Flask(__name__, template_folder='mainn', static_folder='static')
    
    # Import settings from configuration file
    application.config.from_object(Config)
    
    # Configure CORS for session management
    CORS(application, 
         resources={
             r"/static/*": {"origins": "*"},
             r"/api/*": {"origins": ["http://localhost:5000", "http://127.0.0.1:5000"]},
         },
         supports_credentials=True,
         allow_headers=['Content-Type', 'Authorization'],
         methods=['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS']
    )
    
    # Set up extensions
    db.init_app(application)
    mail.init_app(application)
    application.config.from_object(Config)
    
    # Initialize cache with error handling
    try:
        cache.init_app(application)
        print("✓ Cache (Redis) initialized successfully")
    except Exception as e:
        print(f"⚠ Warning: Cache initialization failed: {e}")
        print("   Continuing without cache...")
    
    # Configure Flask-Security
    user_store = SQLAlchemyUserDatastore(db, User, Role)
    security.init_app(application, user_store)
    
    # Serve template JS files from template folder (must be before catch-all route)
    @application.route('/template/<path:filename>')
    def deliver_template(filename):
        return send_from_directory('template', filename)
    
    @application.route('/static/<path:filename>')
    def deliver_static(filename):
        return send_from_directory(application.static_folder, filename)
    
    # Add API endpoints
    add_api_endpoints(application)

    # Manages Vue.js routing for the Single Page Application (must be last)
    @application.route('/', defaults={'path': ''})
    @application.route('/<path:path>')
    def handle_all(path):
        if path.startswith('api/') or path.startswith('static/') or path.startswith('template/') or path.startswith('debug/'):
            return {"error": "Not found"}, 404
        return render_template('index.html')
    
    return application


def add_api_endpoints(application):
    from flask import Blueprint
    api_blueprint = Blueprint('api', __name__, url_prefix='/api')
    
    try:
        from routes.authrt import register_auth_routes
        from routes.adminrt import register_admin_routes
        from routes.userrt import register_user_routes
        from routes.celeryrt import celery_bp
        
        register_auth_routes(api_blueprint)
        register_admin_routes(api_blueprint)
        register_user_routes(api_blueprint)
        
        application.register_blueprint(celery_bp)
        
        application.register_blueprint(api_blueprint)
        print("✓ API endpoints added successfully")
        
    except ImportError as e:
        print(f"⚠ Warning: Unable to import route modules: {e}")


def setup_default_admin():
    """Set up default administrator account if absent"""
    from flask_security.utils import hash_password
    from flask import current_app
    
    user_store = current_app.extensions['security'].datastore
    
    # Define roles
    admin_privilege = user_store.find_or_create_role(name='admin', description='Administrator')
    client_privilege = user_store.find_or_create_role(name='user', description='Regular User')
    
    # Define admin account
    admin_identifier = 'admin@123'
    if not user_store.find_user(email=admin_identifier):
        admin_account = user_store.create_user(
            email=admin_identifier,
            password=hash_password('admin123'),
            fs_uniquifier=str(uuid.uuid4()),
            full_name='System Administrator',
            mobile_number='9999999999',
            address='Admin Office, SmartPark HQ',
            pincode='000000',
            active=True,
            roles=[admin_privilege]
        )
        db.session.commit()
        print("✓ Default admin account created")
        print(f"   Email: {admin_identifier}")
        print(f"   Password: admin123")
    else:
        print("✓ Admin account already present")


def setup_database():
    """Set up database with Flask-Security"""
    db_file = 'parking.db'
    
    if not os.path.exists(db_file):
        print("Database missing. Generating new database...")
        db.create_all()
        print("✓ Database generated successfully")
        setup_default_admin()
    else:
        print("Database located. Confirming tables...")
        db.create_all()
        print("✓ Database tables confirmed")
        setup_default_admin()


application = build_app()

# Initialize Celery with error handling
try:
    celery_instance = celery_init_app(application)
    print("✓ Celery initialized successfully")
except Exception as e:
    print(f"⚠ Warning: Celery initialization failed: {e}")
    print("   Continuing without Celery...")
    celery_instance = None



if __name__ == '__main__':
    print("=" * 60)
    print("Starting Flask Application...")
    print("=" * 60)
    
    try:
        with application.app_context():
            setup_database()
        
        print("\n" + "=" * 60)
        print("✓ Database setup complete")
        print("=" * 60)
        print("\nStarting Flask development server...")
        print("Server will be available at: http://127.0.0.1:5000")
        print("Press Ctrl+C to stop the server")
        print("=" * 60 + "\n")
        
        application.run(debug=True, host='127.0.0.1', port=5000)
    except Exception as e:
        print(f"\n❌ Error starting application: {e}")
        import traceback
        traceback.print_exc()
        raise
