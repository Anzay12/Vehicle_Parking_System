from extension import db
from flask_security import UserMixin, RoleMixin
from datetime import datetime

# Association table for many-to-many relationship between User and Role
roles_users = db.Table(
    'roles_users',
    db.Column('user_id', db.Integer(), db.ForeignKey('user.id')),
    db.Column('role_id', db.Integer(), db.ForeignKey('role.id'))
)

class Role(db.Model, RoleMixin):
    """Role model for Flask-Security"""
    __tablename__ = 'role'
    
    id = db.Column(db.Integer(), primary_key=True)
    name = db.Column(db.String(80), unique=True, nullable=False)
    description = db.Column(db.String(255))
    
    def __repr__(self):
        return f'<Role {self.name}>'

class User(db.Model, UserMixin):
    """User model extending Flask-Security UserMixin"""
    __tablename__ = 'user'
    
    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(255), unique=True, nullable=False, index=True)
    password = db.Column(db.String(255), nullable=False)
    active = db.Column(db.Boolean(), default=True)
    fs_uniquifier = db.Column(db.String(255), unique=True, nullable=False)
    
    # Additional user fields
    full_name = db.Column(db.String(255), nullable=False)
    mobile_number = db.Column(db.String(20), unique=True, nullable=False, index=True)
    address = db.Column(db.Text, nullable=False)
    pincode = db.Column(db.String(10), nullable=False)
    
    # Relationships
    roles = db.relationship('Role', secondary=roles_users, backref=db.backref('users', lazy='dynamic'))
    reservations = db.relationship('Reservation', backref='user', lazy='dynamic', cascade='all, delete-orphan')
    
    def __repr__(self):
        return f'<User {self.email}>'

class ParkingLot(db.Model):
    """Parking Lot model"""
    __tablename__ = 'parking_lot'
    
    id = db.Column(db.Integer, primary_key=True)
    prime_location_name = db.Column(db.String(255), nullable=False)
    price = db.Column(db.Float, nullable=False)
    address = db.Column(db.Text, nullable=False)
    pin_code = db.Column(db.String(10), nullable=False)
    number_of_spots = db.Column(db.Integer, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    # Relationships
    spots = db.relationship('ParkingSpot', backref='lot', lazy='dynamic', cascade='all, delete-orphan')
    
    def __repr__(self):
        return f'<ParkingLot {self.prime_location_name}>'

class ParkingSpot(db.Model):
    """Parking Spot model"""
    __tablename__ = 'parking_spot'
    
    id = db.Column(db.Integer, primary_key=True)
    lot_id = db.Column(db.Integer, db.ForeignKey('parking_lot.id', ondelete='SET NULL'), nullable=True)
    spot_number = db.Column(db.String(50), nullable=False)
    status = db.Column(db.String(1), default='A', nullable=False)  # 'A' = Available, 'O' = Occupied
    lot_name = db.Column(db.String(255), nullable=True)  # Store lot name for history when lot is deleted
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    # Relationships
    reservations = db.relationship('Reservation', backref='spot', lazy='dynamic', cascade='all, delete-orphan')
    
    def __repr__(self):
        return f'<ParkingSpot {self.spot_number} - {self.status}>'

class Reservation(db.Model):
    """Reservation model for parking bookings"""
    __tablename__ = 'reservation'
    
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id', ondelete='CASCADE'), nullable=False)
    spot_id = db.Column(db.Integer, db.ForeignKey('parking_spot.id', ondelete='SET NULL'), nullable=True)
    vehicle_number = db.Column(db.String(50), nullable=False)
    parking_timestamp = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
    leaving_timestamp = db.Column(db.DateTime, nullable=True)
    parking_cost = db.Column(db.Float, nullable=True)
    remarks = db.Column(db.Text, nullable=True)  # Additional remarks/notes
    
    # Store lot and spot info for history (useful when lot/spot is deleted)
    lot_name = db.Column(db.String(255), nullable=True)
    spot_number = db.Column(db.String(50), nullable=True)
    
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    def __repr__(self):
        return f'<Reservation {self.id} - User {self.user_id}>'

class UserPreferences(db.Model):
    """User preferences for notifications and reminders"""
    __tablename__ = 'user_preferences'
    
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id', ondelete='CASCADE'), unique=True, nullable=False)
    
    # Reminder preferences
    daily_reminder_enabled = db.Column(db.Boolean, default=True)
    daily_reminder_time = db.Column(db.String(5), default='18:00')  # Format: HH:MM (24-hour)
    
    # Notification channels (comma-separated: email,sms,gchat)
    notification_channels = db.Column(db.String(50), default='email')  # email, sms, gchat
    
    # Google Chat Webhook URL (if gchat is enabled)
    gchat_webhook_url = db.Column(db.String(500), nullable=True)
    
    # Last visit tracking
    last_parking_visit = db.Column(db.DateTime, nullable=True)
    
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relationship
    user = db.relationship('User', backref=db.backref('preferences', uselist=False))
    
    def __repr__(self):
        return f'<UserPreferences {self.user_id}>'

class AdminSettings(db.Model):
    """Admin settings for notification scheduling"""
    __tablename__ = 'admin_settings'
    
    id = db.Column(db.Integer, primary_key=True)
    # Daily reminder settings
    daily_reminder_enabled = db.Column(db.Boolean, default=True, nullable=False)
    daily_reminder_time = db.Column(db.String(5), default='18:00', nullable=False)  # HH:MM format
    
    # Monthly report settings
    monthly_report_enabled = db.Column(db.Boolean, default=True, nullable=False)
    monthly_report_day = db.Column(db.Integer, default=1, nullable=False)  # Day of month (1-30)
    monthly_report_time = db.Column(db.String(5), default='09:00', nullable=False)  # HH:MM format
    
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    def __repr__(self):
        return f'<AdminSettings id={self.id}>'

