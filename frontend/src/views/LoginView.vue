<template>
  <section class="auth-page">
    <div class="auth-layout">
      <aside class="auth-showcase">
        <div class="auth-showcase__badge">Cloud-style daily planner</div>
        <h1>Plan your day in a clean, focused workspace</h1>
        <p class="auth-showcase__lead">
          Clear layout, warm orange accents, and just the essentials: time blocks, tasks, and progress.
        </p>

        <div class="auth-showcase__mock">
          <div class="auth-showcase__mock-head">
            <strong>Today</strong>
            <span>3 blocks</span>
          </div>

          <article class="auth-showcase__mock-item">
            <span>09:00</span>
            <div>
              <strong>Review exam topics</strong>
              <small>In Progress</small>
            </div>
          </article>

          <article class="auth-showcase__mock-item">
            <span>12:00</span>
            <div>
              <strong>Break and walk</strong>
              <small>To Do</small>
            </div>
          </article>

          <article class="auth-showcase__mock-item">
            <span>15:00</span>
            <div>
              <strong>Prepare materials</strong>
              <small>Done</small>
            </div>
          </article>
        </div>
      </aside>

      <div class="auth-card">
        <div class="auth-card__head">
          <p class="auth-card__eyebrow">Login</p>
          <h2>Continue planning</h2>
          <p>Sign in to your DailyTask account and open today’s plan.</p>
        </div>

        <form class="auth-form" @submit.prevent="login">
          <label>
            <span>Email</span>
            <input type="email" v-model="email" placeholder="you@example.com" />
            <small v-if="errors.email" class="field-error">{{ errors.email }}</small>
          </label>

          <label>
            <span>Password</span>
            <input type="password" v-model="password" placeholder="Enter your password" />
            <small v-if="errors.password" class="field-error">{{ errors.password }}</small>
          </label>

          <button type="submit" class="auth-button">Log in</button>
        </form>

        <p v-if="errors.general" class="auth-message auth-message--error">
          {{ errors.general }}
        </p>

        <p class="auth-card__footer">
          No account yet?
          <RouterLink to="/signup">Create one</RouterLink>
        </p>
      </div>
    </div>
  </section>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { loginUser } from '@/services/auth'

const router = useRouter()
const email = ref('')
const password = ref('')
const errors = reactive({ email: '', password: '', general: '' })

const login = async () => {
  errors.email = ''
  errors.password = ''
  errors.general = ''

  if (!email.value.trim()) {
    errors.email = 'Enter your email'
    return
  }

  if (!password.value.trim()) {
    errors.password = 'Enter your password'
    return
  }

  try {
    const res = await loginUser(email.value, password.value)
    localStorage.setItem('token', res.data.token)
    router.push('/dashboard')
  } catch (err) {
    const data = err.response?.data
    errors.general = data?.error || 'Login failed'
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
  grid-template-columns: 1.1fr 0.9fr;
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
  max-width: 10ch;
  font-size: clamp(2.6rem, 4vw, 4.7rem);
  line-height: 0.92;
}

.auth-showcase__lead {
  margin-top: 16px;
  max-width: 48ch;
  color: var(--muted);
  font-size: 17px;
}

.auth-showcase__mock {
  margin-top: 28px;
  padding: 20px;
  border: 1px solid var(--accent-border);
  border-radius: 24px;
  background: var(--surface-card);
}

.auth-showcase__mock-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}

.auth-showcase__mock-head span {
  color: var(--muted);
  font-size: 14px;
}

.auth-showcase__mock-item {
  display: grid;
  grid-template-columns: 72px 1fr;
  gap: 14px;
  padding: 14px 0;
  border-top: 1px solid var(--line);
}

.auth-showcase__mock-item:first-of-type {
  border-top: 0;
  padding-top: 0;
}

.auth-showcase__mock-item span,
.auth-showcase__mock-item small {
  color: var(--muted);
}

.auth-showcase__mock-item strong {
  display: block;
  margin-bottom: 4px;
  font-size: 18px;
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
  font-size: clamp(2.1rem, 3vw, 3rem);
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

  .auth-showcase__mock-item {
    grid-template-columns: 1fr;
    gap: 6px;
  }
}
</style>
