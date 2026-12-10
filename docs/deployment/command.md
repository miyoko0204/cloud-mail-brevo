# 命令部署

本地用 Wrangler 命令行部署。适合熟悉命令行的用户。

## 部署准备

- Node.js 18+、pnpm
- Wrangler：`npm i -g wrangler`，或用 `npx wrangler`
- 一个 Cloudflare 账号（免费即可，不用绑信用卡）
- 一个域名，且 DNS 已托管在 Cloudflare（本教程用 `example.com` 作占位符）

## 克隆项目到本地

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

## 创建 D1 数据库和 KV 命名空间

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

## 项目配置

`mail-worker/wrangler.toml` 的关键配置：

```toml
[[routes]]
pattern = "mail.example.com"   # 网页邮箱的自定义域名，换成你自己的
custom_domain = true

[vars]
domain = ["example.com"]       # 邮箱域名，可多个，如 ["example.com", "example.org"]
admin = "admin@example.com"    # 管理员邮箱
#password = ""                 # 首次初始化用的管理员密码（见下一步），初始化完删掉此行
jwt_secret = "CHANGE_ME_GENERATE_A_RANDOM_64_HEX_STRING"
```

生成 `jwt_secret`（64 位十六进制随机串）：

```bash
openssl rand -hex 32
```

`jwt_secret` 既是初始化接口的口令，也是登录 token 的签名密钥，务必换成
你自己生成的随机值，不要用仓库里的占位符部署。

> 全部变量的含义见 [更多变量](../config/vars.md)。

## 远程部署

```bash
cd mail-worker
wrangler deploy
```

部署成功后会得到一个 `https://cloud-mail.<你的子域名>.workers.dev` 地址，
同时自定义域名 `https://mail.example.com` 也会生效。`wrangler.toml` 里的
`workers_dev = true` 保证 workers.dev 地址不被禁用。

## 初始化管理员

浏览器或 curl 访问（把 `<jwt_secret>` 换成你自己的值）：

```
GET https://mail.example.com/api/init/<jwt_secret>
```

返回 `success` 即完成：建表、建管理员账号（`[vars]` 里 `admin` + `password`）。

> 取 `jwt_secret` 时建议用 TOML 解析取值再 URL 编码，直接用 grep 抓
> 容易带上引号或特殊字符，导致接口返回 404。

然后**立即**把 `wrangler.toml` 里的 `password` 一行删掉并重新部署，
不要让管理员密码长期留在配置文件里。密码只保存在你自己的密码管理器里。

登录网页邮箱 → 系统设置 → 把“开放注册”关掉，避免陌生人注册。
其他建议：收信保持开启；验证码自动提取保持开启。

## 配好收信（Cloudflare Email Routing）

1. Cloudflare 面板 → 你的域名 → Email → Email Routing → 启用（Enable）。
2. 面板会自动加 3 条 MX（`route1/2/3.mx.cloudflare.net`）、SPF 和 DKIM 记录，
   不要动它们。
3. 添加 Catch-All 规则：动作选“发送到 Worker”，目标选 `cloud-mail`，
   并启用。之后发到 `任意名字@example.com` 的邮件都会进你的邮箱。
4. 给自己发一封测试邮件（最好带一句验证码，如 `Your verification code is 123456`），
   在网页邮箱收件箱里应能看到，验证码会被自动提取。

下一步：[Brevo 发信配置](../sending/brevo.md)。
