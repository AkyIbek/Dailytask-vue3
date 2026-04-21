import './assets/main.css'
import { createPinia } from 'pinia'
import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import { initTheme } from './utils/theme'

const pinia = createPinia()
const app = createApp(App)

initTheme()
app.use(pinia)
app.use(router)
app.mount('#app')
