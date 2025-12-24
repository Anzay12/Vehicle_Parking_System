window.AdminNotifications = {
    name: "AdminNotifications",

    data() {
        return {
            loading: false,
            sendingDaily: false,
            sendingMonthly: false,
            successMsg: null,
            errorMsg: null,
            lastDailySent: null,
            lastMonthlySent: null
        };
    },

    template: `
        <div class="container-fluid py-4">
            <!-- Header -->
            <div class="d-flex justify-content-between align-items-center mb-4">
                <h2 class="fw-bold text-primary">
                    <i class="fas fa-bell me-2"></i>Send Notifications
                </h2>
            </div>

            <!-- Success Message -->
            <div v-if="successMsg" class="alert alert-success alert-dismissible fade show" role="alert">
                <i class="fas fa-check-circle me-2"></i>{{ successMsg }}
                <button type="button" class="btn-close" @click="successMsg = null"></button>
            </div>

            <!-- Error Message -->
            <div v-if="errorMsg" class="alert alert-danger alert-dismissible fade show" role="alert">
                <i class="fas fa-exclamation-triangle me-2"></i>{{ errorMsg }}
                <button type="button" class="btn-close" @click="errorMsg = null"></button>
            </div>

            <!-- Notification Cards -->
            <div class="row g-4">
                <!-- Daily Reminder Card -->
                <div class="col-md-6">
                    <div class="card shadow-sm border-0 h-100">
                        <div class="card-header bg-primary text-white">
                            <h5 class="mb-0">
                                <i class="fas fa-calendar-day me-2"></i>Daily Reminders
                            </h5>
                        </div>
                        <div class="card-body">
                            <p class="text-muted">
                                Send daily parking reminders to all users who haven't visited parking lots recently.
                                This will notify users to book parking spots if needed.
                            </p>
                            
                            <div v-if="lastDailySent" class="alert alert-info mb-3">
                                <small>
                                    <i class="fas fa-clock me-1"></i>
                                    Last sent: {{ lastDailySent }}
                                </small>
                            </div>

                            <button 
                                @click="sendDailyReminders" 
                                class="btn btn-primary w-100"
                                :disabled="sendingDaily || loading"
                            >
                                <span v-if="sendingDaily">
                                    <i class="fas fa-spinner fa-spin me-2"></i>Sending...
                                </span>
                                <span v-else>
                                    <i class="fas fa-paper-plane me-2"></i>Send Daily Reminders
                                </span>
                            </button>
                        </div>
                    </div>
                </div>

                <!-- Monthly Report Card -->
                <div class="col-md-6">
                    <div class="card shadow-sm border-0 h-100">
                        <div class="card-header bg-success text-white">
                            <h5 class="mb-0">
                                <i class="fas fa-calendar-alt me-2"></i>Monthly Reports
                            </h5>
                        </div>
                        <div class="card-body">
                            <p class="text-muted">
                                Send monthly activity reports to all users. This includes complete parking history,
                                total amount spent, most used parking lot, and other relevant statistics.
                            </p>
                            
                            <div v-if="lastMonthlySent" class="alert alert-info mb-3">
                                <small>
                                    <i class="fas fa-clock me-1"></i>
                                    Last sent: {{ lastMonthlySent }}
                                </small>
                            </div>

                            <button 
                                @click="sendMonthlyReports" 
                                class="btn btn-success w-100"
                                :disabled="sendingMonthly || loading"
                            >
                                <span v-if="sendingMonthly">
                                    <i class="fas fa-spinner fa-spin me-2"></i>Sending...
                                </span>
                                <span v-else>
                                    <i class="fas fa-file-alt me-2"></i>Send Monthly Reports
                                </span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Information Section -->
            <div class="card shadow-sm border-0 mt-4">
                <div class="card-header bg-info text-white">
                    <h5 class="mb-0">
                        <i class="fas fa-info-circle me-2"></i>About Notifications
                    </h5>
                </div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-md-6">
                            <h6 class="text-primary">
                                <i class="fas fa-calendar-day me-2"></i>Daily Reminders
                            </h6>
                            <ul class="list-unstyled ms-3">
                                <li><i class="fas fa-check text-success me-2"></i>Sent to users who haven't visited in 7+ days</li>
                                <li><i class="fas fa-check text-success me-2"></i>Includes parking lot availability information</li>
                                <li><i class="fas fa-check text-success me-2"></i>Respects user's notification preferences</li>
                                <li><i class="fas fa-check text-success me-2"></i>Sent via email, SMS, or Google Chat</li>
                            </ul>
                        </div>
                        <div class="col-md-6">
                            <h6 class="text-success">
                                <i class="fas fa-calendar-alt me-2"></i>Monthly Reports
                            </h6>
                            <ul class="list-unstyled ms-3">
                                <li><i class="fas fa-check text-success me-2"></i>Complete parking history for the month</li>
                                <li><i class="fas fa-check text-success me-2"></i>Total amount spent on parking</li>
                                <li><i class="fas fa-check text-success me-2"></i>Most used parking lot</li>
                                <li><i class="fas fa-check text-success me-2"></i>Total parking hours and bookings</li>
                                <li><i class="fas fa-check text-success me-2"></i>HTML formatted email report</li>
                            </ul>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `,

    methods: {
        async sendDailyReminders() {
            if (!confirm('Send daily reminders to all eligible users?')) {
                return;
            }

            this.sendingDaily = true;
            this.errorMsg = null;
            this.successMsg = null;

            try {
                const client = window.httpClient || axios;
                const response = await client.post('/admin/notifications/send-daily');

                if (response.data && response.data.success) {
                    this.successMsg = response.data.message || 'Daily reminders sent successfully!';
                    this.lastDailySent = new Date().toLocaleString();
                    setTimeout(() => this.successMsg = null, 5000);
                } else {
                    this.errorMsg = response.data?.message || 'Failed to send daily reminders.';
                }
            } catch (err) {
                console.error('Error sending daily reminders:', err);
                this.errorMsg = err.response?.data?.message || 'Failed to send daily reminders. Please try again.';
            } finally {
                this.sendingDaily = false;
            }
        },

        async sendMonthlyReports() {
            if (!confirm('Send monthly reports to all users? This may take a few minutes.')) {
                return;
            }

            this.sendingMonthly = true;
            this.errorMsg = null;
            this.successMsg = null;

            try {
                const client = window.httpClient || axios;
                const response = await client.post('/admin/notifications/send-monthly');

                if (response.data && response.data.success) {
                    this.successMsg = response.data.message || 'Monthly reports sent successfully!';
                    this.lastMonthlySent = new Date().toLocaleString();
                    setTimeout(() => this.successMsg = null, 5000);
                } else {
                    this.errorMsg = response.data?.message || 'Failed to send monthly reports.';
                }
            } catch (err) {
                console.error('Error sending monthly reports:', err);
                this.errorMsg = err.response?.data?.message || 'Failed to send monthly reports. Please try again.';
            } finally {
                this.sendingMonthly = false;
            }
        }
    }
};

