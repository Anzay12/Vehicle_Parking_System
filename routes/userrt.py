from flask import request, jsonify
from database.models import ParkingLot, ParkingSpot, Reservation, User, UserPreferences
from extension import db
from flask_security import auth_required, current_user
from datetime import datetime, timedelta
from sqlalchemy import func
from cache import cache

# again for the user part converting UTC time to IST time
def convert_utc_to_ist(utc_time):
    """Convert UTC time to IST for user display"""
    if utc_time is None:
        return None
    ist_offset = timedelta(hours=5, minutes=30)
    return utc_time + ist_offset

def format_ist_time(utc_time):
    """Format UTC time to IST string"""
    if utc_time is None:
        return 'N/A'
    ist_time = convert_utc_to_ist(utc_time)
    return ist_time.strftime('%d/%m/%Y %I:%M:%S %p')

def register_user_routes(app):
    @app.route('/user/profile', methods=['GET'])
    @auth_required()
    def get_profile():
        profile_data = {
            'id': current_user.id,
            'email': current_user.email,
            'full_name': current_user.full_name,
            'mobile_number': current_user.mobile_number,
            'address': current_user.address,
            'pincode': current_user.pincode,
            'role': current_user.roles[0].name if current_user.roles else 'user'
        }
        
        return jsonify(profile_data)

    @app.route('/user/profile', methods=['PUT'])
    @auth_required()
    def update_profile():
        data = request.json
        
        if 'email' in data:
            if User.query.filter(User.email == data['email'], User.id != current_user.id).first():
                return jsonify({'message': 'Email already registered'}), 400
            current_user.email = data['email']
        
        if 'full_name' in data:
            current_user.full_name = data['full_name']
        
        if 'mobile_number' in data:
            if User.query.filter(User.mobile_number == data['mobile_number'], User.id != current_user.id).first():
                return jsonify({'message': 'Mobile number already registered'}), 400
            current_user.mobile_number = data['mobile_number']
        
        if 'address' in data:
            current_user.address = data['address']
        
        if 'pincode' in data:
            current_user.pincode = data['pincode']
        
        db.session.commit()
        return jsonify({'message': 'Profile updated successfully'})

    @app.route('/user/lots', methods=['GET'])
    @auth_required()
    @cache.cached(timeout=60, key_prefix='user_lots')  # Cache for 60 seconds
    def get_available_lots():
        search = request.args.get('search', '')
        query = ParkingLot.query
        
        if search:
            query = query.filter(
                db.or_(
                    ParkingLot.prime_location_name.ilike(f'%{search}%'),
                    ParkingLot.address.ilike(f'%{search}%'),
                    ParkingLot.pin_code.ilike(f'%{search}%')
                )
            )
        
        lots = query.all()
        lots_data = [{
            'id': lot.id,
            'prime_location_name': lot.prime_location_name,
            'price': lot.price,
            'address': lot.address,
            'pin_code': lot.pin_code,
            'number_of_spots': lot.number_of_spots,
            'available_spots': len([s for s in lot.spots if s.status == 'A'])
        } for lot in lots]
        
        return jsonify(lots_data)

    @app.route('/user/active-reservation', methods=['GET'])
    @auth_required()
    def get_active_reservation():
        """Return the current active reservation, or a 200 with a flag if none."""
        reservation = Reservation.query.filter_by(
            user_id=current_user.id,
            leaving_timestamp=None
        ).first()
        
        if not reservation:
            return jsonify({'has_active': False, 'reservation': None, 'message': 'No active reservation'}), 200
        
        # IST time
        duration_hours = (datetime.utcnow() - reservation.parking_timestamp).total_seconds() / 3600
        current_cost = duration_hours * reservation.spot.lot.price
        
        reservation_data = {
            'id': reservation.id,  # Add 'id' for frontend compatibility
            'reservation_id': reservation.id,
            'spot_id': reservation.spot_id,
            'spot_number': reservation.spot.spot_number if reservation.spot else 'N/A',
            'lot_name': reservation.spot.lot.prime_location_name if reservation.spot and reservation.spot.lot else reservation.lot_name,
            'parking_timestamp': reservation.parking_timestamp.isoformat() if reservation.parking_timestamp else None,  # Send ISO format for frontend parsing
            'parking_timestamp_formatted': format_ist_time(reservation.parking_timestamp),  # Also send formatted for display
            'vehicle_number': getattr(reservation, 'vehicle_number', 'N/A'),
            'current_cost': round(current_cost, 2)
        }
        
        return jsonify({'has_active': True, 'reservation': reservation_data})

    @app.route('/user/reservation-history', methods=['GET'])
    @auth_required()
    def get_reservation_history():
        reservations = Reservation.query.filter_by(
            user_id=current_user.id
        ).order_by(Reservation.parking_timestamp.desc()).all()
        
        history_data = []
        for r in reservations:
            duration_hours = None
            if r.leaving_timestamp:
                duration_hours = round((r.leaving_timestamp - r.parking_timestamp).total_seconds() / 3600, 2)
            
            # 2 decimal rounded
            cost = None
            if r.parking_cost:
                cost = round(r.parking_cost, 2)
            
            # Handle cases where lot might be deleted - use stored lot_name if available
            lot_name = r.lot_name if r.lot_name else (
                r.spot.lot.prime_location_name if r.spot and r.spot.lot else 'Deleted Lot'
            )
            
            # Handle cases where spot might be deleted - use stored spot_number if available  
            spot_id = r.spot_id if r.spot_id else None
            lot_id = None
            if r.spot and r.spot.lot:
                lot_id = r.spot.lot_id
            
            history_data.append({
                'id': r.id,
                'lot_name': lot_name,
                'parking_timestamp': r.parking_timestamp.isoformat() if r.parking_timestamp else None,  # ISO format for frontend parsing
                'parking_timestamp_formatted': format_ist_time(r.parking_timestamp),  # Also send formatted
                'leaving_timestamp': r.leaving_timestamp.isoformat() if r.leaving_timestamp else None,
                'leaving_timestamp_formatted': format_ist_time(r.leaving_timestamp) if r.leaving_timestamp else None,
                'duration_hours': duration_hours,
                'cost': cost,
                'vehicle_number': getattr(r, 'vehicle_number', 'N/A'),
                'spot_id': spot_id,
                'lot_id': lot_id
            })
        
        return jsonify(history_data)

    @app.route('/user/book', methods=['POST'])
    @auth_required()
    def book_spot():
        # Check if user already has an active reservation then will not book another reservation
        active_reservation = Reservation.query.filter_by(
            user_id=current_user.id,
            leaving_timestamp=None
        ).first()
        
        if active_reservation:
            return jsonify({'message': 'You already have an active reservation'}), 400
        
        data = request.json
        lot_id = data.get('lot_id')
        vehicle_no = data.get('vehicle_no')
        
        if not lot_id:
            return jsonify({'message': 'Lot ID is required'}), 400
        
        if not vehicle_no:
            return jsonify({'message': 'Vehicle number is required'}), 400
        
        # Find first available spot in the lot
        spot = ParkingSpot.query.filter_by(lot_id=lot_id, status='A').first()
        
        if not spot:
            return jsonify({'message': 'No spots available in this lot'}), 400
        
        # Get the lot information
        lot = ParkingLot.query.get(lot_id)
        if not lot:
            return jsonify({'message': 'Parking lot not found'}), 404
        
        spot.status = 'O'
        
        reservation = Reservation(
            spot_id=spot.id,
            user_id=current_user.id,
            parking_timestamp=datetime.utcnow(),
            lot_name=lot.prime_location_name,  # Store for history
            spot_number=spot.spot_number,      # Store for history
            vehicle_number=vehicle_no
        )
        
        db.session.add(reservation)
        
        # Update user's last parking visit
        prefs = UserPreferences.query.filter_by(user_id=current_user.id).first()
        if prefs:
            prefs.last_parking_visit = datetime.utcnow()
        else:
            prefs = UserPreferences(
                user_id=current_user.id,
                last_parking_visit=datetime.utcnow()
            )
            db.session.add(prefs)
        
        db.session.commit()
        
        # Invalidate cache
        cache.delete('user_lots')
        cache.delete(f'user_active_reservation_{current_user.id}')
        
        return jsonify({
            'message': 'Spot booked successfully',
            'reservation_id': reservation.id,
            'spot_id': spot.id,
            'vehicle_number': vehicle_no,
            'parking_time_ist': format_ist_time(reservation.parking_timestamp)
        }), 201

    @app.route('/user/release', methods=['POST'])
    @auth_required()
    def release_spot():
        data = request.json
        reservation_id = data.get('reservation_id')
        
        if not reservation_id:
            return jsonify({'message': 'Reservation ID is required'}), 400
        
        reservation = Reservation.query.get(reservation_id)
        
        if not reservation or reservation.user_id != current_user.id:
            return jsonify({'message': 'Invalid reservation'}), 404
        
        if reservation.leaving_timestamp:
            return jsonify({'message': 'Spot already released'}), 400
        
        spot = ParkingSpot.query.get(reservation.spot_id)
        lot = ParkingLot.query.get(spot.lot_id)
        
        reservation.leaving_timestamp = datetime.utcnow()
        duration = (reservation.leaving_timestamp - reservation.parking_timestamp).total_seconds() / 3600
        reservation.parking_cost = round(duration * lot.price, 2)
        
        spot.status = 'A'
        db.session.commit()
        
        # Send exit confirmation email
        try:
            from task.task import send_notification_via_channels
            from flask import current_app
            
            # Get lot name and spot number
            lot_name = lot.prime_location_name if lot else (reservation.lot_name or 'N/A')
            spot_number = spot.spot_number if spot else (reservation.spot_number or 'N/A')
            vehicle_number = getattr(reservation, 'vehicle_number', 'N/A')
            
            # Format times
            entry_time = format_ist_time(reservation.parking_timestamp)
            exit_time = format_ist_time(reservation.leaving_timestamp)
            duration_str = f"{round(duration, 2)} hours"
            
            # Prepare email content
            subject = f'SmartPark - Parking Exit Confirmation'
            
            message_text = f"""
Dear {current_user.full_name},

Your parking session has ended successfully!

Parking Details:
- Location: {lot_name}
- Spot Number: {spot_number}
- Vehicle: {vehicle_number}
- Entry Time: {entry_time}
- Exit Time: {exit_time}
- Duration: {duration_str}
- Total Amount: ₹{round(reservation.parking_cost, 2)}

Thank you for using SmartPark!

Regards,
SmartPark Team
            """
            
            message_html = f"""
            <html>
                <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
                    <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
                        <h2 style="color: #667eea;">🚗 SmartPark - Parking Exit Confirmation</h2>
                        
                        <p>Dear <strong>{current_user.full_name}</strong>,</p>
                        
                        <p>Your parking session has ended successfully!</p>
                        
                        <div style="background: #e3f2fd; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #2196F3;">
                            <h3 style="color: #1976D2; margin-top: 0;">Parking Details</h3>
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
                                    <td style="padding: 8px 0; font-weight: bold;">Exit Time:</td>
                                    <td style="padding: 8px 0;">{exit_time}</td>
                                </tr>
                                <tr>
                                    <td style="padding: 8px 0; font-weight: bold;">Duration:</td>
                                    <td style="padding: 8px 0;">{duration_str}</td>
                                </tr>
                                <tr style="border-top: 2px solid #1976D2;">
                                    <td style="padding: 12px 0; font-weight: bold; font-size: 1.1em;">Total Amount:</td>
                                    <td style="padding: 12px 0; font-weight: bold; font-size: 1.2em; color: #28a745;">₹{round(reservation.parking_cost, 2)}</td>
                                </tr>
                            </table>
                        </div>
                        
                        <p style="text-align: center; margin: 30px 0;">
                            <a href="http://127.0.0.1:5000/user/dashboard" style="background: #667eea; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; display: inline-block;">
                                View Parking History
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
            
            # Send email
            send_notification_via_channels(current_user, subject, message_text, message_html, ['email'])
            
        except Exception as e:
            # Log error but don't fail the release operation
            print(f"Error sending exit email: {str(e)}")
        
        return jsonify({
            'message': 'Spot released successfully',
            'duration_hours': round(duration, 2),
            'cost': round(reservation.parking_cost, 2),
            'release_time_ist': format_ist_time(reservation.leaving_timestamp)
        })

    @app.route('/user/release-spot', methods=['POST'])
    @auth_required()
    def release_spot_modal():
        try:
            data = request.get_json()
            reservation_id = data.get('reservation_id')
            
            if not reservation_id:
                return jsonify({'success': False, 'message': 'Reservation ID is required'}), 400
            
            reservation = Reservation.query.get(reservation_id)
            
            if not reservation or reservation.user_id != current_user.id:
                return jsonify({'success': False, 'message': 'Invalid reservation'}), 404
            
            if reservation.leaving_timestamp:
                return jsonify({'success': False, 'message': 'Spot already released'}), 400
            
            # Calculate cost and release spot
            spot = ParkingSpot.query.get(reservation.spot_id)
            lot = ParkingLot.query.get(spot.lot_id)
            
            reservation.leaving_timestamp = datetime.utcnow()
            duration = (reservation.leaving_timestamp - reservation.parking_timestamp).total_seconds() / 3600
            reservation.parking_cost = round(duration * lot.price, 2)
            
            spot.status = 'A'
            db.session.commit()
            
            # Send exit confirmation email
            try:
                from task.task import send_notification_via_channels
                
                # Get lot name and spot number
                lot_name = lot.prime_location_name if lot else (reservation.lot_name or 'N/A')
                spot_number = spot.spot_number if spot else (reservation.spot_number or 'N/A')
                vehicle_number = getattr(reservation, 'vehicle_number', 'N/A')
                
                # Format times
                entry_time = format_ist_time(reservation.parking_timestamp)
                exit_time = format_ist_time(reservation.leaving_timestamp)
                duration_str = f"{round(duration, 2)} hours"
                
                # Prepare email content
                subject = f'SmartPark - Parking Exit Confirmation'
                
                message_text = f"""
Dear {current_user.full_name},

Your parking session has ended successfully!

Parking Details:
- Location: {lot_name}
- Spot Number: {spot_number}
- Vehicle: {vehicle_number}
- Entry Time: {entry_time}
- Exit Time: {exit_time}
- Duration: {duration_str}
- Total Amount: ₹{round(reservation.parking_cost, 2)}

Thank you for using SmartPark!

Regards,
SmartPark Team
                """
                
                message_html = f"""
                <html>
                    <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
                        <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
                            <h2 style="color: #667eea;">🚗 SmartPark - Parking Exit Confirmation</h2>
                            
                            <p>Dear <strong>{current_user.full_name}</strong>,</p>
                            
                            <p>Your parking session has ended successfully!</p>
                            
                            <div style="background: #e3f2fd; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #2196F3;">
                                <h3 style="color: #1976D2; margin-top: 0;">Parking Details</h3>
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
                                        <td style="padding: 8px 0; font-weight: bold;">Exit Time:</td>
                                        <td style="padding: 8px 0;">{exit_time}</td>
                                    </tr>
                                    <tr>
                                        <td style="padding: 8px 0; font-weight: bold;">Duration:</td>
                                        <td style="padding: 8px 0;">{duration_str}</td>
                                    </tr>
                                    <tr style="border-top: 2px solid #1976D2;">
                                        <td style="padding: 12px 0; font-weight: bold; font-size: 1.1em;">Total Amount:</td>
                                        <td style="padding: 12px 0; font-weight: bold; font-size: 1.2em; color: #28a745;">₹{round(reservation.parking_cost, 2)}</td>
                                    </tr>
                                </table>
                            </div>
                            
                            <p style="text-align: center; margin: 30px 0;">
                                <a href="http://127.0.0.1:5000/user/dashboard" style="background: #667eea; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; display: inline-block;">
                                    View Parking History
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
                
                # Send email
                send_notification_via_channels(current_user, subject, message_text, message_html, ['email'])
                
            except Exception as e:
                # Log error but don't fail the release operation
                print(f"Error sending exit email: {str(e)}")
            
            return jsonify({
                'success': True,
                'message': 'Parking spot released successfully!',
                'duration_hours': round(duration, 2),
                'cost': round(reservation.parking_cost, 2),
                'release_time_ist': format_ist_time(reservation.leaving_timestamp)
            })
        
        except Exception as e:
            db.session.rollback()
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/user/summary', methods=['GET'])
    @auth_required()
    def user_summary():
        """User summary endpoint for chart data"""
        try:
            # Get parking lot usage data for the current user
            usage_data = db.session.query(
                ParkingLot.prime_location_name,
                func.sum(Reservation.parking_cost).label('total_spent'),
                func.count(Reservation.id).label('booking_count')
            ).join(ParkingSpot, ParkingLot.id == ParkingSpot.lot_id)\
            .join(Reservation, ParkingSpot.id == Reservation.spot_id)\
            .filter(Reservation.user_id == current_user.id)\
            .filter(Reservation.parking_cost.isnot(None))\
            .group_by(ParkingLot.id, ParkingLot.prime_location_name)\
            .all()
            
            # Check if user has no bookings or a new user
            user_has_bookings = db.session.query(Reservation).filter(
                Reservation.user_id == current_user.id
            ).first()
            
            if not user_has_bookings:
                return jsonify({'message': 'no parking summary'})
            
            # If no user-specific data, get general parking lot data
            if not usage_data:
                usage_data = db.session.query(
                    ParkingLot.prime_location_name,
                    func.sum(Reservation.parking_cost).label('total_spent'),
                    func.count(Reservation.id).label('booking_count')
                ).join(ParkingSpot, ParkingLot.id == ParkingSpot.lot_id)\
                .join(Reservation, ParkingSpot.id == Reservation.spot_id)\
                .filter(Reservation.parking_cost.isnot(None))\
                .group_by(ParkingLot.id, ParkingLot.prime_location_name)\
                .limit(10).all()
            
            # Format data for chart
            revenue_by_lot = []
            for lot_name, total_spent, booking_count in usage_data:
                revenue_by_lot.append({
                    'name': lot_name,
                    'revenue': float(total_spent) if total_spent else 0,
                    'bookings': booking_count
                })
            
            # If still no data, provide sample data
            if not revenue_by_lot:
                revenue_by_lot = [
                    {'name': 'Downtown Plaza', 'revenue': 2500, 'bookings': 15},
                    {'name': 'Mall Complex', 'revenue': 1850, 'bookings': 12},
                    {'name': 'Airport Terminal', 'revenue': 3200, 'bookings': 20},
                    {'name': 'Business District', 'revenue': 1575, 'bookings': 10},
                    {'name': 'Shopping Center', 'revenue': 1230, 'bookings': 8}
                ]
            
            summary_data = {
                'revenueByLot': revenue_by_lot,
                'totalUsage': sum(lot['revenue'] for lot in revenue_by_lot),
                'totalBookings': sum(lot['bookings'] for lot in revenue_by_lot)
            }
            
            return jsonify(summary_data)
        
        except Exception as e:
            print(f"Error in user summary: {str(e)}")
            return jsonify({'error': 'Failed to load summary data'}), 500

    @app.route('/user/send-history-email', methods=['POST'])
    @auth_required()
    def send_history_email():
        """Send user's complete parking history via email"""
        try:
            from task.task import send_user_history_email
            
            # Trigger the Celery task
            result = send_user_history_email.delay(current_user.id)
            
            return jsonify({
                'success': True,
                'message': 'Parking history email is being sent. Please check your inbox shortly.',
                'task_id': result.id
            })
        except Exception as e:
            print(f"Error triggering history email: {str(e)}")
            import traceback
            traceback.print_exc()
            return jsonify({
                'success': False,
                'message': f'Failed to send history email: {str(e)}'
            }), 500

    @app.route('/user/preferences', methods=['GET'])
    @auth_required()
    def get_user_preferences():
        """Get user notification preferences"""
        try:
            prefs = UserPreferences.query.filter_by(user_id=current_user.id).first()
            if not prefs:
                # Create default preferences
                prefs = UserPreferences(
                    user_id=current_user.id,
                    daily_reminder_enabled=True,
                    daily_reminder_time='18:00',
                    notification_channels='email'
                )
                db.session.add(prefs)
                db.session.commit()
            
            return jsonify({
                'daily_reminder_enabled': prefs.daily_reminder_enabled,
                'daily_reminder_time': prefs.daily_reminder_time,
                'notification_channels': prefs.notification_channels.split(','),
                'gchat_webhook_url': prefs.gchat_webhook_url or '',
                'last_parking_visit': prefs.last_parking_visit.isoformat() if prefs.last_parking_visit else None
            })
        except Exception as e:
            return jsonify({'error': str(e)}), 500

    @app.route('/user/preferences', methods=['PUT'])
    @auth_required()
    def update_user_preferences():
        """Update user notification preferences"""
        try:
            data = request.json
            prefs = UserPreferences.query.filter_by(user_id=current_user.id).first()
            
            if not prefs:
                prefs = UserPreferences(user_id=current_user.id)
                db.session.add(prefs)
            
            if 'daily_reminder_enabled' in data:
                prefs.daily_reminder_enabled = data['daily_reminder_enabled']
            
            if 'daily_reminder_time' in data:
                # Validate time format (HH:MM)
                time_str = data['daily_reminder_time']
                try:
                    hour, minute = map(int, time_str.split(':'))
                    if 0 <= hour <= 23 and 0 <= minute <= 59:
                        prefs.daily_reminder_time = time_str
                    else:
                        return jsonify({'error': 'Invalid time format. Use HH:MM (24-hour format)'}), 400
                except:
                    return jsonify({'error': 'Invalid time format. Use HH:MM (24-hour format)'}), 400
            
            if 'notification_channels' in data:
                channels = data['notification_channels']
                if isinstance(channels, list):
                    # Validate channels
                    valid_channels = ['email', 'sms', 'gchat']
                    if all(ch in valid_channels for ch in channels):
                        prefs.notification_channels = ','.join(channels)
                    else:
                        return jsonify({'error': f'Invalid channel. Allowed: {valid_channels}'}), 400
                else:
                    return jsonify({'error': 'notification_channels must be a list'}), 400
            
            if 'gchat_webhook_url' in data:
                prefs.gchat_webhook_url = data['gchat_webhook_url'] or None
            
            db.session.commit()
            
            return jsonify({'message': 'Preferences updated successfully'})
        except Exception as e:
            db.session.rollback()
            return jsonify({'error': str(e)}), 500
