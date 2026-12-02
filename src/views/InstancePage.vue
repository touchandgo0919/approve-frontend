<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import ApprovalTimeline from '../components/ApprovalTimeline.vue'
const route = useRoute()
const id = computed(() => Number(route.params.id))
const viewerId = computed(() => window.__APPROVAL_CURRENT_USER_ID__)
</script>
<template><main class="page"><ApprovalTimeline :instance-id="id" :viewer-id="viewerId" /></main></template>
