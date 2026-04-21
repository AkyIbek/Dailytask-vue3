import { ref } from 'vue'

const STORAGE_KEY = 'dailytask-theme'
const fallbackTheme = 'light'

const resolveInitialTheme = () => {
  if (typeof window === 'undefined') return fallbackTheme

  const savedTheme = localStorage.getItem(STORAGE_KEY)
  if (savedTheme === 'light' || savedTheme === 'dark') {
    return savedTheme
  }

  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export const theme = ref(resolveInitialTheme())

export const applyTheme = (nextTheme) => {
  const safeTheme = nextTheme === 'dark' ? 'dark' : 'light'
  theme.value = safeTheme

  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = safeTheme
  }

  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_KEY, safeTheme)
  }
}

export const toggleTheme = () => {
  applyTheme(theme.value === 'dark' ? 'light' : 'dark')
}

export const initTheme = () => {
  applyTheme(theme.value)
}
