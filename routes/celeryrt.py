from flask import Blueprint, jsonify, send_from_directory, request, current_app
from flask_security import auth_required, current_user, roles_required
from celery.result import AsyncResult
from task.task import generate_csv_export, client_csv_export
import os

celery_bp = Blueprint('celery', __name__, url_prefix='/api/celery')

@celery_bp.route('/export/all', methods=['POST'])
@roles_required('admin')
def export_all_csv():
    """Admin: Export all parking records"""
    try:
        # Check if Celery is available
        celery_app = current_app.extensions.get('celery')
        if not celery_app:
            return jsonify({
                "success": False,
                "error": "Celery worker is not running. Please start Celery worker."
            }), 503
        
        result = generate_csv_export.delay()
        return jsonify({
            "success": True,
            "task_id": result.id,
            "message": "CSV export started. Please wait..."
        })
    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({
            "success": False,
            "error": f"Failed to start export: {str(e)}"
        }), 500

@celery_bp.route('/export/user', methods=['POST'])
@auth_required()
def export_user_csv():
    """User: Export their own parking history"""
    try:
        result = client_csv_export.delay(current_user.id)
        return jsonify({
            "success": True,
            "task_id": result.id,
            "message": "CSV export started. Please wait..."
        })
    except Exception as e:
        return jsonify({
            "success": False,
            "error": str(e)
        }), 500

@celery_bp.route('/status/<task_id>')
@auth_required()
def check_task_status(task_id):
    """Check the status of a CSV export task"""
    try:
        # Get Celery app instance from Flask app
        celery_app = current_app.extensions.get('celery')
        if not celery_app:
            return jsonify({
                "status": "ERROR",
                "error": "Celery not initialized"
            }), 500
        
        result = AsyncResult(task_id, app=celery_app)
        
        if result.ready():
            if result.successful():
                return jsonify({
                    "status": "SUCCESS",
                    "result": result.result,
                    "ready": True
                })
            else:
                return jsonify({
                    "status": "FAILURE",
                    "error": str(result.result),
                    "ready": True
                })
        else:
            return jsonify({
                "status": "PENDING",
                "ready": False
            })
    except Exception as e:
        return jsonify({
            "status": "ERROR",
            "error": str(e)
        }), 500

@celery_bp.route('/download/<task_id>')
@auth_required()
def download_csv(task_id):
    """Download the generated CSV file"""
    try:
        # Get Celery app instance from Flask app
        celery_app = current_app.extensions.get('celery')
        if not celery_app:
            return jsonify({"error": "Celery not initialized"}), 500
        
        result = AsyncResult(task_id, app=celery_app)
        
        if result.ready() and result.successful():
            filename = result.result
            
            # Check if file exists
            file_path = os.path.join('static', filename)
            if os.path.exists(file_path):
                return send_from_directory('static', filename, 
                                         mimetype='text/csv',
                                         as_attachment=True,
                                         download_name=filename)
            else:
                return jsonify({"error": f"File not found: {filename}"}), 404
        else:
            if result.ready() and not result.successful():
                return jsonify({"error": f"Task failed: {result.result}"}), 400
            return jsonify({"error": "Task not completed yet"}), 400
            
    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500

