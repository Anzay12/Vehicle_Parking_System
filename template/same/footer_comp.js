// Reusable footer component used only for authentication screens.
// No separate footer will appear on admin/user dashboards.

window.AppFooter = {
    name: 'AppFooter',

    template: `
        <footer class="app-footer bg-secondary text-white py-3 mt-auto">
            <div class="container-fluid">
                <div class="row justify-content-between align-items-center">

                    <!-- Brand Section -->
                    <div class="col-md-6">
                        <h6 class="m-0 fw-bold">
                            <i class="fas fa-parking me-2"></i>SmartPark
                        </h6>
                    </div>

                    <!-- Contact Info Section -->
                    <div class="col-md-6 text-end small">
                        <span class="me-3">
                            <i class="fas fa-phone-alt me-1"></i> +91 9876543210
                        </span>
                        <span class="me-3">
                            <i class="fas fa-envelope me-1"></i> support@smartpark.in
                        </span>
                        <span>
                            <i class="fas fa-map-pin me-1"></i> Bangalore, India
                        </span>
                    </div>
                </div>

                <!-- Copyright -->
                <div class="row mt-2">
                    <div class="col-12 text-center">
                        <small class="text-light">&copy; 2025 SmartPark — All Rights Reserved.</small>
                    </div>
                </div>
            </div>
        </footer>
    `,

    mounted() {
        console.log('AppFooter loaded successfully');
    }
};

window.Footer = window.AppFooter;

