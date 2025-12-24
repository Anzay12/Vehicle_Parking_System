window.AdminSettings = {
    name: "AdminSettings",

    data() {
        return {
            settings: {
                daily_reminder_enabled: true,
                daily_reminder_time: '18:00',
                monthly_report_enabled: true,
                monthly_report_day: 1,
                monthly_report_time: '09:00'
            },
            loading: false,
            saving: false,
            successMsg: null,
            errorMsg: null
        };
    },

    template: `
        <div class="container-fluid py-4">
            <!-- Header -->
            <div class="d-flex justify-content-between align-items-center mb-4">
                <h2 class="fw-bold text-primary">
                    <i class="fas fa-cog me-2"></i>Notification Settings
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

            <!-- Settings Form -->
            <div class="row">
                <div class="col-lg-8">
                    <div class="card shadow-sm border-0">
                        <div class="card-header bg-primary text-white">
                            <h5 class="mb-0">
                                <i class="fas fa-bell me-2"></i>Automatic Notification Schedule
                            </h5>
                        </div>
                        <div class="card-body">
                            <form @submit.prevent="saveSettings">
                                <!-- Daily Reminders -->
                                <div class="mb-4 p-3 border rounded">
                                    <div class="d-flex justify-content-between align-items-center mb-3">
                                        <h5 class="mb-0">
                                            <i class="fas fa-calendar-day me-2 text-primary"></i>Daily Reminders
                                        </h5>
                                        <div class="form-check form-switch">
                                            <input 
                                                class="form-check-input" 
                                                type="checkbox" 
                                                v-model="settings.daily_reminder_enabled"
                                                id="dailyEnabled"
                                            >
                                            <label class="form-check-label" for="dailyEnabled">
                                                {{ settings.daily_reminder_enabled ? 'Enabled' : 'Disabled' }}
                                            </label>
                                        </div>
                                    </div>
                                    
                                    <p class="text-muted small mb-3">
                                        Send daily reminders to users who haven't visited parking lots recently.
                                        If user has an active booking, send slot details. Otherwise, send reminder to book.
                                    </p>

                                    <div class="row">
                                        <div class="col-md-6">
                                            <label class="form-label fw-semibold">Send Time (24-hour format)</label>
                                            <input 
                                                type="time" 
                                                class="form-control" 
                                                v-model="settings.daily_reminder_time"
                                                :disabled="!settings.daily_reminder_enabled"
                                                required
                                            >
                                            <small class="text-muted">Time when daily reminders will be sent automatically</small>
                                        </div>
                                    </div>
                                </div>

                                <!-- Monthly Reports -->
                                <div class="mb-4 p-3 border rounded">
                                    <div class="d-flex justify-content-between align-items-center mb-3">
                                        <h5 class="mb-0">
                                            <i class="fas fa-calendar-alt me-2 text-success"></i>Monthly Reports
                                        </h5>
                                        <div class="form-check form-switch">
                                            <input 
                                                class="form-check-input" 
                                                type="checkbox" 
                                                v-model="settings.monthly_report_enabled"
                                                id="monthlyEnabled"
                                            >
                                            <label class="form-check-label" for="monthlyEnabled">
                                                {{ settings.monthly_report_enabled ? 'Enabled' : 'Disabled' }}
                                            </label>
                                        </div>
                                    </div>
                                    
                                    <p class="text-muted small mb-3">
                                        Send monthly activity reports to all users with complete parking history,
                                        expenditure, and statistics at the end of each month.
                                    </p>

                                    <div class="row">
                                        <div class="col-md-6 mb-3">
                                            <label class="form-label fw-semibold">Day of Month</label>
                                            <select 
                                                class="form-select" 
                                                v-model.number="settings.monthly_report_day"
                                                :disabled="!settings.monthly_report_enabled"
                                                required
                                            >
                                                <option v-for="day in 30" :key="day" :value="day">{{ day }}</option>
                                            </select>
                                            <small class="text-muted">Day when monthly reports will be sent (1-30)</small>
                                        </div>
                                        <div class="col-md-6 mb-3">
                                            <label class="form-label fw-semibold">Send Time (24-hour format)</label>
                                            <input 
                                                type="time" 
                                                class="form-control" 
                                                v-model="settings.monthly_report_time"
                                                :disabled="!settings.monthly_report_enabled"
                                                required
                                            >
                                            <small class="text-muted">Time when monthly reports will be sent</small>
                                        </div>
                                    </div>
                                </div>

                                <div class="d-flex justify-content-end gap-2">
                                    <button 
                                        type="button" 
                                        class="btn btn-secondary"
                                        @click="loadSettings"
                                    >
                                        <i class="fas fa-undo me-2"></i>Reset
                                    </button>
                                    <button 
                                        type="submit" 
                                        class="btn btn-primary"
                                        :disabled="saving"
                                    >
                                        <span v-if="saving">
                                            <i class="fas fa-spinner fa-spin me-2"></i>Saving...
                                        </span>
                                        <span v-else>
                                            <i class="fas fa-save me-2"></i>Save Settings
                                        </span>
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>

                <!-- Information Panel -->
                <div class="col-lg-4">
                    <div class="card shadow-sm border-0">
                        <div class="card-header bg-info text-white">
                            <h5 class="mb-0">
                                <i class="fas fa-info-circle me-2"></i>Information
                            </h5>
                        </div>
                        <div class="card-body">
                            <h6 class="text-primary">Daily Reminders</h6>
                            <ul class="list-unstyled small mb-3">
                                <li><i class="fas fa-check text-success me-2"></i>Sent to users who haven't visited in 7+ days</li>
                                <li><i class="fas fa-check text-success me-2"></i>If user has active booking, sends slot details</li>
                                <li><i class="fas fa-check text-success me-2"></i>Otherwise, sends reminder to book parking</li>
                            </ul>

                            <h6 class="text-success">Monthly Reports</h6>
                            <ul class="list-unstyled small">
                                <li><i class="fas fa-check text-success me-2"></i>Complete parking history</li>
                                <li><i class="fas fa-check text-success me-2"></i>Total expenditure</li>
                                <li><i class="fas fa-check text-success me-2"></i>Most used parking lot</li>
                                <li><i class="fas fa-check text-success me-2"></i>Total bookings and hours</li>
                            </ul>

                            <div class="alert alert-warning mt-3">
                                <small>
                                    <i class="fas fa-exclamation-triangle me-1"></i>
                                    <strong>Note:</strong> Changes take effect after Celery Beat restart.
                                </small>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `,

    async created() {
        await this.loadSettings();
    },

    methods: {
        async loadSettings() {
            this.loading = true;
            this.errorMsg = null;
            try {
                const client = window.httpClient || axios;
                // httpClient already has baseURL='/api', so use '/admin/settings' not '/api/admin/settings'
                const response = await client.get('/admin/settings');
                if (response.data) {
                    this.settings = {
                        daily_reminder_enabled: response.data.daily_reminder_enabled ?? true,
                        daily_reminder_time: response.data.daily_reminder_time || '18:00',
                        monthly_report_enabled: response.data.monthly_report_enabled ?? true,
                        monthly_report_day: response.data.monthly_report_day || 1,
                        monthly_report_time: response.data.monthly_report_time || '09:00'
                    };
                }
            } catch (err) {
                console.error('Error loading settings:', err);
                this.errorMsg = 'Failed to load settings.';
            } finally {
                this.loading = false;
            }
        },

        async saveSettings() {
            this.saving = true;
            this.errorMsg = null;
            this.successMsg = null;

            try {
                const client = window.httpClient || axios;
                console.log('Saving settings:', this.settings); // Debug
                // httpClient already has baseURL='/api', so use '/admin/settings' not '/api/admin/settings'
                const response = await client.put('/admin/settings', this.settings);
                console.log('Response:', response.data); // Debug

                if (response.data && response.data.success) {
                    this.successMsg = 'Settings saved successfully! Please restart Celery Beat for changes to take effect.';
                    setTimeout(() => this.successMsg = null, 5000);
                } else {
                    this.errorMsg = response.data?.message || 'Failed to save settings.';
                }
            } catch (err) {
                console.error('Error saving settings:', err);
                this.errorMsg = err.response?.data?.message || 'Failed to save settings. Please try again.';
            } finally {
                this.saving = false;
            }
        }
    }
};

