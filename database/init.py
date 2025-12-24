from extension import db
from flask_security import UserMixin, RoleMixin

# model import krr rhe hai
from .models import User, ParkingLot, ParkingSpot, Reservation, UserPreferences, AdminSettings

__all__ = ['User', 'Role', 'ParkingLot', 'ParkingSpot', 'Reservation', 'UserPreferences', 'AdminSettings'] 