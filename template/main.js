// Set up HTTP client defaults for session management
httpClient.defaults.baseURL = '/api';
httpClient.defaults.timeout = 10000;
httpClient.defaults.withCredentials = true; // Essential for session handling

// Eliminate token-based middleware - relying on Flask-Security sessions
httpClient.interceptors.request.use(
    config => {
        // Sessions managed automatically by Flask-Security
        console.log('Sending request to:', config.baseURL + config.url);
        return config;
    },
    error => {
        console.error('Request middleware issue:', error);
        return Promise.reject(error);
    }
);

// Implement response middleware for session error management
httpClient.interceptors.response.use(
    response => {
        console.log('Received response:', response.config.url, response.status);
        
        // Invalidate caches for admin actions
        if (response.config.url && response.config.url.includes('/admin/') && 
            (response.config.method === 'delete' || response.config.method === 'put' || response.config.method === 'post')) {
            console.log('Admin action detected, purging related caches');
            window.dispatchEvent(new CustomEvent('adminDataUpdated'));
        }
        
        return response;
    },

    error => {
        console.error('HTTP client response error:', error);
        
        if (error.response) {
            console.error('Status code:', error.response.status);
            console.error('Response details:', error.response.data);
            
            if (error.response.status === 401) {
                console.log('Session invalid or access denied');
                // Remove user info, no tokens to clear
                localStorage.removeItem('user');
                
                // Navigate to login if not already on auth page
                if (window.location.pathname !== '/auth' && window.location.pathname !== '/') {
                    window.location.href = '/auth';
                }
            }
        } else if (error.request) {
            console.error('Connection issue - no server response:', error.request);
        } else {
            console.error('Configuration error:', error.message);
        }
        
        return Promise.reject(error);
    }
);


// -----------------------------------------------------
// Component and Dependency Verification (Minor change)
// -----------------------------------------------------
function verifyComponents() {
    // NOTE: This function checks for the final, aliased names
    const essentialComponents = {
        // Shared components
        HomePage: window.Home, // Aliased from MainLanding
        LoginPage: window.Auth,
        NavigationBar: window.Navbar, // Aliased from TopNav
        SiteFooter: window.Footer, // Aliased from AppFooter
        
        // Administrator components
        AdminNavigation: window.AdminNavbar, // Aliased from AdminHeader
        AdminOverview: window.AdminDashboard, // Aliased from AdminPanel
        AdminAnalytics: window.AdminSummary, // Aliased from AdminOverview
        AdminLogs: window.AdminRecords, // Aliased from AdminParkingLogs
        LotManagement: window.ParkingLotManager,
        UserManagement: window.ManageUser,
        AdminSettings: window.AdminSettings,
        
        // Client components
        ClientNavigation: window.UserNavbar, // Aliased from ParkingNavbar
        ClientOverview: window.UserDashboard, // Aliased from ParkingDashboard
        ClientProfile: window.UserProfile,
        ClientReports: window.UserReport // Aliased from ParkingOverview
    };
    
    // Verify external dependencies
    const dependencies = {
        VueFramework: typeof Vue !== 'undefined',
        RouterPlugin: typeof VueRouter !== 'undefined',
        HttpLibrary: typeof axios !== 'undefined',
        ChartLibrary: typeof Chart !== 'undefined'
    };
    
    console.log('Component verification:', essentialComponents);
    console.log('Dependency status:', dependencies);
    
    // Ensure critical components are present
    const coreComponents = [
        'HomePage', 'LoginPage', 'NavigationBar', 'SiteFooter', 
        'AdminNavigation', 'AdminOverview', 'AdminAnalytics', 'AdminLogs',
        'ClientNavigation', 'ClientOverview'
    ];
    
    const absentComponents = coreComponents.filter(name => !essentialComponents[name]);
    
    if (absentComponents.length > 0) {
        console.error('Critical components missing:', absentComponents);
        return false;
    }
    
    // Ensure dependencies are loaded
    const missingDeps = Object.keys(dependencies).filter(name => !dependencies[name]);
    
    if (missingDeps.length > 0) {
        console.error('Required dependencies absent:', missingDeps);
        return false;
    }
    
    console.log('All components and dependencies successfully loaded');
    return true;
}

// Launch Vue application with retry limit
let retryCount = 0;
const MAX_RETRIES = 20; // 10 seconds max wait time

function launchVueApplication() {
    console.log('Launching Vue application... (attempt ' + (retryCount + 1) + ')');
    
    // -----------------------------------------------------------------
    // CRITICAL FIX: MAP ALIASES BEFORE VERIFICATION ON EVERY ATTEMPT
    // -----------------------------------------------------------------
    // This must run before verifyComponents to ensure the names match the required list
    // The component files you listed set their variables as globals (e.g., window.AdminDashboard)
    // but the original code used different names (e.g., window.AdminPanel).
    
    // The following mapping is necessary to bridge those naming gaps.
    if (window.MainLanding) window.Home = window.MainLanding;
    if (window.TopNav) window.Navbar = window.TopNav;
    if (window.AppFooter) window.Footer = window.AppFooter;
    if (window.AdminHeader) window.AdminNavbar = window.AdminHeader;
    if (window.AdminPanel) window.AdminDashboard = window.AdminPanel;
    if (window.AdminOverview) window.AdminSummary = window.AdminOverview;
    if (window.AdminParkingLogs) window.AdminRecords = window.AdminParkingLogs;
    if (window.ParkingNavbar) window.UserNavbar = window.ParkingNavbar;
    if (window.ParkingDashboard) window.UserDashboard = window.ParkingDashboard;
    if (window.ParkingOverview) {
        window.UserReport = window.ParkingOverview;
        window.UserSummary = window.ParkingOverview;
    }


    if (!verifyComponents()) {
        retryCount++;
        if (retryCount >= MAX_RETRIES) {
            console.error('Components failed to load after ' + MAX_RETRIES + ' attempts');
            document.getElementById('app').innerHTML = `
                <div class="container mt-5">
                    <div class="alert alert-danger text-center">
                        <h4><i class="fas fa-exclamation-triangle me-2"></i>Loading Error</h4>
                        <p>Some components failed to load. Please check the browser console for details.</p>
                        <button class="btn btn-primary" onclick="location.reload()">Reload Page</button>
                    </div>
                </div>
            `;
            return;
        }
        console.error('Components unavailable, retrying in 500ms...');
        setTimeout(launchVueApplication, 500);
        return;
    }
    
    retryCount = 0; // Reset on success
    
    // Route definitions (identical and correct based on the final component names)
    const routeDefinitions = [
        // Open routes
        { 
            path: '/', 
            name: 'home', 
            component: window.Home,
            meta: { 
                showNavbar: true, 
                showFooter: true 
            }
        },
        { 
            path: '/auth', 
            name: 'auth', 
            component: window.Auth,
            meta: { 
                showNavbar: true, 
                showFooter: true 
            }
        },
        
        // Administrator routes (using the final aliased component names)
        { 
            path: '/admin/dashboard', 
            name: 'admin-dashboard', 
            component: window.AdminDashboard,
            meta: { 
                requiresAuth: true, 
                requiresAdmin: true,
                showAdminNavbar: true,
                showFooter: false
            }
        },
        { 
            path: '/admin/summary', 
            name: 'admin-summary', 
            component: window.AdminSummary,
            meta: { 
                requiresAuth: true, 
                requiresAdmin: true,
                showAdminNavbar: true,
                showFooter: false
            }
        },
        { 
            path: '/admin/records', 
            name: 'admin-records', 
            component: window.AdminRecords,
            meta: { 
                requiresAuth: true, 
                requiresAdmin: true,
                showAdminNavbar: true,
                showFooter: false
            }
        },
        { 
            path: '/admin/parking-lots', 
            name: 'parking-lots', 
            component: window.ParkingLotManager,
            meta: { 
                requiresAuth: true, 
                requiresAdmin: true,
                showAdminNavbar: true,
                showFooter: false
            }
        },
        { 
            path: '/admin/manage-users', 
            name: 'manage-users', 
            component: window.ManageUser,
            meta: { 
                requiresAuth: true, 
                requiresAdmin: true,
                showAdminNavbar: true,
                showFooter: false
            }
        },
        { 
            path: '/admin/settings', 
            name: 'admin-settings', 
            component: window.AdminSettings,
            meta: { 
                requiresAuth: true, 
                requiresAdmin: true,
                showAdminNavbar: true,
                showFooter: false
            }
        },
        // The following two routes are likely using 'ad_summary.js' or another file
        // which sets the component for admin reports. We keep the generic names.
        {
            path: '/admin/reports/daily',
            name: 'admin-daily-reports',
            component: window.AdminDailyReports,
            meta: { 
                requiresAuth: true, 
                requiresAdmin: true,
                showAdminNavbar: true,
                showFooter: false
            }
        },
        {
            path: '/admin/reports/monthly',
            name: 'admin-monthly-reports',
            component: window.AdminMonthlyReports,
            meta: { 
                requiresAuth: true, 
                requiresAdmin: true,
                showAdminNavbar: true,
                showFooter: false
            }
        },
        
        // Client routes (using the final aliased component names)
        { 
            path: '/user/dashboard', 
            name: 'user-dashboard', 
            component: window.UserDashboard,
            meta: { 
                requiresAuth: true, 
                requiresUser: true,
                showUserNavbar: true,
                showFooter: false
            }
        },
        { 
            path: '/user/profile', 
            name: 'user-profile', 
            component: window.UserProfile,
            meta: { 
                requiresAuth: true, 
                requiresUser: true,
                showUserNavbar: true,
                showFooter: false
            }
        },
        // This component is likely set by another file not shown, but UserReport and UserSummary use window.ParkingOverview
        { 
            path: '/user/book-parking', 
            name: 'book-parking', 
            component: window.BookParking,
            meta: { 
                requiresAuth: true, 
                requiresUser: true,
                showUserNavbar: true,
                showFooter: false
            }
        },
        { 
            path: '/user/reports', 
            name: 'user-reports', 
            component: window.UserReport,
            meta: { 
                requiresAuth: true, 
                requiresUser: true,
                showUserNavbar: true,
                showFooter: false
            }
        },
        { 
            path: '/user/summary', 
            name: 'user-summary', 
            component: window.UserSummary, 
            meta: { 
                requiresAuth: true, 
                requiresUser: true,
                showUserNavbar: true,
                showFooter: false
            }
        },
        
        // Default redirect
        { 
            path: '*', 
            redirect: '/' 
        }
    ];
    
    // Instantiate router
    const navigationRouter = new VueRouter({
        mode: 'history',
        routes: routeDefinitions,
        scrollBehavior(to, from, savedPosition) {
            if (savedPosition) {
                return savedPosition;
            } else {
                return { x: 0, y: 0 };
            }
        }
    });

    // Revised guard for session authentication
    navigationRouter.beforeEach(async (to, from, next) => {
        console.log(`Transitioning from ${from.path} to ${to.path}`);
        
        // Verify authentication needs
        if (to.meta.requiresAuth) {
            try {
                // Validate Flask-Security session
                const response = await httpClient.get('/auth/session-status');
                
                // Check if authenticated
                if (!response.data || !response.data.authenticated || !response.data.user) {
                    console.log('Session validation unsuccessful, redirecting to login');
                    localStorage.removeItem('user');
                    next('/auth?mode=login');
                    return;
                }
                
                const currentUser = response.data.user;
                console.log('Session validation - User:', currentUser);
                
                // Persist user info for UI
                localStorage.setItem('user', JSON.stringify(currentUser));
                
                // Enforce admin access
                if (to.meta.requiresAdmin && currentUser.role !== 'admin') {
                    console.log('Administrator privileges needed, current role:', currentUser.role);
                    next('/auth?mode=login');
                    return;
                }
                
                // Enforce user access
                if (to.meta.requiresUser && currentUser.role !== 'user') {
                    console.log('Client privileges needed, current role:', currentUser.role);
                    next('/auth?mode=login');
                    return;
                }
                
            } catch (error) {
                console.log('Session validation error:', error.message);
                localStorage.removeItem('user');
                next('/auth?mode=login');
                return;
            }
        }
        
        // Redirect logged-in users away from login page
        if (to.path === '/auth') {
            try {
                const response = await httpClient.get('/auth/session-status');
                if (response.data && response.data.authenticated && response.data.user) {
                    const currentUser = response.data.user;
                    
                    if (currentUser.role === 'admin') {
                        console.log('Administrator authenticated, directing to admin panel');
                        next('/admin/dashboard');
                        return;
                    } else if (currentUser.role === 'user') {
                        console.log('Client authenticated, directing to client panel');
                        next('/user/dashboard');
                        return;
                    }
                }
            } catch (error) {
                // 401 is expected when not logged in - silently allow access to login page
                if (error.response && error.response.status === 401) {
                    console.log('No active session - user can access login page');
                } else {
                    console.log('Session check error (non-401):', error.message);
                }
            }
        }
        
        next();
    });

    // Manage routing errors
    navigationRouter.onError((error) => {
        console.error('Routing error:', error);
    });
    
    // Instantiate Vue app

    //      Vue application instantiation section
    try {
        // Clear loading spinner before mounting Vue
        const appElement = document.getElementById('app');
        if (appElement) {
            appElement.innerHTML = ''; // Clear loading spinner
        }
        
        const vueApp = new Vue({
            el: '#app',
            router: navigationRouter,
            data: {
                loadingState: false,
                currentUser: null,
                authenticated: false
            },
            computed: {
                displayNavbar() {
                    return this.$route.meta.showNavbar;
                },
                displayAdminNavbar() {
                    return this.$route.meta.showAdminNavbar;
                },
                displayUserNavbar() {
                    return this.$route.meta.showUserNavbar;
                },
                displayFooter() {
                    return this.$route.meta.showFooter;
                }
            },

            template: `
                <div>
                    <navbar v-if="displayNavbar"></navbar>
                    
                    <admin-navbar v-if="displayAdminNavbar"></admin-navbar>
                    
                    <user-navbar v-if="displayUserNavbar"></user-navbar>
                    
                    <main class="main-content">
                        <router-view></router-view>
                    </main>
                    
                    <footer-component v-if="displayFooter"></footer-component>
                </div>
            `,

            components: {
                'navbar': window.Navbar,
                'admin-navbar': window.AdminNavbar,
                'user-navbar': window.UserNavbar,
                'footer-component': window.Footer
            },

            created() {
                console.log('Vue app instantiated');
                this.validateAuthState();
            },
            mounted() {
                console.log('Vue app rendered');
            },

            // Auth state validation
            methods: {
                async validateAuthState() {
                    try {
                        const response = await httpClient.get('/auth/session-status');
                        
                        // Check if authenticated
                        if (response.data && response.data.authenticated && response.data.user) {
                            this.currentUser = response.data.user;
                            this.authenticated = true;
                            localStorage.setItem('user', JSON.stringify(this.currentUser));
                            console.log('Session authenticated user:', this.currentUser);
                        } else {
                            this.authenticated = false;
                            this.currentUser = null;
                            localStorage.removeItem('user');
                            console.log('No active session detected');
                        }
                    } catch (error) {
                        this.authenticated = false;
                        this.currentUser = null;
                        localStorage.removeItem('user');
                        // Only log non-expected errors
                        if (!error.response || error.response.status !== 401) {
                            console.log('Session check error:', error.message);
                        } else {
                            console.log('No session detected (expected)');
                        }
                    }
                },

                async performLogout() {
                    try {
                        await httpClient.post('/auth/logout');
                    } catch (error) {
                        console.error('Logout attempt failed:', error);
                    }
                    
                    localStorage.removeItem('user');
                    this.currentUser = null;
                    this.authenticated = false;
                    this.$router.push('/auth');
                }
            },

            watch: {
                '$route'() {
                    // Refresh auth on navigation
                    this.validateAuthState();
                }
            }
        });
        
        console.log('Vue application launched with session authentication');
        
        // Global error management
        Vue.config.errorHandler = function (err, vm, info) {
            console.error('Vue runtime error:', err);
            console.error('Affected component:', vm);
            console.error('Additional info:', info);
        };
        
    } catch (error) {
        console.error('Vue app launch failure:', error);
        console.error('Error stack:', error.stack);
        
        // Display user-friendly error
        const appElement = document.getElementById('app');
        if (appElement) {
            appElement.innerHTML = `
                <div class="container mt-5">
                    <div class="alert alert-danger text-center">
                        <h4><i class="fas fa-exclamation-triangle me-2"></i>System Error</h4>
                        <p>Unable to start the application. Please check the browser console for details.</p>
                        <p class="text-muted small">Error: ${error.message}</p>
                        <button class="btn btn-primary mt-3" onclick="location.reload()">
                            <i class="fas fa-redo me-2"></i>Reload Page
                        </button>
                    </div>
                </div>
            `;
        }
    }
}


// -----------------------------------------------------
// Component Waiter (Simplified)
// -----------------------------------------------------
function waitForComponents(callback, maxWait = 5000, interval = 100) {
    let elapsed = 0;
    
    const checkComponents = () => {
        // Check for a core, minimal set of original component names (before aliasing)
        const hasCritical = window.MainLanding && window.TopNav && window.Auth && window.AppFooter;
        
        if (hasCritical || elapsed >= maxWait) {
            console.log('Components check:', {
                MainLanding: !!window.MainLanding,
                TopNav: !!window.TopNav,
                Auth: !!window.Auth,
                AppFooter: !!window.AppFooter
            });
            callback();
        } else {
            elapsed += interval;
            setTimeout(checkComponents, interval);
        }
    };
    
    checkComponents();
}

// Await DOM readiness and component loading
function initializeApp() {
    console.log('Initializing application...');
    
    // Check if Vue is loaded
    if (typeof Vue === 'undefined') {
        console.error('Vue.js not loaded!');
        document.getElementById('app').innerHTML = `
            <div class="container mt-5">
                <div class="alert alert-danger text-center">
                    <h4>Missing Dependencies</h4>
                    <p>Vue.js framework not loaded. Please check your internet connection and reload.</p>
                    <button class="btn btn-primary" onclick="location.reload()">Reload</button>
                </div>
            </div>
        `;
        return;
    }
    
    // Wait for components to load, then launch
    waitForComponents(() => {
        // NOTE: The component aliasing has been moved inside launchVueApplication()
        setTimeout(launchVueApplication, 200);
    });
}

// Wait for DOM and all scripts
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeApp);
} else {
    // DOM already ready, wait a bit for scripts
    setTimeout(initializeApp, 500);
}