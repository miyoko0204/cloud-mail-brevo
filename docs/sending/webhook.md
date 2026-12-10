# Brevo 送达/退信回执 webhook

不接 webhook 也能发信，但已发邮件的状态会一直停在“已发送”，看不到退信。
接上后，Brevo 会把送达、退信等事件推回 Worker，状态自动更新。

## 1. 生成 bearer token 并设为 Worker secret

```bash
openssl rand -hex 32
wrangler secret put BREVO_WEBHOOK_TOKEN
# 粘贴上面生成的 token；也可以在 Cloudflare 面板 Workers → cloud-mail →
# Settings → Variables and Secrets 里添加
```

> Brevo 不给 webhook 签名，这个 bearer token 是唯一的鉴权手段。
> **不要把它写进代码或聊天记录**，只存在 Worker secret 和 Brevo 面板两处。
> 未设置 secret 时，接收端点对所有请求返回 401（fail closed）。

## 2. 在 Brevo 面板创建 webhook

Transactional → Settings → Webhook → Outbound webhook，新建一个
transactional webhook（名字如 `cloud-mail delivery receipts`）：

- URL：`https://mail.example.com/api/webhooks/brevo`
- 订阅事件：`delivered`、`hardBounce`、`softBounce`、`deferred`、`blocked`、
  `spam`（新版界面里 spam 对应 Complaint；opened / click 只是打开点击统计，
  不用订）
- 认证：选 Token（即 bearer），填第 1 步生成的同一个 token
- 不要开批量推送（batched 保持关闭；代码同时兼容单个事件和批量数组，
  但单条更直观）

![Brevo Webhooks 列表：名为 cloud-mail delivery receipts 的 transactional webhook，状态 Active（示例截图）](../assets/brevo-webhook.png)

> 注意：用来发信的那把 Restricted key 没有 Webhooks 权限，
> 不要尝试用 API 建 webhook——走面板。

## 3. 事件映射

| Brevo 事件 | 已发列表状态 | 说明 |
|---|---|---|
| `delivered` | 已送达 | |
| `hard_bounce` / `soft_bounce` | 退信 | 原因填 Brevo 给的 reason |
| `deferred` | 延迟 | |
| `blocked` | 失败 | |
| `spam` | 投诉 | 对方标记为垃圾邮件 |
| `invalid` / `error` | 失败 | |
| `request` / `opened` / `click` / `unique_opened` / `unsubscribed` | 不变 | 只统计，不改状态 |

实现细节：发信时 Brevo 返回的 `messageId` 存进了邮件行的
`resend_email_id` 字段，webhook 事件里的 `message-id` 是同一个值，
直接用它匹配。找不到的 `message-id` 只记日志、照常返回 200，
避免 Brevo 因连续 500 停掉 webhook。

## 4. 验证

1. 发一封测试邮件到自己的 Gmail，等几秒刷新已发列表，状态应从“已发送”
   变成“已送达”。
2. 再往一个不存在的地址发一封（如 `no-such-user-xyz@example.com`），
   状态应变成“退信”。

![网页邮箱已发送列表：状态图标区分已送达与退信（示例截图，邮箱地址已打码）](../assets/webmail-sent-list.png)

> 注意：在 webhook 接入之前发出的邮件，状态不会自动翻。
> 比如某封邮件是接 webhook 之前发的，它会一直停在“已发送”，
> 这是正常的，不代表 webhook 坏了。
