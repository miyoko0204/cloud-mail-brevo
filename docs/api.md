# API 接口

以下接口都是本仓库实际验证过的。所有 `/api/*` 接口的根地址是你的
网页邮箱域名，例如 `https://mail.example.com`。

## 鉴权

除特别注明外，接口都需要在请求头里带登录 token：

```http
Authorization: <登录后返回的 token>
```

登录接口：

```http
POST /api/login
Content-Type: application/json

{"email": "admin@example.com", "password": "<你的密码>"}
```

> 注意两点：一是本机 curl 调自定义域名时要加浏览器 User-Agent，
> 否则 Cloudflare 会返回 1010；二是 API 偶尔会连接重置，重试即可，
> 但发信这类非幂等请求不要盲目重试（发信请带 `idempotencyKey`，
> 见 [回收站与防重发](../features/recycle-bin.md)）。

## 初始化

```http
GET /api/init/<jwt_secret>
```

返回 `success` 即完成建表和建管理员。只在第一次部署后跑一次。

## 邮件

| 接口 | 说明 |
|---|---|
| `GET /api/email/list?accountId=1&type=1&full=0&size=20` | 查邮件列表。`type`：0 收件、1 已发送；`del=1` 查回收站；`full=1` 含正文 |
| `GET /api/email/latest` | 最新一封邮件 |
| `POST /api/email/send` | 发信。body 含 `receiveEmail`、`subject`、`text`/`content`、`attachments`（base64）和可选的 `idempotencyKey` |
| `PUT /api/email/read` | 标记已读 |
| `DELETE /api/email/delete?emailIds=<id>` | 删除（进回收站） |
| `PUT /api/email/restore` | 恢复。body `{"emailIds": "<id>"}` |
| `DELETE /api/email/permanentDelete?emailIds=<id>` | 彻底删除（只能删已在回收站里的邮件） |
| `GET /api/email/attList?emailId=<id>` | 查某封邮件的附件列表 |

附件下载（不用登录，地址本身就是凭据）：

```
GET /attachments/<key>
```

`key` 的格式是 `attachments/<哈希前 32 位>.<扩展名>`，
例如 `attachments/fe009880f603d0cf2f8d9f814e089e16.txt`
（哈希只取 sha256 的前 32 位，不是完整 64 位）。

## 设置

| 接口 | 说明 |
|---|---|
| `GET /api/setting/query` | 查设置 |
| `PUT /api/setting/set` | 改设置（改完会刷新 KV 缓存；直接改 D1 不生效） |

## 验证码直达链接

```http
POST /api/code-link
Content-Type: application/json

{"email": "xxx@example.com"}
```

返回 `https://mail.example.com/code/<邮箱>?token=<token>`。
打开链接直接看该邮箱最新一封验证码，不用登录。详见
[验证码直达链接](../features/code-link.md)。

## Brevo 回执 webhook

```http
POST /api/webhooks/brevo
Authorization: Bearer <BREVO_WEBHOOK_TOKEN>
```

Brevo 把送达、退信等事件推到这里。未设置 secret 或 token 不对时
一律返回 401。详见
[Brevo 送达/退信回执 webhook](../sending/webhook.md)。

> 没有列出的接口（如用户管理、角色、OAuth 等）请以源码
> `mail-worker/src/api/` 为准，本教程不展开。
