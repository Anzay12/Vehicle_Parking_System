from celery import shared_task
from database.models import User, Reservation, ParkingLot, ParkingSpot, UserPreferences
from extension import db, mail
from flask_mail import Message
from flask import current_app
import datetime
import csv
import os
import requests
from sqlalchemy import func, extract
from datetime import timedelta

# Import FlaskTask to ensure app context
try:
    from task.celeryinit import FlaskTask
except ImportError:
    FlaskTask = None

@shared_task(ignore_results=False, name="generate_csv_export")
def generate_csv_export():
    """Create CSV export for all parking bookings (Administrator)"""
    # Ensure Flask app context is available
    from task.celeryinit import FlaskTask
    app = FlaskTask._app if FlaskTask and hasattr(FlaskTask, '_app') else None
    
    if app:
        with app.app_context():
            return _generate_csv_export_impl()
    else:
        # Try without explicit context (might work if already in context)
        try:
            return _generate_csv_export_impl()
        except Exception as e:
            raise Exception(f"Flask app context not available. Please restart Celery worker. Error: {str(e)}")

def _generate_csv_export_impl():
    """Implementation of CSV export"""
    try:
        # Retrieve all bookings with associated information
        bookings = db.session.query(Reservation)\
            .join(User, Reservation.user_id == User.id)\
            .outerjoin(ParkingSpot, Reservation.spot_id == ParkingSpot.id)\
            .outerjoin(ParkingLot, ParkingSpot.lot_id == ParkingLot.id)\
            .all()
        
        # Create unique file identifier
        time_stamp = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
        file_name = f"complete_parking_logs_{time_stamp}.csv"
        
        # Verify static folder presence
        os.makedirs('static', exist_ok=True)
        
        with open(f'static/{file_name}', 'w', newline='', encoding='utf-8') as csv_file:
            writer = csv.writer(csv_file, delimiter=',')
            
            # Add column headers (including all required fields)
            writer.writerow([
                'Serial No.', 'Slot ID', 'Spot ID', 'Client Name', 'Client Email', 'Parking Area', 
                'Space Number', 'Vehicle Registration', 'Entry Time', 
                'Exit Time', 'Duration (Hours)', 'Cost (₹)', 'Remarks', 'State'
            ])
            
            serial = 1
            for booking in bookings:
                # Determine duration and state
                if booking.leaving_timestamp:
                    duration = (booking.leaving_timestamp - booking.parking_timestamp).total_seconds() / 3600
                    state = 'Finished'
                    charge = booking.parking_cost or 0
                else:
                    duration = 'Ongoing'
                    state = 'Ongoing'
                    charge = 'Calculating'
                
                # Retrieve area name - manage removed areas
                area_name = booking.lot_name if booking.lot_name else (
                    booking.spot.lot.prime_location_name if booking.spot and booking.spot.lot 
                    else 'Removed Area'
                )
                
                # Retrieve space number - manage removed spaces
                space_number = booking.spot_number if booking.spot_number else (
                    booking.spot.spot_number if booking.spot else 'N/A'
                )
                
                # Convert timestamps to IST
                entry_time = convert_to_ist(booking.parking_timestamp)
                exit_time = convert_to_ist(booking.leaving_timestamp) if booking.leaving_timestamp else 'Currently Parked'
                
                data_row = [
                    serial,
                    booking.spot_id or 'N/A',  # Slot ID
                    booking.spot_id or 'N/A',  # Spot ID
                    booking.user.full_name,
                    booking.user.email,
                    area_name,
                    space_number,
                    getattr(booking, 'vehicle_number', 'N/A'),
                    entry_time,
                    exit_time,
                    f"{duration:.2f}" if isinstance(duration, float) else duration,
                    f"{charge:.2f}" if isinstance(charge, (int, float)) else charge,
                    getattr(booking, 'remarks', '') or 'N/A',  # Remarks field
                    state
                ]
                
                writer.writerow(data_row)
                serial += 1
        
        return file_name
        
    except Exception as e:
        raise Exception(f"CSV generation failed: {str(e)}")

@shared_task(ignore_results=False, name="client_csv_export")
def client_csv_export(client_id):
    """Create CSV export for individual client's parking records"""
    # Ensure Flask app context is available
    from task.celeryinit import FlaskTask
    app = FlaskTask._app if FlaskTask and hasattr(FlaskTask, '_app') else None
    
    if app:
        with app.app_context():
            return _client_csv_export_impl(client_id)
    else:
        try:
            return _client_csv_export_impl(client_id)
        except Exception as e:
            raise Exception(f"Flask app context not available. Please restart Celery worker. Error: {str(e)}")

def _client_csv_export_impl(client_id):
    """Implementation of client CSV export"""
    try:
        # Retrieve client's bookings
        bookings = db.session.query(Reservation)\
            .join(User, Reservation.user_id == User.id)\
            .outerjoin(ParkingSpot, Reservation.spot_id == ParkingSpot.id)\
            .outerjoin(ParkingLot, ParkingSpot.lot_id == ParkingLot.id)\
            .filter(Reservation.user_id == client_id)\
            .order_by(Reservation.parking_timestamp.desc())\
            .all()
        
        if not bookings:
            raise Exception("No parking records available for this client")
        
        client = User.query.get(client_id)
        time_stamp = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
        file_name = f"personal_parking_records_{time_stamp}.csv"
        
        # Verify static folder presence
        os.makedirs('static', exist_ok=True)
        
        with open(f'static/{file_name}', 'w', newline='', encoding='utf-8') as csv_file:
            writer = csv.writer(csv_file, delimiter=',')
            
            # Add header with client details
            writer.writerow([f"Parking Records for: {client.full_name} ({client.email})"])
            writer.writerow([f"Created on: {datetime.datetime.now().strftime('%d/%m/%Y %I:%M:%S %p')}"])
            writer.writerow([])  # Blank line
            
            # Add data headers (including all required fields: slot_id, spot_id, timestamps, cost, remarks)
            writer.writerow([
                'Serial No.', 'Slot ID', 'Spot ID', 'Parking Area', 'Space Number', 
                'Vehicle Registration', 'Entry Time', 'Exit Time', 'Duration (Hours)', 
                'Cost (₹)', 'Remarks', 'State'
            ])
            
            serial = 1
            cumulative_charge = 0
            cumulative_hours = 0
            
            for booking in bookings:
                # Determine duration and state
                if booking.leaving_timestamp:
                    duration = (booking.leaving_timestamp - booking.parking_timestamp).total_seconds() / 3600
                    state = 'Finished'
                    charge = booking.parking_cost or 0
                    cumulative_charge += charge
                    cumulative_hours += duration
                else:
                    duration = 'Ongoing'
                    state = 'Ongoing'
                    charge = 'Calculating'
                
                # Retrieve area name - manage removed areas
                area_name = booking.lot_name if booking.lot_name else (
                    booking.spot.lot.prime_location_name if booking.spot and booking.spot.lot 
                    else 'Removed Area'
                )
                
                # Retrieve space number - manage removed spaces
                space_number = booking.spot_number if booking.spot_number else (
                    booking.spot.spot_number if booking.spot else 'N/A'
                )
                
                # Convert timestamps to IST
                entry_time = convert_to_ist(booking.parking_timestamp)
                exit_time = convert_to_ist(booking.leaving_timestamp) if booking.leaving_timestamp else 'Currently Parked'
                
                data_row = [
                    serial,
                    booking.spot_id or 'N/A',  # Slot ID (spot_id)
                    booking.spot_id or 'N/A',  # Spot ID
                    area_name,
                    space_number,
                    getattr(booking, 'vehicle_number', 'N/A'),
                    entry_time,
                    exit_time,
                    f"{duration:.2f}" if isinstance(duration, float) else duration,
                    f"{charge:.2f}" if isinstance(charge, (int, float)) else charge,
                    getattr(booking, 'remarks', '') or 'N/A',  # Remarks field
                    state
                ]
                
                writer.writerow(data_row)
                serial += 1
            
            # Add summary section
            writer.writerow([])  # Blank line
            writer.writerow(['SUMMARY'])
            writer.writerow([f'Total Reservations: {len(bookings)}'])
            writer.writerow([f'Total Expenditure: ₹{cumulative_charge:.2f}'])
            writer.writerow([f'Total Parking Hours: {cumulative_hours:.2f}'])
        
        return file_name
        
    except Exception as e:
        raise Exception(f"Client CSV generation failed: {str(e)}")

def send_notification_via_channels(user, subject, message_text, message_html, channels=None):
    """Send notification via multiple channels (email, SMS, Google Chat)"""
    if channels is None:
        # Get user preferences
        prefs = UserPreferences.query.filter_by(user_id=user.id).first()
        if prefs:
            channels = prefs.notification_channels.split(',')
        else:
            channels = ['email']  # Default to email
    
    results = []
    
    # Send via Email
    if 'email' in channels:
        try:
            notification = Message(
                subject=subject,
                sender=current_app.config['MAIL_DEFAULT_SENDER'],
                recipients=[user.email]
            )
            notification.body = message_text
            notification.html = message_html
            mail.send(notification)
            results.append('email:success')
        except Exception as e:
            results.append(f'email:error-{str(e)}')
    
    # Send via Google Chat (if webhook URL is configured)
    if 'gchat' in channels:
        try:
            prefs = UserPreferences.query.filter_by(user_id=user.id).first()
            if prefs and prefs.gchat_webhook_url:
                payload = {
                    "text": f"*{subject}*\n\n{message_text}"
                }
                response = requests.post(prefs.gchat_webhook_url, json=payload, timeout=5)
                if response.status_code == 200:
                    results.append('gchat:success')
                else:
                    results.append(f'gchat:error-{response.status_code}')
            else:
                results.append('gchat:no-webhook')
        except Exception as e:
            results.append(f'gchat:error-{str(e)}')
    
    # Send via SMS (placeholder - integrate with SMS service like Twilio)
    if 'sms' in channels:
        try:
            # TODO: Integrate with SMS service (e.g., Twilio, AWS SNS)
            # For now, just log
            results.append('sms:not-implemented')
        except Exception as e:
            results.append(f'sms:error-{str(e)}')
    
    return results

@shared_task(ignore_results=False, name="dispatch_daily_notification")
def dispatch_daily_notification():
    """Dispatch daily notification to users who haven't visited parking lot recently or need reminders"""
    # Ensure Flask app context is available
    from task.celeryinit import FlaskTask
    app = FlaskTask._app if FlaskTask and hasattr(FlaskTask, '_app') else None
    
    if app:
        with app.app_context():
            return _dispatch_daily_notification_impl()
    else:
        # Try without explicit context (might work if already in context)
        try:
            return _dispatch_daily_notification_impl()
        except Exception as e:
            error_msg = f"Flask app context not available. Please restart Celery worker. Error: {str(e)}"
            print(f"❌ ERROR: {error_msg}")
            raise Exception(error_msg)

def _dispatch_daily_notification_impl():
    """Implementation of daily notification dispatch"""
    try:
        from database.models import AdminSettings
        
        # Get admin settings for daily reminder time
        admin_settings = AdminSettings.query.first()
        if not admin_settings:
            error_msg = "AdminSettings not found in database. Please configure admin settings first."
            print(f"❌ ERROR: {error_msg}")
            return error_msg
        
        if not admin_settings.daily_reminder_enabled:
            return "Daily reminders are disabled in admin settings"
        
        admin_reminder_time = admin_settings.daily_reminder_time
        
        current_time = datetime.datetime.now()
        current_hour = current_time.hour
        current_minute = current_time.minute
        current_time_str = f"{current_hour:02d}:{current_minute:02d}"
        
        # Check if it's the admin-configured reminder time (exact match only)
        reminder_hour, reminder_minute = map(int, admin_reminder_time.split(':'))
        time_diff = abs((current_hour * 60 + current_minute) - (reminder_hour * 60 + reminder_minute))
        
        # Calculate time remaining
        reminder_minutes = reminder_hour * 60 + reminder_minute
        current_minutes = current_hour * 60 + current_minute
        
        if current_minutes < reminder_minutes:
            minutes_left = reminder_minutes - current_minutes
            time_status = f" {minutes_left} min left"
        elif current_minutes == reminder_minutes:
            time_status = "TIME NOW!"
        else:
            time_status = f"⏭  {time_diff} min passed"
        
        # Log every execution for debugging (but only send emails when time matches exactly)
        print(f"[DAILY] {current_time_str} | Configured: {admin_reminder_time} | {time_status} | Diff: {time_diff} min")
        
        # Only send emails at exact configured time (no tolerance)
        if time_diff > 0:
            # Return early without sending emails
            return f"Not the configured reminder time. Current: {current_time_str}, Configured: {admin_reminder_time}, Diff: {time_diff} min"
        
        # Time matched! Send emails
        print("=" * 70)
        print(f" TIME MATCHED! Sending daily reminders NOW!")
        print(f"   Current: {current_time_str}, Configured: {admin_reminder_time}, Diff: {time_diff} minutes")
        print("=" * 70)
        
        # Retrieve all active clients
        clients = User.query.filter_by(active=True).all()
        
        notified_count = 0
        skipped_count = 0
        
        for client in clients:
            # Exclude administrator accounts
            if client.has_role('admin'):
                continue
            
            # Get user preferences
            prefs = UserPreferences.query.filter_by(user_id=client.id).first()
            
            # Check if daily reminders are enabled for this user
            if prefs and not prefs.daily_reminder_enabled:
                skipped_count += 1
                continue
            
            # Check if user has active booking
            active_reservation = Reservation.query.filter_by(
                user_id=client.id,
                leaving_timestamp=None
            ).first()
            
            # If user has active booking, send slot details
            if active_reservation:
                # Calculate current cost
                duration_hours = (current_time - active_reservation.parking_timestamp).total_seconds() / 3600
                current_cost = duration_hours * (active_reservation.spot.lot.price if active_reservation.spot and active_reservation.spot.lot else 0)
                
                lot_name = active_reservation.lot_name or (active_reservation.spot.lot.prime_location_name if active_reservation.spot and active_reservation.spot.lot else 'N/A')
                spot_number = active_reservation.spot_number or (active_reservation.spot.spot_number if active_reservation.spot else 'N/A')
                vehicle_number = getattr(active_reservation, 'vehicle_number', 'N/A')
                entry_time = active_reservation.parking_timestamp.strftime('%d/%m/%Y %I:%M %p') if active_reservation.parking_timestamp else 'N/A'
                
                subject = f'SmartPark - Your Active Parking Slot Details'
                
                message_text = f"""
Dear {client.full_name},

You have an active parking booking!

Parking Details:
- Location: {lot_name}
- Spot Number: {spot_number}
- Vehicle: {vehicle_number}
- Entry Time: {entry_time}
- Current Duration: {duration_hours:.2f} hours
- Current Charge: ₹{current_cost:.2f}

Don't forget to exit when you're done!

Regards,
SmartPark Team
                """
                
                message_html = f"""
                <html>
                    <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
                        <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
                            <h2 style="color: #667eea;"> Your Active Parking Slot</h2>
                            
                            <p>Dear <strong>{client.full_name}</strong>,</p>
                            
                            <p>You have an active parking booking!</p>
                            
                            <div style="background: #e3f2fd; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #2196F3;">
                                <h3 style="color: #1976D2; margin-top: 0;">Parking Details:</h3>
                                <table style="width: 100%; border-collapse: collapse;">
                                    <tr>
                                        <td style="padding: 8px 0; font-weight: bold; width: 40%;">Location:</td>
                                        <td style="padding: 8px 0;">{lot_name}</td>
                                    </tr>
                                    <tr>
                                        <td style="padding: 8px 0; font-weight: bold;">Spot Number:</td>
                                        <td style="padding: 8px 0;">{spot_number}</td>
                                    </tr>
                                    <tr>
                                        <td style="padding: 8px 0; font-weight: bold;">Vehicle:</td>
                                        <td style="padding: 8px 0;">{vehicle_number}</td>
                                    </tr>
                                    <tr>
                                        <td style="padding: 8px 0; font-weight: bold;">Entry Time:</td>
                                        <td style="padding: 8px 0;">{entry_time}</td>
                                    </tr>
                                    <tr>
                                        <td style="padding: 8px 0; font-weight: bold;">Current Duration:</td>
                                        <td style="padding: 8px 0;">{duration_hours:.2f} hours</td>
                                    </tr>
                                    <tr>
                                        <td style="padding: 8px 0; font-weight: bold;">Current Charge:</td>
                                        <td style="padding: 8px 0; font-weight: bold; color: #28a745;">₹{current_cost:.2f}</td>
                                    </tr>
                                </table>
                            </div>
                            
                            <p style="text-align: center; margin: 30px 0;">
                                <a href="http://127.0.0.1:5000/user/dashboard" style="background: #667eea; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; display: inline-block;">
                                    View Dashboard
                                </a>
                            </p>
                            
                            <p style="margin-top: 30px;">
                                Don't forget to exit when you're done!<br>
                                <strong>SmartPark Team</strong>
                            </p>
                        </div>
                    </body>
                </html>
                """
            else:
                # Check if user hasn't visited parking lot recently (last 7 days)
                should_notify = False
                last_visit = None
                
                if prefs and prefs.last_parking_visit:
                    last_visit = prefs.last_parking_visit
                    days_since_visit = (current_time - last_visit).days
                    if days_since_visit >= 7:  # Not visited in last 7 days
                        should_notify = True
                else:
                    # No visit recorded, check reservations
                    last_reservation = Reservation.query.filter_by(
                        user_id=client.id
                    ).order_by(Reservation.parking_timestamp.desc()).first()
                    
                    if not last_reservation:
                        should_notify = True  # Never booked
                    else:
                        days_since_visit = (current_time - last_reservation.parking_timestamp).days
                        if days_since_visit >= 7:
                            should_notify = True
                
                if not should_notify:
                    skipped_count += 1
                    continue
                
                # Prepare reminder message
                current_moment = current_time.strftime('%d/%m/%Y %I:%M:%S %p')
                
                visit_info = ""
                if last_visit:
                    visit_info = f"Your last parking visit was {days_since_visit} days ago."
                else:
                    visit_info = "You haven't booked a parking spot yet."
                
                subject = f'SmartPark Daily Reminder - Book Your Parking Spot'
                
                message_text = f"""
Greetings {client.full_name},

This is your daily reminder from SmartPark!

{visit_info}

 Remember to explore our parking platform for open spaces.
 Locate convenient parking in your vicinity.
 Clear pricing without additional charges.

Quick Overview:
- Client: {client.full_name}
- Email: {client.email}  
- Update Time: {current_moment}

Access our platform to reserve your parking space now!

Regards,
SmartPark Team
                """
                
                message_html = f"""
                <html>
                    <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
                        <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
                            <h2 style="color: #667eea;"> SmartPark Daily Reminder</h2>
                            
                            <p>Greetings <strong>{client.full_name}</strong>,</p>
                            
                            <div style="background: #fff3cd; padding: 15px; border-radius: 5px; margin: 20px 0; border-left: 4px solid #ffc107;">
                                <p style="margin: 0;"><strong>{visit_info}</strong></p>
                            </div>
                            
                            <div style="background: #f8f9fa; padding: 15px; border-radius: 5px; margin: 20px 0;">
                                <h3 style="color: #495057; margin-top: 0;"> Quick Tips:</h3>
                                <ul>
                                    <li> Explore our parking platform for open spaces</li>
                                    <li> Locate convenient parking in your vicinity</li>
                                    <li> Clear pricing without additional charges</li>
                                </ul>
                            </div>
                            
                            <div style="background: #e3f2fd; padding: 15px; border-radius: 5px; margin: 20px 0;">
                                <h4 style="margin-top: 0;"> Your Information:</h4>
                                <p><strong>Client:</strong> {client.full_name}</p>
                                <p><strong>Email:</strong> {client.email}</p>
                                <p><strong>Update Time:</strong> {current_moment}</p>
                            </div>
                            
                            <p style="text-align: center; margin: 30px 0;">
                                <a href="http://127.0.0.1:5000/user/dashboard" style="background: #667eea; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; display: inline-block;">
                                    Book Parking Now
                                </a>
                            </p>
                            
                            <p style="margin-top: 30px;">
                                Regards,<br>
                                <strong>SmartPark Team</strong>
                            </p>
                        </div>
                    </body>
                </html>
                """
            
            # Send via configured channels
            channels = prefs.notification_channels.split(',') if prefs else ['email']
            send_notification_via_channels(client, subject, message_text, message_html, channels)
            notified_count += 1
        
        return f"Daily reminders dispatched to {notified_count} clients, {skipped_count} skipped at {current_time_str}"
        
    except Exception as e:
        raise Exception(f"Daily notification dispatch failed: {str(e)}")

@shared_task(ignore_results=False, name="notify_new_parking_lot")
def notify_new_parking_lot(lot_id):
    """Notify all users when a new parking lot is created"""
    try:
        lot = ParkingLot.query.get(lot_id)
        if not lot:
            raise Exception(f"Parking lot {lot_id} not found")
        
        # Get all active users (excluding admins)
        users = User.query.filter_by(active=True).all()
        
        notified_count = 0
        
        for user in users:
            if user.has_role('admin'):
                continue
            
            # Get user preferences
            prefs = UserPreferences.query.filter_by(user_id=user.id).first()
            channels = prefs.notification_channels.split(',') if prefs else ['email']
            
            subject = f'New Parking Lot Available: {lot.prime_location_name}'
            
            message_text = f"""
Greetings {user.full_name},

Great news! A new parking lot has been added to SmartPark!

 Location: {lot.prime_location_name}
 Address: {lot.address}
 Pin Code: {lot.pin_code}
 Hourly Rate: ₹{lot.price}/hour
 Available Spots: {lot.number_of_spots}

Book your spot now and enjoy convenient parking!

Regards,
SmartPark Team
            """
            
            message_html = f"""
            <html>
                <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
                    <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
                        <h2 style="color: #667eea;"> New Parking Lot Available!</h2>
                        
                        <p>Greetings <strong>{user.full_name}</strong>,</p>
                        
                        <p>Great news! A new parking lot has been added to SmartPark!</p>
                        
                        <div style="background: #e3f2fd; padding: 20px; border-radius: 8px; margin: 20px 0;">
                            <h3 style="color: #495057; margin-top: 0;"> {lot.prime_location_name}</h3>
                            <p><strong>Address:</strong> {lot.address}</p>
                            <p><strong>Pin Code:</strong> {lot.pin_code}</p>
                            <p><strong>Hourly Rate:</strong> ₹{lot.price}/hour</p>
                            <p><strong>Available Spots:</strong> {lot.number_of_spots}</p>
                        </div>
                        
                        <p style="text-align: center; margin: 30px 0;">
                            <a href="http://127.0.0.1:5000/user/dashboard" style="background: #667eea; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; display: inline-block;">
                                Book Now
                            </a>
                        </p>
                        
                        <p style="margin-top: 30px;">
                            Regards,<br>
                            <strong>SmartPark Team</strong>
                        </p>
                    </div>
                </body>
            </html>
            """
            
            send_notification_via_channels(user, subject, message_text, message_html, channels)
            notified_count += 1
        
        return f"New lot notification sent to {notified_count} users"
        
    except Exception as e:
        raise Exception(f"New lot notification failed: {str(e)}")

@shared_task(ignore_results=False, name="dispatch_monthly_user_report")
def dispatch_monthly_user_report():
    """Dispatch monthly activity report to each user"""
    # Log that task was received
    print(f"[MONTHLY] Task received at {datetime.datetime.now().strftime('%H:%M:%S')}")
    
    # Ensure Flask app context is available
    from task.celeryinit import FlaskTask
    app = FlaskTask._app if FlaskTask and hasattr(FlaskTask, '_app') else None
    
    if app:
        with app.app_context():
            return _dispatch_monthly_user_report_impl()
    else:
        # Try without explicit context (might work if already in context)
        try:
            return _dispatch_monthly_user_report_impl()
        except Exception as e:
            error_msg = f"Flask app context not available. Please restart Celery worker. Error: {str(e)}"
            print(f"❌ ERROR: {error_msg}")
            raise Exception(error_msg)

def _dispatch_monthly_user_report_impl():
    """Implementation of monthly user report dispatch"""
    try:
        from database.models import AdminSettings
        
        # Get admin settings for monthly report
        admin_settings = AdminSettings.query.first()
        if not admin_settings:
            error_msg = "AdminSettings not found in database. Please configure admin settings first."
            print(f"❌ ERROR: {error_msg}")
            return error_msg
        
        if not admin_settings.monthly_report_enabled:
            return "Monthly reports are disabled in admin settings"
        
        present_date = datetime.datetime.now()
        
        # Check if it's the configured day and time
        current_day = present_date.day
        configured_day = admin_settings.monthly_report_day
        current_hour = present_date.hour
        current_minute = present_date.minute
        current_time_str = f"{current_hour:02d}:{current_minute:02d}"
        report_hour, report_minute = map(int, admin_settings.monthly_report_time.split(':'))
        time_diff = abs((current_hour * 60 + current_minute) - (report_hour * 60 + report_minute))
        
        # Calculate time remaining
        report_minutes = report_hour * 60 + report_minute
        current_minutes = current_hour * 60 + current_minute
        
        # Day status
        if current_day == configured_day:
            day_status = " Day matches"
        elif current_day < configured_day:
            day_status = f" {configured_day - current_day} days left"
        else:
            day_status = f"⏭  Day passed (next month)"
        
        # Time status
        if current_day == configured_day:
            if current_minutes < report_minutes:
                minutes_left = report_minutes - current_minutes
                time_status = f" {minutes_left} min left"
            elif current_minutes == report_minutes:
                time_status = " TIME NOW!"
            else:
                time_status = f"⏭  {time_diff} min passed"
        else:
            time_status = "⏸ Waiting for day"
        
        # Log every execution for debugging
        print(f"[MONTHLY] {current_time_str} | Day: {current_day}/{configured_day} ({day_status}) | Time: {admin_settings.monthly_report_time} ({time_status}) | Diff: {time_diff} min")
        
        if current_day != configured_day:
            return f"Not the configured day. Current: {current_day}, Configured: {configured_day}"
        
        # Only send emails at exact configured time (no tolerance)
        if time_diff > 0:
            return f"Not the configured time. Current: {current_time_str}, Configured: {admin_settings.monthly_report_time}, Diff: {time_diff} min"
        
        # Day and time matched! Send emails
        print("=" * 70)
        print(f" MONTHLY REPORT TIME MATCHED! Sending monthly reports NOW!")
        print(f"   Current: {current_time_str}, Configured: {admin_settings.monthly_report_time}, Diff: {time_diff} minutes")
        print(f"   Day: {current_day}, Configured Day: {configured_day}")
        print("=" * 70)
        
        month_start = present_date.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        month_label = present_date.strftime('%B %Y')
        
        # Get all active users (excluding admins)
        users = User.query.filter_by(active=True).all()
        
        reported_count = 0
        
        for user in users:
            if user.has_role('admin'):
                continue
            
            # Get user's monthly reservations
            user_reservations = Reservation.query.filter(
                Reservation.user_id == user.id,
                Reservation.parking_timestamp >= month_start
            ).all()
            
            if not user_reservations:
                continue  # Skip users with no activity
            
            # Calculate metrics
            total_spots_booked = len(user_reservations)
            total_amount_spent = sum(r.parking_cost or 0 for r in user_reservations if r.parking_cost)
            
            # Find most used parking lot
            lot_usage = {}
            for res in user_reservations:
                lot_name = res.lot_name or (res.spot.lot.prime_location_name if res.spot and res.spot.lot else 'Unknown')
                lot_usage[lot_name] = lot_usage.get(lot_name, 0) + 1
            
            most_used_lot = max(lot_usage.items(), key=lambda x: x[1])[0] if lot_usage else 'N/A'
            
            # Calculate total parking hours
            total_hours = 0
            for res in user_reservations:
                if res.leaving_timestamp:
                    duration = (res.leaving_timestamp - res.parking_timestamp).total_seconds() / 3600
                    total_hours += duration
            
            # Build parking history table
            history_rows = ""
            for idx, res in enumerate(user_reservations[:20], 1):  # Show last 20 reservations
                lot_name = res.lot_name or (res.spot.lot.prime_location_name if res.spot and res.spot.lot else 'Unknown')
                spot_number = res.spot_number or (res.spot.spot_number if res.spot else 'N/A')
                entry_time = res.parking_timestamp.strftime('%d/%m/%Y %I:%M %p') if res.parking_timestamp else 'N/A'
                exit_time = res.leaving_timestamp.strftime('%d/%m/%Y %I:%M %p') if res.leaving_timestamp else 'Ongoing'
                duration = ""
                if res.leaving_timestamp:
                    hours = (res.leaving_timestamp - res.parking_timestamp).total_seconds() / 3600
                    duration = f"{hours:.2f} hours"
                else:
                    duration = "Ongoing"
                cost = f"₹{res.parking_cost:.2f}" if res.parking_cost else "₹0.00"
                vehicle = getattr(res, 'vehicle_number', 'N/A')
                
                history_rows += f"""
                                <tr>
                                    <td>{idx}</td>
                                    <td>{lot_name}</td>
                                    <td>{spot_number}</td>
                                    <td>{vehicle}</td>
                                    <td>{entry_time}</td>
                                    <td>{exit_time}</td>
                                    <td>{duration}</td>
                                    <td style="font-weight: bold; color: #28a745;">{cost}</td>
                                </tr>
                """
            
            if len(user_reservations) > 20:
                history_rows += f"""
                                <tr>
                                    <td colspan="8" style="text-align: center; font-style: italic; color: #6c757d;">
                                        ... and {len(user_reservations) - 20} more reservations
                                    </td>
                                </tr>
                """
            
            # Get user preferences for notification channels
            prefs = UserPreferences.query.filter_by(user_id=user.id).first()
            channels = prefs.notification_channels.split(',') if prefs else ['email']
            
            subject = f'SmartPark Monthly Activity Report - {month_label}'
            
            message_text = f"""
Monthly Activity Report for {month_label}

Dear {user.full_name},

Here's your monthly parking activity summary:

 Key Metrics:
- Parking Spots Booked: {total_spots_booked}
- Most Used Parking Lot: {most_used_lot}
- Total Amount Spent: ₹{total_amount_spent:.2f}
- Total Parking Hours: {total_hours:.2f} hours

Complete parking history is included in the HTML email.

Thank you for using SmartPark!

Regards,
SmartPark Team
            """
            
            message_html = f"""
            <html>
                <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
                    <div style="max-width: 900px; margin: 0 auto; padding: 20px;">
                        <h2 style="color: #667eea;"> Monthly Activity Report - {month_label}</h2>
                        
                        <p>Dear <strong>{user.full_name}</strong>,</p>
                        
                        <p>Here's your monthly parking activity summary:</p>
                        
                        <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0;">
                            <h3 style="color: #495057; margin-top: 0;"> Key Metrics:</h3>
                            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px;">
                                <div style="background: white; padding: 15px; border-radius: 5px; text-align: center;">
                                    <h4 style="margin: 0; color: #007bff;">Spots Booked</h4>
                                    <p style="font-size: 2em; margin: 5px 0; font-weight: bold;">{total_spots_booked}</p>
                                </div>
                                <div style="background: white; padding: 15px; border-radius: 5px; text-align: center;">
                                    <h4 style="margin: 0; color: #28a745;">Amount Spent</h4>
                                    <p style="font-size: 2em; margin: 5px 0; font-weight: bold;">₹{total_amount_spent:.2f}</p>
                                </div>
                                <div style="background: white; padding: 15px; border-radius: 5px; text-align: center;">
                                    <h4 style="margin: 0; color: #ffc107;">Parking Hours</h4>
                                    <p style="font-size: 2em; margin: 5px 0; font-weight: bold;">{total_hours:.2f}</p>
                                </div>
                                <div style="background: white; padding: 15px; border-radius: 5px; text-align: center;">
                                    <h4 style="margin: 0; color: #dc3545;">Most Used Lot</h4>
                                    <p style="font-size: 1.2em; margin: 5px 0; font-weight: bold;">{most_used_lot}</p>
                                </div>
                            </div>
                        </div>
                        
                        <div style="background: #fff; padding: 20px; border-radius: 8px; margin: 20px 0; border: 1px solid #dee2e6;">
                            <h3 style="color: #495057; margin-top: 0;"> Complete Parking History</h3>
                            <div style="overflow-x: auto;">
                                <table style="width: 100%; border-collapse: collapse; font-size: 0.9em;">
                                    <thead>
                                        <tr style="background: #667eea; color: white;">
                                            <th style="padding: 10px; text-align: left; border: 1px solid #ddd;">#</th>
                                            <th style="padding: 10px; text-align: left; border: 1px solid #ddd;">Location</th>
                                            <th style="padding: 10px; text-align: left; border: 1px solid #ddd;">Spot</th>
                                            <th style="padding: 10px; text-align: left; border: 1px solid #ddd;">Vehicle</th>
                                            <th style="padding: 10px; text-align: left; border: 1px solid #ddd;">Entry Time</th>
                                            <th style="padding: 10px; text-align: left; border: 1px solid #ddd;">Exit Time</th>
                                            <th style="padding: 10px; text-align: left; border: 1px solid #ddd;">Duration</th>
                                            <th style="padding: 10px; text-align: left; border: 1px solid #ddd;">Amount</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {history_rows if history_rows else '<tr><td colspan="8" style="text-align: center; padding: 20px; color: #6c757d;">No parking history for this month.</td></tr>'}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                        
                        <p style="margin-top: 30px;">
                            Thank you for using SmartPark!<br>
                            <strong>SmartPark Team</strong>
                        </p>
                    </div>
                </body>
            </html>
            """
            
            send_notification_via_channels(user, subject, message_text, message_html, channels)
            reported_count += 1
        
        return f"Monthly user reports dispatched to {reported_count} users for {month_label}"
        
    except Exception as e:
        raise Exception(f"Monthly user report dispatch failed: {str(e)}")

@shared_task(ignore_results=False, name="dispatch_monthly_summary")
def dispatch_monthly_summary():
    """Dispatch monthly performance summary to administrators"""
    try:
        # Retrieve current month information
        present_date = datetime.datetime.now()
        month_start = present_date.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        
        # Retrieve administrator accounts
        administrators = User.query.join(User.roles).filter_by(name='admin').all()
        
        # Gather monthly metrics
        total_bookings = Reservation.query.filter(
            Reservation.parking_timestamp >= month_start
        ).count()
        
        finished_bookings = Reservation.query.filter(
            Reservation.parking_timestamp >= month_start,
            Reservation.leaving_timestamp.isnot(None)
        ).count()
        
        ongoing_bookings = Reservation.query.filter(
            Reservation.parking_timestamp >= month_start,
            Reservation.leaving_timestamp.is_(None)
        ).count()
        
        total_income = db.session.query(func.sum(Reservation.parking_cost)).filter(
            Reservation.parking_timestamp >= month_start,
            Reservation.parking_cost.isnot(None)
        ).scalar() or 0
        
        # Identify top performing areas
        top_areas = db.session.query(
            ParkingLot.prime_location_name,
            func.count(Reservation.id).label('reservations'),
            func.sum(Reservation.parking_cost).label('income')
        ).join(ParkingSpot, ParkingLot.id == ParkingSpot.lot_id)\
        .join(Reservation, ParkingSpot.id == Reservation.spot_id)\
        .filter(Reservation.parking_timestamp >= month_start)\
        .group_by(ParkingLot.id, ParkingLot.prime_location_name)\
        .order_by(func.count(Reservation.id).desc())\
        .limit(5).all()
        
        month_label = present_date.strftime('%B %Y')
        
        for admin in administrators:
            # Prepare message
            notification = Message(
                subject=f'SmartPark Monthly Summary - {month_label}',
                sender=current_app.config['MAIL_DEFAULT_SENDER'],
                recipients=[admin.email]
            )
            
            # Prepare top areas section for notification
            top_areas_text = ""
            top_areas_html = ""
            
            if top_areas:
                top_areas_text = "\nTop Performing Parking Areas:\n"
                top_areas_html = "<h4> Top Performing Parking Areas:</h4><table style='border-collapse: collapse; width: 100%;'><tr style='background: #f8f9fa;'><th style='border: 1px solid #ddd; padding: 8px;'>Area Name</th><th style='border: 1px solid #ddd; padding: 8px;'>Reservations</th><th style='border: 1px solid #ddd; padding: 8px;'>Income</th></tr>"
                
                for area_name, reservations, income in top_areas:
                    top_areas_text += f"- {area_name}: {reservations} reservations, ₹{income or 0:.2f}\n"
                    top_areas_html += f"<tr><td style='border: 1px solid #ddd; padding: 8px;'>{area_name}</td><td style='border: 1px solid #ddd; padding: 8px;'>{reservations}</td><td style='border: 1px solid #ddd; padding: 8px;'>₹{income or 0:.2f}</td></tr>"
                
                top_areas_html += "</table>"
            
            notification.body = f"""
Monthly Performance Summary for {month_label}

Dear {admin.full_name},

Here is your monthly overview for SmartPark:

 Key Metrics:
- Total Reservations: {total_bookings}
- Completed Reservations: {finished_bookings}
- Ongoing Reservations: {ongoing_bookings}
- Total Income: ₹{total_income:.2f}
{top_areas_text}
Prepared on: {present_date.strftime('%d/%m/%Y %I:%M:%S %p')}

Regards,
SmartPark System
            """
            
            notification.html = f"""
            <html>
                <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
                    <div style="max-width: 700px; margin: 0 auto; padding: 20px;">
                        <h2 style="color: #667eea;"> Monthly Performance Summary for {month_label}</h2>
                        
                        <p>Dear <strong>{admin.full_name}</strong>,</p>
                        
                        <p>Here is your monthly overview for SmartPark:</p>
                        
                        <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0;">
                            <h3 style="color: #495057; margin-top: 0;"> Key Metrics:</h3>
                            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px;">
                                <div style="background: white; padding: 15px; border-radius: 5px; text-align: center;">
                                    <h4 style="margin: 0; color: #007bff;">Total Reservations</h4>
                                    <p style="font-size: 2em; margin: 5px 0; font-weight: bold;">{total_bookings}</p>
                                </div>
                                <div style="background: white; padding: 15px; border-radius: 5px; text-align: center;">
                                    <h4 style="margin: 0; color: #28a745;">Completed</h4>
                                    <p style="font-size: 2em; margin: 5px 0; font-weight: bold;">{finished_bookings}</p>
                                </div>
                                <div style="background: white; padding: 15px; border-radius: 5px; text-align: center;">
                                    <h4 style="margin: 0; color: #ffc107;">Ongoing</h4>
                                    <p style="font-size: 2em; margin: 5px 0; font-weight: bold;">{ongoing_bookings}</p>
                                </div>
                                <div style="background: white; padding: 15px; border-radius: 5px; text-align: center;">
                                    <h4 style="margin: 0; color: #dc3545;">Total Income</h4>
                                    <p style="font-size: 2em; margin: 5px 0; font-weight: bold;">₹{total_income:.2f}</p>
                                </div>
                            </div>
                        </div>
                        
                        {"<div style='background: #e3f2fd; padding: 20px; border-radius: 8px; margin: 20px 0;'>" + top_areas_html + "</div>" if top_areas else ""}
                        
                        <p style="margin-top: 30px; font-size: 0.9em; color: #6c757d;">
                            Prepared on: {present_date.strftime('%d/%m/%Y %I:%M:%S %p')}
                        </p>
                        
                        <p style="margin-top: 30px;">
                            Regards,<br>
                            <strong>SmartPark System</strong>
                        </p>
                    </div>
                </body>
            </html>
            """
            
            # Dispatch notification
            mail.send(notification)
        
        # Also dispatch user reports
        dispatch_monthly_user_report.delay()
        
        return f"Monthly summary dispatched to {len(administrators)} administrator(s) for {month_label}"
        
    except Exception as e:
        raise Exception(f"Monthly summary dispatch failed: {str(e)}")

@shared_task(ignore_results=False, name="send_user_history_email")
def send_user_history_email(user_id):
    """Send user's complete parking history via email"""
    # Ensure Flask app context is available
    from task.celeryinit import FlaskTask
    app = FlaskTask._app if FlaskTask and hasattr(FlaskTask, '_app') else None
    
    if app:
        with app.app_context():
            return _send_user_history_email_impl(user_id)
    else:
        try:
            return _send_user_history_email_impl(user_id)
        except Exception as e:
            error_msg = f"Flask app context not available. Please restart Celery worker. Error: {str(e)}"
            print(f"❌ ERROR: {error_msg}")
            raise Exception(error_msg)

def _send_user_history_email_impl(user_id):
    """Implementation of sending user history email"""
    try:
        user = User.query.get(user_id)
        if not user:
            return f"User with ID {user_id} not found"
        
        # Get all reservations for this user
        all_reservations = Reservation.query.filter_by(
            user_id=user_id
        ).order_by(Reservation.parking_timestamp.desc()).all()
        
        if not all_reservations:
            # Send message that user has no history
            subject = 'SmartPark - Your Parking History'
            message_text = f"""
Dear {user.full_name},

You have no parking history yet.

Start booking parking spots to see your history here!

Regards,
SmartPark Team
            """
            message_html = f"""
            <html>
                <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
                    <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
                        <h2 style="color: #667eea;"> Your Parking History</h2>
                        <p>Dear <strong>{user.full_name}</strong>,</p>
                        <p>You have no parking history yet.</p>
                        <p style="text-align: center; margin: 30px 0;">
                            <a href="http://127.0.0.1:5000/user/dashboard" style="background: #667eea; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; display: inline-block;">
                                Book Your First Parking Spot
                            </a>
                        </p>
                        <p>Regards,<br><strong>SmartPark Team</strong></p>
                    </div>
                </body>
            </html>
            """
            send_notification_via_channels(user, subject, message_text, message_html, ['email'])
            return f"Email sent to {user.email} (no history)"
        
        # Calculate totals
        total_bookings = len(all_reservations)
        total_amount = sum(r.parking_cost or 0 for r in all_reservations if r.parking_cost)
        total_hours = 0
        for res in all_reservations:
            if res.leaving_timestamp:
                duration = (res.leaving_timestamp - res.parking_timestamp).total_seconds() / 3600
                total_hours += duration
        
        # Build history table
        history_rows = ""
        for idx, res in enumerate(all_reservations, 1):
            lot_name = res.lot_name or (res.spot.lot.prime_location_name if res.spot and res.spot.lot else 'Unknown')
            spot_number = res.spot_number or (res.spot.spot_number if res.spot else 'N/A')
            vehicle = getattr(res, 'vehicle_number', 'N/A')
            entry_time = res.parking_timestamp.strftime('%d/%m/%Y %I:%M %p') if res.parking_timestamp else 'N/A'
            exit_time = res.leaving_timestamp.strftime('%d/%m/%Y %I:%M %p') if res.leaving_timestamp else 'Ongoing'
            
            if res.leaving_timestamp:
                hours = (res.leaving_timestamp - res.parking_timestamp).total_seconds() / 3600
                duration = f"{hours:.2f} hours"
            else:
                duration = "Ongoing"
            
            cost = f"₹{res.parking_cost:.2f}" if res.parking_cost else "₹0.00"
            status = "Finished" if res.leaving_timestamp else "Ongoing"
            
            history_rows += f"""
                                <tr>
                                    <td style="padding: 8px; border: 1px solid #ddd;">{idx}</td>
                                    <td style="padding: 8px; border: 1px solid #ddd;">{lot_name}</td>
                                    <td style="padding: 8px; border: 1px solid #ddd;">{spot_number}</td>
                                    <td style="padding: 8px; border: 1px solid #ddd;">{vehicle}</td>
                                    <td style="padding: 8px; border: 1px solid #ddd;">{entry_time}</td>
                                    <td style="padding: 8px; border: 1px solid #ddd;">{exit_time}</td>
                                    <td style="padding: 8px; border: 1px solid #ddd;">{duration}</td>
                                    <td style="padding: 8px; border: 1px solid #ddd; font-weight: bold; color: #28a745;">{cost}</td>
                                    <td style="padding: 8px; border: 1px solid #ddd;">{status}</td>
                                </tr>
            """
        
        subject = 'SmartPark - Your Complete Parking History'
        message_text = f"""
Dear {user.full_name},

Here's your complete parking history:

Total Bookings: {total_bookings}
Total Amount Spent: ₹{total_amount:.2f}
Total Parking Hours: {total_hours:.2f} hours

Complete history table is included in the HTML email.

Thank you for using SmartPark!

Regards,
SmartPark Team
        """
        
        message_html = f"""
        <html>
            <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
                <div style="max-width: 900px; margin: 0 auto; padding: 20px;">
                    <h2 style="color: #667eea;"> Your Complete Parking History</h2>
                    <p>Dear <strong>{user.full_name}</strong>,</p>
                    
                    <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0;">
                        <h3 style="color: #495057; margin-top: 0;">Summary:</h3>
                        <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 15px;">
                            <div style="background: white; padding: 15px; border-radius: 5px; text-align: center;">
                                <h4 style="margin: 0; color: #007bff;">Total Bookings</h4>
                                <p style="font-size: 2em; margin: 5px 0; font-weight: bold;">{total_bookings}</p>
                            </div>
                            <div style="background: white; padding: 15px; border-radius: 5px; text-align: center;">
                                <h4 style="margin: 0; color: #28a745;">Total Spent</h4>
                                <p style="font-size: 2em; margin: 5px 0; font-weight: bold;">₹{total_amount:.2f}</p>
                            </div>
                            <div style="background: white; padding: 15px; border-radius: 5px; text-align: center;">
                                <h4 style="margin: 0; color: #ffc107;">Total Hours</h4>
                                <p style="font-size: 2em; margin: 5px 0; font-weight: bold;">{total_hours:.2f}</p>
                            </div>
                        </div>
                    </div>
                    
                    <div style="background: #fff; padding: 20px; border-radius: 8px; margin: 20px 0; border: 1px solid #dee2e6;">
                        <h3 style="color: #495057; margin-top: 0;"> Complete History</h3>
                        <div style="overflow-x: auto;">
                            <table style="width: 100%; border-collapse: collapse; font-size: 0.9em;">
                                <thead>
                                    <tr style="background: #667eea; color: white;">
                                        <th style="padding: 10px; text-align: left; border: 1px solid #ddd;">#</th>
                                        <th style="padding: 10px; text-align: left; border: 1px solid #ddd;">Location</th>
                                        <th style="padding: 10px; text-align: left; border: 1px solid #ddd;">Spot</th>
                                        <th style="padding: 10px; text-align: left; border: 1px solid #ddd;">Vehicle</th>
                                        <th style="padding: 10px; text-align: left; border: 1px solid #ddd;">Entry Time</th>
                                        <th style="padding: 10px; text-align: left; border: 1px solid #ddd;">Exit Time</th>
                                        <th style="padding: 10px; text-align: left; border: 1px solid #ddd;">Duration</th>
                                        <th style="padding: 10px; text-align: left; border: 1px solid #ddd;">Amount</th>
                                        <th style="padding: 10px; text-align: left; border: 1px solid #ddd;">Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {history_rows}
                                </tbody>
                            </table>
                        </div>
                    </div>
                    
                    <p style="text-align: center; margin: 30px 0;">
                        <a href="http://127.0.0.1:5000/user/dashboard" style="background: #667eea; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; display: inline-block;">
                            View Dashboard
                        </a>
                    </p>
                    
                    <p style="margin-top: 30px;">
                        Thank you for using SmartPark!<br>
                        <strong>SmartPark Team</strong>
                    </p>
                </div>
            </body>
        </html>
        """
        
        send_notification_via_channels(user, subject, message_text, message_html, ['email'])
        return f"Parking history email sent to {user.email} ({total_bookings} reservations)"
        
    except Exception as e:
        raise Exception(f"Failed to send user history email: {str(e)}")

def convert_to_ist(utc_moment):
    """Transform UTC timestamp to IST for export purposes"""
    if utc_moment is None:
        return 'N/A'
    
    from datetime import timedelta
    ist_adjustment = timedelta(hours=5, minutes=30)
    ist_moment = utc_moment + ist_adjustment
    return ist_moment.strftime('%d/%m/%Y %I:%M:%S %p')
