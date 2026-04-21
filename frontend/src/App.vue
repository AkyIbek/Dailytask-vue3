<script setup>
import { RouterView } from 'vue-router'
import Header from './components/Header.vue'
</script>

<template>
  <div id="app">
    <Header />
    <main class="app-main">
      <RouterView />
    </main>
  </div>
 </template>

<style scoped>
.app-main {
  min-height: 100vh;
}
</style>
