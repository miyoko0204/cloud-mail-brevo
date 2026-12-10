# GitHub Action 自动部署

仓库自带 `.github/workflows/deploy-cloudflare.yml`，配好后每次推送到 `main`
（且改动了 `mail-worker/**` 或 `mail-vue/**`）就会自动部署到 Cloudflare。

## 当前状态：已禁用

这个 workflow 目前是**禁用**状态（2026-12-10 由仓库所有者决定禁用，
文件还在仓库里，没有删除，以后用得上可以再开启）。

禁用的原因：仓库里从来没有配过它要用的 Secrets，5 次运行全都在
“Set up environment”这一步失败——第一步就要检查 `JWT_SECRET`、`DOMAIN`、
`ADMIN`、Cloudflare 账号 ID 和 API token，空的就直接退出，后面的部署、
初始化一步都没走到。线上站点不受影响（失败发生在部署之前，什么都没部署、
没改过）。

> 想用手动部署的话，不用管这个 workflow，直接按
> [命令部署](command.md) 走 `wrangler deploy` 即可。

## 启用方法

在 GitHub 仓库页面 → Settings → Secrets and variables → Actions 里添加
（名字要完全一致；`secrets.*` 优先于 `vars.*`，公开的放 Variables，
敏感的放 Secrets）：

| 名字 | 必填 | 说明 |
|---|---|---|
| `CLOUDFLARE_API_TOKEN` | ✅ | Cloudflare API token（需要 Workers、D1、KV 权限） |
| `CLOUDFLARE_ACCOUNT_ID` | ✅ | Cloudflare 账号 ID |
| `D1_DATABASE_ID` | ✅ | D1 数据库 id |
| `KV_NAMESPACE_ID` | ✅ | KV 命名空间 id |
| `JWT_SECRET` | ✅ | 初始化口令 + 登录签名密钥（和 `wrangler.toml` 里同一个值） |
| `DOMAIN` | ✅ | 邮箱域名，JSON 数组，例如 `["example.com"]` |
| `ADMIN` | ✅ | 管理员邮箱，例如 `admin@example.com` |
| `PASSWORD` | ✅ | 首次初始化用的管理员密码 |
| `CUSTOM_DOMAIN` | 选填 | 网页邮箱自定义域名，例如 `mail.example.com` |
| `NAME` | 选填 | Worker / 数据库名，默认 `cloud-mail` |
| `R2_BUCKET_NAME` | 选填 | 只有启用 R2 时才填 |
| `PROJECT_LINK` | 选填 | 项目链接 |
| `AI_MODEL` | 选填 | 验证码提取用的 Workers AI 模型，默认 `@cf/meta/llama-3.1-8b-instruct-fast` |
| `EMAIL` | 选填 | 填了会给 Worker 加上 Cloudflare Email Sending 绑定 |
| `ANALYSIS_CACHE` | 选填 | 分析缓存，默认关闭 |

变量含义与 `mail-worker/wrangler-action.toml` 里的 `${...}` 占位一一对应。

（截图待补：Settings → Secrets and variables → Actions 添加 Secrets）

配好后，在 GitHub 仓库页面 → Actions → 找到
“🚀 Deploy cloud-mail to Cloudflare Workers” → 点 Enable workflow 重新开启。

（截图待补：Actions 页开启 workflow）

## 启用后会发生什么

- 每次推送到 `main`（且改动了 `mail-worker/**` 或 `mail-vue/**`），
  或在 Actions 页手动点 Run workflow，就会触发一次部署。
- 部署流程：安装依赖 → 生成 `wrangler-action.toml` → 创建或复用 KV / D1 →
  `wrangler deploy` → 调 `/api/init/<jwt_secret>` 初始化数据库
  （初始化是幂等的，重复跑不会丢数据）→ 清理 1 天前的旧运行记录。
- 也就是说，启用后**部署权就交给 GitHub 了**，每次推 `main` 都会真的
  部署到你的 Cloudflare 上去。改代码前请确认改动是想上线的。

## 排障

- 运行全红、倒在“Set up environment”：先按上表检查 Secrets 是否配齐，
  最常见的是 `JWT_SECRET`、`DOMAIN`、`ADMIN`、`CLOUDFLARE_ACCOUNT_ID`、
  `CLOUDFLARE_API_TOKEN` 其中有空的。
- 不想用它：直接在 Actions 页 Disable workflow 即可，不用删文件。
