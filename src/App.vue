<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
const route = useRoute()
const quick = computed(() => route.path.startsWith('/approve/quick/'))
</script>
<template>
  <div class="app-shell">
    <header v-if="!quick" class="app-header"><strong>审批中心</strong><router-link to="/approval/templates">流程模板</router-link></header>
    <router-view />
  </div>
</template>
