<script setup>
import { onMounted } from 'vue'
import { useRouter } from 'vue-router'

const router = useRouter()

onMounted(() => {
  const token = localStorage.getItem('token')
  router.replace(token ? '/dashboard' : '/login')
})
</script>

<template>
  <div class="home-redirect"></div>
</template>
