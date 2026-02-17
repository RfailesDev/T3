import { ref } from 'vue';
import { useAuthStore } from '../store.js';
import { useRouter } from 'vue-router';

export default {
    template: `
        <div class="auth-container">
            <div class="auth-box">
                <h2>Login</h2>
                <form @submit.prevent="handleLogin">
                    <div class="form-group">
                        <label>Email</label>
                        <input type="email" v-model="email" required placeholder="user@example.com">
                    </div>
                    <div class="form-group">
                        <label>Password</label>
                        <input type="password" v-model="password" required>
                    </div>
                    <div v-if="error" class="error-msg">{{ error }}</div>
                    <button type="submit" :disabled="loading" style="width:100%; margin-top:1rem;">
                        {{ loading ? 'Loading...' : 'Sign In' }}
                    </button>
                    <div style="margin-top:1rem; text-align:center; font-size:0.9rem;">
                        <router-link to="/register" style="color:var(--primary);">Create an account</router-link>
                    </div>
                </form>
            </div>
        </div>
    `,
    setup() {
        const email = ref('');
        const password = ref('');
        const error = ref('');
        const loading = ref(false);
        const auth = useAuthStore();
        const router = useRouter();

        const handleLogin = async () => {
            loading.value = true;
            error.value = '';
            try {
                await auth.login(email.value, password.value);
                router.push('/');
            } catch (e) {
                error.value = e.message;
            } finally {
                loading.value = false;
            }
        };

        return { email, password, error, loading, handleLogin };
    }
};
