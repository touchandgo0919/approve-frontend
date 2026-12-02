# approve-frontend

Vue 3 + Element Plus + Vite 审批界面，可独立运行，也可把组件嵌入已有业务系统。

## 运行

```sh
npm ci
npm run dev
npm run build
```

开发服务器将 `/api` 转发到 `http://localhost:8080`。生产环境应在同一站点代理 `/api/approval/*`，并将客户端路由回退到 `index.html`。快捷链接须使用 HTTPS。

## 页面和组件

| 路由或文件 | 用途 |
| --- | --- |
| `/admin/templates` · `src/views/ApprovalTemplateConfig.vue` | 管理端：纵向节点模板配置、条件编辑、排序；仅管理员可访问 |
| `/approval/instances/:id` · `src/components/ApprovalTimeline.vue` | 审批时间轴、发起人复制链接与催办 |
| `/approve/quick/:token` · `src/views/QuickApprove.vue` | 免登手机审批、历史、同意/驳回、失效提示 |
| `/login` · `src/views/Login.vue` | 独立测试管理员登录 |
| `/approval/start` · `src/views/StartApproval.vue` | 填写摘要、预览流程并发起测试审批 |

`ApprovalTimeline` 的 props：`instanceId: number`、`viewerId?: number`、`applicantName?: string`。在业务详情页传入当前登录用户 ID，发起人才会看到复制链接按钮；后端仍会再次校验发起人身份。

API 客户端位于 `src/api.ts`。嵌入主系统时调用 `setApprovalAccessTokenProvider(() => 主系统令牌)`。独立入口也支持由宿主在 `window.__APPROVAL_GET_TOKEN__` 提供令牌函数、在 `window.__APPROVAL_CURRENT_USER_ID__` 提供用户 ID。快捷审批页不调用登录令牌提供器。

前端只提交发起所需的表单摘要，链接持有者可查看这些数据。点击复制链接会调用后端刷新令牌，旧链接立即失效，再把标准催办文案写入剪贴板。

独立测试时，管理员登录使用后端配置的高熵测试密码。登录态保存在安全的 HttpOnly Cookie 中；免登快捷审批不需要登录。
