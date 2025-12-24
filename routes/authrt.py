from flask import request, jsonify
from database.models import User, Role
from extension import db
from flask_security import auth_required, current_user, login_user, logout_user
from flask_security.utils import verify_password, hash_password
from flask_security.core import _security
import uuid

#  common routes for admin as well as for user like home page, login ect....

def register_auth_routes(app):
    @app.route('/auth/register', methods=['POST'])
    def register():
        data = request.json
        
        # Validate required fieldsss
        required_fields = ['email', 'password', 'full_name', 'mobile_number', 'address', 'pincode']
        if not all(k in data for k in required_fields):
            return jsonify({'message': 'Missing required fields'}), 400

        # Checking if user already existsssss
        user_datastore = _security.datastore
        if user_datastore.find_user(email=data['email']):
            return jsonify({'message': 'Email already registered'}), 400
        
        if User.query.filter_by(mobile_number=data['mobile_number']).first():
            return jsonify({'message': 'Mobile number already registered'}), 400

        # Create new user with Flask-Security
        user_role = user_datastore.find_role('user')
        if not user_role:
            user_role = user_datastore.create_role(name='user', description='Regular User')
            db.session.commit()
        
        user = user_datastore.create_user(
            email=data['email'],
            password=hash_password(data['password']),  # Flask-Security hashing
            fs_uniquifier=str(uuid.uuid4()),
            full_name=data['full_name'],
            mobile_number=data['mobile_number'],
            address=data['address'],
            pincode=data['pincode'],
            active=True,
            roles=[user_role]
        )
        db.session.commit()

        return jsonify({'message': 'User registered successfully'}), 201

    @app.route('/auth/login', methods=['POST'])
    def login():
        data = request.json
        
        if not all(k in data for k in ['email', 'password']):
            return jsonify({'message': 'Missing required fields'}), 400

        user_datastore = _security.datastore
        user = user_datastore.find_user(email=data['email'])
        
        # Debug logging
        print(f"Login attempt for email: {data.get('email')}")
        print(f"User found: {user is not None}")
        
        if not user:
            print(f"User not found for email: {data.get('email')}")
            return jsonify({'message': 'Invalid credentials'}), 401
        
        # Verify password using Flask-Security's recommended method
        try:
            # Use user's verify_and_update_password method (recommended by Flask-Security)
            password_valid = user.verify_and_update_password(data['password'])
            # Commit if password was updated (hashing algorithm changed)
            if password_valid:
                db.session.commit()
        except Exception as e:
            print(f"Error in password verification: {e}")
            import traceback
            traceback.print_exc()
            password_valid = False
        
        print(f"Password valid: {password_valid}")
        print(f"User active: {user.active}")
        print(f"User roles: {[r.name for r in user.roles]}")
        
        if password_valid:
            if not user.active:
                return jsonify({'message': 'Account is not active'}), 403
                
            # Create session using Flask-Security (NO TOKEN GENERATION)
            login_user(user, remember=True)
            
            return jsonify({
                'message': 'Logged in successfully',
                'user': {
                    'id': user.id,
                    'email': user.email,
                    'full_name': user.full_name,
                    'role': user.roles[0].name if user.roles else 'user',
                    'is_admin': user.has_role('admin')
                }
            })

        print(f"Password verification failed for user: {user.email}")
        return jsonify({'message': 'Invalid credentials'}), 401

    @app.route('/auth/logout', methods=['POST'])
    @auth_required()
    def logout():
        logout_user()
        return jsonify({'message': 'Logged out successfully'})

    @app.route('/auth/check', methods=['GET'])
    @auth_required()
    def check_auth():
        return jsonify({
            'user': {
                'id': current_user.id,
                'email': current_user.email,
                'full_name': current_user.full_name,
                'role': current_user.roles[0].name if current_user.roles else 'user',
                'is_admin': current_user.has_role('admin')
            }
        })

    @app.route('/auth/session-status', methods=['GET'])
    def session_status():
        """Check if user has an active Flask-Security session"""
        try:
            if current_user.is_authenticated:
                return jsonify({
                    'authenticated': True,
                    'user': {
                        'id': current_user.id,
                        'email': current_user.email,
                        'full_name': current_user.full_name,
                        'role': current_user.roles[0].name if current_user.roles else 'user',
                        'is_admin': current_user.has_role('admin')
                    }
                })
            else:
                # Return 200 with authenticated: false instead of 401 to avoid console errors
                return jsonify({
                    'authenticated': False,
                    'message': 'No active session'
                })
        except Exception as e:
            return jsonify({
                'authenticated': False,
                'message': 'Session check failed'
            }), 500
