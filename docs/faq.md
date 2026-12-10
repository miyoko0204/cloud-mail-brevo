# 常见问题

## Resend 拒绝我的域名

Resend 不接受免费公共后缀域名（如 `dpdns.org`、`.qd.je`、`.indevs.in`、
`github.io`、`vercel.app` 等），报错类似 “We don't allow free public domains”。
改走 Brevo：域名在 Brevo 验证通过后即可发信，见
[Brevo 发信配置](../sending/brevo.md)。

## 发信报 `sender not valid`

发件域名还没在 Brevo 里验证通过。先按
[Brevo 发信配置](../sending/brevo.md) 第 2 步完成域名验证。

## 已发邮件一直停在“已发送”

webhook 没接，或 secret 不对。检查 Brevo 面板 webhook 是否 Active、
URL 对不对、两边的 token 是否一致。见
[Brevo 送达/退信回执 webhook](../sending/webhook.md)。

另外：在 webhook 接入之前发出的邮件，状态不会自动翻，一直停在
“已发送”是正常的。

## `POST /api/webhooks/brevo` 返回 401

Worker secret `BREVO_WEBHOOK_TOKEN` 还没设置，或 Brevo 面板填的 token
与 secret 不一致。未设置 secret 时端点一律 401，这是故意的。

## Brevo key 相关接口返回 403

key 是 Restricted、只有 Transactional 权限时，`GET /v3/account`、
`GET /v3/senders/domains/...`、`POST /v3/webhooks` 都会 403。
域名添加/验证和 webhook 创建请走 Brevo 面板，不要硬试 API 绕过。

## 域名验证一直不过

DNS 记录刚加完可能要等几小时到 48 小时才全球生效；检查 4 条记录
是否逐字加对（特别是 `brevo-code` 的 TXT 值和两条 DKIM CNAME 的目标）。

## 初始化接口返回 404

URL 里的 secret 不对。`jwt_secret` 必须用 TOML 解析取值再 URL 编码，
直接 grep 抓容易带上引号或特殊字符。

## 本机 curl 调自定义域名返回 Cloudflare 1010

给请求加浏览器 User-Agent 即可；或改走 `workers.dev` 地址 / 直接查 D1 核实。

## `/api/email/delete` 返回 401

上游既有鉴权问题（同一 token 的 GET/POST 正常，只有删除接口报
`Authentication has expired`），与 Brevo 改动无关；删邮件可直接在 D1
执行 DELETE。偶发时重新登录或重试即可。

## 开放注册忘了关

登录后进系统设置把注册关掉；否则任何人都能注册你域名的邮箱。

## GitHub Actions 全红怎么办

先看失败停在哪一步：

- 全倒在“Set up environment”：仓库的 Secrets 没配齐（最常见的是
  `JWT_SECRET`、`DOMAIN`、`ADMIN`、`CLOUDFLARE_ACCOUNT_ID`、
  `CLOUDFLARE_API_TOKEN` 其中有空的）。要么按
  [GitHub Action 自动部署](../deployment/github-action.md) 配好，要么
  在 Actions 页把这个 workflow 禁用，改用
  [命令部署](../deployment/command.md) 手动部署。
- 线上站点不受影响：失败发生在部署之前，什么都没部署、没改过。

## 已发送显示的数字和列表对不上

先等列表加载完再数：列表是分页加载的，刚打开时显示的总数可能还没
更新，滚到底、等“没有更多数据了”出现后再核对。数据本身以数据库为准，
界面数字只是加载过程中的中间状态。

## 附件下载 404

先确认下载地址里的 key 是否完整：key 的格式是
`attachments/<哈希前 32 位>.<扩展名>`，哈希只取 sha256 的前 32 位，
不是完整 64 位。拿完整 64 位去拼地址会 404。
