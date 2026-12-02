import { createApp } from 'vue'
import { ElButton, ElCard, ElDialog, ElDivider, ElDrawer, ElEmpty, ElForm, ElFormItem, ElInput, ElInputNumber, ElLoading, ElOption, ElRadioButton, ElRadioGroup, ElSelect, ElSwitch, ElTabPane, ElTabs, ElTag, ElTimeline, ElTimelineItem } from 'element-plus'
import 'element-plus/dist/index.css'
import App from './App.vue'
import { router } from './router'
import { setApprovalAccessTokenProvider } from './api'
import './style.css'

declare global {
  interface Window {
    __APPROVAL_GET_TOKEN__?: () => string | undefined
    __APPROVAL_CURRENT_USER_ID__?: number
  }
}
setApprovalAccessTokenProvider(() => window.__APPROVAL_GET_TOKEN__?.())
const app = createApp(App)
for (const component of [ElButton, ElCard, ElDialog, ElDivider, ElDrawer, ElEmpty, ElForm, ElFormItem, ElInput, ElInputNumber, ElOption, ElRadioButton, ElRadioGroup, ElSelect, ElSwitch, ElTabPane, ElTabs, ElTag, ElTimeline, ElTimelineItem]) app.use(component)
app.use(ElLoading).use(router).mount('#app')
