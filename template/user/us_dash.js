// Custom Parking Dashboard Component - Original implementation rewritten for uniqueness

window.ParkingDashboard = {
    name: 'ParkingDashboard',
    data() {
        return {
            dashboardStats: [
                { icon: 'fa-car', label: 'Current Reservations', value: 0, color: 'stat-gradient-1' },
                { icon: 'fa-history', label: 'All Bookings', value: 0, color: 'stat-gradient-2' },
                { icon: 'fa-rupee-sign', label: 'Total Expenditure', value: 0, color: 'stat-gradient-3' },
                { icon: 'fa-clock', label: 'Parking Time', value: 0, color: 'stat-gradient-4' }
            ],
            currentReservation: null,
            pastReservations: [],
            fullLotList: [],
            filteredLots: [],
            searchTerm: '',
            isLoading: false,
            errorMessage: null,
            successNotification: '',
            displayFlash: false,
            reservationDialogVisible: false,
            releaseDialogVisible: false,
            chosenReservation: null,
            ongoingCost: 0,
            parkingTime: 0,
            exportingCsv: false,
            sendingEmail: false
        };
    },

    template: `
        <div class="container-fluid py-0 parking-dashboard-bg" style="margin-top: -35px;">
            <!-- Notification Alert -->
            <div v-if="displayFlash" class="alert alert-success alert-dismissible fade show" role="alert">
                <i class="fas fa-check-circle me-2"></i>{{ successNotification }}
                <button type="button" class="btn-close" @click="displayFlash = false"></button>
            </div>

            <!-- Error Message -->
            <div v-if="errorMessage" class="alert alert-danger alert-dismissible fade show" role="alert">
                <i class="fas fa-exclamation-triangle me-2"></i>{{ errorMessage }}
                <button type="button" class="btn-close" @click="errorMessage = null"></button>
            </div>

            <!-- Greeting Section -->
            <div class="row mb-4" style="margin-top: 0;">
                <div class="col-12">
                    <div class="card border-0 shadow-sm" style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);">
                        <div class="card-body text-white text-center py-4">
                            <h2 class="fw-bold mb-2">
                                <i class="fas fa-user-circle me-2"></i>Hello, {{ retrieveUserName() }}!
                            </h2>
                            <p class="mb-0 opacity-75">Handle your parking bookings and check your activity</p>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Statistics Overview -->
            <div class="row g-4 mb-4">
                <div v-for="(stat, index) in dashboardStats" :key="index" class="col-lg-3 col-md-6">
                    <div :class="'card stat-card border-0 text-white ' + stat.color">
                        <div class="card-body d-flex flex-column align-items-center justify-content-center">
                            <i :class="'fas ' + stat.icon + ' fa-3x mb-2'"></i>
                            <h2 class="fw-bold mb-1">{{ stat.value }}</h2>
                            <div class="mb-0">{{ stat.label }}</div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Ongoing Reservation Section -->
            <div v-if="currentReservation" class="card mb-4 border-0 shadow-sm">
                <div class="card-header d-flex justify-content-between align-items-center bg-dashboard-header text-white">
                    <span><i class="fas fa-car me-2"></i>Ongoing Parking Reservation</span>
                </div>
                <div class="card-body bg-light">
                    <div class="row align-items-center">
                        <div class="col-md-8">
                            <h5 class="fw-bold text-primary mb-2">{{ currentReservation.lot_name }}</h5>
                            <p class="text-muted mb-1">
                                <i class="fas fa-clock me-2"></i>Parked from: {{ formatTimestamp(currentReservation.parking_timestamp || currentReservation.parking_timestamp_formatted) }}
                            </p>
                            <p class="text-muted mb-1">
                                <i class="fas fa-car me-2"></i>Vehicle: {{ currentReservation.vehicle_number }}
                            </p>
                            <p class="text-success fw-bold mb-0">
                                <i class="fas fa-rupee-sign me-2"></i>Current Charge: ₹{{ currentReservation.current_cost }}
                            </p>
                        </div>
                        <div class="col-md-4 text-end">
                            <button @click="initiateReleaseDialog(currentReservation)" class="btn btn-danger btn-lg fw-bold">
                                <i class="fas fa-sign-out-alt me-2"></i>Exit Parking
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <!-- All Parking Lots -->
            <div class="card mb-4 border-0 shadow-sm">
                <div class="card-header d-flex justify-content-between align-items-center bg-dashboard-header text-white">
                    <span><i class="fas fa-parking me-2"></i>All Parking Lots ({{ filteredLots.length }})</span>
                    <div class="d-flex align-items-center">
                        <input 
                            type="text" 
                            v-model="searchTerm" 
                            @input="filterLots"
                            placeholder="Find by area or postal code..." 
                            class="form-control form-control-sm me-2" 
                            style="width: 250px; background: white; border: 1px solid #ddd;"
                        >
                        <button @click="resetSearch" class="btn btn-light btn-sm">
                            <i class="fas fa-times"></i>
                        </button>
                    </div>
                </div>
                <div class="card-body bg-light">
                    <div v-if="isLoading" class="text-center py-4">
                        <div class="spinner-border text-primary" role="status">
                            <span class="visually-hidden">Fetching...</span>
                        </div>
                        <p class="mt-2 text-muted">Retrieving parking lots...</p>
                    </div>
                    <div v-else-if="filteredLots.length === 0" class="alert alert-warning mb-0">
                        <strong>No Lots Available:</strong> No parking lots found for the entered area or postal code.
                    </div>
                    <div v-else class="row g-3">
                        <div v-for="lot in filteredLots" :key="lot.id" class="col-lg-6 col-xl-4">
                            <div class="parking-spot-card">
                                <div class="card-header-custom">
                                    <h5 class="mb-0 fw-bold text-primary">{{ lot.prime_location_name }}</h5>
                                    <span class="text-success fw-semibold">₹{{ lot.price }}/hour</span>
                                </div>
                                <div class="card-body-custom">
                                    <p class="text-muted small mb-2">{{ lot.address }}</p>
                                    <div class="d-flex justify-content-between align-items-center">
                                        <span class="badge bg-success">{{ lot.available_spots }} spaces free</span>
                                        <button @click="reserveSpot(lot)" class="btn btn-primary btn-sm" :disabled="lot.available_spots === 0">
                                            <i class="fas fa-plus me-1"></i>Reserve
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Past Reservations -->
            <div class="card border-0 shadow-sm">
                <div class="card-header d-flex justify-content-between align-items-center bg-dashboard-header text-white">
                    <span><i class="fas fa-history me-2"></i>Past Reservations</span>
                    <div class="d-flex gap-2">
                        <button @click="sendHistoryEmail" :disabled="sendingEmail" class="btn btn-info btn-sm" v-if="pastReservations.length > 0">
                            <span v-if="sendingEmail">
                                <i class="fas fa-spinner fa-spin me-1"></i>Sending...
                            </span>
                            <span v-else>
                                <i class="fas fa-envelope me-1"></i>Get History via Email
                            </span>
                        </button>
                        <button @click="exportToCsv" :disabled="exportingCsv" class="btn btn-light btn-sm" v-if="pastReservations.length > 0">
                            <span v-if="exportingCsv">
                                <i class="fas fa-spinner fa-spin me-1"></i>Processing...
                            </span>
                            <span v-else>
                                <i class="fas fa-download me-1"></i>Download CSV
                            </span>
                        </button>
                    </div>
                </div>
                <div class="card-body bg-light">
                    <div v-if="pastReservations.length === 0" class="alert alert-info mb-0">
                        <strong>No Records:</strong> No reservations have been made yet.
                    </div>
                    <div v-else class="table-responsive">
                        <table class="table table-hover">
                            <thead class="table-dark">
                                <tr>
                                    <th>Parking Area</th>
                                    <th>Date and Time</th>
                                    <th>Duration</th>
                                    <th>Charge</th>
                                    <th>State</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr v-for="reservation in pastReservations.slice(0, 5)" :key="reservation.id">
                                    <td class="fw-semibold">{{ reservation.lot_name }}</td>
                                    <td>{{ formatTimestamp(reservation.parking_timestamp || reservation.parking_timestamp_formatted) }}</td>
                                    <td>
                                        <span v-if="reservation.duration_hours">{{ reservation.duration_hours }}h</span>
                                        <span v-else class="text-muted">In Progress</span>
                                    </td>
                                    <td class="fw-bold text-success">
                                        <span v-if="reservation.cost">₹{{ reservation.cost }}</span>
                                        <span v-else class="text-muted">Calculating</span>
                                    </td>
                                    <td>
                                        <span v-if="reservation.leaving_timestamp" class="badge bg-success">Finished</span>
                                        <span v-else class="badge bg-warning">Ongoing</span>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            <!-- Exit Parking Dialog -->
            <div v-if="releaseDialogVisible" style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background-color: rgba(0, 0, 0, 0.5); display: flex; justify-content: center; align-items: center; z-index: 1050;">
                <div style="background: white; border-radius: 15px; padding: 0; max-width: 375px; width: 75%; height: auto; max-height: 75%; box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);">
                    <!-- Dialog Header -->
                    <div style="background: linear-gradient(90deg, #7b2ff2 0%, #f357a8 100%); color: white; padding: 12px 18px; border-radius: 15px 15px 0 0; border-bottom: none; display: flex; justify-content: space-between; align-items: center;">
                        <h5 style="font-weight: 600; font-size: 1.0rem; margin: 0;">
                            <i class="fas fa-car me-2"></i>Exit the parking space
                        </h5>
                        <span @click="closeReleaseDialog" style="color: white; font-size: 24px; cursor: pointer; padding: 4px; line-height: 1; width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; border-radius: 4px;" onmouseover="this.style.backgroundColor='rgba(255,255,255,0.2)'" onmouseout="this.style.backgroundColor='transparent'">&times;</span>
                    </div>
                    
                    <!-- Dialog Content -->
                    <div style="padding: 18px;">
                        <div style="margin-bottom: 12px;">
                            <label style="font-weight: 500; color: #495057; font-size: 0.85rem; display: block; margin-bottom: 4px;">Space ID:</label>
                            <input type="text" :value="getAccurateSpotId()" readonly style="width: 100%; background-color: #f8f9fa; border: 1px solid #dee2e6; padding: 6px 8px; border-radius: 6px; font-size: 0.85rem;">
                        </div>
                        
                        <div style="margin-bottom: 12px;">
                            <label style="font-weight: 500; color: #495057; font-size: 0.85rem; display: block; margin-bottom: 4px;">Vehicle Registration:</label>
                            <input type="text" :value="chosenReservation?.vehicle_number || 'N/A'" readonly style="width: 100%; background-color: #f8f9fa; border: 1px solid #dee2e6; padding: 6px 8px; border-radius: 6px; font-size: 0.85rem;">
                        </div>
                        
                        <div style="margin-bottom: 12px;">
                            <label style="font-weight: 500; color: #495057; font-size: 0.85rem; display: block; margin-bottom: 4px;">Start Time:</label>
                            <input type="text" :value="formatTimestamp(chosenReservation?.parking_timestamp || chosenReservation?.parking_timestamp_formatted) || 'N/A'" readonly style="width: 100%; background-color: #f8f9fa; border: 1px solid #dee2e6; padding: 6px 8px; border-radius: 6px; font-size: 0.85rem;">
                        </div>
                        
                        <div style="margin-bottom: 12px;">
                            <label style="font-weight: 500; color: #495057; font-size: 0.85rem; display: block; margin-bottom: 4px;">Exit Time:</label>
                            <input type="text" :value="getNowDateTime()" readonly style="width: 100%; background-color: #f8f9fa; border: 1px solid #dee2e6; padding: 6px 8px; border-radius: 6px; font-size: 0.85rem;">
                        </div>
                        
                        <div style="margin-bottom: 12px;">
                            <label style="font-weight: 500; color: #495057; font-size: 0.85rem; display: block; margin-bottom: 4px;">Final Charge:</label>
                            <input type="text" :value="computeAccurateTotal()" readonly style="width: 100%; background-color: #f8f9fa; border: 1px solid #dee2e6; padding: 6px 8px; border-radius: 6px; font-size: 0.85rem;">
                        </div>
                    </div>
                    
                    <!-- Dialog Actions -->
                    <div style="padding: 12px 18px; border-top: 1px solid #dee2e6; display: flex; gap: 10px; justify-content: center;">
                        <span @click="processRelease" style="background: linear-gradient(90deg, #28a745 0%, #20c997 100%); border: none; padding: 8px 20px; border-radius: 18px; font-weight: 500; min-width: 80px; font-size: 0.85rem; color: white; cursor: pointer; display: inline-block; text-align: center; user-select: none;" onmouseover="this.style.transform='scale(1.05)'" onmouseout="this.style.transform='scale(1)'">
                            Exit
                        </span>
                        <span @click="cancelRelease" style="background: #6c757d; border: none; padding: 8px 20px; border-radius: 18px; font-weight: 500; min-width: 80px; font-size: 0.85rem; color: white; cursor: pointer; display: inline-block; text-align: center; user-select: none;" onmouseover="this.style.transform='scale(1.05)'" onmouseout="this.style.transform='scale(1)'">
                            Abort
                        </span>
                    </div>
                </div>
            </div>

            <!-- Reservation Info Dialog -->
            <div v-if="reservationDialogVisible" class="modal fade show d-block" tabindex="-1" style="background-color: rgba(0,0,0,0.5);">
                <div class="modal-dialog modal-md">
                    <div class="modal-content">
                        <div class="modal-header" style="background: linear-gradient(90deg, #667eea 0%, #764ba2 100%); color: white;">
                            <h5 class="modal-title fw-bold">
                                <i class="fas fa-car me-2"></i>Current Reservation Info
                            </h5>
                            <button type="button" class="btn-close btn-close-white" @click="hideReservationDialog"></button>
                        </div>
                        <div class="modal-body p-4">
                            <div v-if="currentReservation">
                                <div class="mb-3">
                                    <label class="form-label fw-semibold">Parking Area:</label>
                                    <input type="text" :value="currentReservation.lot_name" class="form-control" readonly>
                                </div>
                                <div class="mb-3">
                                    <label class="form-label fw-semibold">Vehicle Registration:</label>
                                    <input type="text" :value="currentReservation.vehicle_number" class="form-control" readonly>
                                </div>
                                <div class="mb-3">
                                    <label class="form-label fw-semibold">Start Time:</label>
                                    <input type="text" :value="formatTimestamp(currentReservation.parking_timestamp)" class="form-control" readonly>
                                </div>
                                <div class="mb-3">
                                    <label class="form-label fw-semibold">Current Charge:</label>
                                    <input type="text" :value="'₹' + currentReservation.current_cost" class="form-control" readonly>
                                </div>
                            </div>
                        </div>
                        <div class="modal-footer justify-content-center">
                            <button type="button" @click="initiateReleaseDialog(currentReservation)" class="btn btn-danger px-4 me-2">
                                <i class="fas fa-sign-out-alt me-1"></i>Exit Parking
                            </button>
                            <button type="button" @click="hideReservationDialog" class="btn btn-secondary px-4">
                                Dismiss
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `,

    mounted() {
        this.verifyFlashNotification();
        this.loadDashboardInfo();
    },

    methods: {
        verifyFlashNotification() {
            const storedMessage = localStorage.getItem('flashMessage');
            if (storedMessage) {
                const parsedMessage = JSON.parse(storedMessage);
                this.successNotification = parsedMessage.message;
                this.displayFlash = true;
                localStorage.removeItem('flashMessage');
                
                setTimeout(() => {
                    this.displayFlash = false;
                }, 5000);
            }
        },

        async loadDashboardInfo() {
            try {
                this.isLoading = true;
                this.errorMessage = null;

                // Prevent cached responses
                const timestamp = new Date().getTime();

                const client = window.httpClient || axios;

                // Load dashboard data from correct API endpoints
                const [activeRes, lotsRes, pastRes] = await Promise.all([
                    client.get(`/user/active-reservation?t=${timestamp}`),
                    client.get(`/user/lots?t=${timestamp}`),
                    client.get(`/user/reservation-history?t=${timestamp}`)
                ]);

                // Update current reservation (API now always returns 200)
                if (activeRes.data && activeRes.data.has_active && activeRes.data.reservation) {
                    this.currentReservation = activeRes.data.reservation;
                } else {
                    this.currentReservation = null;
                }

                // Debug: Log lots data
                console.log('LOTS DATA:', lotsRes.data);

                // Show all lots, not just those with available spots
                this.fullLotList = lotsRes.data || [];
                this.filteredLots = this.fullLotList;

                // Update past reservations
                this.pastReservations = pastRes.data || [];

                // Optionally, update dashboardStats with available info
                this.dashboardStats[0].value = this.currentReservation ? 1 : 0;
                this.dashboardStats[1].value = this.pastReservations.length;
                this.dashboardStats[2].value = this.pastReservations.reduce((sum, r) => sum + (r.cost || 0), 0);
                this.dashboardStats[3].value = this.pastReservations.reduce((sum, r) => sum + (r.duration_hours || 0), 0);

            } catch (err) {
                console.error('Dashboard load error:', err);
                this.errorMessage = err.response?.data?.message || 'Unable to load dashboard data. Please try again.';
            } finally {
                this.isLoading = false;
            }
        },

        retrieveUserName() {
            const user = JSON.parse(localStorage.getItem('user') || '{}');
            return user.full_name || user.email || 'User';
        },

        formatTimestamp(timestamp) {
            if (!timestamp) return 'N/A';
            
            // If it's already a formatted string (from backend), return as is
            if (typeof timestamp === 'string' && timestamp.includes('/') && timestamp.includes(':')) {
                // Check if it's already in DD/MM/YYYY format
                return timestamp;
            }
            
            // Otherwise, try to parse as Date
            const date = new Date(timestamp);
            if (isNaN(date.getTime())) {
                return 'Invalid Date';
            }
            
            return date.toLocaleString('en-IN', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
                hour12: true
            });
        },

        filterSpots() {
            this.filterLots();
        },

        resetSearch() {
            this.searchTerm = '';
            this.filterLots();
        },

        filterLots() {
            const term = this.searchTerm.trim().toLowerCase();
            if (!term) {
                this.filteredLots = this.fullLotList;
                return;
            }
            this.filteredLots = this.fullLotList.filter(lot =>
                lot.prime_location_name.toLowerCase().includes(term) ||
                lot.address.toLowerCase().includes(term) ||
                lot.pin_code.includes(term)
            );
        },

        async reserveSpot(spot) {
            try {
                const vehicleNumber = prompt('Enter your vehicle registration number:');
                if (!vehicleNumber || !vehicleNumber.trim()) return;
                const client = window.httpClient || axios;

                const response = await client.post('/user/book', {
                    lot_id: spot.id,
                    vehicle_no: vehicleNumber.trim()
                });

                if (response.status === 201) {
                    this.successNotification = 'Parking spot reserved successfully!';
                    this.displayFlash = true;
                    setTimeout(() => this.displayFlash = false, 5000);
                    this.loadDashboardInfo();
                }
            } catch (err) {
                this.errorMessage = err.response?.data?.message || 'Failed to reserve spot. Please try again.';
            }
        },

        async sendHistoryEmail() {
            try {
                this.sendingEmail = true;
                this.errorMessage = null;
                const client = window.httpClient || axios;
                const response = await client.post('/user/send-history-email');
                
                if (response.data && response.data.success) {
                    this.successNotification = 'Parking history email sent successfully! Check your inbox.';
                    this.displayFlash = true;
                    setTimeout(() => this.displayFlash = false, 5000);
                } else {
                    this.errorMessage = response.data?.message || 'Failed to send history email.';
                }
            } catch (err) {
                console.error('Error sending history email:', err);
                this.errorMessage = err.response?.data?.message || 'Failed to send history email. Please try again.';
            } finally {
                this.sendingEmail = false;
            }
        },

        async exportToCsv() {
            try {
                this.exportingCsv = true;
                const client = window.httpClient || axios;
                const response = await client.post('/celery/export/user');
                if (response.data.success) {
                    this.checkUserCsvStatus(response.data.task_id);
                }
            } catch (err) {
                this.errorMessage = err.response?.data?.message || 'Failed to export CSV.';
                this.exportingCsv = false;
            }
        },

        async checkUserCsvStatus(taskId) {
            try {
                const client = window.httpClient || axios;
                const check = await client.get(`/celery/status/${taskId}`);
                if (check.data.ready && check.data.status === 'SUCCESS') {
                    window.location.href = `/api/celery/download/${taskId}`;
                    this.exportingCsv = false;
                } else {
                    setTimeout(() => this.checkUserCsvStatus(taskId), 1500);
                }
            } catch (err) {
                this.errorMessage = 'Failed to download CSV.';
                this.exportingCsv = false;
            }
        },

        initiateReleaseDialog(reservation) {
            this.chosenReservation = reservation;
            this.releaseDialogVisible = true;
        },

        closeReleaseDialog() {
            this.releaseDialogVisible = false;
            this.chosenReservation = null;
        },

        cancelRelease() {
            this.closeReleaseDialog();
        },

        async processRelease() {
            try {
                if (!this.chosenReservation) {
                    this.errorMessage = 'Reservation ID is required';
                    return;
                }
                
                // Use reservation_id if available, otherwise fall back to id
                const reservationId = this.chosenReservation.reservation_id || this.chosenReservation.id;
                
                if (!reservationId) {
                    this.errorMessage = 'Reservation ID is required';
                    return;
                }
                
                const client = window.httpClient || axios;
                const response = await client.post('/user/release', {
                    reservation_id: reservationId
                });

                if (response.data.message || response.status === 200) {
                    this.successNotification = response.data.message || 'Parking exit successful!';
                    this.displayFlash = true;
                    setTimeout(() => this.displayFlash = false, 5000);
                    this.closeReleaseDialog();
                    this.loadDashboardInfo();
                }
            } catch (err) {
                this.errorMessage = err.response?.data?.message || 'Failed to exit parking. Please try again.';
            }
        },

        hideReservationDialog() {
            this.reservationDialogVisible = false;
        },

        getAccurateSpotId() {
            return this.chosenReservation?.spot_number || this.chosenReservation?.spot_id || 'N/A';
        },

        getNowDateTime() {
            return new Date().toLocaleString('en-IN', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
                hour12: true
            });
        },

        computeAccurateTotal() {
            if (!this.chosenReservation) return '₹0.00';
            return `₹${(this.chosenReservation.current_cost || 0).toFixed(2)}`;
        }
    }
};
