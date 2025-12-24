window.AdminOverview = {
    name: "AdminOverview",

    data() {
        return {
            isLoading: true,
            loadError: null,
            lotRevenueList: [],
            chartObj: null,
            fallbackMode: false
        };
    },

    template: `
        <div class="container-fluid py-5">

            <!-- Loader -->
            <div v-if="isLoading" class="text-center py-5">
                <div class="spinner-border text-primary"></div>
                <p class="mt-3 text-muted">Fetching latest analytics...</p>
            </div>

            <!-- Error -->
            <div 
                v-else-if="loadError && !fallbackMode" 
                class="alert alert-danger text-center"
            >
                {{ loadError }}
                <button class="btn btn-sm btn-outline-danger ms-2" @click="fetchData">Retry</button>
            </div>

            <!-- Fallback Mode -->
            <div 
                v-if="fallbackMode" 
                class="alert alert-warning text-center"
            >
                Some issues occurred. Showing sample demo data.
                <button class="btn btn-sm btn-outline-warning ms-2" @click="fetchData">Try Again</button>
            </div>

            <!-- Main Content -->
            <div v-if="!isLoading && (!loadError || fallbackMode)" class="row justify-content-center">
                <div class="col-lg-10 col-xl-8">
                    <div class="card shadow-lg">

                        <div class="card-header bg-white py-4 text-center">
                            <h3 class="fw-bold mb-0">
                                <i class="fas fa-chart-bar me-2 text-primary"></i>
                                Parking Lot Revenue Comparison
                            </h3>
                        </div>

                        <div class="card-body p-5">

                            <!-- Chart -->
                            <div class="d-flex justify-content-center">
                                <div style="height:450px; width:450px; position:relative;">
                                    <canvas ref="chartCanvas"></canvas>
                                </div>
                            </div>

                            <!-- Stats Section -->
                            <div class="row mt-5 pt-4 border-top">
                                <div class="col-md-4 text-center">
                                    <p class="text-muted mb-1">Total Revenue</p>
                                    <h4 class="text-success fw-bold">₹{{ totalRevenue.toLocaleString() }}</h4>
                                </div>

                                <div class="col-md-4 text-center">
                                    <p class="text-muted mb-1">Active Lots</p>
                                    <h4 class="text-primary fw-bold">{{ lotRevenueList.length }}</h4>
                                </div>

                                <div class="col-md-4 text-center">
                                    <p class="text-muted mb-1">Highest Earning Lot</p>
                                    <h4 class="text-warning fw-bold">{{ bestLot }}</h4>
                                </div>
                            </div>

                        </div>
                    </div>
                </div>
            </div>

        </div>
    `,

    mounted() {
        console.log("AdminOverview mounted");
        this.fetchData();
    },

    methods: {

        async fetchData() {
            this.isLoading = true;
            this.loadError = null;
            this.fallbackMode = false;

            try {
                const api = await axios.get("/admin/summary");
                const result = api.data;

                if (!result || !result.revenueByLot) {
                    throw new Error("Unexpected response format");
                }

                this.lotRevenueList = result.revenueByLot.map(item => ({
                    lot: item.name || "Unnamed Lot",
                    amount: this.parseAmount(item.revenue)
                }));

                if (this.lotRevenueList.length === 0) {
                    throw new Error("No revenue entries found");
                }

            } catch (err) {
                console.error("Summary fetch failed:", err);

                if (err.response && [401, 403].includes(err.response.status)) {
                    this.loadError = "Admin login required.";
                    setTimeout(() => this.$router.push("/auth"), 2500);
                    return;
                }

                this.loadError = err.message;
                this.fallbackMode = true;

                this.lotRevenueList = [
                    { lot: "Metro Plaza", amount: 24000 },
                    { lot: "City Center", amount: 19000 },
                    { lot: "Tech Park", amount: 31000 },
                    { lot: "Airport Zone", amount: 28000 },
                    { lot: "Market Lane", amount: 15000 }
                ];
            }

            this.isLoading = false;

            await this.$nextTick();
            setTimeout(() => this.renderChart(), 400);
        },

        parseAmount(v) {
            if (typeof v === "number") return v;
            if (typeof v === "string") {
                const clean = v.replace(/[₹,$ ]/g, "");
                return isNaN(parseFloat(clean)) ? 0 : parseFloat(clean);
            }
            return 0;
        },

        renderChart() {
            if (!this.$refs.chartCanvas) return;

            const ctx = this.$refs.chartCanvas.getContext("2d");

            if (this.chartObj) {
                this.chartObj.destroy();
                this.chartObj = null;
            }

            const labels = this.lotRevenueList.map(x => x.lot);
            const values = this.lotRevenueList.map(x => x.amount);

            const colors = [
                "#FF6384", "#36A2EB", "#FFCE56", "#4BC0C0",
                "#9966FF", "#FF9F40", "#4D5360", "#C9CBCF"
            ];

            this.chartObj = new Chart(ctx, {
                type: "doughnut",
                data: {
                    labels,
                    datasets: [{
                        data: values,
                        backgroundColor: colors.slice(0, values.length),
                        borderWidth: 2
                    }]
                },
                options: {
                    responsive: true,
                    cutout: "60%",
                    plugins: {
                        legend: { position: "right" },
                        tooltip: {
                            callbacks: {
                                label: (ctx) => {
                                    const amount = ctx.parsed;
                                    const total = ctx.dataset.data.reduce((a, b) => a + b, 0);
                                    const perc = ((amount / total) * 100).toFixed(1);
                                    return `${ctx.label}: ₹${amount.toLocaleString()} (${perc}%)`;
                                }
                            }
                        }
                    }
                }
            });
        }
    },

    computed: {
        totalRevenue() {
            return this.lotRevenueList.reduce((s, x) => s + x.amount, 0);
        },

        bestLot() {
            if (!this.lotRevenueList.length) return "N/A";
            const top = this.lotRevenueList.reduce((a, b) => a.amount > b.amount ? a : b);
            return top.lot;
        }
    },

    beforeUnmount() {
        if (this.chartObj) this.chartObj.destroy();
    }
};

window.AdminSummary = window.AdminOverview;

