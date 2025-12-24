// Unified landing page used by both admin and regular users.
// No separate home screen is created for any role.

window.MainLanding = {
    name: 'MainLanding',

    data() {
        return {
            highlights: [
                {
                    icon: 'fas fa-map-marked-alt',
                    heading: 'Locate Spots Easily',
                    info: 'Find nearby vacant parking slots instantly. Live availability is shown for every location.'
                },
                {
                    icon: 'fas fa-bolt',
                    heading: 'Quick Reservations',
                    info: 'Book a parking slot in seconds. Avoid roaming around searching for a free spot.'
                },
                {
                    icon: 'fas fa-wallet',
                    heading: 'Fair & Clear Pricing',
                    info: 'No hidden charges—pay only for the hours you actually park with our transparent pricing system.'
                },
                {
                    icon: 'fas fa-calendar-check',
                    heading: 'Anytime Access',
                    info: 'Parking services available 24×7. Reserve and manage your parking at your convenience.'
                },
                {
                    icon: 'fas fa-chart-bar',
                    heading: 'Parking Insights',
                    info: 'View your history, total expenses, and parking activity through detailed analytics.'
                },
                {
                    icon: 'fas fa-user-shield',
                    heading: 'Secure Platform',
                    info: 'All transactions & personal details are encrypted ensuring full safety while using the service.'
                }
            ]
        };
    },

    template: `
        <div class="landing-page">

            <!-- ================= Hero Banner ================= -->
            <section class="intro-section">
                <div class="container">
                    <div class="row justify-content-center">
                        <div class="col-xl-8 text-center">
                            <div class="intro-card">
                                <div class="intro-icon mb-3">
                                    <i class="fas fa-parking"></i>
                                </div>

                                <h1 class="intro-title mb-3">Welcome to SmartPark</h1>
                                <p class="intro-text mb-4">
                                    A simplified way to search, book, and handle 4-wheeler parking without hassle.
                                </p>

                                <div class="intro-actions">
                                    <router-link
                                        to="/auth?mode=login"
                                        class="btn btn-primary me-2"
                                    >
                                        <i class="fas fa-key me-2"></i>Sign In
                                    </router-link>

                                    <router-link
                                        to="/auth?mode=register"
                                        class="btn btn-outline-primary"
                                    >
                                        <i class="fas fa-user-plus me-2"></i>Create Account
                                    </router-link>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <!-- ================= Feature Cards ================= -->
            <section class="features-area py-5">
                <div class="container">

                    <div class="row mb-4">
                        <div class="col-12 text-center">
                            <h2 class="fw-bold mb-2">What Makes SmartPark Better?</h2>
                        </div>
                    </div>

                    <div class="row g-4">
                        <div
                            class="col-lg-4 col-md-6"
                            v-for="item in highlights"
                            :key="item.heading"
                        >
                            <div class="highlight-card h-100">
                                <div class="highlight-icon">
                                    <i :class="item.icon"></i>
                                </div>

                                <h4 class="highlight-title">{{ item.heading }}</h4>
                                <p class="highlight-text">{{ item.info }}</p>
                            </div>
                        </div>
                    </div>

                </div>
            </section>

        </div>
    `,

    mounted() {
        console.log('MainLanding component initialized');
    }
};

// Backwards compatibility reference
window.Home = window.MainLanding;

