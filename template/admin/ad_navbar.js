window.AdminHeader = {
    name: 'AdminHeader',

    data() {
        return {
            searchPopup: false,
            profilePopup: false,

            queryText: '',
            selectedSection: 'All',

            resultData: {
                foundUsers: [],
                foundLots: [],
                foundBookings: []
            },

            isSearching: false,
            initialState: false,

            // Profile Info
            adminProfile: {
                name: '',
                email: '',
                address: '',
                pincode: '',
                role: '',
                joined: ''
            },

            profileBusy: false,
            profileMsgError: null,
            profileMsgSuccess: false
        };
    },

    template: `
        <div>
            <nav class="navbar navbar-expand-lg shadow-sm admin-navbar py-2">
                <div class="container-fluid">
                    <a class="navbar-brand fw-bold text-warning d-flex align-items-center" href="#">
                        <i class="fas fa-car me-2"></i> Admin Panel
                    </a>

                    <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#adminNavLinks">
                        <span class="navbar-toggler-icon"></span>
                    </button>

                    <div class="collapse navbar-collapse" id="adminNavLinks">
                        <ul class="navbar-nav me-auto mb-2 mb-lg-0">
                            <li class="nav-item">
                                <router-link to="/admin/dashboard" class="nav-link">
                                    <i class="fas fa-tachometer-alt me-1"></i>Dashboard
                                </router-link>
                            </li>

                            <li class="nav-item">
                                <router-link to="/admin/manage-users" class="nav-link">
                                    <i class="fas fa-users me-1"></i>Users
                                </router-link>
                            </li>

                            <li class="nav-item">
                                <router-link to="/admin/records" class="nav-link">
                                    <i class="fas fa-history me-1"></i>Records
                                </router-link>
                            </li>

                            <li class="nav-item">
                                <router-link to="/admin/summary" class="nav-link">
                                    <i class="fas fa-list-alt me-1"></i>Summary
                                </router-link>
                            </li>

                            <li class="nav-item">
                                <router-link to="/admin/settings" class="nav-link">
                                    <i class="fas fa-cog me-1"></i>Settings
                                </router-link>
                            </li>

                            <li class="nav-item">
                                <a href="#" class="nav-link" @click.prevent="toggleSearch">
                                    <i class="fas fa-search me-1"></i>Search
                                </a>
                            </li>
                        </ul>

                        <div class="d-flex align-items-center">
                            <button class="btn btn-sm btn-outline-light me-2" @click="openProfile">
                                <i class="fas fa-user-cog"></i> Profile
                            </button>

                            <button class="btn btn-sm btn-outline-light" @click="signOut">
                                <i class="fas fa-sign-out-alt"></i> Logout
                            </button>
                        </div>
                    </div>
                </div>
            </nav>

            <!-- SEARCH MODAL -->
            <div v-if="searchPopup" class="modal fade show d-block search-modal-overlay">
                <div class="modal-dialog modal-lg">
                    <div class="modal-content search-modal">
                        <div class="modal-header search-header">
                            <h5 class="modal-title text-white fw-bold">
                                <i class="fas fa-search me-2"></i>Search
                            </h5>
                            <button class="btn-close btn-close-white" @click="closeSearch"></button>
                        </div>

                        <div class="modal-body p-0">
                            <div class="p-3 search-input-container">
                                <div class="input-group input-group-lg">
                                    <span class="input-group-text bg-light border-end-0">
                                        <i class="fas fa-search text-muted"></i>
                                    </span>
                                    <input 
                                        type="text"
                                        v-model="queryText"
                                        class="form-control border-start-0"
                                        @input="triggerSearch"
                                        placeholder="Search data..."
                                        autofocus
                                    >
                                </div>
                            </div>

                            <!-- Tabs -->
                            <div class="px-3 search-tabs">
                                <nav class="nav nav-pills">
                                    <button 
                                        v-for="section in ['All','Users','Parking Lots','Reservations']"
                                        :key="section"
                                        @click="selectedSection = section"
                                        :class="'nav-link ' + (selectedSection === section ? 'active' : '')"
                                        class="me-2"
                                    >
                                        {{ section }}
                                    </button>
                                </nav>
                            </div>

                            <!-- Results -->
                            <div class="p-3 search-results">
                                <div v-if="isSearching" class="text-center py-5">
                                    <div class="spinner-border"></div>
                                    <p class="text-muted mt-2">Searching...</p>
                                </div>

                                <div v-else-if="!initialState" class="text-center py-5">
                                    <i class="fas fa-search fa-3x text-muted mb-3"></i>
                                    <h6 class="text-muted">Start typing to search</h6>
                                </div>

                                <div v-else-if="noData" class="text-center py-5">
                                    <h6 class="text-muted">No results found</h6>
                                </div>

                                <div v-else>
                                    <!-- USERS -->
                                    <div v-if="showUsers">
                                        <h6 class="fw-bold text-primary mb-3">
                                            <i class="fas fa-users me-2"></i>Users ({{ userList.length }})
                                        </h6>

                                        <div class="row g-2 mb-4">
                                            <div v-for="u in userList.slice(0,6)" :key="u.id" class="col-md-6">
                                                <div class="card search-result-card">
                                                    <div class="card-body p-3 d-flex">
                                                        <div class="result-icon bg-primary">
                                                            <i class="fas fa-user text-white"></i>
                                                        </div>
                                                        <div class="ms-3">
                                                            <h6>{{ u.full_name }}</h6>
                                                            <p class="small text-muted">{{ u.email }}</p>
                                                            <span class="badge" :class="u.active ? 'bg-success' : 'bg-danger'">
                                                                {{ u.active ? 'Active' : 'Suspended' }}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <!-- PARKING LOTS -->
                                    <div v-if="showLots">
                                        <h6 class="fw-bold text-success mb-3">
                                            <i class="fas fa-parking me-2"></i>Parking Lots ({{ lotList.length }})
                                        </h6>

                                        <div class="row g-2">
                                            <div v-for="l in lotList.slice(0,6)" :key="l.id" class="col-md-6">
                                                <div class="card search-result-card">
                                                    <div class="card-body p-3 d-flex">
                                                        <div class="result-icon bg-success">
                                                            <i class="fas fa-parking text-white"></i>
                                                        </div>
                                                        <div class="ms-3">
                                                            <h6>{{ l.prime_location_name }}</h6>
                                                            <p class="small text-muted">{{ l.address }}</p>
                                                            <span class="badge bg-info">
                                                                {{ l.available_spots }}/{{ l.number_of_spots }} Free
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <!-- BOOKINGS -->
                                    <div v-if="showBookings">
                                        <h6 class="fw-bold text-warning mb-3">
                                            <i class="fas fa-calendar me-2"></i>Reservations ({{ bookingList.length }})
                                        </h6>

                                        <div class="row g-2">
                                            <div v-for="b in bookingList.slice(0,6)" :key="b.id" class="col-md-6">
                                                <div class="card search-result-card">
                                                    <div class="card-body p-3 d-flex">
                                                        <div class="result-icon bg-warning">
                                                            <i class="fas fa-calendar text-white"></i>
                                                        </div>
                                                        <div class="ms-3">
                                                            <h6>{{ b.user_name }}</h6>
                                                            <p class="small text-muted">{{ b.lot_name }}</p>
                                                            <span class="badge bg-secondary">₹{{ b.parking_cost || 0 }}</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                </div>

                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- PROFILE MODAL -->
            <div v-if="profilePopup" class="modal fade show d-block" style="background-color: rgba(0,0,0,0.5);">
                <div class="modal-dialog modal-md">
                    <div class="modal-content">

                        <div class="modal-header text-white" style="background: linear-gradient(45deg,#667eea,#764ba2);">
                            <h5 class="fw-bold"><i class="fas fa-user-edit me-2"></i>Admin Profile</h5>
                            <button class="btn-close btn-close-white" @click="closeProfile"></button>
                        </div>

                        <div class="modal-body">

                            <div v-if="profileBusy" class="text-center py-4">
                                <div class="spinner-border"></div>
                                <p class="text-muted mt-2">Fetching profile...</p>
                            </div>

                            <div v-else>

                                <div class="text-center mb-4">
                                    <i class="fas fa-user-shield fa-3x text-primary mb-2"></i>
                                    <h6>{{ adminProfile.name }}</h6>
                                    <span class="badge bg-primary">{{ adminProfile.role }}</span>
                                </div>

                                <div v-if="profileMsgError" class="alert alert-danger">{{ profileMsgError }}</div>

                                <div v-if="profileMsgSuccess" class="alert alert-success">Profile updated!</div>

                                <form @submit.prevent="saveProfile">
                                    <div class="mb-3">
                                        <label class="form-label">Full Name</label>
                                        <input type="text" v-model="adminProfile.name" class="form-control">
                                    </div>

                                    <div class="mb-3">
                                        <label class="form-label">Email</label>
                                        <input type="email" v-model="adminProfile.email" class="form-control">
                                    </div>

                                    <div class="mb-3">
                                        <label class="form-label">Address</label>
                                        <textarea v-model="adminProfile.address" class="form-control"></textarea>
                                    </div>

                                    <div class="mb-3">
                                        <label class="form-label">Pin Code</label>
                                        <input type="text" v-model="adminProfile.pincode" class="form-control">
                                    </div>

                                    <div class="mb-3">
                                        <label class="form-label">Member Since</label>
                                        <input type="text" :value="adminProfile.joined" class="form-control" readonly>
                                    </div>

                                    <button type="submit" class="btn btn-primary w-100">
                                        <i class="fas fa-save me-2"></i>Save Changes
                                    </button>
                                </form>

                            </div>

                        </div>

                    </div>
                </div>
            </div>

        </div>
    `,

    computed: {
        userList() { return this.resultData.foundUsers || []; },
        lotList() { return this.resultData.foundLots || []; },
        bookingList() { return this.resultData.foundBookings || []; },

        noData() {
            return (
                this.initialState &&
                this.userList.length === 0 &&
                this.lotList.length === 0 &&
                this.bookingList.length === 0
            );
        },

        showUsers() {
            return this.selectedSection === 'All' || this.selectedSection === 'Users';
        },

        showLots() {
            return this.selectedSection === 'All' || this.selectedSection === 'Parking Lots';
        },

        showBookings() {
            return this.selectedSection === 'All' || this.selectedSection === 'Reservations';
        }
    },

    methods: {
        /* ------------------ SEARCH LOGIC ------------------ */
        toggleSearch() {
            this.searchPopup = true;
            this.resetSearch();
        },

        closeSearch() {
            this.searchPopup = false;
            this.resetSearch();
        },

        resetSearch() {
            this.queryText = '';
            this.resultData = { foundUsers: [], foundLots: [], foundBookings: [] };
            this.initialState = false;
        },

        triggerSearch() {
            clearTimeout(this._timer);
            this._timer = setTimeout(() => {
                if (this.queryText.trim().length >= 2) {
                    this.runSearch();
                } else {
                    this.initialState = false;
                    this.resultData = { foundUsers: [], foundLots: [], foundBookings: [] };
                }
            }, 300);
        },

        async runSearch() {
            try {
                this.isSearching = true;
                this.initialState = true;

                const res = await axios.get(`/admin/search?q=${encodeURIComponent(this.queryText)}`);
                this.resultData = res.data;

            } catch (e) {
                console.error(e);
                this.resultData = { foundUsers: [], foundLots: [], foundBookings: [] };

            } finally {
                this.isSearching = false;
            }
        },

        /* ------------------ PROFILE LOGIC ------------------ */
        async openProfile() {
            this.profilePopup = true;
            await this.fetchProfile();
        },

        closeProfile() {
            this.profilePopup = false;
            this.profileMsgError = null;
            this.profileMsgSuccess = false;
        },

        async fetchProfile() {
            try {
                this.profileBusy = true;
                const res = await axios.get('/admin/profile');
                this.adminProfile = res.data;

            } catch (e) {
                this.profileMsgError = 'Unable to load profile';
            } finally {
                this.profileBusy = false;
            }
        },

        async saveProfile() {
            try {
                this.profileMsgError = null;
                this.profileMsgSuccess = false;

                await axios.put('/admin/profile', this.adminProfile);
                this.profileMsgSuccess = true;

                setTimeout(() => (this.profileMsgSuccess = false), 2500);

            } catch (e) {
                this.profileMsgError = e.response?.data?.message || 'Update failed';
            }
        },

        /* ------------------ LOGOUT ------------------ */
        async signOut() {
            if (!confirm('Logout?')) {
                return;
            }

            try {
                const client = window.httpClient || axios;
                await client.post('/auth/logout');
            } catch (error) {
                console.error('Logout attempt failed:', error);
            } finally {
                localStorage.removeItem('user');
                this.$router.push('/auth');
            }
        }
    }
};

window.AdminNavbar = window.AdminHeader;

