# Brevo 发信配置

Brevo 免费版每天 300 封，不用信用卡。关键优势：**域名在 Brevo 里验证通过后，
即使是免费公共后缀域名也能发信**（Resend 会直接拒绝这类域名）。

不接发信服务也能收信，但站外发信会报错
`Email sending service is not configured`。

## 1. 注册 Brevo 账号并创建 API key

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

![Brevo API Keys 列表：名为 cloud-mail 的 key，Restricted 权限、仅 Transactional All，状态 Active（示例截图，域名与 key 已打码）](../assets/brevo-api-keys.png)

## 2. 在 Brevo 里添加并验证域名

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

![Brevo 域名列表：域名显示 Authenticated（示例截图，域名已打码）](../assets/brevo-domain-auth.png)

![Cloudflare DNS 记录列表：Brevo 验证用的 brevo-code TXT、两条 DKIM CNAME 与 DMARC TXT（示例截图，域名与验证值已打码）](../assets/cloudflare-dns.png)

## 3. 把 key 填进网页邮箱

网页邮箱 → 系统设置 → 找到 **Brevo Token** 一行 → 添加：域名选你的发件域名，
粘贴 API key。key 在设置接口里只回显前 12 位 + `******`，不会明文返回。

![系统设置里的 Brevo Token 列表：已添加的域名与对应的 Token（示例截图，域名与 Token 已打码）](../assets/webmail-brevo-settings.png)

填完后发一封测试邮件：从 `admin@example.com` 发到你自己的 Gmail。
成功时返回 200，Brevo 会返回一个 `messageId`（形如
`<...@smtp-relay.mailin.fr>`），它会被存进邮件记录，用于后面的回执匹配。

## 4. 发信优先级

同一个 Worker 里发信按这个顺序选通道（按发件域名逐个判断）：

1. 站内直投（收件人也是本站域名）
2. Cloudflare Email Sending（需 Workers Paid，配了才走）
3. Resend（该域名配了 Resend key 才走）
4. **Brevo（该域名配了 Brevo key 才走）**

都没配且收件人是外站时，发信会报错 `Email sending service is not configured`。

> 为什么不用 Resend：Resend 不接受免费公共后缀域名（如 `dpdns.org`、
> `.qd.je`、`.indevs.in`、`github.io`、`vercel.app` 等），报错类似
> “We don't allow free public domains”。域名在 Brevo 验证通过后即可发信，
> 所以本仓库实际在用的是 Brevo。

## 5. 多域名：每个后缀都要单独认证并录入 key

发件是按发件人域名逐个查 key 的，一个域名配好了，另一个域名不会跟着通：

1. 每个域名都要在 Brevo 里单独做一次第 2 节的域名认证（4 条 DNS 记录，
   每条记录的值是该域名自己的，照各自面板上显示的填，不要照抄另一个域名的）。
2. 每个域名都要在网页邮箱设置里单独录入一次 Brevo Token（第 3 节）：
   域名选该域名，粘贴 key。**同一个 Brevo API key 可以复用于多个域名**
   （key 的权限是账号级的 Transactional All），也可以每个域名各建一个 key。
3. 发件时按发件人域名取对应的 key；某个域名没录 key 时，用它发信会报错
   `Email sending service is not configured`，其他域名的发件不受影响。
4. 收件与发件互不依赖：只配好 Email Routing 就能收信，发信必须另做上面两步。

验证：第二个域名按上面两步配好后，从该后缀发往 Gmail 的测试邮件状态翻为
已送达，Gmail 侧收到，内容一致；Gmail 回信到该后缀邮箱也到达，双向均通。
