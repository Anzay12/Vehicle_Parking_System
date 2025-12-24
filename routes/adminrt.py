from flask import request, jsonify, make_response, current_app
from database.models import ParkingLot, ParkingSpot, User, Reservation, AdminSettings
from extension import db
from flask_security import auth_required, current_user, roles_required
from flask_security.utils import hash_password
from functools import wraps
from sqlalchemy import func
from datetime import datetime, timedelta
import io
import csv
from cache import cache

""" UTC time se IST time me convert admin"""
def format_ist_time(utc_time):
    if utc_time is None:
        return 'N/A'
    ist_time = convert_utc_to_ist(utc_time)
    return ist_time.strftime('%d/%m/%Y %I:%M:%S %p')

def convert_utc_to_ist(utc_time):
    if utc_time is None:
        return None
    ist_offset = timedelta(hours=5, minutes=30)
    return utc_time + ist_offset

def register_admin_routes(app):
    @app.route('/admin/create_lot', methods=['POST'])
    @roles_required('admin')
    def create_lot():
        try:
            data = request.json
            lot = ParkingLot(
                prime_location_name=data['prime_location_name'],
                price=data['price'],
                address=data['address'],
                pin_code=data['pin_code'],
                number_of_spots=data['number_of_spots']
            )
            
            db.session.add(lot)
            db.session.flush()
            
            for i in range(1, int(data['number_of_spots']) + 1):
                spot = ParkingSpot(
                    lot_id=lot.id,
                    spot_number=str(i),
                    status='A'
                )
                db.session.add(spot)
            
            db.session.commit()
            
            # Trigger notification to all users about new parking lot
            try:
                from task.task import notify_new_parking_lot
                notify_new_parking_lot.delay(lot.id)
            except Exception as e:
                print(f"Warning: Could not trigger new lot notification: {e}")
            
            # Invalidate cache
            cache.delete('admin_lots')
            cache.delete('user_lots')
            
            return jsonify({'message': 'Parking lot created successfully', 'lot_id': lot.id}), 201
            
        except Exception as e:
            db.session.rollback()
            return jsonify({'error': str(e)}), 500

    @app.route('/admin/lots/<int:lot_id>', methods=['DELETE'])
    @roles_required('admin')
    def delete_lot(lot_id):
        try:
            lot = ParkingLot.query.get_or_404(lot_id)
            
            # Check if ANY spot is currently occupied (status 'O')
            occupied_spots = any(spot.status == 'O' for spot in lot.spots)
            
            if occupied_spots:
                return jsonify({
                    'message': 'Cannot delete lot: Some spots are currently occupied'
                }), 400
            
            # Store lot information before deletion
            lot_name = lot.prime_location_name
            
            # Update all reservations to preserve history
            for spot in lot.spots:
                reservations = Reservation.query.filter_by(spot_id=spot.id).all()
                for reservation in reservations:
                    # Store the lot name and spot number in the reservation for history
                    reservation.lot_name = lot_name
                    reservation.spot_number = spot.spot_number
                    # Don't set spot_id to None yet, we'll handle this after
            
            # Update all spots to preserve history
            for spot in lot.spots:
                spot.lot_name = lot_name
                spot.lot_id = None  # Remove foreign key reference
            
            # Now we can safely delete the lot
            db.session.delete(lot)
            db.session.commit()

            # Invalidate cache
            from cache import cache
            cache.delete('admin_lots')
            
            return jsonify({'message': f'Parking lot "{lot_name}" deleted successfully'})
            
        except Exception as e:
            db.session.rollback()
            print(f"Error deleting lot: {str(e)}")
            return jsonify({'error': str(e)}), 500

    @app.route('/admin/lots', methods=['GET'])
    @roles_required('admin')
    @cache.cached(timeout=30, key_prefix='admin_lots')  #  Cache here
    def get_lots():
        try:
            # getting data from datbase (models.py)
            lots = ParkingLot.query.all()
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
        except Exception as e:
            return jsonify({'error': str(e)}), 500

    @app.route('/admin/lots/<int:lot_id>', methods=['GET'])
    @roles_required('admin')
    def get_lot_details(lot_id):
        try:
            lot = ParkingLot.query.get_or_404(lot_id)
            spots = ParkingSpot.query.filter_by(lot_id=lot_id).all()
            
            spots_sorted = sorted(spots, key=lambda x: int(x.spot_number) if x.spot_number and x.spot_number.isdigit() else 999)
            
            spots_data = []
            for spot in spots_sorted:
                spot_data = {
                    'id': spot.id,
                    'spot_number': spot.spot_number,
                    'status': spot.status
                }
                spots_data.append(spot_data)
            
            lot_details = {
                'id': lot.id,
                'prime_location_name': lot.prime_location_name,
                'price': lot.price,
                'address': lot.address,
                'pin_code': lot.pin_code,
                'number_of_spots': lot.number_of_spots,
                'available_spots': len([s for s in spots if s.status == 'A']),
                'spots': spots_data
            }
            
            return jsonify(lot_details), 200
            
        except Exception as e:
            print(f"Error in get_lot_details: {str(e)}")
            return jsonify({'error': str(e)}), 500

    @app.route('/admin/lots/<int:lot_id>', methods=['PUT'])
    @roles_required('admin')
    def update_lot(lot_id):
        try:
            lot = ParkingLot.query.get_or_404(lot_id)
            data = request.json
            
            print(f"Updating lot {lot_id} with data: {data}")
            
            # Update fields only if provided
            if 'prime_location_name' in data:
                lot.prime_location_name = data['prime_location_name']
            
            if 'price' in data:
                lot.price = float(data['price'])
                print(f"Price updated to: {lot.price}")
            
            if 'address' in data:
                lot.address = data['address']
            
            if 'pin_code' in data:
                lot.pin_code = data['pin_code']
            
            new_spot_count = data.get('number_of_spots')
            if new_spot_count and int(new_spot_count) != lot.number_of_spots:
                new_spot_count = int(new_spot_count)
                current_spots = len(lot.spots.all())
                
                if new_spot_count > current_spots:
                    for i in range(current_spots + 1, new_spot_count + 1):
                        spot = ParkingSpot(lot_id=lot.id, spot_number=str(i), status='A')
                        db.session.add(spot)
                        
                elif new_spot_count < current_spots:
                    spots_to_remove = current_spots - new_spot_count
                    all_spots = sorted(lot.spots.all(), key=lambda x: int(x.spot_number), reverse=True)
                    removable_spots = [s for s in all_spots if s.status == 'A'][:spots_to_remove]
                    
                    if len(removable_spots) < spots_to_remove:
                        return jsonify({
                            'success': False,
                            'message': 'Cannot reduce spots: Some spots are occupied'
                        }), 400
                    
                    for spot in removable_spots:
                        db.session.delete(spot)
                
                lot.number_of_spots = new_spot_count
            
            db.session.commit()
            
            # Invalidate cache after update
            try:
                cache.delete('admin_lots')
                cache.delete('user_lots')
            except:
                pass  # Cache might not be available
            
            return jsonify({
                'success': True,
                'message': 'Parking lot updated successfully'
            })
            
        except Exception as e:
            db.session.rollback()
            print(f"Error updating lot: {str(e)}")
            import traceback
            traceback.print_exc()
            return jsonify({
                'success': False,
                'message': f'Error updating parking lot: {str(e)}'
            }), 500

    @app.route('/admin/spots/<int:spot_id>/details', methods=['GET'])
    @roles_required('admin')
    def get_spot_details(spot_id):
        try:
            print(f"DEBUG: Getting details for spot {spot_id}")
            spot = ParkingSpot.query.get_or_404(spot_id)
            
            if spot.status == 'O':
                reservation = Reservation.query.filter_by(
                    spot_id=spot.id,
                    leaving_timestamp=None
                ).first()
                
                print(f"DEBUG: Found reservation: {reservation}")
                
                if reservation:
                    formatted_time = format_ist_time(reservation.parking_timestamp)
                    parking_time_utc = reservation.parking_timestamp
                    duration_hours = (datetime.utcnow() - parking_time_utc).total_seconds() / 3600
                    current_cost = duration_hours * spot.lot.price
                    
                    result = {
                        'customerId': reservation.user.full_name,
                        'vehicleNumber': getattr(reservation, 'vehicle_number', 'N/A'),
                        'parkingTime': formatted_time,
                        'estimatedCost': f'₹{current_cost:.2f}',
                        'userEmail': reservation.user.email,
                        'userName': reservation.user.full_name,
                        'duration': f'{duration_hours:.2f} hours'
                    }
                    
                    print(f"DEBUG: Returning result: {result}")
                    return jsonify(result)
            
            default_result = {
                'customerId': 'N/A',
                'vehicleNumber': 'N/A',
                'parkingTime': 'N/A',
                'estimatedCost': 'N/A',
                'userEmail': 'N/A',
                'userName': 'N/A',
                'duration': 'N/A'
            }
            
            return jsonify(default_result)
            
        except Exception as e:
            print(f"Error in get_spot_details: {str(e)}")
            return jsonify({'error': str(e)}), 500

    @app.route('/admin/lots/<int:lot_id>/spots/<int:spot_id>', methods=['DELETE'])
    @roles_required('admin')
    def delete_spot_with_renumber(lot_id, spot_id):
        try:
            lot = ParkingLot.query.get_or_404(lot_id)
            spot_to_delete = ParkingSpot.query.filter_by(id=spot_id, lot_id=lot_id).first_or_404()
            
            if spot_to_delete.status == 'O':
                return jsonify({
                    'message': 'Cannot delete occupied parking spot'
                }), 400
            
            deleted_spot_number = int(spot_to_delete.spot_number)
            db.session.delete(spot_to_delete)
            
            remaining_spots = ParkingSpot.query.filter_by(lot_id=lot_id).all()
            spots_to_renumber = [s for s in remaining_spots if int(s.spot_number) > deleted_spot_number]
            spots_to_renumber.sort(key=lambda x: int(x.spot_number))
            
            for spot in spots_to_renumber:
                current_number = int(spot.spot_number)
                spot.spot_number = str(current_number - 1)
            
            lot.number_of_spots = lot.number_of_spots - 1
            db.session.commit()
            
            # Return updated lot data
            updated_spots = ParkingSpot.query.filter_by(lot_id=lot_id).all()
            spots_sorted = sorted(updated_spots, key=lambda x: int(x.spot_number) if x.spot_number and x.spot_number.isdigit() else 999)
            
            spots_data = []
            for spot in spots_sorted:
                spots_data.append({
                    'id': spot.id,
                    'spot_number': spot.spot_number,
                    'status': spot.status
                })
            
            return jsonify({
                'success': True,
                'message': 'Spot deleted and remaining spots renumbered successfully',
                'deleted_spot_number': deleted_spot_number,
                'renumbered_count': len(spots_to_renumber),
                'updated_spots': spots_data,
                'new_total_spots': lot.number_of_spots
            }), 200
            
        except Exception as e:
            db.session.rollback()
            print(f"Error deleting spot: {str(e)}")
            return jsonify({'success': False, 'message': f'Error deleting spot: {str(e)}'}), 500

    @app.route('/admin/spots/<int:spot_id>/status', methods=['PUT'])
    @roles_required('admin')
    def update_spot_status(spot_id):
        try:
            spot = ParkingSpot.query.get_or_404(spot_id)
            data = request.json
            
            old_status = spot.status
            new_status = data.get('status', spot.status)
            
            if new_status not in ['A', 'O', 'M']:
                return jsonify({'message': 'Invalid status'}), 400
            
            spot.status = new_status
            db.session.commit()
            
            return jsonify({'message': f'Spot status updated from {old_status} to {new_status}'})
            
        except Exception as e:
            db.session.rollback()
            return jsonify({'message': f'Error updating spot status: {str(e)}'}), 500

    @app.route('/admin/users', methods=['GET'])
    @roles_required('admin')
    def get_users():
        try:
            users = User.query.all()
            users_data = [{
                'id': user.id,
                'email': user.email,
                'full_name': user.full_name,
                'mobile_number': user.mobile_number,
                'address': user.address,
                'pincode': user.pincode,
                'active': user.active,
                'role': user.roles[0].name if user.roles else 'user',
                'active_reservations': len([r for r in user.reservations if not r.leaving_timestamp]),
                'total_reservations': len(user.reservations.all()),
                'total_spent': sum([r.parking_cost or 0 for r in user.reservations if r.parking_cost])
            } for user in users]
            
            return jsonify(users_data)
        except Exception as e:
            return jsonify({'error': str(e)}), 500

    @app.route('/admin/users/<int:user_id>', methods=['GET'])
    @roles_required('admin')
    def get_user_details(user_id):
        try:
            user = User.query.get_or_404(user_id)
            reservations = user.reservations.order_by(Reservation.parking_timestamp.desc()).all()
            
            user_details = {
                'id': user.id,
                'email': user.email,
                'full_name': user.full_name,
                'mobile_number': user.mobile_number,
                'address': user.address,
                'pincode': user.pincode,
                'active': user.active,
                'role': user.roles[0].name if user.roles else 'user',
                'reservations': [{
                    'id': r.id,
                    'lot_name': r.spot.lot.prime_location_name,
                    'parking_timestamp': format_ist_time(r.parking_timestamp),
                    'leaving_timestamp': format_ist_time(r.leaving_timestamp) if r.leaving_timestamp else None,
                    'cost': r.parking_cost
                } for r in reservations]
            }
            
            return jsonify(user_details)
        except Exception as e:
            return jsonify({'error': str(e)}), 500

    @app.route('/admin/users/<int:user_id>/status', methods=['PUT'])
    @roles_required('admin')
    def update_user_status(user_id):
        try:
            user = User.query.get_or_404(user_id)
            data = request.json
            
            user.active = data.get('active', user.active)
            db.session.commit()
            
            return jsonify({'message': 'User status updated successfully'})
        except Exception as e:
            db.session.rollback()
            return jsonify({'error': str(e)}), 500

    @app.route('/admin/search', methods=['GET'])
    @roles_required('admin')
    def admin_search():
        query = request.args.get('q', '').strip()
        
        if len(query) < 2:
            return jsonify({
                'users': [],
                'parkingLots': [],
                'reservations': []
            })
        
        try:
            users = User.query.filter(
                db.or_(
                    User.full_name.ilike(f'%{query}%'),
                    User.email.ilike(f'%{query}%'),
                    User.mobile_number.ilike(f'%{query}%')
                )
            ).limit(10).all()
            
            parking_lots = ParkingLot.query.filter(
                db.or_(
                    ParkingLot.prime_location_name.ilike(f'%{query}%'),
                    ParkingLot.address.ilike(f'%{query}%'),
                    ParkingLot.pin_code.ilike(f'%{query}%')
                )
            ).limit(10).all()
            
            reservations = db.session.query(Reservation).join(User).join(ParkingSpot).join(ParkingLot).filter(
                db.or_(
                    User.full_name.ilike(f'%{query}%'),
                    User.email.ilike(f'%{query}%'),
                    ParkingLot.prime_location_name.ilike(f'%{query}%')
                )
            ).limit(10).all()
            
            search_results = {
                'users': [{
                    'id': user.id,
                    'full_name': user.full_name,
                    'email': user.email,
                    'active': user.active,
                    'mobile_number': user.mobile_number
                } for user in users],
                
                'parkingLots': [{
                    'id': lot.id,
                    'prime_location_name': lot.prime_location_name,
                    'address': lot.address,
                    'number_of_spots': lot.number_of_spots,
                    'available_spots': len([s for s in lot.spots if s.status == 'A'])
                } for lot in parking_lots],
                
                'reservations': [{
                    'id': res.id,
                    'user_name': res.user.full_name,
                    'lot_name': res.spot.lot.prime_location_name,
                    'parking_timestamp': res.parking_timestamp.isoformat(),
                    'parking_cost': res.parking_cost
                } for res in reservations]
            }
            
            return jsonify(search_results)
            
        except Exception as e:
            return jsonify({
                'users': [],
                'parkingLots': [],
                'reservations': [],
                'error': str(e)
            }), 500

    @app.route('/admin/stats', methods=['GET'])
    @roles_required('admin')
    def get_dashboard_stats():
        try:
            total_lots = ParkingLot.query.count()
            total_spots = db.session.query(ParkingSpot).count()
            total_users = User.query.filter(User.roles.any(name='user')).count()
            occupied_spots = ParkingSpot.query.filter_by(status='O').count()
            
            stats = {
                'total_lots': total_lots,
                'total_spots': total_spots,
                'total_users': total_users,
                'occupied_spots': occupied_spots,
                'available_spots': total_spots - occupied_spots
            }
            
            return jsonify(stats)
        except Exception as e:
            return jsonify({'error': str(e)}), 500

    @app.route('/admin/profile', methods=['GET'])
    @roles_required('admin')
    def get_admin_profile():
        try:
            admin_user = current_user
            
            profile_data = {
                'id': admin_user.id,
                'email': admin_user.email,
                'full_name': admin_user.full_name,
                'address': admin_user.address,
                'pincode': admin_user.pincode,
                'role': admin_user.roles[0].name.title() if admin_user.roles else 'Admin',
                'member_since': admin_user.created_at.strftime('%B %d, %Y') if hasattr(admin_user, 'created_at') and admin_user.created_at else 'May 24, 2025'
            }
            
            return jsonify(profile_data)
        except Exception as e:
            return jsonify({'error': str(e)}), 500

    @app.route('/admin/profile', methods=['PUT'])
    @roles_required('admin')
    def update_admin_profile():
        try:
            data = request.json
            admin_user = current_user
            
            # to update the information of the admin
            if 'full_name' in data:
                admin_user.full_name = data['full_name']
            
            if 'email' in data:
                admin_user.email = data['email']
            
            if 'address' in data:
                admin_user.address = data['address']
            
            if 'pincode' in data:
                admin_user.pincode = data['pincode']
            
            if 'password' in data and data['password'].strip():
                admin_user.password = hash_password(data['password'])
            
            db.session.commit()
            
            return jsonify({'message': 'Profile updated successfully'})
            
        except Exception as e:
            db.session.rollback()
            return jsonify({'message': f'Error updating profile: {str(e)}'}), 500

    @app.route('/admin/summary', methods=['GET'])
    @roles_required('admin')
    def get_admin_summary():
        try:
            # Calculating actual sales from completed reservations grouped by parking lot(admin summary)
            revenue_query = db.session.query(
                ParkingLot.prime_location_name.label('lot_name'),
                func.sum(Reservation.parking_cost).label('total_revenue')
            ).join(
                ParkingSpot, ParkingLot.id == ParkingSpot.lot_id
            ).join(
                Reservation, ParkingSpot.id == Reservation.spot_id
            ).filter(
                Reservation.leaving_timestamp.isnot(None),
                Reservation.parking_cost.isnot(None)
            ).group_by(
                ParkingLot.id, ParkingLot.prime_location_name
            ).all()
            
            print(f"Revenue query results: {revenue_query}")
            
            # It transforms raw database results into a clean list of name-revenue pairs
            revenue_by_lot = []
            for lot_name, total_revenue in revenue_query:
                revenue_by_lot.append({
                    'name': lot_name,
                    'revenue': float(total_revenue) if total_revenue else 0.0
                })
            
            print(f"Formatted revenue data: {revenue_by_lot}")
            
            # If koi bhi revenue data nhi hai toh sre parking lot 0 revenue ho jyege..................
            if not revenue_by_lot:
                print("No completed reservations found, getting all lots with zero revenue")
                all_lots = ParkingLot.query.all()
                if all_lots:
                    for lot in all_lots:
                        revenue_by_lot.append({
                            'name': lot.prime_location_name,
                            'revenue': 0.0
                        })
                else:
                    # If no parking lots exist toh sample data de doh
                    print("No parking lots found, creating sample data")
                    revenue_by_lot = [
                        {'name': 'Create Parking Lots', 'revenue': 0},
                        {'name': 'To See Real Data', 'revenue': 0}
                    ]
            
            # Calculate additional summary statistics
            total_revenue = sum(lot['revenue'] for lot in revenue_by_lot)
            total_completed_reservations = db.session.query(Reservation).filter(
                Reservation.leaving_timestamp.isnot(None)
            ).count()
            active_reservations = db.session.query(Reservation).filter(
                Reservation.leaving_timestamp.is_(None)
            ).count()
            
            summary_data = {
                'success': True,
                'revenueByLot': revenue_by_lot,
                'totalRevenue': total_revenue,
                'totalCompletedReservations': total_completed_reservations,
                'activeReservations': active_reservations,
                'message': 'Revenue data retrieved successfully'
            }
            
            print(f"Summary stats - Total Revenue: {total_revenue}, Completed: {total_completed_reservations}, Active: {active_reservations}")
            
            return jsonify(summary_data)
            
        except Exception as e:
            print(f"Error in admin summary: {str(e)}")
            import traceback
            traceback.print_exc()
            
            # error return krrega empty dataa ke saath
            return jsonify({
                'success': False,
                'revenueByLot': [
                    {'name': 'Error Loading Data', 'revenue': 0}
                ],
                'totalRevenue': 0,
                'totalCompletedReservations': 0,
                'activeReservations': 0,
                'error': str(e),
                'message': 'Failed to retrieve revenue data'
            }), 500

    # route to get detailed revenue breakdown
    @app.route('/admin/revenue-details', methods=['GET'])
    @roles_required('admin')
    def get_revenue_details():
        try:
            # Get detailed sales info..........
            detailed_query = db.session.query(
                ParkingLot.prime_location_name,
                ParkingLot.price,
                func.count(Reservation.id).label('total_bookings'),
                func.sum(Reservation.parking_cost).label('total_revenue'),
                func.avg(Reservation.parking_cost).label('avg_revenue_per_booking')
            ).join(
                ParkingSpot, ParkingLot.id == ParkingSpot.lot_id
            ).join(
                Reservation, ParkingSpot.id == Reservation.spot_id
            ).filter(
                Reservation.leaving_timestamp.isnot(None),
                Reservation.parking_cost.isnot(None)
            ).group_by(
                ParkingLot.id, ParkingLot.prime_location_name, ParkingLot.price
            ).all()
            
            revenue_details = []
            for lot_name, hourly_rate, bookings, revenue, avg_revenue in detailed_query:
                revenue_details.append({
                    'lot_name': lot_name,
                    'hourly_rate': float(hourly_rate),
                    'total_bookings': bookings,
                    'total_revenue': float(revenue) if revenue else 0.0,
                    'avg_revenue_per_booking': float(avg_revenue) if avg_revenue else 0.0
                })
            
            result = {
                'success': True,
                'revenue_details': revenue_details
            }
            
            return jsonify(result)
            
        except Exception as e:
            print(f"Error in revenue details: {str(e)}")
            return jsonify({
                'success': False,
                'error': str(e)
            }), 500

    @app.route('/admin/records', methods=['GET'])
    @roles_required('admin')
    def get_parking_records():
        try:
            page = request.args.get('page', 1, type=int)
            per_page = request.args.get('per_page', 20, type=int)
            search = request.args.get('search', '', type=str)
            status_filter = request.args.get('status', 'all', type=str)
            
            # Modified query to handle deleted lots
            query = db.session.query(Reservation).join(User).outerjoin(ParkingSpot).outerjoin(ParkingLot)
            
            # search functioning
            if search:
                query = query.filter(
                    db.or_(
                        User.full_name.ilike(f'%{search}%'),
                        User.email.ilike(f'%{search}%'),
                        db.or_(
                            ParkingLot.prime_location_name.ilike(f'%{search}%'),
                            Reservation.lot_name.ilike(f'%{search}%')  # Search in stored lot name too
                        ),
                        Reservation.vehicle_number.ilike(f'%{search}%')
                    )
                )
            
            # status batyega active/completed
            if status_filter == 'active':
                query = query.filter(Reservation.leaving_timestamp.is_(None))
            elif status_filter == 'completed':
                query = query.filter(Reservation.leaving_timestamp.isnot(None))
            
            # Order by latest first
            query = query.order_by(Reservation.parking_timestamp.desc())
            
            # Paginate results
            paginated_records = query.paginate(
                page=page,
                per_page=per_page,
                error_out=False
            )
            
            records = []
            for reservation in paginated_records.items:
                # Calculate duration and status
                if reservation.leaving_timestamp:
                    duration = (reservation.leaving_timestamp - reservation.parking_timestamp).total_seconds() / 3600
                    status = 'Completed'
                    cost = reservation.parking_cost or 0
                else:
                    duration = (datetime.utcnow() - reservation.parking_timestamp).total_seconds() / 3600
                    status = 'Active'
                    # For active reservations, we need to get the current price
                    if reservation.spot and reservation.spot.lot:
                        cost = duration * reservation.spot.lot.price
                    else:
                        cost = 0  # If lot is deleted, we can't calculate current cost
                
                # Get lot name - prefer stored name if lot is deleted
                lot_name = reservation.lot_name if reservation.lot_name else (
                    reservation.spot.lot.prime_location_name if reservation.spot and reservation.spot.lot else 'Deleted Lot'
                )
                
                # Get spot number - prefer stored number if available
                spot_number = reservation.spot_number if reservation.spot_number else (
                    reservation.spot.spot_number if reservation.spot else 'N/A'
                )
                
                records.append({
                    'id': reservation.id,
                    'user_name': reservation.user.full_name,
                    'user_email': reservation.user.email,
                    'lot_name': lot_name,
                    'spot_number': spot_number,
                    'vehicle_number': getattr(reservation, 'vehicle_number', 'N/A'),
                    'parking_timestamp': reservation.parking_timestamp.isoformat(),
                    'leaving_timestamp': reservation.leaving_timestamp.isoformat() if reservation.leaving_timestamp else None,
                    'duration_hours': round(duration, 2),
                    'cost': round(cost, 2),
                    'status': status,
                    'formatted_parking_time': format_ist_time(reservation.parking_timestamp),
                    'formatted_leaving_time': format_ist_time(reservation.leaving_timestamp) if reservation.leaving_timestamp else 'Still Parked'
                })
            
            records_data = {
                'success': True,
                'records': records,
                'pagination': {
                    'page': paginated_records.page,
                    'pages': paginated_records.pages,
                    'per_page': paginated_records.per_page,
                    'total': paginated_records.total,
                    'has_next': paginated_records.has_next,
                    'has_prev': paginated_records.has_prev
                },
                'summary': {
                    'total_records': paginated_records.total,
                    'active_reservations': db.session.query(Reservation).filter(Reservation.leaving_timestamp.is_(None)).count(),
                    'completed_reservations': db.session.query(Reservation).filter(Reservation.leaving_timestamp.isnot(None)).count(),
                    'total_revenue': db.session.query(func.sum(Reservation.parking_cost)).filter(Reservation.parking_cost.isnot(None)).scalar() or 0
                }
            }
            
            return jsonify(records_data)
            
        except Exception as e:
            print(f"Error in get_parking_records: {str(e)}")
            import traceback
            traceback.print_exc()
            return jsonify({
                'success': False,
                'error': str(e),
                'records': [],
                'pagination': {},
                'summary': {}
            }), 500

    @app.route('/admin/notifications/send-daily', methods=['POST'])
    @roles_required('admin')
    def send_daily_reminders():
        """Manually trigger daily reminders for all eligible users"""
        try:
            from task.task import dispatch_daily_notification
            
            # Trigger the task
            result = dispatch_daily_notification.delay()
            
            return jsonify({
                'success': True,
                'message': 'Daily reminders are being sent to all eligible users.',
                'task_id': result.id
            })
        except Exception as e:
            print(f"Error triggering daily reminders: {str(e)}")
            import traceback
            traceback.print_exc()
            return jsonify({
                'success': False,
                'message': f'Failed to trigger daily reminders: {str(e)}'
            }), 500

    @app.route('/admin/notifications/send-monthly', methods=['POST'])
    @roles_required('admin')
    def send_monthly_reports():
        """Manually trigger monthly reports for all users"""
        try:
            from task.task import dispatch_monthly_user_report
            
            # Trigger the task
            result = dispatch_monthly_user_report.delay()
            
            return jsonify({
                'success': True,
                'message': 'Monthly reports are being sent to all users with activity.',
                'task_id': result.id
            })
        except Exception as e:
            print(f"Error triggering monthly reports: {str(e)}")
            import traceback
            traceback.print_exc()
            return jsonify({
                'success': False,
                'message': f'Failed to trigger monthly reports: {str(e)}'
            }), 500

    @app.route('/admin/settings', methods=['GET'])
    @roles_required('admin')
    def get_admin_settings():
        """Get admin notification settings"""
        try:
            from database.models import AdminSettings
            
            settings = AdminSettings.query.first()
            if not settings:
                # Create default settings
                settings = AdminSettings(
                    daily_reminder_enabled=True,
                    daily_reminder_time='18:00',
                    monthly_report_enabled=True,
                    monthly_report_day=1,
                    monthly_report_time='09:00'
                )
                db.session.add(settings)
                db.session.commit()
            
            return jsonify({
                'daily_reminder_enabled': settings.daily_reminder_enabled,
                'daily_reminder_time': settings.daily_reminder_time,
                'monthly_report_enabled': settings.monthly_report_enabled,
                'monthly_report_day': settings.monthly_report_day,
                'monthly_report_time': settings.monthly_report_time
            })
        except Exception as e:
            print(f"Error getting admin settings: {str(e)}")
            return jsonify({
                'error': str(e)
            }), 500

    @app.route('/admin/settings', methods=['PUT'])
    @roles_required('admin')
    def update_admin_settings():
        """Update admin notification settings"""
        try:
            data = request.json
            print(f"DEBUG: Received settings data: {data}")  # Debug logging
            print(f"DEBUG: Request method: {request.method}")
            print(f"DEBUG: Current user: {current_user.email if current_user.is_authenticated else 'Not authenticated'}")
            
            if not data:
                return jsonify({
                    'success': False,
                    'message': 'No data provided'
                }), 400
            
            settings = AdminSettings.query.first()
            
            if not settings:
                print("DEBUG: Creating new AdminSettings record")
                settings = AdminSettings(
                    daily_reminder_enabled=True,
                    daily_reminder_time='18:00',
                    monthly_report_enabled=True,
                    monthly_report_day=1,
                    monthly_report_time='09:00'
                )
                db.session.add(settings)
            
            # Update settings with validation
            if 'daily_reminder_enabled' in data:
                settings.daily_reminder_enabled = bool(data['daily_reminder_enabled'])
                print(f"DEBUG: Updated daily_reminder_enabled to {settings.daily_reminder_enabled}")
            
            if 'daily_reminder_time' in data:
                # Validate time format (HH:MM)
                time_str = str(data['daily_reminder_time']).strip()
                try:
                    # Handle both "HH:MM" and "HHMM" formats
                    if ':' not in time_str and len(time_str) == 4:
                        time_str = f"{time_str[:2]}:{time_str[2:]}"
                    
                    if len(time_str) == 5 and time_str[2] == ':':
                        hour, minute = map(int, time_str.split(':'))
                        if 0 <= hour <= 23 and 0 <= minute <= 59:
                            settings.daily_reminder_time = time_str
                            print(f"DEBUG: Updated daily_reminder_time to {settings.daily_reminder_time}")
                        else:
                            raise ValueError("Time out of range")
                    else:
                        raise ValueError("Invalid time format")
                except (ValueError, AttributeError) as e:
                    print(f"DEBUG: Time validation error: {e}")
                    return jsonify({
                        'success': False,
                        'message': f'Invalid daily reminder time format. Use HH:MM (24-hour format). Error: {str(e)}'
                    }), 400
            
            if 'monthly_report_enabled' in data:
                settings.monthly_report_enabled = bool(data['monthly_report_enabled'])
                print(f"DEBUG: Updated monthly_report_enabled to {settings.monthly_report_enabled}")
            
            if 'monthly_report_day' in data:
                try:
                    day = int(data['monthly_report_day'])
                    if 1 <= day <= 30:
                        settings.monthly_report_day = day
                        print(f"DEBUG: Updated monthly_report_day to {settings.monthly_report_day}")
                    else:
                        return jsonify({
                            'success': False,
                            'message': 'Monthly report day must be between 1 and 30'
                        }), 400
                except (ValueError, TypeError):
                    return jsonify({
                        'success': False,
                        'message': 'Invalid monthly report day. Must be a number between 1 and 30'
                    }), 400
            
            if 'monthly_report_time' in data:
                # Validate time format (HH:MM)
                time_str = str(data['monthly_report_time']).strip()
                try:
                    # Handle both "HH:MM" and "HHMM" formats
                    if ':' not in time_str and len(time_str) == 4:
                        time_str = f"{time_str[:2]}:{time_str[2:]}"
                    
                    if len(time_str) == 5 and time_str[2] == ':':
                        hour, minute = map(int, time_str.split(':'))
                        if 0 <= hour <= 23 and 0 <= minute <= 59:
                            settings.monthly_report_time = time_str
                            print(f"DEBUG: Updated monthly_report_time to {settings.monthly_report_time}")
                        else:
                            raise ValueError("Time out of range")
                    else:
                        raise ValueError("Invalid time format")
                except (ValueError, AttributeError) as e:
                    print(f"DEBUG: Time validation error: {e}")
                    return jsonify({
                        'success': False,
                        'message': f'Invalid monthly report time format. Use HH:MM (24-hour format). Error: {str(e)}'
                    }), 400
            
            db.session.commit()
            print("DEBUG: Settings saved successfully")
            
            # Check if we should trigger immediately
            try:
                from datetime import datetime
                current_time = datetime.now()
                current_minutes = current_time.hour * 60 + current_time.minute
                
                # Parse new time
                new_time_str = settings.daily_reminder_time
                new_hour, new_minute = map(int, new_time_str.split(':'))
                new_minutes = new_hour * 60 + new_minute
                
                # If new time is in the past today, trigger immediately
                # If new time is within 2 minutes, also trigger immediately
                time_diff = new_minutes - current_minutes
                
                if time_diff < 0:
                    # Time has passed today, trigger immediately
                    print(f"DEBUG: Configured time ({new_time_str}) has passed. Triggering immediately.")
                    try:
                        # Get celery instance from Flask app extensions
                        celery_app = current_app.extensions.get('celery')
                        if celery_app:
                            from task.task import dispatch_daily_notification
                            # Trigger the task asynchronously
                            result = dispatch_daily_notification.delay()
                        else:
                            raise Exception("Celery not initialized")
                        print(f"DEBUG: Task triggered with ID: {result.id}")
                        return jsonify({
                            'success': True,
                            'message': f'Settings saved! Since {new_time_str} has passed today, emails are being sent now. Check MailHog in a few seconds.',
                            'triggered_now': True
                        })
                    except Exception as task_error:
                        print(f"DEBUG: Could not trigger task immediately: {task_error}")
                        import traceback
                        traceback.print_exc()
                        return jsonify({
                            'success': True,
                            'message': f'Settings saved! Since {new_time_str} has passed today, please run: python trigger_daily_reminders_now.py',
                            'triggered_now': False
                        })
                elif time_diff <= 2:
                    # Time is very close (within 2 minutes), trigger immediately
                    print(f"DEBUG: Configured time ({new_time_str}) is within 2 minutes. Triggering immediately.")
                    try:
                        # Get celery instance from Flask app extensions
                        celery_app = current_app.extensions.get('celery')
                        if celery_app:
                            from task.task import dispatch_daily_notification
                            result = dispatch_daily_notification.delay()
                        else:
                            raise Exception("Celery not initialized")
                        print(f"DEBUG: Task triggered with ID: {result.id}")
                        return jsonify({
                            'success': True,
                            'message': f'Settings saved! Since {new_time_str} is very close, emails are being sent now. Check MailHog in a few seconds.',
                            'triggered_now': True
                        })
                    except Exception as task_error:
                        print(f"DEBUG: Could not trigger task immediately: {task_error}")
                        import traceback
                        traceback.print_exc()
                        return jsonify({
                            'success': True,
                            'message': f'Settings saved! Emails will be sent at {new_time_str} today.',
                            'triggered_now': False
                        })
                else:
                    # Time is in future - will trigger automatically
                    print(f"DEBUG: Configured time ({new_time_str}) is {time_diff} minutes away. Will trigger automatically at that time.")
                    return jsonify({
                        'success': True,
                        'message': f'Settings saved! Emails will be sent automatically at {new_time_str} today. Make sure Celery Beat is running!',
                        'triggered_now': False,
                        'next_send': f'{new_time_str} today'
                    })
            except Exception as e:
                print(f"DEBUG: Could not calculate time difference: {e}")
                return jsonify({
                    'success': True,
                    'message': 'Settings updated successfully! Please ensure Celery Beat is running for automatic emails.'
                })
        except Exception as e:
            db.session.rollback()
            print(f"ERROR: Error updating admin settings: {str(e)}")
            import traceback
            traceback.print_exc()
            return jsonify({
                'success': False,
                'message': f'Failed to update settings: {str(e)}'
            }), 500

    