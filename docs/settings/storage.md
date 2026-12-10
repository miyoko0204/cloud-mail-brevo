# 对象存储

附件、正文图片这类文件存在对象存储里。本仓库免费版默认**不用 R2**，
附件回退到 KV。

## 默认：KV（免费版）

- 附件存在 KV 里，单个值最大 25 MB
- 附件下载地址是 `https://mail.example.com/attachments/<key>`，
  `key` 的格式是 `attachments/<哈希前 32 位>.<扩展名>`
  （哈希只取 sha256 的前 32 位，不是完整 64 位）
- 一般个人使用够用了；超过 25 MB 的单个附件发不出去

## 换 R2

如需存更大的附件，把 `mail-worker/wrangler.toml` 里注释掉的
`[[r2_buckets]]` 取消注释并填 bucket 名，然后重新部署：

```toml
[[r2_buckets]]
binding = "r2"
bucket_name = "cloud-mail"
```

> 注意：R2 需要在 Cloudflare 控制台绑付款方式，哪怕只用免费额度。

## 换 S3

设置里还有 S3 的配置项（bucket、endpoint、access key、secret key），
填好后附件会走 S3 存储。本仓库默认不配 S3。

## 附件收发验证过吗

验证过：带文本附件和图片附件的邮件，收发两个方向下载回来都和原文
逐字节一致。测试邮件已清理，不影响正常使用。
