// Universal navigation bar for both users and admin
window.TopNav = {
    name: 'TopNav',

    template: `
        <header>
            <nav class="navbar navbar-expand-lg navbar-dark fixed-top" style="background-color: #010124;">
                <div class="container">

                    <!-- Brand and Home Link -->
                    <div class="d-flex align-items-center">
                        <router-link to="/" class="navbar-brand me-3 text-white fw-medium text-decoration-none">
                            <i class="fas fa-parking me-2"></i>SmartPark
                        </router-link>
                        <router-link to="/" class="nav-link text-white fw-medium text-decoration-none">
                            <i class="fas fa-house me-1"></i>Home
                        </router-link>
                    </div>

                    <!-- Toggler for mobile -->
                    <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#mainNav">
                        <span class="navbar-toggler-icon"></span>
                    </button>

                    <!-- Navigation Links -->
                    <div class="collapse navbar-collapse" id="mainNav">
                        <ul class="navbar-nav ms-auto">
                            <li class="nav-item">
                                <router-link
                                    to="/auth?mode=login"
                                    class="nav-link text-white fw-medium"
                                >
                                    <i class="fas fa-key me-2"></i>Sign In
                                </router-link>
                            </li>
                            <li class="nav-item">
                                <router-link
                                    to="/auth?mode=register"
                                    class="nav-link text-white fw-medium"
                                >
                                    <i class="fas fa-user-plus me-2"></i>Create Account
                                </router-link>
                            </li>
                        </ul>
                    </div>

                </div>
            </nav>
        </header>
    `,

    mounted() {
        console.log('TopNav component loaded successfully');
    }
};

// Provide legacy reference for older code
window.Navbar = window.TopNav;

