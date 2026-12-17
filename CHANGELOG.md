# 更新日志（CHANGELOG）

本仓库每一步新增或修复的功能记录，按时间倒序排列，最新的在最上面。

版本号为本文档约定的记录版本（v1.0、v1.1……），对应提交见各条所附的提交 SHA；仓库本身没有打 git tag。日期均为北京时间（CST）。

---

## v2.0 — 2026-12-17：一次接入五个邮箱域名

- `domain` 变量扩到 7 个域名；每个新域名在 Cloudflare 加 MX（`route1/2/3.mx.cloudflare.net`）+ SPF TXT，并用 catch-all 专用接口指向 `cloud-mail` Worker。Token 无 Email Routing 开启权限时，手动加 MX/SPF + PUT catch-all 同样生效，收信实测五域名全部到达。
- 发件：同一把 Brevo key 给每个新域名各录一条（设置接口合并写入并刷新 KV 缓存；直接改 D1 不刷新 KV 会报 `Email sending service is not configured`）。五域名外发均被 Brevo 接受。
- 注意：新域名尚未在 Brevo 面板做域名认证（DKIM），发件走 Brevo 默认签名，可能进垃圾箱；认证需在 Brevo 面板逐个添加域名并加 4 条 DNS 记录。
- 验证：五域名各建测试邮箱，入站邮件全部到达，出站均被接受，测试邮箱已清理；同域名网站路由不受邮箱记录影响。

## v1.9 — 2026-12-10：第二个域名发件接通

- 提交：`8f178b0a`（`docs: second domain sending (multi-domain Brevo note + CHANGELOG v1.9)`）
- 新域名在 Brevo 单独做域名认证（4 条 DNS 记录，见 [Brevo 发信](../sending/brevo.md)第 5 节），并在网页邮箱设置里录入该域名的 Brevo key（同一个 Brevo API key 可复用于多个域名）；发件按发件人域名查 key，未配 key 的域名发信报错 `Email sending service is not configured`。
- 验证：从新后缀发往 Gmail 的测试邮件状态翻为已送达，Gmail 侧收到，内容一致；Gmail 回信到新后缀邮箱也到达，双向均通。测试邮箱已删干净，数据库核对无残留。

## v1.8 — 2026-12-10：接入第二个邮箱域名

- 提交：`f58e3f1`（`docs: second domain setup (multi-domain vars note + CHANGELOG v1.8)`）
- `domain` 变量改为多域名数组，如 `["example.com", "mail.example.org"]`；设置接口返回的 `domainList` 会包含全部域名，批量创建的「邮箱后缀」下拉框随之出现多个选项，默认选中第一个。
- 新域名收件：该域名需在 Cloudflare 启用 Email Routing、配好 MX 记录（`route1/2/3.mx.cloudflare.net`），并建 catch-all 规则指向 `cloud-mail` Worker（catch-all 走专用接口 `PUT /zones/{zone_id}/email/routing/rules/catch_all`，不要用普通规则接口改它）。
- 验证：第二个域名收件实测通过（Gmail 发往新后缀邮箱，3 秒内到达，内容一致）；从新后缀发件暂不可用，见限制。
- 限制：发件按发件人域名查 Brevo key，新域名需在 Brevo 单独做域名认证并在网页邮箱设置里录入该域名的 key 后才能发件，见 [Brevo 发信](../sending/brevo.md)。

## v1.7 — 2026-12-10：批量创建域名后缀下拉框

- 提交：`ef464cd`（`feat: pick mailbox suffix in batch create dialog`）
- 批量创建区新增「邮箱后缀」下拉框，选项为已绑定的全部域名，默认选中第一个；只写用户名时按选中的后缀建邮箱，写完整地址时不受下拉框影响。
- 验证：部署后 API 回归验证 20/20 通过，浏览器实测通过（下拉框默认选中第一个域名，只写用户名建出选中后缀的邮箱、导出 CSV 正常，测试邮箱已删干净）。
- 限制：目前只绑定了一个域名，多域名下选第二个后缀的完整链路尚未实测。

## v1.6 — 2026-12-10：双 @ bug 修复 + 删除后立即刷新 + 删邮箱清孤儿链接

- 提交：`02da271`（`fix: batch create no longer produces double-@ addresses; delete refreshes list and mailbox count`）
- 修了批量创建只写用户名时拼出双 @ 地址（如 `test1@@example.com`）导致「非法邮箱」的 bug：域名先去前导 `@` 再拼接，`test1`、`test1@`、`@test1`、`test1@@域名` 都归一成同一个正确地址。
- 用户列表对话框删除邮箱后，列表立即消失该行，管理员的邮箱数量同步更新，不用关闭重开。
- 删邮箱时一并清掉该邮箱的验证码直达链接记录，不再留下孤儿链接行。
- 验证：部署后 API 验证 20/20 通过，浏览器实测通过，数据库核对无残留。

## v1.5 — 2026-12-10：弹窗打开显示已有链接 + 批量创建邮箱 + 一键导出 CSV

- 提交：`e39734c`（`feat: show existing code links on open; batch create mailboxes with CSV export`）
- 新增查询接口，验证码直达链接弹窗打开就直接显示已有链接和「复制」按钮，不用再点生成；已有链接仍可「重新生成」（先弹窗确认，旧链接立即失效）。
- 批量创建邮箱：一行一个邮箱名，只写用户名自动补第一个域名，已存在的邮箱跳过创建、只生成链接，单行失败不中断整批；结果列表可一键导出 CSV（邮箱、接码链接两列）。
- 验证：部署后 API 验证 21/21 通过，浏览器实测通过；批量只写用户名时发现的双 @ bug 见 v1.6。

## v1.4 — 2026-12-10：验证码直达链接自助生成按钮

- 提交：`4912ae0`（`feat: generate verification-code links from System Settings`）
- 系统设置新增「验证码直达链接」卡片，点齿轮打开弹窗，列出全部邮箱，每行可「生成链接」+「复制」；已有链接时按钮变「重新生成」，先弹窗确认。仅管理员可见，后端也只认管理员。
- 验证：部署后 API 验证 13/13 通过（生成、重新生成旧链接失效、非管理员 403、无 token 401），浏览器点击验证通过。

## v1.3 — 2026-12-10：搭建教程 + 6 张打码截图 + 5 步简洁版快速上手

- 提交：`b69738e`（`docs: add step-by-step setup tutorial (Brevo edition)`）、`74f9ded`（`docs: add tutorial screenshots (redacted)`）、`a4c3a5b`（`docs: embed tutorial screenshots in guides and README`）、`fd2ac10`（`docs: add concise 5-step quickstart guide`）
- `docs/` 增加 13 页 Brevo 版分步搭建教程（面板部署、命令部署、GitHub Action、更新、配置、Brevo 发信、回执 webhook、回收站、验证码直达链接、存储、常见问题、接口文档），并嵌入 6 张打码处理过的截图；另加一份 5 步简洁版快速上手 `docs/quickstart.md`。
- 验证：推后从 GitHub 回读，文档与图片均与本地一致。

## v1.2 — 2026-12-10：回收站 + 防重发

- 提交：`1fce39b`（`feat: recycle bin (logical delete + restore + permanent delete) and idempotent send`）
- 回收站：删邮件改为逻辑删除，可在回收站里恢复，或从回收站彻底删除；系统设置里重新打开「同步删除」会绕过回收站直接物理删除。
- 防重发：每次撰写生成唯一的幂等发送键，随发信发出；同一请求重发直接返回上次结果，不重复发信。
- 验证：部署后 API 验证 20/20 通过（幂等重发返回同一封邮件、回收站删/恢复/彻底删除全流程、真邮件完好），浏览器目视验证通过。

## v1.1 — 2026-12-09：退信详情页空白修复

- 提交：`064c29b`（`fix: toMessage falls back to raw text for plain-text Brevo bounce reasons`）
- 修了已发邮件里退信邮件点开详情页全白的 bug：原因是详情页默认退信原因是 JSON 格式，而 Brevo 回执存的是纯文本原因，解析失败导致整页渲染失败；改为解析失败时原样显示纯文本。
- 验证：浏览器实测，两封退信邮件的详情页恢复正常显示（含红色退信原因框）。

## v1.0 — 2026-12-09：建库，Brevo 版完整部署

- 提交：`2ac89b3`（`Initial commit (s4): cloud-mail with Brevo sending + delivery webhooks`）；同日稍后 `43d6ebe` 补齐二进制文件与 Cloudflare 部署工作流，仓库至此完整（329 个文本文件 + 14 个二进制文件）。
- 基于上游 Cloud Mail，增加 Brevo 发信（免费版每天 300 封）、Brevo 送达/退信回执 webhook（已发状态自动变为已送达或退信）、验证码直达链接（免登录查看某邮箱最新验证码），并做免费版适配（去掉需要付费版的 Durable Objects 和 R2，附件回退到 KV）。
- 验证：部署验证通过，收发信与回执端到端已验证，README 与关键文件从 GitHub 回读验证一致。
