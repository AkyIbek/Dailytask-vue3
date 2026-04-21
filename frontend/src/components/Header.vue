<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import API from '@/services/api'
import { logoutUser } from '@/services/authLogout'
import { getAvatarGradient, getAvatarInitials } from '@/utils/avatar'
import { theme, toggleTheme } from '@/utils/theme'

const route = useRoute()
const router = useRouter()
const token = ref(localStorage.getItem('token'))
const profile = reactive({
  username: '',
  avatar: '',
})
const sidebarCollapsed = ref(localStorage.getItem('dailytask-sidebar-collapsed') === 'true')

const syncToken = () => {
  token.value = localStorage.getItem('token')
}

const loadProfile = async () => {
  if (!token.value) {
    profile.username = ''
    profile.avatar = ''
    return
  }

  try {
    const { data } = await API.get('/auth/me')
    profile.username = data.username || ''
    profile.avatar = data.avatar || ''
  } catch (error) {
    profile.username = ''
    profile.avatar = ''
  }
}

watch(() => route.fullPath, () => {
  syncToken()
  loadProfile()
}, { immediate: true })

const showHeader = computed(() => !['/login', '/signup'].includes(route.path))
const isAuthenticated = computed(() => Boolean(token.value))
const isDashboard = computed(() => route.path === '/dashboard')
const sidebarWidth = computed(() => (sidebarCollapsed.value ? 96 : 300))
const headerStyle = computed(() => {
  if (!isDashboard.value) {
    return {}
  }

  return {
    left: `${sidebarWidth.value + 24}px`,
    right: '20px',
    padding: '0',
  }
})
const userInitials = computed(() => {
  return getAvatarInitials(profile.username)
})
const fallbackAvatarStyle = computed(() => getAvatarGradient(profile.username))
const themeLabel = computed(() => (theme.value === 'dark' ? 'Dark mode' : 'Light mode'))

const logout = async () => {
  await logoutUser()
  syncToken()
  profile.username = ''
  profile.avatar = ''
  router.push('/login')
}

const handleAvatarError = () => {
  profile.avatar = ''
}

const syncSidebarLayout = (event) => {
  if (event?.detail && typeof event.detail.collapsed === 'boolean') {
    sidebarCollapsed.value = event.detail.collapsed
    return
  }

  sidebarCollapsed.value = localStorage.getItem('dailytask-sidebar-collapsed') === 'true'
}

onMounted(loadProfile)
onMounted(() => {
  window.addEventListener('dailytask:sidebar-layout', syncSidebarLayout)
})

onBeforeUnmount(() => {
  window.removeEventListener('dailytask:sidebar-layout', syncSidebarLayout)
})
</script>

<template>
  <header v-if="showHeader" class="header" :class="{ 'header--dashboard': isDashboard }" :style="headerStyle">
    <div class="header__shell">
      <RouterLink to="/dashboard" class="header__brand">
        <span class="header__brand-mark"></span>
        <div>
          <strong>DailyTask</strong>
          <small>Cloud planner for your day</small>
        </div>
      </RouterLink>

      <nav class="header__nav">
        <RouterLink v-if="isAuthenticated" to="/dashboard" class="header__chip">
          Dashboard
        </RouterLink>
        <RouterLink v-if="isAuthenticated" to="/calendar" class="header__chip">
          Calendar
        </RouterLink>
        <RouterLink v-if="isAuthenticated" to="/settings" class="header__chip">
          Settings
        </RouterLink>
        <button class="header__chip" type="button" @click="toggleTheme">
          {{ themeLabel }}
        </button>
        <RouterLink v-if="!isAuthenticated" to="/login" class="header__chip">
          Log in
        </RouterLink>
        <RouterLink v-if="!isAuthenticated" to="/signup" class="header__chip header__chip--accent">
          Sign up
        </RouterLink>

        <div v-if="isAuthenticated" class="header__profile">
          <img v-if="profile.avatar" :src="profile.avatar" alt="User avatar" class="header__avatar" @error="handleAvatarError" />
          <span v-else class="header__avatar header__avatar--fallback" :style="fallbackAvatarStyle">{{ userInitials }}</span>
          <div class="header__profile-copy">
            <strong>{{ profile.username || 'Profile' }}</strong>
            <small>Account</small>
          </div>
        </div>

        <button v-if="isAuthenticated" type="button" class="header__chip" @click="logout">
          Log out
        </button>
      </nav>
    </div>
  </header>
</template>

<style scoped>
.header {
  position: fixed;
  top: 14px;
  left: 0;
  right: 0;
  z-index: 100;
  padding: 0 18px;
  transition: left 0.24s ease, right 0.24s ease, padding 0.24s ease;
}

.header__shell {
  max-width: 1180px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 14px 18px;
  border: 1px solid var(--line);
  border-radius: 24px;
  background: var(--surface-raised);
  backdrop-filter: blur(14px);
  box-shadow: var(--shadow-md);
}

.header__brand {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.header__brand strong {
  display: block;
  font-size: 16px;
  font-weight: 800;
}

.header__brand small {
  display: block;
  color: var(--muted);
  font-size: 12px;
}

.header__brand-mark {
  width: 14px;
  height: 14px;
  flex: 0 0 auto;
  border-radius: 999px;
  background: linear-gradient(135deg, var(--accent) 0%, var(--accent-strong) 100%);
  box-shadow: 0 0 0 8px var(--brand-ring);
}

.header__nav {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.header__chip,
.header__profile {
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--surface);
  padding: 10px 16px;
  font-size: 14px;
  cursor: pointer;
  transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
}

.header__chip:hover {
  transform: translateY(-1px);
  border-color: var(--accent-border);
  box-shadow: 0 10px 18px var(--brand-ring);
}

.header__nav .router-link-active.header__chip {
  border-color: var(--accent-border);
  background: var(--accent-soft);
  color: var(--accent-strong);
}

.header__chip--accent {
  border-color: transparent;
  background: linear-gradient(135deg, var(--accent) 0%, var(--accent-strong) 100%);
  color: #fff;
}

.header__profile {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  cursor: default;
}

.header__avatar {
  width: 34px;
  height: 34px;
  flex: 0 0 auto;
  border-radius: 999px;
  object-fit: cover;
}

.header__avatar--fallback {
  display: grid;
  place-items: center;
  background: linear-gradient(135deg, var(--accent) 0%, var(--accent-strong) 100%);
  color: #fff;
  font-size: 12px;
  font-weight: 800;
}

.header__profile-copy {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.header__profile-copy strong {
  font-size: 13px;
  font-weight: 700;
}

.header__profile-copy small {
  color: var(--muted);
  font-size: 12px;
}

@media (max-width: 860px) {
  .header {
    top: 10px;
    padding: 0 12px;
  }

  .header__shell {
    align-items: flex-start;
    flex-direction: column;
    border-radius: 20px;
  }

  .header__nav {
    width: 100%;
    justify-content: flex-start;
  }
}

@media (max-width: 1180px) {
  .header--dashboard {
    left: 12px !important;
    right: 12px !important;
    padding: 0 !important;
  }
}
</style>
