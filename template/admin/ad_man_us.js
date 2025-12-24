window.ManageUser = {
    name: "ManageUser",
    data() {
        return {
            userList: [],
            stats: {
                total: 0,
                active: 0,
                inactive: 0,
                revenue: 0
            },
            isLoading: false,
            errMsg: null,
            notifyMsg: "",
            showNotify: false
        };
    },

    template: `
        <div class="container-fluid py-4 adashboard-bg">

            <!-- Notification -->
            <div v-if="showNotify" class="alert alert-success alert-dismissible fade show">
                <i class="fas fa-check-circle me-2"></i>{{ notifyMsg }}
                <button type="button" class="btn-close" @click="showNotify = false"></button>
            </div>

            <!-- Error Message -->
            <div v-if="errMsg" class="alert alert-danger alert-dismissible fade show">
                <i class="fas fa-exclamation-triangle me-2"></i>{{ errMsg }}
                <button type="button" class="btn-close" @click="errMsg = null"></button>
            </div>

            <!-- User Stats -->
            <div class="row g-4 mb-4">

                <div class="col-lg-3 col-md-6">
                    <div class="card stat-card border-0 text-white stat-gradient-1 text-center p-3">
                        <i class="fas fa-users fa-3x mb-2"></i>
                        <h2 class="fw-bold">{{ stats.total }}</h2>
                        <span>Total Users</span>
                    </div>
                </div>

                <div class="col-lg-3 col-md-6">
                    <div class="card stat-card border-0 text-white stat-gradient-2 text-center p-3">
                        <i class="fas fa-user-check fa-3x mb-2"></i>
                        <h2 class="fw-bold">{{ stats.active }}</h2>
                        <span>Active Users</span>
                    </div>
                </div>

                <div class="col-lg-3 col-md-6">
                    <div class="card stat-card border-0 text-white stat-gradient-3 text-center p-3">
                        <i class="fas fa-user-times fa-3x mb-2"></i>
                        <h2 class="fw-bold">{{ stats.inactive }}</h2>
                        <span>Suspended</span>
                    </div>
                </div>

                <div class="col-lg-3 col-md-6">
                    <div class="card stat-card border-0 text-white stat-gradient-4 text-center p-3">
                        <i class="fas fa-rupee-sign fa-3x mb-2"></i>
                        <h2 class="fw-bold">₹{{ formatMoney(stats.revenue) }}</h2>
                        <span>Total Revenue</span>
                    </div>
                </div>

            </div>

            <!-- User Table -->
            <div class="card border-0 shadow-sm">
                <div class="card-header bg-dashboard-header text-white">
                    <h5 class="mb-0 fw-bold"><i class="fas fa-users me-2"></i>User Control Panel</h5>
                </div>

                <div class="card-body p-0">

                    <!-- Loading -->
                    <div v-if="isLoading" class="text-center py-5">
                        <div class="spinner-border text-primary"></div>
                        <p class="mt-2 text-muted">Fetching user data...</p>
                    </div>

                    <!-- Empty -->
                    <div v-else-if="userList.length === 0" class="text-center py-5">
                        <i class="fas fa-users fa-3x text-muted mb-3"></i>
                        <h5 class="text-muted">No users found</h5>
                    </div>

                    <!-- Table -->
                    <div v-else class="table-responsive">
                        <table class="table table-hover mb-0">
                            <thead class="table-header">
                                <tr>
                                    <th class="px-3 py-3 text-white">ID</th>
                                    <th class="px-3 py-3 text-white">Email</th>
                                    <th class="px-3 py-3 text-white">Full Name</th>
                                    <th class="px-3 py-3 text-white">Address</th>
                                    <th class="px-3 py-3 text-white">Pincode</th>
                                    <th class="px-3 py-3 text-white">Status</th>
                                    <th class="px-3 py-3 text-white">Spent Money</th>
                                    <th class="px-3 py-3 text-white">Actions</th>
                                </tr>
                            </thead>

                            <tbody>
                                <tr v-for="u in userList" :key="u.id" class="table-row">
                                    <td class="px-3 py-3">{{ u.id }}</td>
                                    <td class="px-3 py-3">{{ u.email }}</td>
                                    <td class="px-3 py-3">{{ u.full_name }}</td>
                                    <td class="px-3 py-3">{{ u.address }}</td>
                                    <td class="px-3 py-3">{{ u.pincode }}</td>

                                    <td class="px-3 py-3">
                                        <span :class="'badge ' + (u.active ? 'bg-success' : 'bg-danger')">
                                            {{ u.active ? "Active" : "Suspended" }}
                                        </span>
                                    </td>

                                    <td class="px-3 py-3">₹{{ formatMoney(u.total_spent || 0) }}</td>

                                    <td class="px-3 py-3">

                                        <div v-if="!isMasterAdmin(u)" class="btn-group">

                                            <button @click="switchStatus(u)" 
                                                :class="'btn btn-sm ' + (u.active ? 'btn-warning' : 'btn-success')">
                                                <i :class="'fas ' + (u.active ? 'fa-ban' : 'fa-check')"></i>
                                                {{ u.active ? "Suspend" : "Activate" }}
                                            </button>

                                            <button class="btn btn-sm btn-info" @click="openUser(u)">
                                                <i class="fas fa-eye"></i> View
                                            </button>

                                        </div>

                                        <span v-else class="text-muted small">System Admin</span>

                                    </td>
                                </tr>
                            </tbody>

                        </table>
                    </div>

                </div>
            </div>

        </div>
    `,

    mounted() {
        this.loadUsers();
    },

    methods: {

        async loadUsers() {
            this.isLoading = true;
            this.errMsg = null;
            try {
                const res = await axios.get("/admin/users");
                this.userList = res.data;
                this.computeStats();
            } catch (err) {
                console.error('Error loading users:', err);
                this.errMsg = err.response?.data?.message || "Unable to fetch users. Please try again.";
            } finally {
                this.isLoading = false;
            }
        },

        computeStats() {
            this.stats.total = this.userList.length;
            this.stats.active = this.userList.filter(u => u.active).length;
            this.stats.inactive = this.userList.filter(u => !u.active).length;
            this.stats.revenue = this.userList.reduce((a, b) => a + (b.total_spent || 0), 0);
        },

        formatMoney(v) {
            if (!v || isNaN(v)) return "0.00";
            return Number(v).toFixed(2);
        },

        isMasterAdmin(u) {
            return u.role === "admin" || u.email === "admin@system";
        },

        async switchStatus(user) {
            const newState = !user.active;
            const label = newState ? "activate" : "suspend";

            if (!confirm(`Do you want to ${label} this user?`)) return;

            try {
                await axios.put(`/admin/users/${user.id}/status`, { active: newState });

                user.active = newState;
                this.computeStats();

                this.showMessage(`User ${label}d successfully`);
            } catch (err) {
                console.log("Error:", err);
            }
        },

        openUser(u) {
            alert(`User: ${u.full_name}\nEmail: ${u.email}\nStatus: ${u.active ? "Active" : "Suspended"}`);
        },

        showMessage(msg) {
            this.notifyMsg = msg;
            this.showNotify = true;
            setTimeout(() => this.showNotify = false, 2500);
        }

    }
};
