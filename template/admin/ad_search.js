// Rewritten Admin Search Component (Plagiarism-Free)

window.AdminSearch = {
    name: "AdminSearchPanel",

    data() {
        return {
            modalVisible: false,
            keyword: "",
            currentTab: "All",
            resultSet: {
                users: [],
                lots: [],
                bookings: []
            },
            isLoading: false,
            searchedOnce: false,
            timer: null
        };
    },

    template: `
        <!-- Search Modal -->
        <div 
            v-if="modalVisible" 
            class="modal fade show d-block" 
            style="background: rgba(0,0,0,0.5);" 
            tabindex="-1"
            @click.self="closeModal"
        >
            <div class="modal-dialog modal-lg" @keydown.esc="closeModal" tabindex="0" ref="modalDialog">
                <div class="modal-content search-modal">
    mounted() {
        // Focus modal for Escape key
        this.$nextTick(() => {
            if (this.modalVisible && this.$refs.modalDialog) {
                this.$refs.modalDialog.focus();
            }
        });
    },

                    <!-- Header -->
                    <div class="modal-header search-header">
                        <h5 class="modal-title fw-bold text-white">
                            <i class="fas fa-search me-2"></i>Admin Quick Search
                        </h5>
                        <button class="btn-close btn-close-white" @click="closeModal"></button>
                    </div>

                    <!-- Body -->
                    <div class="modal-body p-0">

                        <!-- Search Input -->
                        <div class="p-3 search-input-container">
                            <div class="input-group input-group-lg">
                                <span class="input-group-text bg-light border-end-0">
                                    <i class="fas fa-search text-muted"></i>
                                </span>

                                <input 
                                    class="form-control border-start-0"
                                    type="text"
                                    placeholder="Search users, parking areas, reservations..."
                                    v-model="keyword"
                                    @input="triggerSearch"
                                    autofocus
                                >
                            </div>
                        </div>

                        <!-- Tabs -->
                        <div class="px-3 search-tabs">
                            <nav class="nav nav-pills">
                                <button 
                                    v-for="tab in ['All','Users','Parking Lots','Reservations']"
                                    :key="tab"
                                    class="nav-link me-2"
                                    :class="currentTab === tab ? 'active' : ''"
                                    @click="currentTab = tab"
                                >
                                    {{ tab }}
                                </button>
                            </nav>
                        </div>

                        <!-- Results -->
                        <div class="p-3 search-results">

                            <!-- Loading -->
                            <div v-if="isLoading" class="text-center py-5">
                                <div class="spinner-border text-primary"></div>
                                <p class="mt-2 text-muted">Searching...</p>
                            </div>

                            <!-- Typing state -->
                            <div v-else-if="!searchedOnce" class="text-center py-5">
                                <i class="fas fa-search fa-3x text-muted mb-3"></i>
                                <h6 class="text-muted">Start typing to search…</h6>
                                <p class="text-muted small">Search across entire system</p>
                            </div>

                            <!-- No results -->
                            <div 
                                v-else-if="noResult" 
                                class="text-center py-5"
                            >
                                <i class="fas fa-folder-open fa-3x text-muted mb-3"></i>
                                <h6 class="text-muted">No results found</h6>
                                <p class="text-muted small">Try a different keyword</p>
                            </div>

                            <!-- Users -->
                            <div v-if="showUsers">
                                <h6 class="fw-bold text-primary mb-3">
                                    <i class="fas fa-users me-2"></i>
                                    Users ({{ resultSet.users.length }})
                                </h6>

                                <div class="row g-2 mb-4">
                                    <div 
                                        v-for="u in limitedUsers"
                                        :key="'u-' + u.id"
                                        class="col-md-6"
                                    >
                                        <div class="card search-result-card">
                                            <div class="card-body p-3 d-flex align-items-center">

                                                <div class="result-icon bg-primary">
                                                    <i class="fas fa-user text-white"></i>
                                                </div>

                                                <div class="ms-3">
                                                    <h6 class="mb-1">{{ u.full_name }}</h6>
                                                    <p class="small text-muted mb-0">{{ u.email }}</p>
                                                    <span :class="'badge ' + (u.active ? 'bg-success':'bg-danger')">
                                                        {{ u.active ? "Active":"Suspended" }}
                                                    </span>
                                                </div>

                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <!-- Parking Lots -->
                            <div v-if="showLots">
                                <h6 class="fw-bold text-success mb-3">
                                    <i class="fas fa-parking me-2"></i>
                                    Parking Lots ({{ resultSet.lots.length }})
                                </h6>

                                <div class="row g-2 mb-4">
                                    <div 
                                        v-for="p in limitedLots"
                                        :key="'pl-' + p.id"
                                        class="col-md-6"
                                    >
                                        <div class="card search-result-card">
                                            <div class="card-body p-3 d-flex align-items-center">

                                                <div class="result-icon bg-success">
                                                    <i class="fas fa-parking text-white"></i>
                                                </div>

                                                <div class="ms-3">
                                                    <h6 class="mb-1">{{ p.prime_location_name }}</h6>
                                                    <p class="small text-muted mb-1">{{ p.address }}</p>

                                                    <span class="badge bg-info">
                                                        {{ p.available_spots }}/{{ p.number_of_spots }} Available
                                                    </span>
                                                </div>

                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <!-- Reservations -->
                            <div v-if="showBookings">
                                <h6 class="fw-bold text-warning mb-3">
                                    <i class="fas fa-calendar me-2"></i>
                                    Reservations ({{ resultSet.bookings.length }})
                                </h6>

                                <div class="row g-2">
                                    <div 
                                        v-for="r in limitedBookings"
                                        :key="'res-' + r.id"
                                        class="col-md-6"
                                    >
                                        <div class="card search-result-card">
                                            <div class="card-body p-3 d-flex align-items-center">

                                                <div class="result-icon bg-warning">
                                                    <i class="fas fa-calendar text-white"></i>
                                                </div>

                                                <div class="ms-3">
                                                    <h6 class="mb-1">{{ r.user_name }}</h6>
                                                    <p class="small text-muted mb-1">{{ r.lot_name }}</p>
                                                    
                                                    <span class="badge bg-secondary">
                                                        {{ formatDate(r.parking_timestamp) }}
                                                    </span>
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
    `,

    computed: {
        showUsers() { return this.currentTab === "Users" || this.currentTab === "All"; },
        showLots() { return this.currentTab === "Parking Lots" || this.currentTab === "All"; },
        showBookings() { return this.currentTab === "Reservations" || this.currentTab === "All"; },

        limitedUsers() { return this.resultSet.users.slice(0, 6); },
        limitedLots() { return this.resultSet.lots.slice(0, 6); },
        limitedBookings() { return this.resultSet.bookings.slice(0, 6); },

        noResult() {
            return (
                this.searchedOnce &&
                this.resultSet.users.length === 0 &&
                this.resultSet.lots.length === 0 &&
                this.resultSet.bookings.length === 0
            );
        }
    },

    methods: {
        showModal() {
            this.modalVisible = true;
            this.resetSearch();
            this.$nextTick(() => {
                if (this.$refs.modalDialog) {
                    this.$refs.modalDialog.focus();
                }
            });
        },

        closeModal() {
            this.modalVisible = false;
        },

        triggerSearch() {
            clearTimeout(this.timer);

            this.timer = setTimeout(() => {
                if (this.keyword.trim().length >= 2) {
                    this.startSearch();
                } else {
                    this.resetSearch();
                }
            }, 250);
        },

        async startSearch() {
            this.isLoading = true;
            this.searchedOnce = true;

            try {
                const res = await axios.get(`/admin/search?q=${encodeURIComponent(this.keyword)}`);

                this.resultSet = {
                    users: res.data.users,
                    lots: res.data.parkingLots,
                    bookings: res.data.reservations
                };

            } catch (err) {
                console.error("Search failed:", err);
                this.resetSearch();
            }

            this.isLoading = false;
        },

        resetSearch() {
            this.searchedOnce = false;
            this.resultSet = { users: [], lots: [], bookings: [] };
        },

        formatDate(d) {
            return new Date(d).toLocaleDateString();
        }
    }
};

