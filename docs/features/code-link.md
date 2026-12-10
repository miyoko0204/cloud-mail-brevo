# 验证码直达链接

场景：你要在别的服务注册账号，验证码发到了 `xxx@example.com`，
但你不想登录网页邮箱，只想快速拿到验证码。

## 用法

1. 管理员调用（需登录）：

```http
POST /api/code-link
Content-Type: application/json

{"email": "xxx@example.com"}
```

返回直达链接。

2. 链接格式：

```
https://mail.example.com/code/<邮箱>?token=<token>
```

3. 打开链接直接显示该邮箱**最新一封**带验证码邮件的验证码、主题和时间，
   无验证码时显示暂无；不用登录。

## 安全性

- token 是每邮箱一个的 16 字节随机数，存在 D1 `code_link` 表（一邮箱一行）；
  重新生成会换 token，**旧链接立即作废**。
- token 错误、缺失或邮箱不存在时一律返回 404，不泄露邮箱是否存在。
- **链接本身就是钥匙**，只发给需要它的人，不要公开、不要发到群里。
