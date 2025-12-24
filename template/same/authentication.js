window.Auth = {
    name: 'Auth',
    data() {
        return {
            // Shared fields
            email: '',
            password: '',
            errorMsg: '',
            loading: false,
            // Registration fields
            full_name: '',
            mobile_number: '',
            address: '',
            pincode: '',
        };
    },
    computed: {
        mode() {
            // Determine mode from query string
            const params = new URLSearchParams(window.location.search);
            return params.get('mode') === 'register' ? 'register' : 'login';
        },
        isRegister() {
            return this.mode === 'register';
        }
    },
    template: `
        <div class='container' style='max-width: 400px; margin-top: 80px;'>
            <div class='card shadow-sm'>
                <div class='card-header bg-primary text-white text-center'>
                    <h4 class='mb-0'>{{ isRegister ? 'Create Account' : 'Sign In' }}</h4>
                </div>
                <div class='card-body'>
                    <form v-if='isRegister' @submit.prevent='register'>
                        <div class='mb-3'>
                            <label for='reg_email' class='form-label'>Email</label>
                            <input v-model='email' type='email' class='form-control' id='reg_email' required autocomplete='username'>
                        </div>
                        <div class='mb-3'>
                            <label for='reg_password' class='form-label'>Password</label>
                            <input v-model='password' type='password' class='form-control' id='reg_password' required autocomplete='new-password'>
                        </div>
                        <div class='mb-3'>
                            <label for='reg_full_name' class='form-label'>Full Name</label>
                            <input v-model='full_name' type='text' class='form-control' id='reg_full_name' required>
                        </div>
                        <div class='mb-3'>
                            <label for='reg_mobile' class='form-label'>Mobile Number</label>
                            <input v-model='mobile_number' type='text' class='form-control' id='reg_mobile' required pattern='[0-9]{10}'>
                        </div>
                        <div class='mb-3'>
                            <label for='reg_address' class='form-label'>Address</label>
                            <input v-model='address' type='text' class='form-control' id='reg_address' required>
                        </div>
                        <div class='mb-3'>
                            <label for='reg_pincode' class='form-label'>Pincode</label>
                            <input v-model='pincode' type='text' class='form-control' id='reg_pincode' required pattern='[0-9]{6}'>
                        </div>
                        <div v-if='errorMsg' class='alert alert-danger py-2'>{{ errorMsg }}</div>
                        <button type='submit' class='btn btn-primary w-100' :disabled='loading'>
                            <span v-if='loading'><i class='fas fa-spinner fa-spin'></i> Creating...</span>
                            <span v-else>Create Account</span>
                        </button>
                        <div class='text-center mt-3'>
                            <router-link to='/auth?mode=login'>Already have an account? Sign In</router-link>
                        </div>
                    </form>
                    <form v-else @submit.prevent='login'>
                        <div class='mb-3'>
                            <label for='email' class='form-label'>Email</label>
                            <input v-model='email' type='email' class='form-control' id='email' required autocomplete='username'>
                        </div>
                        <div class='mb-3'>
                            <label for='password' class='form-label'>Password</label>
                            <input v-model='password' type='password' class='form-control' id='password' required autocomplete='current-password'>
                        </div>
                        <div v-if='errorMsg' class='alert alert-danger py-2'>{{ errorMsg }}</div>
                        <button type='submit' class='btn btn-primary w-100' :disabled='loading'>
                            <span v-if='loading'><i class='fas fa-spinner fa-spin'></i> Signing in...</span>
                            <span v-else>Sign In</span>
                        </button>
                        <div class='text-center mt-3'>
                            <router-link to='/auth?mode=register'>Don't have an account? Create one</router-link>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    `,
    methods: {
        async login() {
            this.errorMsg = '';
            this.loading = true;
            try {
                const response = await axios.post('auth/login', {
                    email: this.email,
                    password: this.password
                }, { withCredentials: true });
                if (response.data && response.data.user) {
                    localStorage.setItem('user', JSON.stringify(response.data.user));
                    // Immediately check session status and redirect accordingly
                    try {
                        const session = await axios.get('auth/session-status', { withCredentials: true });
                        if (session.data && session.data.authenticated && session.data.user) {
                            if (session.data.user.role === 'admin') {
                                window.location.href = '/admin/dashboard';
                            } else {
                                window.location.href = '/user/dashboard';
                            }
                        } else {
                            window.location.reload();
                        }
                    } catch (e) {
                        window.location.reload();
                    }
                } else {
                    this.errorMsg = 'Login failed. Please try again.';
                }
            } catch (err) {
                this.errorMsg = err.response?.data?.message || 'Invalid credentials.';
            } finally {
                this.loading = false;
            }
        },
        async register() {
            this.errorMsg = '';
            this.loading = true;
            try {
                const response = await axios.post('auth/register', {
                    email: this.email,
                    password: this.password,
                    full_name: this.full_name,
                    mobile_number: this.mobile_number,
                    address: this.address,
                    pincode: this.pincode
                }, { withCredentials: true });
                if (response.status === 201) {
                    // Registration successful, auto-login
                    await this.login();
                } else {
                    this.errorMsg = response.data?.message || 'Registration failed.';
                }
            } catch (err) {
                this.errorMsg = err.response?.data?.message || 'Registration failed.';
            } finally {
                this.loading = false;
            }
        }
    },
    watch: {
        // React to query string changes (for SPA navigation)
        '$route'() {
            // Clear errors and fields on mode switch
            this.errorMsg = '';
            this.email = '';
            this.password = '';
            this.full_name = '';
            this.mobile_number = '';
            this.address = '';
            this.pincode = '';
        }
    }
};
