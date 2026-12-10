# 界面部署

在 Cloudflare 面板里操作，全程不用命令行。适合第一次部署。

## 准备账号

1. 注册一个 [Cloudflare](https://dash.cloudflare.com) 账号（免费即可，不用绑信用卡）。
2. 把你的域名接入 Cloudflare（DNS 托管在 Cloudflare），本教程用 `example.com` 作占位符。

（截图待补：Cloudflare 面板首页）

## 创建项目

1. 把本仓库 Fork（或克隆）到你自己的 GitHub 账号。
2. Cloudflare 面板 → Workers & Pages → Create → 从 GitHub 导入，选择你 Fork 的仓库。

（截图待补：Workers & Pages 创建页、选择 GitHub 仓库）

3. 设置部署目录为 `mail-worker`，然后部署。

（截图待补：设置部署目录为 mail-worker）

## 设置环境变量

在 Worker 的 Settings → Variables and Secrets 里添加（变量名要完全一致）：

| 变量名 | 必需 | 用途 |
|---|---|---|
| `domain` | ✅ | 邮箱域名，JSON 数组，例如 `["example.com"]`，可多个 |
| `admin` | ✅ | 管理员邮箱地址，例如 `admin@example.com` |
| `jwt_secret` | ✅ | JWT 密钥，随便输入一串字符串，不要含 `?`、`%`、`#`、`/`、`\` 这些特殊字符 |

`jwt_secret` 建议用随机串生成，例如：

```bash
openssl rand -hex 32
```

（截图待补：添加环境变量的界面）

## 设置自定义域

在 Worker 的 Settings → Domains（或 Triggers → Custom Domains）里添加
`mail.example.com`（换成你自己的域名）。

（截图待补：添加自定义域）

## 绑定数据库

1. Cloudflare 面板创建 D1 数据库和 KV 命名空间，名字都叫 `cloud-mail`。

（截图待补：创建 D1、创建 KV）

2. 在 Worker 的 Settings → Bindings 里添加绑定，变量名必须为 `db`（D1）
   和 `kv`（KV）。

（截图待补：添加 D1 / KV 绑定）

## 设置转发（收信）

1. Cloudflare 面板 → 你的域名 → Email → Email Routing → 启用（Enable）。
2. 面板会自动加 3 条 MX（`route1/2/3.mx.cloudflare.net`）、SPF 和 DKIM 记录，不要动它们。
3. 添加 Catch-All 规则：动作选“发送到 Worker”，目标选 `cloud-mail`，并启用。
   之后发到 `任意名字@example.com` 的邮件都会进你的邮箱。

![Cloudflare DNS 记录列表示例：Email Routing 自动加的 MX 记录与 Brevo 验证用的 TXT/CNAME 记录在同一列表里（示例截图，域名与验证值已打码）](../assets/cloudflare-dns.png)

（截图待补：Email Routing 启用、Catch-All 规则）

## 初始化数据库

浏览器打开（把 `<jwt_secret>` 换成你上面设的值）：

```
https://mail.example.com/api/init/<jwt_secret>
```

返回 `success` 即完成：建表、建管理员账号。

> 注意：`jwt_secret` 要 URL 编码；如果值里有特殊字符导致 404，先检查
> 编码是否正确。初始化完后如果还在配置里留了管理员密码，立即删掉
> 并重新部署，不要让密码长期留在配置里。

## 登录网站

1. 浏览器打开自定义域名 `https://mail.example.com`，用管理员邮箱注册 / 登录。

（截图待补：登录页）

2. 登录后进系统设置，把“开放注册”关掉，避免陌生人注册。
   其他建议：收信保持开启；验证码自动提取保持开启。

下一步：[Brevo 发信配置](../sending/brevo.md)。
