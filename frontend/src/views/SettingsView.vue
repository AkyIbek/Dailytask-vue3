<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import API from '@/services/api'
import { logoutUser } from '@/services/authLogout'
import { getAvatarGradient, getAvatarInitials } from '@/utils/avatar'
import { applyTheme, theme } from '@/utils/theme'

const router = useRouter()
const fileInput = ref(null)
const loading = ref(false)
const saving = ref(false)
const message = ref('')
const messageType = ref('info')
const profile = reactive({
  username: '',
  email: '',
  avatar: '',
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
})

const userInitials = () => {
  return getAvatarInitials(profile.username)
}
const fallbackAvatarStyle = () => getAvatarGradient(profile.username)
const isDarkTheme = computed(() => theme.value === 'dark')

const setMessage = (text, type = 'info') => {
  message.value = text
  messageType.value = type
}

const loadProfile = async () => {
  loading.value = true

  try {
    const { data } = await API.get('/auth/me')
    profile.username = data.username || ''
    profile.email = data.email || ''
    profile.avatar = data.avatar || ''
  } catch (error) {
    setMessage(error.response?.data?.error || 'Failed to load profile', 'error')
  } finally {
    loading.value = false
  }
}

const saveProfile = async () => {
  saving.value = true
  setMessage('')

  if ((profile.currentPassword || profile.newPassword || profile.confirmPassword) && profile.newPassword !== profile.confirmPassword) {
    setMessage('New password and confirmation do not match', 'error')
    saving.value = false
    return
  }

  try {
    const { data } = await API.patch('/auth/profile', {
      username: profile.username,
      email: profile.email,
      currentPassword: profile.currentPassword || undefined,
      newPassword: profile.newPassword || undefined,
    })

    if (data.token) {
      localStorage.setItem('token', data.token)
    }

    profile.username = data.user?.username || profile.username
    profile.email = data.user?.email || profile.email
    profile.avatar = data.user?.avatar || profile.avatar
    profile.currentPassword = ''
    profile.newPassword = ''
    profile.confirmPassword = ''
    setMessage('Profile updated', 'success')
  } catch (error) {
    setMessage(error.response?.data?.error || 'Failed to save profile', 'error')
  } finally {
    saving.value = false
  }
}

const handleAvatarError = () => {
  profile.avatar = ''
}

const selectAvatar = () => {
  fileInput.value?.click()
}

const uploadAvatar = async (event) => {
  const file = event.target.files?.[0]
  if (!file) return

  const formData = new FormData()
  formData.append('avatar', file)

  try {
    const { data } = await API.post('/auth/avatar', formData)
    profile.avatar = data.avatar
    setMessage('Avatar updated', 'success')
  } catch (error) {
    setMessage(error.response?.data?.error || 'Failed to update avatar', 'error')
  } finally {
    event.target.value = ''
  }
}

const logout = async () => {
  await logoutUser()
  router.push('/login')
}

onMounted(loadProfile)
</script>

<template>
  <div class="settings-page">
    <section class="settings-topbar">
      <div class="settings-topbar__main">
        <p class="settings-topbar__eyebrow">Settings</p>
        <h1>User settings</h1>
        <p class="settings-topbar__lead">
          Manage your profile, avatar, account details, and visual theme in one place.
        </p>
      </div>
    </section>

    <section class="settings-grid">
      <div class="settings-top-row">
        <article class="settings-card settings-card--profile">
          <div class="settings-card__head">
            <div>
              <p class="settings-card__eyebrow">Profile</p>
              <h2>Profile</h2>
            </div>
          </div>

          <div class="profile-box">
            <div class="profile-box__media">
              <div class="profile-box__avatar-frame">
                <img
                  v-if="profile.avatar"
                  :src="profile.avatar"
                  alt="User avatar"
                  class="profile-box__avatar"
                  @error="handleAvatarError"
                />
                <div v-else class="profile-box__avatar profile-box__avatar--fallback" :style="fallbackAvatarStyle()">
                  {{ userInitials() }}
                </div>
              </div>

              <div class="profile-box__ring"></div>
            </div>

            <div class="profile-box__info-card">
              <span class="profile-box__label">Active profile</span>
              <strong>{{ profile.username || 'User' }}</strong>
              <small>{{ profile.email || 'Email is not available' }}</small>
            </div>

            <div class="theme-box">
              <span class="theme-box__label">Theme</span>
              <div class="theme-box__switch">
                <button
                  type="button"
                  class="theme-box__button"
                  :class="{ 'theme-box__button--active': !isDarkTheme }"
                  @click="applyTheme('light')"
                >
                  Light
                </button>
                <button
                  type="button"
                  class="theme-box__button"
                  :class="{ 'theme-box__button--active': isDarkTheme }"
                  @click="applyTheme('dark')"
                >
                  Dark
                </button>
              </div>
            </div>

            <input
              ref="fileInput"
              type="file"
              accept="image/*"
              class="profile-box__file"
              @change="uploadAvatar"
            />

            <button class="button button--soft-orange profile-box__button" @click="selectAvatar">
              Change avatar
            </button>
          </div>
        </article>

        <article class="settings-card settings-card--form">
          <div class="settings-card__head">
            <div>
              <p class="settings-card__eyebrow">Account</p>
              <h2>Profile and account</h2>
            </div>
          </div>

          <form class="settings-form" @submit.prevent="saveProfile">
            <label>
              <span>Username</span>
              <input v-model="profile.username" type="text" placeholder="Enter a username" />
            </label>

            <label>
              <span>Email</span>
              <input v-model="profile.email" type="email" placeholder="Enter your email" />
            </label>

            <div class="settings-form__passwords">
              <label>
                <span>Current password</span>
                <input v-model="profile.currentPassword" type="password" placeholder="Enter your current password" />
              </label>

              <label>
                <span>New password</span>
                <input v-model="profile.newPassword" type="password" placeholder="Enter a new password" />
              </label>
            </div>

            <label>
              <span>Confirm new password</span>
              <input v-model="profile.confirmPassword" type="password" placeholder="Repeat the new password" />
            </label>

            <button class="button button--primary" type="submit" :disabled="saving || loading">
              {{ saving ? 'Saving...' : 'Save changes' }}
            </button>
          </form>

          <p v-if="message" class="settings-message" :class="`settings-message--${messageType}`">
            {{ message }}
          </p>
        </article>
      </div>

      <article class="settings-card settings-card--session">
        <div class="settings-card__head">
          <div>
            <p class="settings-card__eyebrow">Session</p>
            <h2>Session control</h2>
          </div>
        </div>

        <div class="session-box">
          <p>If you want to sign out and switch to another account, you can do it here.</p>
          <button class="button button--danger" @click="logout">
            Log out
          </button>
        </div>
      </article>
    </section>
  </div>
</template>

<style scoped>
.settings-page {
  min-height: 100vh;
  padding: 108px 18px 32px;
}

.settings-topbar,
.settings-card {
  max-width: 1180px;
  margin-left: auto;
  margin-right: auto;
  border: 1px solid var(--line);
  border-radius: 28px;
  background: var(--surface);
  box-shadow: var(--shadow-md);
}

.settings-topbar {
  max-width: 1180px;
  margin: 0 auto 18px;
  padding: 24px 26px;
  border: 1px solid var(--line);
  border-radius: 28px;
  background:
    radial-gradient(circle at top right, var(--hero-glow), transparent 26%),
    var(--surface);
  box-shadow: var(--shadow-md);
}

.settings-topbar__eyebrow,
.settings-card__eyebrow {
  display: inline-flex;
  color: var(--accent-strong);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.settings-topbar h1 {
  margin-top: 10px;
  font-size: clamp(2rem, 3.4vw, 3rem);
  line-height: 1;
}

.settings-topbar__lead {
  margin-top: 10px;
  max-width: 58ch;
  color: var(--muted);
  font-size: 15px;
}

.settings-grid {
  max-width: 1180px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
}

.settings-top-row {
  display: flex;
  align-items: stretch;
  gap: 0;
}

.settings-card {
  padding: 20px;
}

.settings-card--profile {
  flex: 0 0 340px;
  width: 340px;
  height: 100%;
  border-top-right-radius: 12px;
  border-bottom-right-radius: 12px;
  background:
    var(--panel-soft),
    var(--surface);
}

.settings-card--form {
  flex: 1 1 auto;
  min-width: 0;
  border-top-left-radius: 12px;
  border-bottom-left-radius: 12px;
  background:
    var(--panel-muted),
    var(--surface);
}

.settings-card--session {
  margin-top: 32px;
  background: var(--surface);
}

.settings-card__head {
  margin-bottom: 14px;
}

.settings-card__head h2 {
  margin-top: 6px;
  font-size: 22px;
  line-height: 1.15;
}

.profile-box {
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 100%;
}

.profile-box__media {
  display: grid;
  place-items: center;
  position: relative;
  min-height: 220px;
  padding: 18px;
  border: 1px solid var(--accent-border);
  border-radius: 24px;
  background:
    radial-gradient(circle at top, var(--hero-glow), transparent 34%),
    var(--surface-tint);
}

.profile-box__avatar-frame {
  display: grid;
  place-items: center;
  position: relative;
  z-index: 1;
  width: 148px;
  height: 148px;
  border: 1px solid var(--line);
  border-radius: 36px;
  background: var(--surface-card);
  box-shadow:
    0 24px 36px rgba(242, 106, 27, 0.14),
    inset 0 1px 0 rgba(255, 255, 255, 0.06);
}

.profile-box__ring {
  position: absolute;
  inset: 24px;
  border: 1px dashed rgba(242, 106, 27, 0.24);
  border-radius: 28px;
}

.profile-box__avatar {
  width: 112px;
  height: 112px;
  border-radius: 28px;
  object-fit: cover;
  flex-shrink: 0;
}

.profile-box__avatar--fallback {
  display: grid;
  place-items: center;
  background: linear-gradient(135deg, var(--accent) 0%, var(--accent-strong) 100%);
  color: #fff;
  font-size: 30px;
  font-weight: 800;
  flex-shrink: 0;
}

.profile-box__info-card {
  padding: 16px;
  border: 1px solid var(--line);
  border-radius: 20px;
  background: var(--surface-overlay);
}

.theme-box {
  padding: 14px;
  border: 1px solid var(--line);
  border-radius: 18px;
  background: var(--surface-muted);
}

.theme-box__label {
  display: block;
  margin-bottom: 10px;
  color: var(--muted);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.theme-box__switch {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.theme-box__button {
  border: 1px solid var(--line);
  border-radius: 14px;
  background: var(--surface);
  color: var(--muted);
  padding: 11px 12px;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}

.theme-box__button--active {
  border-color: var(--accent-border);
  background: var(--accent-soft);
  color: var(--accent-strong);
}

.profile-box__label {
  display: inline-flex;
  margin-bottom: 8px;
  color: var(--accent-strong);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.profile-box__info-card strong {
  display: block;
  font-size: 20px;
  line-height: 1.15;
}

.profile-box__info-card small {
  display: block;
  margin-top: 4px;
  color: var(--muted);
  font-size: 13px;
  line-height: 1.4;
}

.profile-box__file {
  display: none;
}

.profile-box__button {
  width: 100%;
  margin-top: auto;
  min-height: 44px;
}

.settings-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
  max-width: 100%;
}

.settings-form label {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.settings-form span {
  font-size: 13px;
  font-weight: 600;
}

.settings-form input {
  width: 100%;
  border: 1px solid var(--line-strong);
  border-radius: 14px;
  background: var(--surface-card);
  color: var(--text);
  padding: 13px 14px;
}

.settings-form input:focus {
  outline: none;
  border-color: var(--accent);
  box-shadow: 0 0 0 4px var(--focus-ring);
}

.settings-form__passwords {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.button {
  border: 0;
  border-radius: 14px;
  padding: 12px 14px;
  font: inherit;
  cursor: pointer;
  transition: transform 0.2s ease, opacity 0.2s ease, box-shadow 0.2s ease;
}

.button--primary {
  background: linear-gradient(135deg, var(--accent) 0%, var(--accent-strong) 100%);
  color: #fff;
  font-weight: 800;
}

.button--soft-orange {
  background: var(--accent-soft);
  color: var(--accent-strong);
}

.button--danger {
  background: var(--danger-soft);
  color: var(--danger);
}

.button:disabled {
  cursor: wait;
  opacity: 0.7;
}

.button:not(:disabled):hover {
  transform: translateY(-1px);
}

.session-box {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 16px 18px;
  border: 1px solid var(--line);
  border-radius: 20px;
  background: var(--surface-muted);
}

.session-box p {
  max-width: 56ch;
  color: var(--muted);
  line-height: 1.5;
}

.settings-message {
  margin-top: 12px;
  padding: 10px 12px;
  border-radius: 12px;
}

.settings-message--success {
  background: var(--accent-soft);
  color: var(--accent-strong);
}

.settings-message--error {
  background: var(--danger-soft);
  color: var(--danger);
}

@media (max-width: 920px) {
  .settings-top-row {
    flex-direction: column;
  }
  .settings-card--profile,
  .settings-card--form {
    width: 100%;
    flex: 1 1 auto;
  }
  .session-box {
    align-items: flex-start;
    flex-direction: column;
  }
  .settings-form__passwords {
    grid-template-columns: 1fr;
  }
  .settings-card--session {
    margin-top: 20px;
  }
}

@media (max-width: 560px) {
  .settings-page {
    padding: 94px 12px 22px;
  }

  .settings-topbar,
  .settings-card {
    padding: 16px;
  }

  .profile-box__avatar {
    width: 82px;
    height: 82px;
    border-radius: 18px;
  }

  .settings-card__head h2 {
    font-size: 22px;
  }
}
</style>
