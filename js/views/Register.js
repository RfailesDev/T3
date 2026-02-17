import { ref } from 'vue';
import { useAuthStore } from '../store.js';
import { useRouter } from 'vue-router';

export default {
    template: `
        <div class="auth-container">
            <div class="auth-box">
                <h2>Register</h2>
                <form @submit.prevent="handleRegister">
                    <div class="form-group">
                        <label>Name (Latin only)</label>
                        <input type="text" v-model="name" pattern="[a-zA-Z]+" title="Only latin letters" required>
                    </div>
                    <div class="form-group">
                        <label>Email</label>
                        <input type="email" v-model="email" required>
                    </div>
                    <div class="form-group">
                        <label>Password (8+ chars, digits, symbols)</label>
                        <input type="password" v-model="password" pattern="(?=.*\\d)(?=.*[!@#$%^&*]).{8,}" required>
                    </div>
                    <div v-if="error" class="error-msg">{{ error }}</div>
                    <button type="submit" :disabled="loading" style="width:100%; margin-top:1rem;">
                        {{ loading ? 'Creating...' : 'Register' }}
                    </button>
                    <div style="margin-top:1rem; text-align:center; font-size:0.9rem;">
                        <router-link to="/login" style="color:var(--primary);">Back to Login</router-link>
                    </div>
                </form>
            </div>
        </div>
    `,
    setup() {
        const name = ref('');
        const email = ref('');
        const password = ref('');
        const error = ref('');
        const loading = ref(false);
        const auth = useAuthStore();
        const router = useRouter();

        const handleRegister = async () => {
            loading.value = true;
            error.value = '';
            try {
                await auth.register(name.value, email.value, password.value);
                router.push('/login');
            } catch (e) {
                error.value = e.message;
            } finally {
                loading.value = false;
            }
        };

        return { name, email, password, error, loading, handleRegister };
    }
};
