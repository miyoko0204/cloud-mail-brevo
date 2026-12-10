# Cloud Mail（Brevo 版）

自建域名邮箱：一个域名开多个邮箱，部署在 Cloudflare Workers 全免费额度上。
本仓库基于 [maillab/cloud-mail](https://github.com/maillab/cloud-mail)，在上游基础
上增加了 **Brevo 发信**、**Brevo 送达/退信回执**、**验证码直达链接**，并做了
**免费版适配**（去掉需要付费版的 Durable Objects 和 R2）。

> 适用场景：你有一个域名，想拥有 `admin@example.com` 这样的邮箱，能收能发，
> 不想买服务器、不想绑信用卡。按下面步骤部署，全程免费额度即可跑起来。

## 📚 教程文档

想 5 分钟看完整个流程，看 [简洁版安装指南](docs/quickstart.md)。
想一步一步跟着搭，看 [docs/index.md](docs/index.md)（部署、Brevo 发信、
回执 webhook、回收站、验证码直达链接、常见问题都在里面）。
想看每一步加了什么功能、修了什么，看 [更新日志](CHANGELOG.md)（按版本倒序，含提交记录）。

## 本仓库相对上游新增了什么

| 新增内容 | 说明 | 相关文件 |
|---|---|---|
| **Brevo 发信** | 免费版每天 300 封。Brevo 接受已验证的免费公共后缀域名（如 `dpdns.org`、`.qd.je` 等），而 Resend 会直接拒绝这类域名 | `mail-worker/src/service/brevo-service.js`（新建）、`mail-worker/src/service/email-service.js`、`mail-worker/src/entity/setting.js`、`mail-worker/src/service/setting-service.js`、`mail-worker/src/init/init.js`（`brevo_tokens` 列 + `v3_8DB` 迁移）、`mail-vue/src/views/sys-setting/index.vue`、`mail-vue/src/i18n/zh.js`、`en.js` |
| **Brevo 送达/退信回执 webhook** | 已发邮件的状态会从“已发送”变成“已送达”或“退信”，不用再猜邮件到没到 | `mail-worker/src/api/brevo-api.js`（新建，`POST /webhooks/brevo`）、`mail-worker/src/service/brevo-service.js`（`webhooks()`）、`mail-worker/src/hono/webs.js` |
| **验证码直达链接** | 不登录也能看某个邮箱最新一封验证码邮件：`https://mail.example.com/code/<邮箱>?token=<token>`，链接本身就是钥匙 | `mail-worker/src/service/code-link-service.js`（新建）、`mail-worker/src/api/code-link-api.js`（新建）、`mail-worker/src/index.js`（`/code/` 路由）、`wrangler.toml`（`run_worker_first` 加 `/code/*`） |
| **免费版适配** | 去掉 Durable Objects（需要 Workers Paid），实时推送不可用，新邮件刷新后可见；R2 保持注释，附件回退到 KV（单个值最大 25 MB） | `mail-worker/wrangler.toml` |

发信优先级（按域名 opt-in）：站内直投 → Cloudflare Email Sending（需付费版，
配了才走）→ Resend → Brevo。只有某个发件域名配了 Brevo key 才会走 Brevo；
没配 key 时行为和上游完全一致。

## 功能列表

- 多域名、多邮箱管理；管理员可管理用户和邮件，支持 RBAC 权限控制
- 收信：Cloudflare Email Routing（MX + catch-all 到 Worker）
- 发信：Cloudflare Email / Resend / **Brevo**，支持群发（拆封发送）
- **发信回执：已送达 / 退信 / 延迟 / 拦截 / 投诉状态回写到已发列表**
- 验证码自动提取（Workers AI）：收信时把验证码抽到 `email.code`
- **验证码直达链接**：免登录查看某邮箱最新验证码
- 附件收发（KV 回退，单值最大 25 MB；如需大附件可自行启用 R2）
- 邮件推送：收信后可转发到 Telegram 机器人或其他邮箱
- 开放 API：批量建邮箱、多条件查邮件
- 数据可视化（ECharts）：系统数据、用户与邮件增长
- 个性化：自定义网站标题、登录背景、透明度
- 人机验证：Turnstile 防批量注册
- 响应式：PC 与手机自适应

## 架构

```
发件人 ──SMTP──> Cloudflare Email Routing ──MX/catch-all──> Worker (Hono)
                                                              ├─ D1：用户 / 邮件 / 设置 / code_link
                                                              ├─ KV：缓存
                                                              ├─ Workers AI：验证码提取
                                                              └─ Brevo API：发信 + 回执 webhook
收件人 <── Brevo SMTP ── Worker ── 网页邮箱 (Vue 3 + Element Plus)
```

- **平台**：Cloudflare Workers（免费版）
- **后端**：Hono + Drizzle ORM；**前端**：Vue 3 + Element Plus
- **数据库**：Cloudflare D1；**缓存**：Cloudflare KV
- **收信**：Cloudflare Email Routing；**发信**：Cloudflare Email / Resend / Brevo

## 准备工作

- 一个 Cloudflare 账号（免费即可，不用绑信用卡）
- 一个域名，且 DNS 已托管在 Cloudflare（本仓库示例用 `example.com`，实际部署
  时换成你自己的域名；下面凡是 `example.com` / `mail.example.com` 都是占位符）
- 一个能收邮件的现有邮箱（用来收测试邮件和 Brevo 的验证邮件）
- 本机装好 Node.js（18+）、pnpm、Wrangler（`npm i -g wrangler`，或用
  `npx wrangler`）

## 部署步骤

### 1. 克隆并安装依赖

```bash
git clone https://github.com/miyoko0204/cloud-mail-brevo.git
cd cloud-mail-brevo
```

依赖在部署时由 `wrangler.toml` 的 `[build]` 自动安装（先装前端再构建），
也可以先手动装好：

```bash
pnpm --prefix mail-vue install
pnpm --prefix mail-worker install
```

### 2. 创建 D1 数据库和 KV 命名空间

```bash
wrangler d1 create cloud-mail
wrangler kv namespace create cloud-mail
```

把两条命令返回的 id 分别填进 `mail-worker/wrangler.toml`：

```toml
[[d1_databases]]
binding = "db"
database_name = "cloud-mail"
database_id = "YOUR_D1_DATABASE_ID"   # wrangler d1 create 返回的 id

[[kv_namespaces]]
binding = "kv"
id = "YOUR_KV_NAMESPACE_ID"          # wrangler kv namespace create 返回的 id
```

### 3. 配置 wrangler.toml

```toml
[[routes]]
pattern = "mail.example.com"   # 网页邮箱的自定义域名，换成你自己的
custom_domain = true

[vars]
domain = ["example.com"]       # 邮箱域名，可多个，如 ["example.com", "example.org"]
admin = "admin@example.com"    # 管理员邮箱
#password = ""                 # 首次初始化用的管理员密码（见第 5 步），初始化完删掉此行
jwt_secret = "CHANGE_ME_GENERATE_A_RANDOM_64_HEX_STRING"
```

生成 `jwt_secret`（64 位十六进制随机串）：

```bash
openssl rand -hex 32
```

`jwt_secret` 既是初始化接口的口令，也是登录 token 的签名密钥，务必换成
你自己生成的随机值，不要用仓库里的占位符部署。

### 4. 部署

```bash
cd mail-worker
wrangler deploy
```

部署成功后会得到一个 `https://cloud-mail.<你的子域名>.workers.dev` 地址，
同时自定义域名 `https://mail.example.com` 也会生效。`wrangler.toml` 里的
`workers_dev = true` 保证 workers.dev 地址不被禁用。

### 5. 初始化管理员

浏览器或 curl 访问（`jwt_secret` 要 URL 编码，直接用 grep 抓容易带上引号，
建议用 TOML 解析取值再编码）：

```
GET https://mail.example.com/api/init/<jwt_secret>
```

返回 `success` 即完成：建表、建管理员账号（`[vars]` 里 `admin` + `password`）。
然后**立即**把 `wrangler.toml` 里的 `password` 一行删掉并重新部署，
不要让管理员密码长期留在配置文件里。密码只保存在你自己的密码管理器里。

登录网页邮箱 → 系统设置 → 把“开放注册”关掉（`register=0`），避免陌生人
注册。其他建议：收信保持开启；验证码自动提取（`ai_code`）保持开启。

### 6. 配好收信（Cloudflare Email Routing）

1. Cloudflare 面板 → 你的域名 → Email → Email Routing → 启用（Enable）。
2. 面板会自动加 3 条 MX（`route1/2/3.mx.cloudflare.net`）、SPF 和 DKIM 记录，
   不要动它们。
3. 添加 Catch-All 规则：动作选“发送到 Worker”，目标选 `cloud-mail`，
   并启用。之后发到 `任意名字@example.com` 的邮件都会进你的邮箱。
4. 给自己发一封测试邮件（最好带一句验证码，如 `Your verification code is 123456`），
   在网页邮箱收件箱里应能看到，验证码会被自动提取。

### 7. （可选）GitHub Actions 自动部署

仓库自带 `.github/workflows/deploy-cloudflare.yml`：在仓库 Settings →
Secrets and variables → Actions 里配好 `CUSTOM_DOMAIN`、`DOMAIN`、`ADMIN`、
`PASSWORD`、`JWT_SECRET`、`CLOUDFLARE_API_TOKEN`、`CLOUDFLARE_ACCOUNT_ID`、
`D1_DATABASE_ID`、`KV_NAMESPACE_ID`，推送即自动部署。变量含义与
`mail-worker/wrangler-action.toml` 里的 `${...}` 占位一一对应。

## Brevo 发信配置

Brevo 免费版每天 300 封，不用信用卡。关键优势：**域名在 Brevo 里验证通过后，
即使是免费公共后缀域名也能发信**（Resend 会直接拒绝这类域名）。

### 1. 注册 Brevo 账号并创建 API key

1. 到 [brevo.com](https://www.brevo.com) 注册账号（邮箱注册即可），选免费套餐。
2. 邮箱验证通过后，进 Transactional → Settings → API Keys（或 Settings →
   API Keys），新建一个 key：
   - 名字如 `cloud-mail`；
   - 权限选 Restricted，**只有 Transactional email 设为 All**，其余全部 None
     （发送只需要 Transactional All；这个 key 没有 Senders、Webhooks、
     Account 等权限，拿它调 `GET /v3/account` 会返回 403，这是正常的，
     不要拿它当健康检查）；
   - 有效期按需设置；另外注意 Brevo 有“90 天未使用即失效”的规则。
3. key 只在创建页显示一次，立即保存到密码管理器。

![Brevo API Keys 列表：名为 cloud-mail 的 key，Restricted 权限、仅 Transactional All，状态 Active（示例截图，域名与 key 已打码）](docs/assets/brevo-api-keys.png)


### 2. 在 Brevo 里添加并验证域名

1. Brevo 面板 Senders → Domains → Add a domain，填你的域名（如 `example.com`），
   选 Individual DNS records → Manual（不要设品牌子域名也可以发信）。
2. Brevo 会给出 4 条 DNS 记录，到 Cloudflare 的 DNS 里逐条添加
   （以下值都是占位写法，照你自己面板上显示的填）：

   | 类型 | 名称 | 值 |
   |---|---|---|
   | TXT | `@` | `brevo-code:<你的 brevo-code>` |
   | CNAME | `brevo1._domainkey` | `b1.<你的域名（点换成短横线）>.dkim.brevo.com` |
   | CNAME | `brevo2._domainkey` | `b2.<你的域名（点换成短横线）>.dkim.brevo.com` |
   | TXT | `_dmarc` | `v=DMARC1; p=none; rua=mailto:rua@dmarc.brevo.com` |

   注意：
   - `brevo-code` 的 TXT 和现有的 SPF TXT 可以共存于同一个 `@` 名称下；
     **不要为了 Brevo 另起一条 SPF 记录**——如需改 SPF，必须合并进现有
     的那一条 TXT。Brevo 共享 IP 下认证不需要另加 SPF include。
   - Brevo 给出的就是上面 4 条，没有 MX 项（收信仍走 Cloudflare Email Routing）。
3. 回 Brevo 面板点 **Verify records**，4 条全绿后点 **Authenticate domain**，
   域名列表显示 Authenticated 即完成。Brevo 提示服务商侧完整认证可能需要
   几小时到 48 小时，刚验证完发信偶尔会延迟，属正常。

![Brevo 域名列表：域名显示 Authenticated（示例截图，域名已打码）](docs/assets/brevo-domain-auth.png)

![Cloudflare DNS 记录列表：Brevo 验证用的 brevo-code TXT、两条 DKIM CNAME 与 DMARC TXT（示例截图，域名与验证值已打码）](docs/assets/cloudflare-dns.png)



### 3. 把 key 填进网页邮箱

网页邮箱 → 系统设置 → 找到 **Brevo Token** 一行 → 添加：域名选你的发件域名，
粘贴 API key。key 在设置接口里只回显前 12 位 + `******`，不会明文返回。

![系统设置里的 Brevo Token 列表：已添加的域名与对应的 Token（示例截图，域名与 Token 已打码）](docs/assets/webmail-brevo-settings.png)


填完后发一封测试邮件：从 `admin@example.com` 发到你自己的 Gmail。
成功时返回 200，Brevo 会返回一个 `messageId`（形如
`<...@smtp-relay.mailin.fr>`），它会被存进邮件记录，用于后面的回执匹配。

### 4. 发信优先级

同一个 Worker 里发信按这个顺序选通道（按发件域名逐个判断）：

1. 站内直投（收件人也是本站域名）
2. Cloudflare Email Sending（需 Workers Paid，配了才走）
3. Resend（该域名配了 Resend key 才走）
4. **Brevo（该域名配了 Brevo key 才走）**

都没配且收件人是外站时，发信会报错 `Email sending service is not configured`。

## Brevo 送达/退信回执 webhook

不接 webhook 也能发信，但已发邮件的状态会一直停在“已发送”，看不到退信。
接上后，Brevo 会把送达、退信等事件推回 Worker，状态自动更新。

### 1. 生成 bearer token 并设为 Worker secret

```bash
openssl rand -hex 32
wrangler secret put BREVO_WEBHOOK_TOKEN
# 粘贴上面生成的 token；也可以在 Cloudflare 面板 Workers → cloud-mail →
# Settings → Variables and Secrets 里添加
```

> Brevo 不给 webhook 签名，这个 bearer token 是唯一的鉴权手段。
> **不要把它写进代码或聊天记录**，只存在 Worker secret 和 Brevo 面板两处。
> 未设置 secret 时，接收端点对所有请求返回 401（fail closed）。

### 2. 在 Brevo 面板创建 webhook

Transactional → Settings → Webhook → Outbound webhook，新建一个
transactional webhook（名字如 `cloud-mail delivery receipts`）：

- URL：`https://mail.example.com/api/webhooks/brevo`
- 订阅事件：`delivered`、`hardBounce`、`softBounce`、`deferred`、`blocked`、
  `spam`（新版界面里 spam 对应 Complaint；opened / click 只是打开点击统计，
  不用订）
- 认证：选 Token（即 bearer），填第 1 步生成的同一个 token
- 不要开批量推送（batched 保持关闭；代码同时兼容单个事件和批量数组，
  但单条更直观）

![Brevo Webhooks 列表：名为 cloud-mail delivery receipts 的 transactional webhook，状态 Active（示例截图）](docs/assets/brevo-webhook.png)


### 3. 事件映射

| Brevo 事件 | 已发列表状态 | 说明 |
|---|---|---|
| `delivered` | 已送达 | |
| `hard_bounce` / `soft_bounce` | 退信 | message 填 Brevo 给的 reason |
| `deferred` | 延迟 | |
| `blocked` | 失败 | |
| `spam` | 投诉 | 对方标记为垃圾邮件 |
| `invalid` / `error` | 失败 | |
| `request` / `opened` / `click` / `unique_opened` / `unsubscribed` | 不变 | 只统计，不改状态 |

实现细节：发信时 Brevo 返回的 `messageId` 存进了邮件行的
`resend_email_id` 字段，webhook 事件里的 `message-id` 是同一个值，
直接用它匹配。找不到的 `message-id` 只记日志、照常返回 200，
避免 Brevo 因连续 500 停掉 webhook。

### 4. 验证

1. 发一封测试邮件到自己的 Gmail，等几秒刷新已发列表，状态应从“已发送”
   变成“已送达”。
2. 再往一个不存在的地址发一封（如 `no-such-user-xyz@example.com`），
   状态应变成“退信”。

![网页邮箱已发送列表：状态图标区分已送达与退信（示例截图，邮箱地址已打码）](docs/assets/webmail-sent-list.png)


## 验证码直达链接

场景：你要在别的服务注册账号，验证码发到了 `xxx@example.com`，
但你不想登录网页邮箱，只想快速拿到验证码。

1. 管理员调用（需登录）：`POST /api/code-link`，body `{"email": "xxx@example.com"}`，
   返回直达链接。
2. 链接格式：`https://mail.example.com/code/<邮箱>?token=<token>`。
3. 打开链接直接显示该邮箱**最新一封**带验证码邮件的验证码、主题和时间，
   无验证码时显示暂无；不用登录。

安全性：

- token 是每邮箱一个的 16 字节随机数，存在 D1 `code_link` 表（一邮箱一行）；
  重新生成会换 token，**旧链接立即作废**。
- token 错误、缺失或邮箱不存在时一律返回 404，不泄露邮箱是否存在。
- **链接本身就是钥匙**，只发给需要它的人，不要公开。

## 配置参考

### wrangler.toml 变量（`[vars]`）

| 变量 | 说明 |
|---|---|
| `domain` | 邮箱域名数组，如 `["example.com"]` |
| `admin` | 管理员邮箱 |
| `password` | 仅首次初始化用，初始化完删掉并重新部署 |
| `jwt_secret` | 64 位十六进制随机串（`openssl rand -hex 32`）；初始化口令 + 登录签名密钥 |
| `ai_model` | 可选，验证码提取用的 Workers AI 模型，默认 `@cf/meta/llama-3.1-8b-instruct-fast` |
| `analysis_cache` / `orm_log` | 可选，分析缓存 / SQL 日志，默认关闭 |

### Worker secrets（`wrangler secret put <名字>`）

| Secret | 说明 |
|---|---|
| `BREVO_WEBHOOK_TOKEN` | Brevo 回执 webhook 的 bearer token（见上） |

### 免费版限制（本仓库默认）

- 无 Durable Objects：实时推送不可用，新邮件刷新后可见（WebSocket 返回 503
  是预期的）
- 无 R2：附件回退到 KV，单个值最大 25 MB；如需 R2，把 `wrangler.toml` 里
  注释掉的 `[[r2_buckets]]` 取消注释并填 bucket 名（R2 需要在控制台绑付款
  方式，哪怕只用免费额度）
- 定时任务 `0 * * * *`（每小时）：每日发送计数只在 UTC 0 点重置
- Brevo 免费版：每天 300 封；key 90 天不用会失效

## 回退思路

- **只想停用 Brevo 发信**：网页端系统设置 → Brevo Token 列表 → 删除已配的
  key；或直接在 D1 执行 `UPDATE setting SET brevo_tokens='{}'`。
  `brevo_tokens` 为空时 Brevo 分支永不触发，发信行为和没接 Brevo 之前一致。
- **只想停用回执 webhook**：Brevo 面板删除该 webhook，再删 Worker secret
  （`wrangler secret delete BREVO_WEBHOOK_TOKEN`）。数据库不用动
  （webhook 没改表结构，已更新的状态值是正常业务数据）。
- **Worker 代码回滚**：`wrangler rollback <版本ID>`（版本只保留 30 天）；
  或从部署前的源码重新 `wrangler deploy`。回滚只恢复代码和配置，
  不回滚 D1/KV 里的数据。
- **数据库**：本次改动只给 `setting` 表加了一列 `brevo_tokens`，没有改现有列、
  没有删数据。想把列也去掉：`ALTER TABLE setting DROP COLUMN brevo_tokens`
  （先确认 Worker 代码已回滚到没有这列引用的版本）。

部署前建议先做快照：下载线上 Worker 脚本、导出 D1 全库（`wrangler d1 export`）、
备份源码，并校验备份可读。

## 常见问题

- **Resend 拒绝我的域名**：Resend 不接受免费公共后缀域名（如 `dpdns.org`、
  `.qd.je`、`.indevs.in`、`github.io`、`vercel.app` 等），报错类似
  “We don't allow free public domains”。改走 Brevo：域名在 Brevo 验证通过
  后即可发信。
- **发信报 `sender not valid`**：发件域名还没在 Brevo 里验证通过。先按
  上面第 2 步完成域名验证。
- **已发邮件一直停在“已发送”**：webhook 没接，或 secret 不对。检查
  Brevo 面板 webhook 是否 Active、URL 对不对、两边的 token 是否一致。
- **`POST /api/webhooks/brevo` 返回 401**：Worker secret
  `BREVO_WEBHOOK_TOKEN` 还没设置，或 Brevo 面板填的 token 与 secret 不一致。
  未设置 secret 时端点一律 401，这是故意的。
- **Brevo key 相关接口返回 403**：key 是 Restricted、只有 Transactional
  权限时，`GET /v3/account`、`GET /v3/senders/domains/...`、
  `POST /v3/webhooks` 都会 403。域名添加/验证和 webhook 创建请走 Brevo 面板，
  不要硬试 API 绕过。
- **域名验证一直不过**：DNS 记录刚加完可能要等几小时到 48 小时才全球生效；
  检查 4 条记录是否逐字加对（特别是 `brevo-code` 的 TXT 值和两条 DKIM
  CNAME 的目标）。
- **初始化接口返回 404**：URL 里的 secret 不对。`jwt_secret` 必须用 TOML
  解析取值再 URL 编码，直接 grep 抓容易带上引号或特殊字符。
- **本机 curl 调自定义域名返回 Cloudflare 1010**：给请求加浏览器
  User-Agent 即可；或改走 `workers.dev` 地址 / 直接查 D1 核实。
- **`/api/email/delete` 返回 401**：上游既有鉴权问题（同一 token 的
  GET/POST 正常，只有删除接口报 `Authentication has expired`），
  与 Brevo 改动无关；删邮件可直接在 D1 执行 DELETE。
- **开放注册忘了关**：登录后进系统设置把注册关掉；否则任何人都能注册
  你域名的邮箱。

## 目录结构

```
cloud-mail-brevo
├── mail-worker                    # Worker 后端
│   ├── src
│   │   ├── api                    # 接口层（brevo-api.js、code-link-api.js 等）
│   │   ├── const                  # 常量
│   │   ├── dao                    # 数据访问层
│   │   ├── email                  # 邮件接收处理
│   │   ├── entity                 # 数据库实体
│   │   ├── hono                   # 框架配置、拦截器
│   │   ├── init                   # 数据库初始化（含 brevo_tokens 迁移）
│   │   ├── service                # 业务层（brevo-service.js、code-link-service.js 等）
│   │   └── index.js               # 入口（含 /code/ 路由）
│   ├── wrangler.toml              # Worker 配置（部署用这个）
│   ├── wrangler-dev.toml          # 本地开发配置
│   ├── wrangler-test.toml         # 测试配置
│   └── wrangler-action.toml       # GitHub Actions 配置（变量来自 Secrets）
├── mail-vue                       # Vue 前端
│   └── src/views/sys-setting/     # 系统设置（含 Brevo Token 界面）
├── docs/images/                   # README 截图
├── .github/workflows/             # GitHub Actions 自动部署
└── LICENSE                        # MIT
```

## 许可证

本项目采用 [MIT](LICENSE) 许可证。

上游项目为 [maillab/cloud-mail](https://github.com/maillab/cloud-mail)，
Copyright (c) 2025 aslost；原 LICENSE 文件已保留。本仓库的修改部分同样
遵循 MIT 协议。
