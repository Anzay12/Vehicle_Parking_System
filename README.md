

## Project Description

This project is a comprehensive web-based vehicle parking management application designed for efficient slot booking and management. The application supports two distinct user roles: **Admin** and **User**, each with dedicated login interfaces. Administrators can create parking lots, manage spots, track user performance, view comprehensive reports, and configure automated email notification schedules. Users can book parking spots, view their booking history, update profiles, and receive automated daily reminders and monthly parking reports via email. The system also allows users to request their complete parking history via email on-demand.

The application implements advanced features including automated email notifications using Celery task scheduling, CSV report generation, real-time dashboard with Redis caching, and timezone conversion for user-friendly timestamps. The system ensures data consistency through soft handling of deleted lots/spots in historical records.

**AI Usage:** AI was used for 4-6% of debugging and code optimization.

---

## Technologies Used

### Frontend
- **HTML5** - Structure and semantic markup
- **CSS3** - Styling and responsive design
- **JavaScript (ES6+)** - Dynamic UI interactions and API calls
- **Vue.js** - Component-based frontend architecture

### Backend
- **Python 3.12+** - Core programming language
- **Flask** - Web framework for API development
- **SQLAlchemy** - ORM for database operations
- **Flask-Security-Too** - Authentication and authorization framework

### Database
- **SQLite3** - Relational database management system
- **SQLAlchemy ORM** - Object-relational mapping for database interactions

### Authentication & Security
- **Flask-Security** - Session-based authentication
- **Role-based Access Control (RBAC)** - Admin and User role separation
- **Password Hashing** - Secure password storage using bcrypt

### Caching
- **Flask-Caching** - Caching framework
- **Redis** - In-memory data store for caching and task queue

### Task Scheduling and Asynchronous Jobs
- **Celery** - Distributed task queue
- **Celery Beat** - Periodic task scheduler
- **Redis** - Message broker and result backend for Celery

### Email Service
- **Flask-Mail** - Email sending functionality
- **MailHog** - Local SMTP server for email testing in development

### Development Environment
- **Visual Studio Code** - Primary IDE
- **Windows PowerShell** - Command-line interface
- **Git** - Version control system

---

## Database Schema Design

The application uses **SQLite3** as the database with **SQLAlchemy ORM** for object-relational mapping. The database schema consists of the following core entities:

### Core Models

1. **User Model**
   - Stores user authentication credentials and profile information
   - Fields: `id`, `email`, `password`, `full_name`, `mobile_number`, `address`, `pincode`, `active`, `fs_uniquifier`
   - Many-to-many relationship with `Role` model through `roles_users` association table
   - One-to-many relationship with `Reservation` model

2. **Role Model**
   - Defines user roles (admin, user)
   - Fields: `id`, `name`, `description`
   - Many-to-many relationship with `User` model

3. **ParkingLot Model**
   - Represents parking lot locations
   - Fields: `id`, `prime_location_name`, `price`, `address`, `pin_code`, `number_of_spots`, `created_at`
   - One-to-many relationship with `ParkingSpot` model

4. **ParkingSpot Model**
   - Represents individual parking spots within a lot
   - Fields: `id`, `lot_id`, `spot_number`, `status` ('A' = Available, 'O' = Occupied), `lot_name`, `created_at`
   - Foreign key relationship with `ParkingLot` (ondelete='SET NULL' for soft deletion)
   - One-to-many relationship with `Reservation` model
   - `lot_name` field stores snapshot for historical preservation when lot is deleted

5. **Reservation Model**
   - Tracks parking bookings and reservations
   - Fields: `id`, `user_id`, `spot_id`, `vehicle_number`, `parking_timestamp`, `leaving_timestamp`, `parking_cost`, `remarks`, `lot_name`, `spot_number`, `created_at`
   - Foreign key relationships with `User` (ondelete='CASCADE') and `ParkingSpot` (ondelete='SET NULL')
   - `lot_name` and `spot_number` fields store snapshots directly in reservations for historical preservation even when lots/spots are deleted

6. **UserPreferences Model**
   - Stores user-specific notification preferences
   - Fields: `id`, `user_id`, `daily_reminder_enabled`, `daily_reminder_time`, `notification_channels`, `gchat_webhook_url`, `last_parking_visit`, `created_at`, `updated_at`
   - One-to-one relationship with `User` model

7. **AdminSettings Model**
   - Stores global admin-configured notification settings
   - Fields: `id`, `daily_reminder_enabled`, `daily_reminder_time`, `monthly_report_enabled`, `monthly_report_day` (1-30), `monthly_report_time`, `updated_at`
   - Singleton model for system-wide notification configuration

### Database Relationships

- **User ↔ Role**: Many-to-many relationship via `roles_users` association table
- **User → Reservation**: One-to-many (user can have multiple reservations)
- **ParkingLot → ParkingSpot**: One-to-many (lot contains multiple spots)
- **ParkingSpot → Reservation**: One-to-many (spot can have multiple reservations over time)
- **User → UserPreferences**: One-to-one (each user has one preference record)

### Data Integrity Features

- **Foreign Keys**: Maintain referential integrity between related tables
- **Soft Deletion**: When lots/spots are deleted, related reservations preserve historical data through snapshot fields (`lot_name`, `spot_number`)
- **Cascade Deletes**: User deletion cascades to reservations and preferences
- **Status Field**: `ParkingSpot.status` field simplifies availability tracking ('A' for Available, 'O' for Occupied)

---

## File Structure

```
mad2vp/
├── README.md                    # Project documentation and report
├── app.py                       # Main Flask application entry point
├── config.py                    # Application configuration settings
├── extension.py                 # Flask extensions initialization (db, mail, security, cache)
├── cache.py                     # Redis caching configuration
├── celeryBeat.py                # Celery Beat scheduler configuration
├── celery_config.py             # Celery task schedule definitions
├── requirements.txt             # Python package dependencies
├── checksum.py                  # Utility for file integrity checks
├── database/
│   ├── __pycache__/            # Python cache files
│   ├── models.py               # SQLAlchemy database models
│   └── init.py                 # Database initialization
├── routes/
│   ├── __pycache__/            # Python cache files
│   ├── adminrt.py              # Admin API routes (lot management, user management, settings)
│   ├── authrt.py               # Authentication routes (login, register, logout)
│   ├── userrt.py               # User API routes (booking, profile, history)
│   └── celeryrt.py             # Celery task trigger routes
├── task/
│   ├── __pycache__/            # Python cache files
│   ├── celeryinit.py           # Celery app initialization
│   └── task.py                 # Celery background tasks (email notifications, CSV export)
├── template/
│   ├── admin/                  # Admin frontend Vue.js components
│   │   ├── ad_dashboard.js    # Admin dashboard component
│   │   ├── ad_navbar.js       # Admin navigation bar
│   │   ├── ad_park_lot.js     # Parking lot management component
│   │   ├── ad_man_us.js       # User management component
│   │   ├── ad_record.js       # Reservation records component
│   │   ├── ad_summary.js      # Summary statistics component
│   │   ├── ad_search.js       # Search functionality component
│   │   ├── ad_settings.js     # Admin notification settings component
│   │   └── ad_notifications.js # Notification management component
│   ├── user/                   # User frontend Vue.js components
│   │   ├── us_dash.js         # User dashboard component
│   │   ├── us_navbar.js       # User navigation bar
│   │   ├── us_profile.js      # User profile management
│   │   └── us_summary.js      # User summary component
│   ├── same/                   # Shared frontend components
│   │   ├── nav_comp.js        # Navigation component
│   │   ├── home_comp.js       # Home page component
│   │   ├── footer_comp.js     # Footer component
│   │   └── authentication.js  # Authentication component
│   └── main.js                # Main Vue.js application entry
├── mainn/
│   └── index.html              # Main HTML template
├── static/
│   └── css/                    # Stylesheet files
│       ├── global.css         # Global styles
│       ├── auth.css           # Authentication page styles
│       ├── dashboard.css      # Dashboard styles
│       ├── ad_dashboard.css   # Admin dashboard styles
│       ├── ad_navbar.css     # Admin navbar styles
│       ├── ad_summary.css    # Admin summary styles
│       ├── us_dashboard.css  # User dashboard styles
│       ├── records.css       # Records page styles
│       ├── navbar.css        # Navigation bar styles
│       ├── home.css          # Home page styles
│       └── footer.css         # Footer styles
├── instance/
│   └── parking.db             # SQLite database file
├── tools/
│   └── mailhog.exe           # MailHog executable for email testing
├── celerybeat-schedule.dat    # Celery Beat schedule persistence file
├── celerybeat-schedule.dir    # Celery Beat schedule directory
├── celerybeat-schedule.bak    # Celery Beat schedule backup
├── dump.rdb                   # Redis database dump file
├── start_all_services_complete.ps1  # PowerShell script to start all services
├── start_mailhog.ps1         # PowerShell script to start MailHog
├── stop_all_services.ps1      # PowerShell script to stop all services
└── venv/                      # Python virtual environment
```

---

## API Design

The application exposes **RESTful APIs** for various functionalities, implemented using Flask Blueprints for modularity and secured with role-based access control using Flask-Security decorators (`@roles_required`).

### Authentication APIs
- **POST `/api/auth/register`** - User registration
- **POST `/api/auth/login`** - User login (session-based)
- **POST `/api/auth/logout`** - User logout
- **GET `/api/auth/check`** - Check authentication status

### Admin APIs
- **POST `/api/admin/create_lot`** - Create new parking lot
- **GET `/api/admin/lots`** - Get all parking lots
- **PUT `/api/admin/update_lot/<lot_id>`** - Update parking lot details
- **DELETE `/api/admin/delete_lot/<lot_id>`** - Delete parking lot
- **GET `/api/admin/users`** - Get all users with statistics
- **GET `/api/admin/user/<user_id>`** - Get specific user details
- **PUT `/api/admin/update_user/<user_id>`** - Update user information
- **DELETE `/api/admin/delete_user/<user_id>`** - Delete user
- **GET `/api/admin/reservations`** - Get all reservations
- **GET `/api/admin/summary`** - Get dashboard summary statistics
- **GET `/api/admin/export_csv`** - Trigger CSV export of all bookings
- **GET `/api/admin/settings`** - Get admin notification settings
- **PUT `/api/admin/settings`** - Update admin notification settings
- **GET `/api/admin/search`** - Search users, lots, or reservations

### User APIs
- **GET `/api/user/dashboard`** - Get user dashboard data
- **GET `/api/user/profile`** - Get user profile
- **PUT `/api/user/profile`** - Update user profile
- **POST `/api/user/book`** - Book a parking spot
- **GET `/api/user/reservations`** - Get user's reservation history
- **POST `/api/user/leave`** - Mark parking spot as left
- **POST `/api/user/send-history-email`** - Request parking history via email
- **GET `/api/user/summary`** - Get user summary statistics

### Celery Task APIs
- **POST `/api/celery/trigger_csv`** - Manually trigger CSV export task
- **POST `/api/celery/trigger_daily`** - Manually trigger daily notification task
- **POST `/api/celery/trigger_monthly`** - Manually trigger monthly report task

### API Response Format
All API responses are returned in **JSON format** and are cached where appropriate using Redis to improve performance. Responses follow a consistent structure:
```json
{
  "success": true/false,
  "message": "Response message",
  "data": { ... }
}
```

### Security
- All admin routes are protected with `@roles_required('admin')` decorator
- All authenticated routes require `@auth_required` decorator
- Session-based authentication using Flask-Security
- CSRF protection enabled for form submissions

---

## Architecture and Features

### Architecture Description

The project follows a **modular Flask architecture** with clear separation of concerns:

- **Main Application**: Initialized in `app.py`, which sets up Flask app, extensions, CORS, and route registration
- **Route Organization**: All routes are organized in the `routes/` folder, separated into:
  - `adminrt.py` - Admin-specific routes (lot management, user management, settings)
  - `authrt.py` - Authentication routes (registration, login, logout)
  - `userrt.py` - User-specific routes (booking, profile, history)
  - `celeryrt.py` - Celery task trigger routes
- **Controllers**: Route logic (business logic) resides inside these route files
- **Templates**: Frontend templates are located in `mainn/index.html` (single-page application)
- **Static Assets**: JavaScript, CSS, and images are stored under `static/` directory
- **Database Models**: Defined in `database/models.py` using SQLAlchemy ORM
- **Background Tasks**: CSV export, email reminders, and scheduled notifications are handled using Celery in the `task/` directory
- **Frontend Components**: Vue.js components are organized in `template/` directory (admin, user, shared components)

### Features Description

#### Default Features
- **User Registration**: New users can register with email, password, full name, mobile number, address, and pincode
- **Login/Logout**: Session-based authentication using Flask-Security
- **Role-Based Access Control**: Two roles - Admin and User, with different access levels
- **Admin Features**:
  - Create, update, and delete parking lots
  - Monitor all reservations and user activity
  - View comprehensive reports and statistics
  - Manage users (view, update, delete)
  - Configure automated notification schedules
- **User Features**:
  - Book available parking spots
  - View booking history and current reservations
  - Update profile information
  - View personal parking statistics

#### Additional Features Implemented

1. **Automated Email Notifications using Celery**
   - **Daily Reminders**: Configurable daily email reminders sent to all users at admin-specified time
   - **Monthly Reports**: Automated monthly parking history reports sent on configurable day and time
   - **On-Demand History**: Users can request their complete parking history via email anytime
   - **Smart Content**: Daily reminders include active booking details if user has current reservation, otherwise general reminder message
   - **Comprehensive Reports**: Monthly reports include key metrics (total bookings, total cost, average duration) and detailed parking history table

2. **CSV Report Exporting**
   - Admin can export complete parking logs to CSV format
   - Includes all reservation details: user info, lot/spot details, timestamps, costs
   - Asynchronous generation using Celery tasks
   - Files stored in `static/exports/` directory

3. **Real-time Dashboard with Caching using Redis**
   - Dashboard statistics cached in Redis for improved performance
   - Cache invalidation on data updates
   - Real-time updates for reservations and availability
   - Summary statistics for both admin and user dashboards

4. **Timezone Conversion for User-friendly Timestamps**
   - All timestamps converted from UTC to IST (Indian Standard Time)
   - User-friendly date/time formatting (DD/MM/YYYY HH:MM:SS AM/PM)
   - Consistent timezone handling across all API responses

5. **Soft Handling of Deleted Lots/Spots for Data Consistency in Reports**
   - When parking lots or spots are deleted, historical reservation data is preserved
   - Snapshot fields (`lot_name`, `spot_number`) in Reservation model store original values
   - Reports and history remain accurate even after lot/spot deletion
   - Foreign key relationships use `ondelete='SET NULL'` to prevent data loss

6. **Admin Notification Settings**
   - Admin can configure daily reminder time (HH:MM format)
   - Admin can configure monthly report day (1-30) and time
   - Settings apply immediately (same-day for daily reminders)
   - Settings persisted in `AdminSettings` model

7. **User Preferences**
   - Users can have individual notification preferences
   - Support for multiple notification channels (email, SMS, Google Chat)
   - Last parking visit tracking

8. **Advanced Search Functionality**
   - Admin can search users, lots, or reservations
   - Search by various criteria (name, email, vehicle number, etc.)

---

## Security and Performance

### Security Features

- **Flask-Security Integration**: Comprehensive security framework with session-based authentication
- **Role-Based Access Control**: Routes protected with `@roles_required('admin')` and `@auth_required` decorators from Flask-Security
- **Password Hashing**: Secure password storage using bcrypt hashing algorithm
- **Session Management**: Secure session handling with Flask-Security
- **CSRF Protection**: Enabled for form submissions
- **Input Validation**: Server-side validation for all user inputs
- **SQL Injection Prevention**: SQLAlchemy ORM prevents SQL injection attacks
- **Foreign Key Constraints**: Database-level referential integrity

### Performance Optimizations

- **Redis Caching**: 
  - Dashboard statistics cached to reduce database queries
  - Cache invalidation on data updates
  - Improved response times for frequently accessed data
- **Asynchronous Task Processing**: 
  - CSV exports and email sending handled by Celery workers
  - Non-blocking operations for better user experience
- **Database Indexing**: 
  - Indexed fields on `User.email`, `User.mobile_number` for faster lookups
  - Foreign key indexes for efficient joins
- **Lazy Loading**: SQLAlchemy relationships use lazy loading to minimize initial query load
- **Connection Pooling**: SQLAlchemy connection pooling for efficient database connections

### API Response Format
All API responses are returned in **JSON format** and are cached where appropriate using Redis to improve performance. Error handling is implemented consistently across all endpoints.

---

## Running the Application

### Prerequisites
- Python 3.12+
- Redis Server (running on localhost:6379)
- MailHog (for local email testing)

### Step-by-Step Setup

1. **Start Redis Server**
   ```powershell
   redis-server
   ```

2. **Start MailHog** (for email testing)
   ```powershell
   cd tools
   .\mailhog.exe
   ```
   MailHog UI: http://localhost:8025

3. **Start Flask Application**
   ```powershell
   python app.py
   ```
   Application URL: http://localhost:5000

4. **Start Celery Worker** (in new terminal)
   ```powershell
   celery -A celeryBeat worker --loglevel=info --pool=solo
   ```

5. **Start Celery Beat** (in another new terminal)
   ```powershell
   celery -A celeryBeat beat --loglevel=info
   ```

### Default Admin Credentials
- **Email:** `admin@123`
- **Password:** `admin123`

---

## Video Link
[MAD_2_DEMO_VIDEO]

---

**Last Updated:** November 2025
