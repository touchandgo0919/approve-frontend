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
| `/admin/templates` · `src/views/ApprovalTemplateConfig.vue` | 管理端先显示带操作列的模板列表；点击编辑或新建后，按“基本信息 / 表单设计 / 流程设计 / 权限设计”分步配置。支持自定义表单、必填与附件、节点审批人、会签/或签、条件分支和发起权限；仅管理员可访问 |
| `/approval/list` · `src/views/ApprovalList.vue` | 按行政、人事、财务、项目分类及状态筛选审批单 |
| `/admin/users`、`/admin/roles` · `src/views/DirectoryPage.vue` | 用户目录、角色及成员管理；仅管理员可访问 |
| `src/components/VisualFormBuilder.vue` | 组件库、可排序表单画布和字段属性面板；申请表单与每个节点共用 |
| `/approval/instances/:id` · `src/components/ApprovalTimeline.vue` | 表单快照、附件下载、审批时间轴、发起人复制链接与催办 |
| `/approve/quick/:token` · `src/views/QuickApprove.vue` | 免登手机审批、表单与附件、历史、同意/驳回、失效提示 |
| `/login` · `src/views/Login.vue` | 钉钉登录入口与独立测试管理员登录 |
| `public/dingtalk-login.html`、`public/dingtalk-callback.html` | 纯 HTML 钉钉跳转及授权回调；手机竖屏适配 |
| `/approval/start` · `src/views/StartApproval.vue` | 按当前模板动态填写表单、上传附件、预览流程并发起审批 |

`ApprovalTimeline` 的 props：`instanceId: number`、`viewerId?: number`、`applicantName?: string`。在业务详情页传入当前登录用户 ID，发起人才会看到复制链接按钮；后端仍会再次校验发起人身份。

API 客户端位于 `src/api.ts`。嵌入主系统时调用 `setApprovalAccessTokenProvider(() => 主系统令牌)`。独立入口也支持由宿主在 `window.__APPROVAL_GET_TOKEN__` 提供令牌函数、在 `window.__APPROVAL_CURRENT_USER_ID__` 提供用户 ID。快捷审批页不调用登录令牌提供器。

申请表单与节点表单字段保存在模板中，支持输入、数字、单选、多选、下拉、日期、开关和附件；必填、选项和附件限制同时由前后端校验。数字字段可作为金额阈值等节点条件；条件满足进入节点，不满足跳过。审批单与快捷页使用发起时的表单快照展示。审批人在快捷页填写节点表单，审批记录保存填写值。附件下载通过带权限的 API，快捷页把一次性审批令牌放在请求头中。

“权限设计”可设置所有登录用户发起，或指定用户、角色发起。发起页只展示当前用户可用的模板；服务端在预览和提交时再次判断，不能通过手写 API 请求绕过。

链接持有者可查看表单摘要和已绑定附件。点击复制链接会调用后端刷新令牌，旧链接立即失效，再把标准催办文案写入剪贴板。

钉钉登录配置完成后，登录页会开放“钉钉登录”按钮。浏览器先进入 `dingtalk-login.html`，由该页面调用同源 API 生成授权链接并跳转钉钉；授权后回到 `dingtalk-callback.html`，页面提交 `authCode` 和 `state`，成功后回到原审批页面。已登录用户可点页头“绑定钉钉”完成本地用户绑定。钉钉密钥、Token 交换和组织校验只在后端处理，配置方法见[后端说明](https://github.com/touchandgo0919/approve-backend#钉钉网页登录)。

独立测试时，管理员也可使用后端配置的高熵测试密码。登录态保存在安全的 HttpOnly Cookie 中；免登快捷审批不需要登录。
