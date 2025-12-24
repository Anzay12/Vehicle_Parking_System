// Revised and rewritten version of Admin Parking Records page

window.AdminParkingLogs = {
    name: 'AdminParkingLogs',

    data() {
        return {
            logList: [],
            dashboardStats: {},
            tableInfo: {},
            isLoading: false,
            errMsg: null,
            pageNumber: 1,
            limit: 20,
            exporting: false
        };
    },

    template: `
        <div class="container-fluid py-4">

            <!-- Page Header -->
            <div class="mb-4">
                <h2 class="fw-bold text-dark">
                    <i class="fas fa-database text-primary me-2"></i>
                    Parking Activity Logs
                </h2>
            </div>

            <!-- Summary Section -->
            <div class="row g-3 mb-4">
                <div class="col-md-3" v-for="card in summaryCards()" :key="card.label">
                    <div :class="'card border-0 text-white ' + card.bg">
                        <div class="card-body text-center">
                            <i :class="card.icon + ' fa-2x mb-2'"></i>
                            <h4 class="fw-bold">{{ card.value }}</h4>
                            <small>{{ card.label }}</small>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Records Table -->
            <div class="card">

                <div class="card-header bg-light d-flex justify-content-between align-items-center">
                    <h5 class="mb-0">
                        <i class="fas fa-table me-2"></i>
                        Parking Activity
                        <span class="badge bg-primary ms-2">{{ tableInfo.total || 0 }} Records</span>
                    </h5>

                    <button class="btn btn-success" @click="exportCSV" :disabled="isLoading || exporting">
                        <span v-if="exporting">
                            <i class="fas fa-spinner fa-spin me-1"></i>Exporting...
                        </span>
                        <span v-else>
                            <i class="fas fa-download me-1"></i>Export CSV
                        </span>
                    </button>
                </div>

                <div class="card-body p-0">

                    <!-- Loading State -->
                    <div v-if="isLoading" class="text-center py-5">
                        <div class="spinner-border text-primary"></div>
                        <p class="text-muted mt-2">Fetching data...</p>
                    </div>

                    <!-- Error -->
                    <div v-else-if="errMsg" class="alert alert-danger m-3">
                        <i class="fas fa-exclamation-circle me-2"></i>{{ errMsg }}
                        <button class="btn btn-sm btn-outline-danger ms-2" @click="loadLogs">Retry</button>
                    </div>

                    <!-- No Data -->
                    <div v-else-if="logList.length === 0" class="text-center py-5">
                        <i class="fas fa-folder-open fa-3x text-muted mb-3"></i>
                        <h5 class="text-muted">No Logs Found</h5>
                    </div>

                    <!-- Table -->
                    <div v-else class="table-responsive">
                        <table class="table table-hover mb-0">
                            <thead class="table-dark">
                                <tr>
                                    <th>ID</th>
                                    <th>User</th>
                                    <th>Lot</th>
                                    <th>Spot</th>
                                    <th>Vehicle</th>
                                    <th>Start</th>
                                    <th>End</th>
                                    <th>Hours</th>
                                    <th>Amount</th>
                                    <th>Status</th>
                                </tr>
                            </thead>

                            <tbody>
                                <tr v-for="item in logList" :key="item.id">
                                    <td class="fw-bold">#{{ item.id }}</td>

                                    <td>
                                        <div class="fw-semibold">{{ item.user_name }}</div>
                                        <small class="text-muted">{{ item.user_email }}</small>
                                    </td>

                                    <td>{{ item.lot_name }}</td>
                                    <td><span class="badge bg-secondary">{{ item.spot_number }}</span></td>
                                    <td><span class="badge bg-info">{{ item.vehicle_number }}</span></td>

                                    <td><small>{{ item.formatted_parking_time }}</small></td>
                                    <td><small>{{ item.formatted_leaving_time }}</small></td>

                                    <td>{{ item.duration_hours }}h</td>
                                    <td class="fw-bold text-success">₹{{ item.cost.toLocaleString() }}</td>

                                    <td>
                                        <span :class="'badge ' + (item.status === 'Active' ? 'bg-warning' : 'bg-success')">
                                            {{ item.status }}
                                        </span>
                                    </td>
                                </tr>
                            </tbody>

                        </table>
                    </div>
                </div>

                <!-- Pagination -->
                <div v-if="tableInfo.pages > 1" class="card-footer">
                    <nav>
                        <ul class="pagination justify-content-center mb-0">

                            <li class="page-item" :class="{ disabled: !tableInfo.has_prev }">
                                <button class="page-link" @click="changePage(pageNumber - 1)">Previous</button>
                            </li>

                            <li v-for="pg in pageButtons()" :key="pg" 
                                :class="'page-item ' + (pg === pageNumber ? 'active' : '')">
                                <button class="page-link" v-if="pg !== '...'" @click="changePage(pg)">
                                    {{ pg }}
                                </button>
                                <span class="page-link disabled" v-else>...</span>
                            </li>

                            <li class="page-item" :class="{ disabled: !tableInfo.has_next }">
                                <button class="page-link" @click="changePage(pageNumber + 1)">Next</button>
                            </li>

                        </ul>
                    </nav>
                </div>
            </div>
        </div>
    `,

    mounted() {
        this.loadLogs();
    },

    methods: {
        async loadLogs() {
            try {
                this.isLoading = true;
                this.errMsg = null;

                const client = window.httpClient || axios;
                const query = { page: this.pageNumber, per_page: this.limit };
                const res = await client.get('/admin/records', { params: query });

                if (!res.data.success) throw new Error(res.data.error);

                this.logList = res.data.records;
                this.tableInfo = res.data.pagination;
                this.dashboardStats = res.data.summary;

            } catch (e) {
                this.errMsg = e.message || "Unable to load data";
            } finally {
                this.isLoading = false;
            }
        },

        async exportCSV() {
            try {
                this.exporting = true;
                this.errMsg = null; // Clear previous errors
                
                const client = window.httpClient || axios;
                const res = await client.post('/celery/export/all');

                if (!res.data.success) {
                    throw new Error(res.data.error || 'Export failed to start');
                }

                this.showSuccess("Export started… downloading soon!");
                this.checkCSV(res.data.task_id);

            } catch (e) {
                console.error('CSV export error:', e);
                this.errMsg = e.response?.data?.error || e.message || "CSV export failed";
                this.exporting = false;
            }
        },

        async checkCSV(id) {
            try {
                const client = window.httpClient || axios;
                const check = await client.get(`/celery/status/${id}`);

                if (check.data.ready) {
                    if (check.data.status === "SUCCESS") {
                        // Trigger download
                        const downloadUrl = `/api/celery/download/${id}`;
                        window.location.href = downloadUrl;
                        this.showSuccess("CSV download started!");
                        this.exporting = false;
                    } else if (check.data.status === "FAILURE") {
                        this.errMsg = check.data.error || "CSV export failed";
                        this.exporting = false;
                    } else {
                        this.errMsg = "Export task failed";
                        this.exporting = false;
                    }
                } else {
                    // Still processing, check again
                    setTimeout(() => this.checkCSV(id), 1500);
                }

            } catch (e) {
                console.error('CSV status check error:', e);
                this.errMsg = e.response?.data?.error || e.message || "Failed to complete export";
                this.exporting = false;
            }
        },

        summaryCards() {
            return [
                { label: "Total Records", value: this.dashboardStats.total_records || 0, icon: "fas fa-list", bg: "bg-primary" },
                { label: "Active", value: this.dashboardStats.active_reservations || 0, icon: "fas fa-car", bg: "bg-success" },
                { label: "Completed", value: this.dashboardStats.completed_reservations || 0, icon: "fas fa-check", bg: "bg-info" },
                { label: "Revenue", value: "₹" + (this.dashboardStats.total_revenue || 0).toLocaleString(), icon: "fas fa-rupee-sign", bg: "bg-warning" }
            ];
        },

        changePage(pg) {
            if (pg >= 1 && pg <= this.tableInfo.pages) {
                this.pageNumber = pg;
                this.loadLogs();
            }
        },

        pageButtons() {
            const total = this.tableInfo.pages;
            const cur = this.pageNumber;
            let arr = [];

            if (total <= 7) {
                for (let i = 1; i <= total; i++) arr.push(i);
            } else if (cur <= 4) {
                arr = [1, 2, 3, 4, 5, "...", total];
            } else if (cur >= total - 3) {
                arr = [1, "...", total - 4, total - 3, total - 2, total - 1, total];
            } else {
                arr = [1, "...", cur - 1, cur, cur + 1, "...", total];
            }
            return arr;
        },

        showSuccess(msg) {
            const box = document.createElement("div");
            box.className = "alert alert-success fade show position-fixed";
            box.style.cssText = "top:20px; right:20px; z-index:9999;";
            box.innerHTML = `
                <i class="fas fa-check-circle me-2"></i>${msg}
                <button class="btn-close" onclick="this.parentElement.remove()"></button>
            `;
            document.body.appendChild(box);
            setTimeout(() => box.remove(), 5000);
        }
    }
};

window.AdminRecords = window.AdminParkingLogs;

