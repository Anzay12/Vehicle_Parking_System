// Original User Parking Overview Component - Rewritten for Uniqueness

window.ParkingOverview = {
    name: 'ParkingOverview',
    data() {
        return {
            isFetching: true,
            errorMsg: null,
            usageStats: [],
            chartObject: null,
            displaySampleWarning: false,
            displayEmptyState: false
        };
    },
    template: `
        <div class="container-fluid py-5">
            <!-- Fetching Indicator -->
            <div v-if="isFetching" class="text-center py-5">
                <div class="spinner-border text-primary" role="status">
                    <span class="visually-hidden">Processing...</span>
                </div>
                <p class="mt-3 text-muted">Retrieving overview information...</p>
            </div>

            <!-- Empty Overview State -->
            <div v-else-if="displayEmptyState" class="text-center py-5">
                <div class="card border-0 shadow-lg">
                    <div class="card-body p-5">
                        <i class="fas fa-chart-bar fa-3x text-muted mb-3"></i>
                        <h3 class="text-muted">No Parking Data</h3>
                        <p class="text-muted">No parking reservations have been recorded yet.</p>
                    </div>
                </div>
            </div>

            <!-- Issue Notification -->
            <div v-else-if="errorMsg && !displaySampleWarning" class="alert alert-danger text-center" role="alert">
                <i class="fas fa-exclamation-triangle me-2"></i>
                {{ errorMsg }}
                <button class="btn btn-sm btn-outline-danger ms-2" @click="fetchOverviewData">
                    Retry
                </button>
            </div>

            <!-- Sample Data Notice -->
            <div v-if="displaySampleWarning" class="alert alert-warning text-center mb-4" role="alert">
                <i class="fas fa-info-circle me-2"></i>
                Live data unavailable. Displaying example data for illustration.
                <button class="btn btn-sm btn-outline-warning ms-2" @click="fetchOverviewData">
                    Attempt Again
                </button>
            </div>

            <!-- Visualization Section -->
            <div v-if="!isFetching && !displayEmptyState && (!errorMsg || displaySampleWarning)" class="row justify-content-center">
                <div class="col-lg-10 col-xl-8">
                    <div class="card border-0 shadow-lg">
                        <div class="card-header bg-white text-center py-4">
                            <h3 class="fw-bold text-dark mb-0">
                                <i class="fas fa-chart-bar me-2 text-primary"></i>
                                Overview of Parking Spot Utilization
                            </h3>
                        </div>
                        <div class="card-body p-5">
                            <!-- Visualization Area -->
                            <div class="chart-container d-flex justify-content-center" style="height: 450px; width: 100%;">
                                <div style="position: relative; width: 100%; height: 450px;">
                                    <canvas 
                                        ref="usageChart" 
                                        id="usageChart"
                                        style="max-width: 100%; max-height: 100%;">
                                    </canvas>
                                </div>
                            </div>
                            
                            <!-- Key Metrics -->
                            <div class="row mt-4 pt-4 border-top">
                                <div class="col-md-4 text-center">
                                    <h5 class="text-muted mb-1">Cumulative Usage</h5>
                                    <h4 class="text-success fw-bold">₹{{ calculateTotalUsage().toLocaleString() }}</h4>
                                </div>
                                <div class="col-md-4 text-center">
                                    <h5 class="text-muted mb-1">Active Locations</h5>
                                    <h4 class="text-primary fw-bold">{{ usageStats.length }}</h4>
                                </div>
                                <div class="col-md-4 text-center">
                                    <h5 class="text-muted mb-1">Top Location</h5>
                                    <h4 class="text-warning fw-bold">{{ identifyTopLocation() }}</h4>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `,

    mounted() {
        console.log('ParkingOverview component initialized');
        this.fetchOverviewData();
    },

    beforeDestroy() {
        if (this.chartObject) {
            this.chartObject.destroy();
        }
    },

    methods: {
        async fetchOverviewData() {
            try {
                this.isFetching = true;
                this.errorMsg = null;
                this.displaySampleWarning = false;
                this.displayEmptyState = false;
                
                console.log('Requesting data from /user/summary');
                
                const response = await axios.get('/user/summary');
                console.log('Complete API Response:', response.data);
                
                // Handle absence of parking data
                if (response.data && response.data.message === 'no parking summary') {
                    this.displayEmptyState = true;
                    return;
                }
                
                if (response.data && response.data.revenueByLot) {
                    this.usageStats = response.data.revenueByLot;
                    
                    // Sanitize and format the data
                    this.usageStats = this.usageStats.map(location => ({
                        name: location.name || 'Unnamed Location',
                        revenue: this.extractRevenue(location.revenue)
                    }));
                    
                    console.log('Formatted usage statistics:', this.usageStats);
                    
                    if (this.usageStats.length === 0) {
                        throw new Error('No parking information found');
                    }
                } else {
                    throw new Error('Server response format is incorrect');
                }
                
            } catch (error) {
                console.error('Issue retrieving overview data:', error);
                
                if (error.response && (error.response.status === 401 || error.response.status === 403)) {
                    this.errorMsg = 'Login required. Please authenticate.';
                    setTimeout(() => {
                        this.$router.push('/auth');
                    }, 3000);
                    return;
                }
                
                this.errorMsg = `Data retrieval failed: ${error.message}`;
                this.displaySampleWarning = true;
                
                // Fallback with sample data in proper format
                this.usageStats = [
                    { name: 'Central Square', revenue: 28000 },
                    { name: 'Retail Hub', revenue: 19200 },
                    { name: 'Terminal Gate', revenue: 34500 },
                    { name: 'Corporate Zone', revenue: 16800 },
                    { name: 'Market Area', revenue: 13400 }
                ];
                
            } finally {
                this.isFetching = false;
                await this.$nextTick();
                setTimeout(() => {
                    if (!this.displayEmptyState) {
                        this.renderChart();
                    }
                }, 500);
            }
        },

        extractRevenue(revenue) {
            console.log('Extracting revenue value:', revenue, 'Type:', typeof revenue);
            
            if (typeof revenue === 'number') {
                return isNaN(revenue) ? 0 : revenue;
            }
            
            if (typeof revenue === 'string') {
                const sanitized = revenue.replace(/[₹,$\s]/g, '');
                const numericValue = parseFloat(sanitized);
                return isNaN(numericValue) ? 0 : numericValue;
            }
            
            return 0;
        },

        renderChart() {
            console.log('Rendering chart with statistics:', this.usageStats);
            
            if (!this.$refs.usageChart) {
                console.error('Chart canvas not available - attempting again');
                setTimeout(() => this.renderChart(), 200);
                return;
            }
            
            if (typeof Chart === 'undefined') {
                console.error('Chart library not available');
                return;
            }
            
            try {
                const context = this.$refs.usageChart.getContext('2d');
                
                if (this.chartObject) {
                    this.chartObject.destroy();
                    this.chartObject = null;
                }
                
                const labelList = this.usageStats.map(location => location.name);
                const valueList = this.usageStats.map(location => this.extractRevenue(location.revenue));
                
                console.log('Chart labels:', labelList);
                console.log('Chart values (numeric):', valueList);
                
                const backgroundColors = [
                    'rgba(54, 162, 235, 0.8)',   // Blue
                    'rgba(255, 99, 132, 0.8)',   // Red
                    'rgba(255, 205, 86, 0.8)',   // Yellow
                    'rgba(75, 192, 192, 0.8)',   // Green
                    'rgba(153, 102, 255, 0.8)',  // Purple
                    'rgba(255, 159, 64, 0.8)',   // Orange
                    'rgba(199, 199, 199, 0.8)',  // Grey
                    'rgba(83, 102, 255, 0.8)'    // Indigo
                ];
                
                const borderColors = [
                    'rgba(54, 162, 235, 1)',
                    'rgba(255, 99, 132, 1)',
                    'rgba(255, 205, 86, 1)',
                    'rgba(75, 192, 192, 1)',
                    'rgba(153, 102, 255, 1)',
                    'rgba(255, 159, 64, 1)',
                    'rgba(199, 199, 199, 1)',
                    'rgba(83, 102, 255, 1)'
                ];
                
                this.chartObject = new Chart(context, {
                    type: 'bar',
                    data: {
                        labels: labelList,
                        datasets: [{
                            label: 'Utilization (₹)',
                            data: valueList,
                            backgroundColor: backgroundColors.slice(0, valueList.length),
                            borderColor: borderColors.slice(0, valueList.length),
                            borderWidth: 2,
                            borderRadius: 8,
                            borderSkipped: false,
                        }]
                    },

                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            title: {
                                display: true,
                                text: 'Parking Utilization Overview by Site',
                                font: {
                                    size: 16,
                                    weight: 'bold'
                                },
                                padding: 20
                            },

                            legend: {
                                display: true,
                                position: 'top',
                                labels: {
                                    font: {
                                        size: 12
                                    },
                                    padding: 20
                                }
                            },
                            tooltip: {
                                backgroundColor: 'rgba(0, 0, 0, 0.8)',
                                titleColor: 'white',
                                bodyColor: 'white',
                                borderColor: 'rgba(255, 255, 255, 0.2)',
                                borderWidth: 1,
                                callbacks: {
                                    label: function(context) {
                                        return `Utilization: ₹${context.parsed.y.toLocaleString()}`;
                                    }
                                }
                            }
                        },
                        scales: {
                            y: {
                                beginAtZero: true,
                                grid: {
                                    color: 'rgba(0, 0, 0, 0.1)',
                                    drawBorder: false
                                },
                                ticks: {
                                    font: {
                                        size: 11
                                    },
                                    callback: function(value) {
                                        return '₹' + value.toLocaleString();
                                    }
                                },
                                title: {
                                    display: true,
                                    text: 'Utilization Amount (₹)',
                                    font: {
                                        size: 12,
                                        weight: 'bold'
                                    }
                                }
                            },
                            x: {
                                grid: {
                                    display: false
                                },
                                ticks: {
                                    font: {
                                        size: 11
                                    },
                                    maxRotation: 45,
                                    minRotation: 0
                                },
                                title: {
                                    display: true,
                                    text: 'Parking Sites',
                                    font: {
                                        size: 12,
                                        weight: 'bold'
                                    }
                                }
                            }
                        },
                        animation: {
                            duration: 1000,
                            easing: 'easeInOutQuart'
                        },
                        interaction: {
                            intersect: false,
                            mode: 'index'
                        }
                    }
                });

                console.log('Chart rendered successfully');
                
            } catch (error) {
                console.error('Chart rendering error:', error);
                this.errorMsg = 'Visualization creation failed';
            }
        },

        calculateTotalUsage() {
            return this.usageStats.reduce((sum, location) => {
                return sum + this.extractRevenue(location.revenue);
            }, 0);
        },

        identifyTopLocation() {
            if (this.usageStats.length === 0) return 'N/A';
            
            const highestLocation = this.usageStats.reduce((top, location) => {
                const currentValue = this.extractRevenue(location.revenue);
                const topValue = this.extractRevenue(top.revenue);
                return currentValue > topValue ? location : top;
            });
            
            return highestLocation.name;
        }
    }
};

window.UserReport = window.ParkingOverview;
window.UserSummary = window.ParkingOverview;

