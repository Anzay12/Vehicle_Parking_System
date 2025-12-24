window.ParkingLotManager = {
    name: "ParkingLotManager",

    data() {
        return {
            lots: [],
            createForm: {
                location: "",
                full_address: "",
                hourly_rate: 0,
                pincode: "",
                total_slots: 0
            },
            editForm: null,
            addModalVisible: false,
            editModalVisible: false,
            loader: false,
            errorMsg: null
        };
    },

    template: `
        <div class="container-fluid py-4">

            <!-- Header -->
            <div class="d-flex justify-content-between align-items-center mb-4">
                <h2 class="fw-bold text-primary">Manage Parking Locations</h2>
                <button @click="addModalVisible = true" class="btn btn-primary">
                    <i class="fas fa-folder-plus me-2"></i>Create Parking Lot
                </button>
            </div>

            <!-- Error -->
            <div v-if="errorMsg" class="alert alert-danger alert-dismissible fade show" role="alert">
                {{ errorMsg }}
                <button class="btn-close" @click="errorMsg = null"></button>
            </div>

            <!-- Add Modal -->
            <div v-if="addModalVisible" class="modal fade show d-block" style="background: rgba(0,0,0,0.5);">
                <div class="modal-dialog modal-lg">
                    <div class="modal-content">
                        <div class="modal-header bg-primary text-white">
                            <h5 class="modal-title fw-bold"><i class="fas fa-plus me-2"></i>Add Lot</h5>
                            <button class="btn-close btn-close-white" @click="closeCreate"></button>
                        </div>

                        <div class="modal-body">
                            <form @submit.prevent="createLot">

                                <div class="row">
                                    <div class="col-md-6 mb-3">
                                        <label class="form-label fw-semibold text-primary">Location Name *</label>
                                        <input type="text" class="form-control" required v-model="createForm.location">
                                    </div>

                                    <div class="col-md-6 mb-3">
                                        <label class="form-label fw-semibold text-primary">Hourly Rate (₹) *</label>
                                        <input type="number" min="0" step="0.01" class="form-control" required v-model="createForm.hourly_rate">
                                    </div>
                                </div>

                                <div class="mb-3">
                                    <label class="form-label fw-semibold text-primary">Address *</label>
                                    <textarea class="form-control" rows="3" required v-model="createForm.full_address"></textarea>
                                </div>

                                <div class="row">
                                    <div class="col-md-6 mb-3">
                                        <label class="form-label fw-semibold text-primary">Pin Code *</label>
                                        <input type="text" maxlength="6" pattern="[0-9]{6}" class="form-control" required v-model="createForm.pincode">
                                    </div>

                                    <div class="col-md-6 mb-3">
                                        <label class="form-label fw-semibold text-primary">Total Slots *</label>
                                        <input type="number" min="1" class="form-control" required v-model="createForm.total_slots">
                                    </div>
                                </div>
                            </form>
                        </div>

                        <div class="modal-footer">
                            <button @click="createLot" class="btn btn-success px-4" :disabled="loader">
                                <i class="fas fa-save me-2"></i>{{ loader ? 'Saving...' : 'Save' }}
                            </button>
                            <button @click="closeCreate" class="btn btn-secondary px-4">
                                <i class="fas fa-times me-2"></i>Cancel
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Edit Modal -->
            <div v-if="editModalVisible" class="modal fade show d-block" style="background: rgba(0,0,0,0.5);">
                <div class="modal-dialog modal-lg">
                    <div class="modal-content">

                        <div class="modal-header" style="background: linear-gradient(90deg, #ffaa00, #ff7700); color: white;">
                            <h5 class="modal-title fw-bold"><i class="fas fa-edit me-2"></i>Edit Lot</h5>
                            <button class="btn-close btn-close-white" @click="closeEdit"></button>
                        </div>

                        <div class="modal-body">

                            <div v-if="errorMsg" class="alert alert-danger">{{ errorMsg }}</div>

                            <form @submit.prevent="applyUpdate">

                                <label class="form-label fw-semibold">Location Name:</label>
                                <input class="form-control mb-3" type="text" v-model="editForm.location" required>

                                <label class="form-label fw-semibold">Address:</label>
                                <textarea class="form-control mb-3" rows="3" v-model="editForm.full_address" required></textarea>

                                <div class="row">
                                    <div class="col-md-6 mb-3">
                                        <label class="form-label fw-semibold">Pin Code:</label>
                                        <input class="form-control" type="text" maxlength="6" v-model="editForm.pincode" required>
                                    </div>

                                    <div class="col-md-6 mb-3">
                                        <label class="form-label fw-semibold">Hourly Rate:</label>
                                        <input class="form-control" type="number" v-model="editForm.hourly_rate" min="0" step="0.01" required>
                                    </div>
                                </div>

                                <label class="form-label fw-semibold">Total Slots:</label>
                                <input class="form-control mb-3" type="number" v-model="editForm.total_slots" min="1" required>

                            </form>
                        </div>

                        <div class="modal-footer">
                            <button @click="applyUpdate" class="btn btn-warning px-4" :disabled="loader">
                                <i class="fas fa-save me-2"></i>{{ loader ? 'Updating...' : 'Update' }}
                            </button>
                            <button @click="closeEdit" class="btn btn-secondary px-4">
                                <i class="fas fa-times me-2"></i>Cancel
                            </button>
                        </div>

                    </div>
                </div>
            </div>

            <!-- Display Lots -->
            <div class="row mt-3">
                <div v-for="lot in lots" :key="lot.id" class="col-md-6 col-lg-4 mb-4">
                    <div class="card shadow-sm h-100">
                        <div class="card-body">

                            <h5 class="text-primary fw-bold">{{ lot.location }}</h5>
                            <p class="text-muted small">{{ lot.full_address }}</p>

                            <div class="d-flex justify-content-between my-3">
                                <span class="badge bg-success">₹{{ lot.hourly_rate }}/hr</span>
                                <span class="badge bg-info">{{ lot.total_slots }} Slots</span>
                                <span class="badge bg-warning text-dark">{{ lot.pincode }}</span>
                            </div>

                            <div class="d-flex gap-2">
                                <button @click="openEdit(lot)" class="btn btn-outline-primary btn-sm flex-fill">
                                    <i class="fas fa-edit me-1"></i>Edit
                                </button>
                                <button @click="removeLot(lot.id)" class="btn btn-outline-danger btn-sm flex-fill">
                                    <i class="fas fa-trash me-1"></i>Delete
                                </button>
                            </div>

                        </div>
                    </div>
                </div>

                <div v-if="lots.length === 0" class="text-center py-5">
                    <i class="fas fa-parking fa-3x text-muted mb-3"></i>
                    <h5 class="text-muted">No Parking Lots Found</h5>
                    <p class="text-muted">Click above button to add new location.</p>
                </div>
            </div>

        </div>
    `,

    async created() {
        await this.loadLots();
    },

    methods: {
        async loadLots() {
            try {
                const client = window.httpClient || axios;
                const response = await client.get("/admin/lots");
                this.lots = response.data.map(l => ({
                    ...l,
                    location: l.prime_location_name,
                    full_address: l.address,
                    hourly_rate: l.price,
                    total_slots: l.number_of_spots
                }));
            } catch (err) {
                this.errorMsg = "Unable to load parking lots.";
            }
        },

        async createLot() {
            this.loader = true;
            this.errorMsg = null;

            try {
                const data = {
                    prime_location_name: this.createForm.location,
                    address: this.createForm.full_address,
                    price: this.createForm.hourly_rate,
                    pin_code: this.createForm.pincode,
                    number_of_spots: this.createForm.total_slots
                };

                const client = window.httpClient || axios;
                await client.post("/admin/create_lot", data);

                this.addModalVisible = false;
                this.resetCreateForm();
                await this.loadLots();
                this.toast("Parking lot created.");
            } catch (err) {
                this.errorMsg = err.response?.data?.message || "Failed to create lot.";
            } finally {
                this.loader = false;
            }
        },

        openEdit(lot) {
            this.editForm = {
                id: lot.id,
                location: lot.location || lot.prime_location_name,
                full_address: lot.full_address || lot.address,
                hourly_rate: lot.hourly_rate || lot.price,
                pincode: lot.pincode || lot.pin_code,
                total_slots: lot.total_slots || lot.number_of_spots
            };
            this.editModalVisible = true;
            this.errorMsg = null;
        },

        async applyUpdate() {
            this.loader = true;
            this.errorMsg = null;

            try {
                const updateData = {
                    prime_location_name: this.editForm.location,
                    address: this.editForm.full_address,
                    price: parseFloat(this.editForm.hourly_rate),
                    pin_code: this.editForm.pincode,
                    number_of_spots: parseInt(this.editForm.total_slots)
                };

                console.log("Updating lot:", this.editForm.id, "with data:", updateData);

                const client = window.httpClient || axios;
                const response = await client.put(`/admin/lots/${this.editForm.id}`, updateData);

                console.log("Update response:", response.data);

                if (response.data && response.data.success) {
                    this.editModalVisible = false;
                    await this.loadLots();
                    this.toast("Parking lot updated successfully.");
                } else {
                    this.errorMsg = response.data?.message || "Update failed.";
                }
            } catch (err) {
                console.error("Update error:", err);
                this.errorMsg = err.response?.data?.message || "Update failed. Please try again.";
            } finally {
                this.loader = false;
            }
        },

        async removeLot(id) {
            if (!confirm("Delete this parking lot permanently?")) return;

            try {
                const client = window.httpClient || axios;
                await client.delete(`/admin/lots/${id}`);
                await this.loadLots();
                this.toast("Parking lot deleted.");
            } catch (err) {
                this.errorMsg = "Could not delete lot.";
            }
        },

        resetCreateForm() {
            this.createForm = {
                location: "",
                full_address: "",
                hourly_rate: 0,
                pincode: "",
                total_slots: 0
            };
        },

        closeCreate() {
            this.addModalVisible = false;
            this.resetCreateForm();
        },

        closeEdit() {
            this.editModalVisible = false;
            this.editForm = null;
        },

        toast(msg) {
            const alert = document.createElement("div");
            alert.className = "alert alert-success position-fixed top-0 end-0 m-3";
            alert.style.zIndex = "10000";
            alert.innerHTML = msg;

            document.body.appendChild(alert);

            setTimeout(() => alert.remove(), 3000);
        }
    }
};

