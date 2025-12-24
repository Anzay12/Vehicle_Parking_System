window.UserProfile = {
    name: 'UserProfile',
    data() {
        return {
            form: {
                full_name: '',
                email: '',
                mobile_number: '',
                address: '',
                pincode: ''
            },
            originalForm: {},
            loading: false,
            saving: false,
            successMessage: '',
            errorMessage: ''
        };
    },

    computed: {
        hasChanges() {
            return JSON.stringify(this.form) !== JSON.stringify(this.originalForm);
        }
    },

    mounted() {
        this.loadUserProfile();
    },

    methods: {
        async loadUserProfile() {
            try {
                this.loading = true;
                this.errorMessage = '';

                const response = await axios.get('/user/profile');
                this.form = { ...response.data };
                this.originalForm = { ...response.data };
            } catch (err) {
                console.error('Profile load error:', err);
                this.errorMessage = 'Unable to load profile. Please try again.';
            } finally {
                this.loading = false;
            }
        },

        async updateProfile() {
            try {
                this.saving = true;
                this.successMessage = '';
                this.errorMessage = '';

                await axios.put('/user/profile', this.form);

                this.successMessage = 'Your profile has been updated successfully!';
                this.originalForm = { ...this.form };

                // Update local storage for current session
                const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
                localStorage.setItem('user', JSON.stringify({ ...currentUser, ...this.form }));
            } catch (err) {
                console.error('Profile update error:', err);
                if (!err.response) {
                    this.errorMessage = 'Network error. Please check your connection.';
                } else {
                    this.errorMessage = err.response.data?.message || 'Failed to update profile.';
                }
            } finally {
                this.saving = false;
            }
        },

        resetForm() {
            this.form = { ...this.originalForm };
            this.successMessage = '';
            this.errorMessage = '';
        }
    },

    template: `
        <div class="container py-4" style="min-height: 100vh; background-color: #f8f9fa;">
            <div class="row justify-content-center">
                <div class="col-lg-8">
                    <div class="card shadow-sm border-0">
                        <div class="card-header bg-primary text-white">
                            <h5><i class="fas fa-user me-2"></i>Personal Information</h5>
                        </div>
                        <div class="card-body p-4">
                            <!-- Success & Error Messages -->
                            <div v-if="successMessage" class="alert alert-success alert-dismissible fade show">
                                <i class="fas fa-check-circle me-2"></i>{{ successMessage }}
                                <button type="button" class="btn-close" @click="successMessage=''"></button>
                            </div>
                            <div v-if="errorMessage" class="alert alert-danger alert-dismissible fade show">
                                <i class="fas fa-exclamation-triangle me-2"></i>{{ errorMessage }}
                                <button type="button" class="btn-close" @click="errorMessage=''"></button>
                            </div>

                            <!-- Loading State -->
                            <div v-if="loading" class="text-center py-5">
                                <div class="spinner-border text-primary" role="status"></div>
                                <p class="mt-2 text-muted">Loading your profile...</p>
                            </div>

                            <!-- Profile Form -->
                            <form v-else @submit.prevent="updateProfile">
                                <div class="row g-3">
                                    <div class="col-md-6">
                                        <label class="form-label fw-semibold"><i class="fas fa-user me-1 text-primary"></i>Full Name</label>
                                        <input type="text" v-model="form.full_name" class="form-control form-control-lg" required />
                                    </div>
                                    <div class="col-md-6">
                                        <label class="form-label fw-semibold"><i class="fas fa-envelope me-1 text-primary"></i>Email</label>
                                        <input type="email" v-model="form.email" class="form-control form-control-lg" required />
                                    </div>
                                    <div class="col-md-6">
                                        <label class="form-label fw-semibold"><i class="fas fa-phone me-1 text-primary"></i>Mobile Number</label>
                                        <input type="tel" v-model="form.mobile_number" class="form-control form-control-lg" pattern="[0-9]{10}" maxlength="10" required />
                                        <small class="text-muted"><i class="fas fa-info-circle me-1"></i>10 digits only</small>
                                    </div>
                                    <div class="col-md-6">
                                        <label class="form-label fw-semibold"><i class="fas fa-map-pin me-1 text-primary"></i>Pin Code</label>
                                        <input type="text" v-model="form.pincode" class="form-control form-control-lg" pattern="[0-9]{6}" maxlength="6" required />
                                    </div>
                                    <div class="col-12">
                                        <label class="form-label fw-semibold"><i class="fas fa-map-marker-alt me-1 text-primary"></i>Address</label>
                                        <textarea v-model="form.address" class="form-control" rows="4" required></textarea>
                                    </div>
                                </div>

                                <div class="row mt-4">
                                    <div class="col-12 d-flex justify-content-end gap-3">
                                        <button type="button" class="btn btn-outline-secondary btn-lg" @click="resetForm" :disabled="saving">
                                            <i class="fas fa-undo me-2"></i>Reset
                                        </button>
                                        <button type="submit" class="btn btn-success btn-lg" :disabled="saving || !hasChanges">
                                            <i v-if="saving" class="fas fa-spinner fa-spin me-2"></i>
                                            <i v-else class="fas fa-save me-2"></i>
                                            {{ saving ? 'Saving...' : 'Save Changes' }}
                                        </button>
                                    </div>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `
};

