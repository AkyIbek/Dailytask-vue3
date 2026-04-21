<template>
  <section class="auth-page">
    <div class="auth-layout">
      <aside class="auth-showcase">
        <div class="auth-showcase__badge">Simple orange cloud UI</div>
        <h1>Create your account and shape the day in one clean workspace</h1>
        <p class="auth-showcase__lead">
          Plan with time blocks, break big goals into subtasks, and track progress without visual noise.
        </p>

        <div class="auth-showcase__notes">
          <article>
            <strong>Time blocks</strong>
            <p>Every task lives on the timeline instead of getting lost in a long list.</p>
          </article>
          <article>
            <strong>Subtasks</strong>
            <p>Each task can be split into clear steps that move the day forward.</p>
          </article>
          <article>
            <strong>One dashboard</strong>
            <p>See your day, tasks, subtasks, and completion progress in one place.</p>
          </article>
        </div>
      </aside>

      <div class="auth-card">
        <div class="auth-card__head">
          <p class="auth-card__eyebrow">Sign up</p>
          <h2>New DailyTask account</h2>
          <p>After signup, you will land directly on your dashboard.</p>
        </div>

        <form class="auth-form" @submit.prevent="signup">
          <label>
            <span>Username</span>
            <input type="text" v-model="username" placeholder="For example, Aigerim" />
            <small v-if="errors.username" class="field-error">{{ errors.username }}</small>
          </label>

          <label>
            <span>Email</span>
            <input type="email" v-model="email" placeholder="you@example.com" />
            <small v-if="errors.email" class="field-error">{{ errors.email }}</small>
          </label>

          <label>
            <span>Password</span>
            <input type="password" v-model="password" placeholder="At least 3 characters" />
            <small v-if="errors.password" class="field-error">{{ errors.password }}</small>
          </label>

          <label>
            <span>Confirm password</span>
            <input type="password" v-model="confirmPassword" placeholder="Repeat your password" />
            <small v-if="errors.confirmPassword" class="field-error">{{ errors.confirmPassword }}</small>
          </label>

          <button type="submit" class="auth-button">Create account</button>
        </form>

        <p v-if="errors.general" class="auth-message auth-message--error">
          {{ errors.general }}
        </p>

        <p v-if="message" class="auth-message auth-message--success">
          {{ message }}
        </p>

        <p class="auth-card__footer">
          Already have an account?
          <RouterLink to="/login">Log in</RouterLink>
        </p>
      </div>
    </div>
  </section>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { registerUser } from '@/services/auth'

const router = useRouter()
const username = ref('')
const email = ref('')
const password = ref('')
const confirmPassword = ref('')
const message = ref('')
const errors = ref({
  username: '',
  email: '',
  password: '',
  confirmPassword: '',
  general: ''
})

const signup = async () => {
  errors.value = { username: '', email: '', password: '', confirmPassword: '', general: '' }
  message.value = ''

  if (!username.value.trim()) {
    errors.value.username = 'Username is required'
  }

  if (!email.value.trim()) {
    errors.value.email = 'Email is required'
  }

  if (password.value !== confirmPassword.value) {
    errors.value.confirmPassword = 'Passwords do not match'
  }

  if (errors.value.username || errors.value.email || errors.value.confirmPassword) return

  try {
    const res = await registerUser(username.value, email.value, password.value)
    const token = res.data?.token

    if (token) {
      localStorage.setItem('token', token)
      router.push('/dashboard')
      return
    }

    message.value = 'Registration completed'
  } catch (err) {
    const data = err.response?.data

    if (data?.details && Array.isArray(data.details)) {
      errors.value.password = data.details.join(', ')
    }

    if (data?.error) {
      if (data.error.toLowerCase().includes('email')) {
        errors.value.email = data.error
      } else if (data.error.toLowerCase().includes('username')) {
        errors.value.username = data.error
      } else {
        errors.value.general = data.error
      }
    }
  }
}
</script>

<style scoped>
.auth-page {
  min-height: 100vh;
  padding: 110px 18px 32px;
}

.auth-layout {
  width: min(1180px, 100%);
  margin: 0 auto;
  display: grid;
  grid-template-columns: 1.04fr 0.96fr;
  gap: 20px;
}

.auth-showcase,
.auth-card {
  position: relative;
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: 28px;
  background: var(--surface);
  box-shadow: var(--shadow-lg);
}

.auth-showcase {
  padding: 34px;
  background:
    radial-gradient(circle at top right, var(--hero-glow), transparent 24%),
    var(--hero-bg);
}

.auth-showcase__badge {
  display: inline-flex;
  padding: 8px 14px;
  border-radius: 999px;
  background: var(--accent-soft);
  color: var(--accent-strong);
  font-size: 13px;
  font-weight: 700;
}

.auth-showcase h1 {
  margin-top: 18px;
  max-width: 11ch;
  font-size: clamp(2.4rem, 4vw, 4.5rem);
  line-height: 0.92;
}

.auth-showcase__lead {
  margin-top: 16px;
  max-width: 50ch;
  color: var(--muted);
  font-size: 17px;
}

.auth-showcase__notes {
  margin-top: 28px;
  display: grid;
  gap: 12px;
}

.auth-showcase__notes article {
  padding: 18px;
  border: 1px solid var(--accent-border);
  border-radius: 20px;
  background: var(--surface-card);
}

.auth-showcase__notes strong {
  display: block;
  margin-bottom: 6px;
  font-size: 18px;
}

.auth-showcase__notes p {
  color: var(--muted);
}

.auth-card {
  padding: 34px;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.auth-card__head {
  margin-bottom: 24px;
}

.auth-card__eyebrow {
  color: var(--accent-strong);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.auth-card__head h2 {
  margin: 12px 0 8px;
  font-size: clamp(2rem, 3vw, 3rem);
}

.auth-card__head p:last-child {
  color: var(--muted);
}

.auth-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.auth-form label {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
}

.auth-form input {
  border: 1px solid var(--line-strong);
  border-radius: 16px;
  background: var(--surface-card);
  color: var(--text);
  padding: 14px 16px;
}

.auth-form input:focus {
  outline: none;
  border-color: var(--accent);
  box-shadow: 0 0 0 4px var(--focus-ring);
}

.auth-button {
  margin-top: 8px;
  border: 0;
  border-radius: 18px;
  background: linear-gradient(135deg, var(--accent) 0%, var(--accent-strong) 100%);
  color: #fff;
  padding: 15px 18px;
  font-weight: 800;
  cursor: pointer;
}

.field-error {
  color: var(--danger);
}

.auth-message {
  margin-top: 16px;
  padding: 12px 14px;
  border-radius: 16px;
}

.auth-message--error {
  background: var(--danger-soft);
  color: var(--danger);
}

.auth-message--success {
  background: var(--accent-soft);
  color: var(--accent-strong);
}

.auth-card__footer {
  margin-top: 20px;
  color: var(--muted);
}

.auth-card__footer a {
  color: var(--accent-strong);
  font-weight: 700;
}

@media (max-width: 920px) {
  .auth-layout {
    grid-template-columns: 1fr;
  }

  .auth-showcase,
  .auth-card {
    padding: 24px;
  }

  .auth-showcase h1 {
    max-width: none;
  }
}

@media (max-width: 560px) {
  .auth-page {
    padding: 94px 12px 22px;
  }
}
</style>
