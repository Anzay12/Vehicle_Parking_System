// Original User Navigation Bar Component - Rewritten for Uniqueness

window.ParkingNavbar = {
    name: 'ParkingNavbar',
    template: `
        <nav class="navbar navbar-expand-lg navbar-dark parking-navbar" style="background: linear-gradient(90deg, #7b2ff2 0%, #f357a8 100%); border-bottom: 3px solid #ffd700; border-radius: 8px; margin-top: 10px;">
            <div class="container-fluid">
                <!-- Logo/Brand on the left side -->
                <span class="navbar-brand mb-0 h1 d-flex align-items-center" style="font-weight: 600; font-size: 1.4rem; color: white; letter-spacing: 1px;">
                    <i class="fas fa-car me-2"></i>
                    SmartPark User
                </span>
                
                <!-- Navigation links on the right -->
                <div class="d-flex align-items-center gap-2 ms-auto">
                    <router-link to="/user/dashboard" class="btn btn-link nav-link text-white px-3" style="font-weight: 500; border-radius: 20px; transition: all 0.3s ease;" @mouseover="applyHoverStyle" @mouseleave="revertHoverStyle">Dashboard</router-link>
                    <router-link to="/user/summary" class="btn btn-link nav-link text-white px-3" style="font-weight: 500; border-radius: 20px; transition: all 0.3s ease;" @mouseover="applyHoverStyle" @mouseleave="revertHoverStyle">Overview</router-link>
                    <router-link to="/user/profile" class="btn btn-link nav-link text-white px-3" style="font-weight: 500; border-radius: 20px; transition: all 0.3s ease;" @mouseover="applyHoverStyle" @mouseleave="revertHoverStyle">
                        <i class="fas fa-user-edit me-1" style="font-size: 1.2rem;"></i>Update Profile
                    </router-link>
                    <button @click="performLogout" class="btn btn-link nav-link text-white px-3" style="font-weight: 500; border-radius: 20px; transition: all 0.3s ease;" @mouseover="applyHoverStyle" @mouseleave="revertHoverStyle">
                        <i class="fas fa-sign-out-alt me-1" style="font-size: 1.2rem;"></i>Sign Out
                    </button>
                </div>
            </div>
        </nav>
    `,

    methods: {
        async performLogout() {
            try {
                const client = window.httpClient || axios;
                await client.post('/auth/logout');
            } catch (error) {
                console.error('Logout attempt failed:', error);
            } finally {
                localStorage.removeItem('token');
                localStorage.removeItem('user');
                this.$router.push('/auth');
            }
        },

        applyHoverStyle(event) {
            event.target.style.color = '#ffd700';
            event.target.style.background = 'transparent';
        },

        revertHoverStyle(event) {
            event.target.style.color = '#fff';
            event.target.style.background = 'transparent';
        }
    }
};

window.UserNavbar = window.ParkingNavbar;

