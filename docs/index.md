# Cloud Mail（Brevo 版）搭建教程

这套教程对应的是本仓库（Brevo 版 Cloud Mail），从零部署一套属于你自己的
域名邮箱：一个域名开多个邮箱，能收能发，跑在 Cloudflare Workers 的免费额度上。

> 全程免费额度即可跑起来，不用买服务器、不用绑信用卡。
> 唯一限制：免费版没有实时推送（新邮件刷新后可见），附件走 KV（单个值最大 25 MB）。
> 详见 [免费版限制](config/vars.md#免费版限制)。

## 快速开始

> 先看 [5 分钟简洁版安装指南](quickstart.md)，5 步讲清全流程；
> 再按下面顺序走详细步骤。

先按顺序走完部署，再接发信和回执：

1. **部署**：[界面部署](deployment/dashboard.md) 或
   [命令部署](deployment/command.md)（二选一）
2. **收信**：部署步骤里已包含 Cloudflare Email Routing 配置
3. **发信**：[Brevo 发信配置](sending/brevo.md)
4. **回执**：[Brevo 送达/退信回执 webhook](sending/webhook.md)

## 部署教程

- [界面部署](deployment/dashboard.md)——在 Cloudflare 面板里从 GitHub 导入部署
- [命令部署](deployment/command.md)——本地用 Wrangler 命令行部署
- [GitHub Action 自动部署](deployment/github-action.md)——推送即自动部署（目前默认禁用）
- [项目更新](deployment/update.md)——有新版本时如何更新、如何回滚

## 环境配置

- [更多变量](config/vars.md)——`wrangler.toml` 的变量和 Worker secrets 对照表

## 邮件发送

- [Brevo 发信配置](sending/brevo.md)——注册、建 key、域名验证、在网页邮箱里填 key
- [Brevo 送达/退信回执 webhook](sending/webhook.md)——已发邮件状态自动变成已送达 / 退信

## 功能说明

- [回收站与防重发](features/recycle-bin.md)——删邮件先进回收站；重复发送只发一次
- [验证码直达链接](features/code-link.md)——不登录也能看某个邮箱最新一封验证码

## 系统设置

- [对象存储](settings/storage.md)——附件存在哪、怎么换 R2 / S3

## 其他

- [常见问题](faq.md)
- [API 接口](api.md)

## 约定

- 本教程里的 `example.com`、`mail.example.com`、`admin@example.com` 都是占位符，
  实际部署时换成你自己的域名和邮箱。
- Brevo 发信、回执 webhook、DNS 记录等 6 张截图已配好（截图里的域名与密钥片段已打码）；其余需要截图的地方标了“（截图待补）”，文字步骤本身是完整的。
- 本仓库基于上游 [maillab/cloud-mail](https://github.com/maillab/cloud-mail)，
  教程只写本仓库（Brevo 版）实际跑通的做法。
