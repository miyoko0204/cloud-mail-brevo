# 项目更新

仓库有新版本时，不用重新搭建：拉新代码、重新部署即可。

## 更新步骤（命令部署）

```bash
cd cloud-mail-brevo
git pull
cd mail-worker
wrangler deploy
```

如果启用了 [GitHub Action 自动部署](github-action.md)，直接把新代码
推送到 `main` 就会自动部署，不用本地跑 `wrangler deploy`。

## 更新时数据会不会丢

不会。邮件、用户、设置都存在 D1 数据库和 KV 里，部署只换 Worker 的
代码和配置，不动 D1 / KV 里的数据。数据库结构变化由初始化接口里的
迁移自动处理（只加列、加表，不删数据）。

以下东西更新时也不会丢，因为它们不在代码里：

- 管理员密码、Brevo key、webhook token 等密钥：存在 Worker secret
  和数据库设置里
- 域名验证、DNS 记录：存在 Cloudflare 和 Brevo 面板里

## 不要重复跑初始化

初始化（`GET /api/init/<jwt_secret>`）只在第一次部署后跑一次。
更新时不需要再跑。重复跑虽然不会丢数据，但没有必要。

## 回滚

如果新版本有问题，可以回滚到上一个版本：

```bash
wrangler rollback <版本ID>
```

版本只保留 30 天；也可以从更新前的源码重新 `wrangler deploy`。

> 回滚只恢复代码和配置，不回滚 D1 / KV 里的数据。
> 大改动之前建议先做快照：下载线上 Worker 脚本、导出 D1 全库
> （`wrangler d1 export`）、备份源码，并校验备份可读。
