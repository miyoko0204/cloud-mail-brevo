# 更多变量

## wrangler.toml 变量（`[vars]`）

在 `mail-worker/wrangler.toml` 的 `[vars]` 里配置：

| 变量 | 必填 | 说明 |
|---|---|---|
| `domain` | ✅ | 邮箱域名数组，如 `["example.com"]`，可多个，如 `["example.com", "mail.example.org"]`；顺序即下拉框顺序，第一个是默认后缀 |

> 多域名注意：只改 `domain` 数组不够——每个新域名都要在 Cloudflare 单独配好收件（启用 Email Routing、MX 记录、`catch-all` 规则指向 `cloud-mail` Worker，见下）；只写用户名时默认用第一个域名。发件按发件人域名查 key，每个域名要在 Brevo 单独做域名认证并在网页邮箱设置里录入该域名的 key，否则从该域名发件会报「Email sending service is not configured」。
| `admin` | ✅ | 管理员邮箱，如 `admin@example.com` |
| `password` | 仅首次初始化 | 首次初始化用的管理员密码，初始化完删掉此行并重新部署 |
| `jwt_secret` | ✅ | 64 位十六进制随机串（`openssl rand -hex 32` 生成）；初始化口令 + 登录签名密钥 |
| `ai_model` | 选填 | 验证码提取用的 Workers AI 模型，默认 `@cf/meta/llama-3.1-8b-instruct-fast` |
| `analysis_cache` | 选填 | 分析缓存，默认关闭 |
| `orm_log` | 选填 | SQL 日志，默认关闭 |

生成 `jwt_secret`：

```bash
openssl rand -hex 32
```

> `jwt_secret` 不要用仓库里的占位符部署，也不要含 `?`、`%`、`#`、`/`、`\`
> 这些特殊字符（GitHub Action 的检查会直接拒绝）。

## Worker secrets（`wrangler secret put <名字>`）

敏感值不要写进 `wrangler.toml`，用 Worker secret：

| Secret | 说明 |
|---|---|
| `BREVO_WEBHOOK_TOKEN` | Brevo 回执 webhook 的 bearer token（见 [Brevo 送达/退信回执 webhook](../sending/webhook.md)） |

设置方法（二选一）：

```bash
wrangler secret put BREVO_WEBHOOK_TOKEN
```

或在 Cloudflare 面板 Workers → `cloud-mail` → Settings →
Variables and Secrets 里添加。

## 免费版限制

本仓库默认按免费版设计：

- 无 Durable Objects：实时推送不可用，新邮件刷新后可见
  （WebSocket 返回 503 是预期的）
- 无 R2：附件回退到 KV，单个值最大 25 MB；如需 R2，把 `wrangler.toml`
  里注释掉的 `[[r2_buckets]]` 取消注释并填 bucket 名（R2 需要在控制台
  绑付款方式，哪怕只用免费额度）。详见 [对象存储](../settings/storage.md)
- 定时任务 `0 * * * *`（每小时）：每日发送计数只在 UTC 0 点重置
- Brevo 免费版：每天 300 封；key 90 天不用会失效
