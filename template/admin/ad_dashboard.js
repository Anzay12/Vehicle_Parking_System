window.AdminPanel = {
    name: "AdminPanel",

    data() {
        return {
            metrics: [
                { icon: "fa-warehouse", label: "Parking Zones", value: 0, theme: "grad-a" },
                { icon: "fa-th-large", label: "Total Slots", value: 0, theme: "grad-b" },
                { icon: "fa-user-friends", label: "Users Registered", value: 0, theme: "grad-c" },
                { icon: "fa-car-side", label: "Currently Occupied", value: 0, theme: "grad-d" }
            ],

            zoneList: [],
            busy: false,
            notifyError: null,

            messageText: "",
            flashVisible: false,

            modalVisible: false,
            activeSpot: null,
            activeZone: null,

            spotInfo: null,
            awaitingSpotInfo: false,
            editModalVisible: false,
            editLotData: null,
            editLotBusy: false,
            notificationSettings: {
                daily_enabled: true,
                daily_time: '18:00',
                monthly_enabled: true,
                monthly_day: 1,
                monthly_time: '09:00'
            }
        };
    },

    template: `
        <div class="container-fluid py-4 panel-bg">

            <!-- Flash Message -->
            <div v-if="flashVisible" class="alert alert-success alert-dismissible fade show">
                <i class="fas fa-check-circle me-1"></i>{{ messageText }}
                <button class="btn-close" @click="flashVisible = false"></button>
            </div>

            <!-- Metric Cards -->
            <div class="row g-4 mb-4">
                <div v-for="(item, i) in metrics" :key="i" class="col-md-6 col-lg-3">
                    <div :class="'card metric-card text-white border-0 ' + item.theme">
                        <div class="card-body text-center">
                            <i :class="'fas ' + item.icon + ' fa-3x mb-2'"></i>
                            <h2 class="fw-bold">{{ item.value }}</h2>
                            <span>{{ item.label }}</span>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Notification Schedule Info -->
            <div class="card shadow-sm border-0 mb-4">
                <div class="card-header bg-info text-white">
                    <h5 class="mb-0">
                        <i class="fas fa-bell me-2"></i>Automatic Notification Schedule
                    </h5>
                </div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-md-6">
                            <h6 class="text-primary">
                                <i class="fas fa-calendar-day me-2"></i>Daily Reminders
                            </h6>
                            <p class="mb-1">
                                <strong>Status:</strong> 
                                <span :class="notificationSettings.daily_enabled ? 'text-success' : 'text-muted'">
                                    {{ notificationSettings.daily_enabled ? 'Enabled' : 'Disabled' }}
                                </span>
                            </p>
                            <p class="mb-0">
                                <strong>Time:</strong> 
                                <span class="badge bg-primary">{{ notificationSettings.daily_time || '18:00' }}</span>
                            </p>
                            <small class="text-muted">
                                Sends reminders to users who haven't visited in 7+ days. 
                                If user has active booking, sends slot details.
                            </small>
                        </div>
                        <div class="col-md-6">
                            <h6 class="text-success">
                                <i class="fas fa-calendar-alt me-2"></i>Monthly Reports
                            </h6>
                            <p class="mb-1">
                                <strong>Status:</strong> 
                                <span :class="notificationSettings.monthly_enabled ? 'text-success' : 'text-muted'">
                                    {{ notificationSettings.monthly_enabled ? 'Enabled' : 'Disabled' }}
                                </span>
                            </p>
                            <p class="mb-0">
                                <strong>Schedule:</strong> 
                                <span class="badge bg-success">
                                    Day {{ notificationSettings.monthly_day || 1 }} at {{ notificationSettings.monthly_time || '09:00' }}
                                </span>
                            </p>
                            <small class="text-muted">
                                Sends complete parking history, expenditure, and statistics to all users.
                            </small>
                        </div>
                    </div>
                    <div class="mt-3 text-end">
                        <router-link to="/admin/settings" class="btn btn-sm btn-outline-primary">
                            <i class="fas fa-cog me-1"></i>Configure Settings
                        </router-link>
                    </div>
                </div>
            </div>

            <!-- Parking Zone Sections -->
            <div class="card shadow-sm border-0 mb-4">
                <div class="card-header d-flex justify-content-between align-items-center bg-panel-header text-white">
                    <span><i class="fas fa-map-signs me-2"></i>Manage Parking Zones ({{ zoneList.length }} total)</span>
                    <button @click="goToZoneManager" class="btn btn-success btn-sm fw-bold">
                        <i class="fas fa-plus me-1"></i> Add / Manage Zones
                    </button>
                </div>

                <div class="card-body bg-light">
                    <div v-if="busy" class="text-center py-4">
                        <div class="spinner-border text-primary"></div>
                        <p class="text-muted mt-2">Fetching zone data...</p>
                    </div>

                    <div v-else-if="zoneList.length === 0" class="alert alert-warning">
                        <b>No Zones Found:</b> No data available in the system.
                    </div>

                    <div v-else class="row g-3">
                        <div v-for="zone in zoneList" :key="zone.id" class="col-lg-6 col-xl-4">
                            <div class="zone-card">
                                <div class="zone-card-header d-flex justify-content-between align-items-center">
                                    <div>
                                        <h5 class="fw-bold text-primary mb-0">{{ zone.prime_location_name }}</h5>
                                        <span class="text-success fw-semibold">
                                            ({{ countOccupied(zone) }}/{{ zone.number_of_spots }} filled)
                                        </span>
                                    </div>
                                    <button class="btn btn-sm btn-outline-primary ms-2" @click="openEditLot(zone)"><i class="fas fa-edit"></i> Edit</button>
                                </div>
                                <div class="slot-grid">
                                    <div v-for="slot in zone.spots" :key="slot.id"
                                        :class="'slot-tag ' + computeSlotClass(slot.status)"
                                        @click="triggerSpotModal(slot, zone)">
                                        {{ slot.spot_number }}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Edit Lot Modal -->
                    <div v-if="editModalVisible" class="modal fade show d-block modal-overlay">
                        <div class="modal-dialog modal-md">
                            <div class="modal-content">
                                <div class="modal-header bg-primary text-white">
                                    <h5 class="modal-title">Edit Parking Lot</h5>
                                    <button class="btn-close btn-close-white" @click="closeEditLot"></button>
                                </div>
                                <div class="modal-body">
                                    <form @submit.prevent="submitEditLot">
                                        <div class="mb-3">
                                            <label class="form-label">Name</label>
                                            <input v-model="editLotData.prime_location_name" class="form-control" required />
                                        </div>
                                        <div class="mb-3">
                                            <label class="form-label">Address</label>
                                            <input v-model="editLotData.address" class="form-control" required />
                                        </div>
                                        <div class="mb-3">
                                            <label class="form-label">Pincode</label>
                                            <input v-model="editLotData.pin_code" class="form-control" required />
                                        </div>
                                        <div class="mb-3">
                                            <label class="form-label">Price (per hour)</label>
                                            <input v-model.number="editLotData.price" type="number" min="0" class="form-control" required />
                                        </div>
                                        <div class="mb-3">
                                            <label class="form-label">Number of Spots</label>
                                            <input v-model.number="editLotData.number_of_spots" type="number" min="1" class="form-control" required />
                                        </div>
                                        <div class="text-end">
                                            <button type="button" class="btn btn-secondary me-2" @click="closeEditLot">Cancel</button>
                                            <button type="submit" class="btn btn-primary" :disabled="editLotBusy">
                                                <span v-if="editLotBusy"><i class="fas fa-spinner fa-spin"></i> Saving...</span>
                                                <span v-else>Save Changes</span>
                                            </button>
                                        </div>
                                    </form>
                                </div>
                            </div>
                        </div>
                    </div>

                </div>
            </div>

            <!-- Spot Detail Modal (Occupied) -->
            <div v-if="modalVisible && activeSpot?.status === 'O'"
                class="modal fade show d-block modal-overlay">

                <div class="modal-dialog modal-md">
                    <div class="modal-content">
                        <div class="modal-header modal-occ-header">
                            <h5 class="modal-title w-100 text-center fw-bold">Occupied Slot Details</h5>
                            <button class="btn-close" @click="closeModal"></button>
                        </div>

                        <div class="modal-body p-4">

                            <div v-if="awaitingSpotInfo" class="text-center py-4">
                                <div class="spinner-border text-primary"></div>
                                <p class="text-muted mt-2">Loading details...</p>
                            </div>

                            <div v-else>
                                <div class="mb-3">
                                    <label class="fw-bold">Slot Number:</label>
                                    <input class="form-control" :value="activeSpot.spot_number" readonly>
                                </div>

                                <div class="mb-3">
                                    <label class="fw-bold">User ID:</label>
                                    <input class="form-control" :value="spotInfo?.customerId || 'Unavailable'" readonly>
                                </div>

                                <div class="mb-3">
                                    <label class="fw-bold">Vehicle Number:</label>
                                    <input class="form-control" :value="spotInfo?.vehicleNumber || 'Unavailable'" readonly>
                                </div>

                                <div class="mb-3">
                                    <label class="fw-bold">Check-In Time:</label>
                                    <input class="form-control" :value="spotInfo?.parkingTime || 'Unavailable'" readonly>
                                </div>

                                <div class="mb-3">
                                    <label class="fw-bold">Est. Cost:</label>
                                    <input class="form-control" :value="spotInfo?.estimatedCost || 'Unavailable'" readonly>
                                </div>
                            </div>

                        </div>

                        <div class="modal-footer justify-content-center">
                            <button class="btn btn-primary" @click="closeModal">Close</button>
                        </div>

                    </div>
                </div>

            </div>

            <!-- Spot Modal (Available) -->
            <div v-if="modalVisible && activeSpot?.status === 'A'"
                class="modal fade show d-block modal-overlay">

                <div class="modal-dialog modal-sm">
                    <div class="modal-content">

                        <div class="modal-header modal-free-header">
                            <h5 class="modal-title w-100 text-center fw-bold">Available Slot</h5>
                            <button class="btn-close btn-close-white" @click="closeModal"></button>
                        </div>

                        <div class="modal-body text-center p-4">
                            <h6 class="fw-bold">Slot {{ activeSpot.spot_number }}</h6>
                            <p class="text-muted">This slot is free and unreserved.</p>
                        </div>

                        <div class="modal-footer justify-content-center">
                            <button class="btn btn-danger me-2" @click="removeSlot">
                                <i class="fas fa-trash me-1"></i>Delete
                            </button>
                            <button class="btn btn-success" @click="closeModal">Close</button>
                        </div>

                    </div>
                </div>

            </div>

        </div>
    `,

    mounted() {
        this.restoreFlash();
        this.loadAllStats();
        window.addEventListener("refreshPanel", this.refreshEverything);
    },

    beforeDestroy() {
        window.removeEventListener("refreshPanel", this.refreshEverything);
    },

    methods: {
                openEditLot(zone) {
                    this.editLotData = { ...zone };
                    this.editModalVisible = true;
                    this.editLotBusy = false;
                },
                closeEditLot() {
                    this.editModalVisible = false;
                    this.editLotData = null;
                },
                async submitEditLot() {
                    if (!this.editLotData) return;
                    this.editLotBusy = true;
                    try {
                        const payload = {
                            prime_location_name: this.editLotData.prime_location_name,
                            address: this.editLotData.address,
                            pin_code: this.editLotData.pin_code,
                            price: this.editLotData.price,
                            number_of_spots: this.editLotData.number_of_spots
                        };
                        await axios.put(`/admin/lots/${this.editLotData.id}`, payload);
                        this.showFlashMessage('Parking lot updated successfully!');
                        this.closeEditLot();
                        this.loadAllStats();
                    } catch (err) {
                        alert('Failed to update parking lot.');
                    } finally {
                        this.editLotBusy = false;
                    }
                },
        restoreFlash() {
            const payload = localStorage.getItem("panelFlash");
            if (!payload) return;

            const msg = JSON.parse(payload);
            this.messageText = msg.text;
            this.flashVisible = true;

            localStorage.removeItem("panelFlash");

            setTimeout(() => (this.flashVisible = false), 5000);
        },

        refreshEverything() {
            this.zoneList = [];
            this.metrics = this.metrics.map(m => ({ ...m, value: 0 }));
            this.loadAllStats();
        },

        async loadAllStats() {
            try {
                this.busy = true;

                // fetch zones
                const zoneReq = await axios.get("/admin/lots");
                const zoneData = zoneReq.data;

                for (const zone of zoneData) {
                    const detailReq = await axios.get(`/admin/lots/${zone.id}`);
                    zone.spots = detailReq.data.spots;
                }

                this.zoneList = zoneData;

                // fetch users
                const userReq = await axios.get("/admin/users");

                this.metrics[0].value = this.zoneList.length;
                this.metrics[1].value = this.zoneList.reduce((t, z) => t + z.number_of_spots, 0);
                this.metrics[2].value = userReq.data.length;
                this.metrics[3].value = this.zoneList.reduce(
                    (t, z) => t + z.spots.filter(s => s.status === "O").length,
                    0
                );

            } catch (err) {
                console.error(err);
                this.notifyError = "Unable to load dashboard, try again later.";
            } finally {
                this.busy = false;
            }
        },

        countOccupied(zone) {
            return zone.spots ? zone.spots.filter(s => s.status === "O").length : 0;
        },

        computeSlotClass(state) {
            return state === "A" ? "slot-free" : state === "O" ? "slot-used" : "slot-unknown";
        },

        async triggerSpotModal(spot, zone) {
            this.activeSpot = { ...spot };
            this.activeZone = zone;
            this.modalVisible = true;

            if (spot.status === "O") {
                await this.loadSpotInfo(spot.id);
            }
        },

        async loadSpotInfo(id) {
            try {
                this.awaitingSpotInfo = true;
                const res = await axios.get(`/admin/spots/${id}/details`);
                this.spotInfo = res.data;
            } catch (e) {
                this.spotInfo = {
                    customerId: "Unavailable",
                    vehicleNumber: "Unavailable",
                    parkingTime: "Unavailable",
                    estimatedCost: "Unavailable"
                };
            } finally {
                this.awaitingSpotInfo = false;
            }
        },

        async removeSlot() {
            if (!confirm("Delete this slot? Numbering will auto-adjust.")) return;

            try {
                const res = await axios.delete(
                    `/admin/lots/${this.activeZone.id}/spots/${this.activeSpot.id}`
                );

                this.closeModal();

                const data = res.data;
                this.showFlashMessage(
                    `Slot ${data.deleted_spot_number} removed! ${data.renumbered_count} slots renumbered.`
                );

                this.loadAllStats();

            } catch (err) {
                alert("Slot deletion failed.");
            }
        },

        closeModal() {
            this.modalVisible = false;
            this.activeSpot = null;
            this.activeZone = null;
            this.spotInfo = null;
            this.awaitingSpotInfo = false;
        },

        showFlashMessage(msg) {
            this.messageText = msg;
            this.flashVisible = true;
            setTimeout(() => (this.flashVisible = false), 3000);
        },

        goToZoneManager() {
            this.$router.push("/admin/parking-lots");
        },

        async loadNotificationSettings() {
            try {
                const client = window.httpClient || axios;
                const response = await client.get('/admin/settings');
                if (response.data) {
                    this.notificationSettings = {
                        daily_enabled: response.data.daily_reminder_enabled ?? true,
                        daily_time: response.data.daily_reminder_time || '18:00',
                        monthly_enabled: response.data.monthly_report_enabled ?? true,
                        monthly_day: response.data.monthly_report_day || 1,
                        monthly_time: response.data.monthly_report_time || '09:00'
                    };
                }
            } catch (err) {
                console.error('Error loading notification settings:', err);
            }
        }
    }
};

console.log("Admin panel component loaded:", typeof window.AdminPanel);
window.AdminDashboard = window.AdminPanel;

