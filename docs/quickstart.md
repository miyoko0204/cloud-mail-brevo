# 5 分钟简洁版安装指南

只想知道要干什么、按什么顺序干，看这一页就够了。每一步的具体点法在
[详细教程](index.md) 里。

> 这一页里的 `example.com`、`admin@example.com` 都是占位符，换成你自己的域名和邮箱。

## 1. 准备两个账号

- **Cloudflare 账号**（免费就行）+ 一个你自己的域名。
- **Brevo 账号**（免费版每天能发 300 封）。

域名和 Brevo 账号各人用各人的，代码是同一份。

## 2. 把程序部署上去

1. 把本仓库弄到你自己的 GitHub。
2. 在 Cloudflare 里新建一个 Worker，从 GitHub 导入，目录选 `mail-worker`，点部署。
3. 在 Cloudflare 里建一个 D1 数据库（存邮件）和一个 KV（存设置和附件），绑到这个 Worker 上。
4. 填几个环境变量：你的域名、管理员邮箱、一个随机密钥。
5. 打开 `https://mail.example.com/api/init/<密钥>` 初始化一次，注册管理员就能登录了。

## 3. 让它能收信

在 Cloudflare 的 Email Routing 里开 Catch-all，指向这个 Worker。
别人往 `任意名字@example.com` 发的信，就会进到网页邮箱的收件箱。

## 4. 让它能发信

1. 去 Brevo 后台建一个 API key（只要发信权限）。
2. 按 Brevo 的提示，在 Cloudflare 的 DNS 里加 4 条记录验证域名：
   一条验证码 TXT、两条 DKIM CNAME、一条 DMARC TXT。
3. 验证通过后，把 key 填进网页邮箱的设置里，就能发信了。

## 5. 让已发送状态自动更新

在 Brevo 后台建一个 webhook，地址填
`https://mail.example.com/api/webhooks/brevo`，订阅送达和退信事件。
之后发出去的信，对方收到就变“已送达”，退信就变“退信”并显示原因，
不用自己去查。

## 不用另配的功能

回收站、防重发、验证码直达链接都在代码里，部署完自带。

## 更新

以后想更新不用重搭：拉一下新代码重新部署就行，邮件都存在 D1 里不会丢。

---

想一步一步跟着搭（每一步点哪个按钮、填什么值），看
[详细教程](index.md)。
