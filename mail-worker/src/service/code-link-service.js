import BizError from '../error/biz-error';
import { t } from '../i18n/i18n';
import userContext from '../security/user-context';

// Shareable verification-code link (Phase 2).
// A mailbox owner (admin) creates a random per-mailbox token; anyone with the
// link https://<domain>/code/<mailbox>?token=<token> can see the LATEST
// verification code extracted for that mailbox, without logging in.
// Codes are NOT enumerable: without the correct token the route always
// answers 404, whether or not the mailbox exists. Tokens live in the
// code_link D1 table (one row per mailbox); regenerating replaces the old
// token, which revokes the old link.
const codeLinkService = {

	// Admin-only: create (or regenerate) the shareable link for a mailbox.
	async createLink(c, params) {
		const user = userContext.getUser(c);
		if (!user || user.email !== c.env.admin) {
			throw new BizError(t('unauthorized'), 403);
		}
		const email = (params?.email || '').trim().toLowerCase();
		if (!email || !email.includes('@')) {
			throw new BizError('invalid email', 400);
		}
		const account = await c.env.db.prepare(
			`SELECT account_id FROM account WHERE email = ?`
		).bind(email).first();
		if (!account) {
			throw new BizError('mailbox not found', 404);
		}
		const token = this.randomToken();
		await c.env.db.prepare(
			`INSERT INTO code_link (mailbox, token, create_time) VALUES (?, ?, datetime('now'))
			 ON CONFLICT(mailbox) DO UPDATE SET token = excluded.token, create_time = excluded.create_time`
		).bind(email, token).run();
		const origin = new URL(c.req.url).origin;
		return { email, link: `${origin}/code/${encodeURIComponent(email)}?token=${token}` };
	},

	// Admin-only: list existing links (mailbox + link) so the settings dialog
	// can show them without regenerating. Only mailboxes that still exist
	// as accounts are returned; tokens are never exposed for other users
	// because the whole endpoint is admin-only (see below).
	async listLinks(c) {
		const user = userContext.getUser(c);
		if (!user || user.email !== c.env.admin) {
			throw new BizError(t('unauthorized'), 403);
		}
		const origin = new URL(c.req.url).origin;
		const rows = await c.env.db.prepare(
			`SELECT cl.mailbox AS mailbox, cl.token AS token FROM code_link cl
			 JOIN account a ON a.email = cl.mailbox COLLATE NOCASE
			 WHERE a.is_del = 0 ORDER BY cl.mailbox`
		).all();
		return (rows.results || []).map(r => ({
			email: r.mailbox,
			link: `${origin}/code/${encodeURIComponent(r.mailbox)}?token=${r.token}`,
		}));
	},

	// Public (token-gated): render the latest verification code for a mailbox.
	async handlePublicPage(env, url) {
		const mailbox = decodeURIComponent(url.pathname.slice('/code/'.length)).trim().toLowerCase();
		const token = url.searchParams.get('token') || '';
		const row = await env.db.prepare(
			`SELECT token FROM code_link WHERE mailbox = ?`
		).bind(mailbox).first();
		if (!row || !this.safeEqual(row.token, token)) {
			return new Response('Not Found', { status: 404 });
		}
		const mail = await env.db.prepare(
			`SELECT e.code, e.subject, e.create_time FROM email e
			 JOIN account a ON a.account_id = e.account_id
			 WHERE a.email = ? AND e.code IS NOT NULL AND e.code != '' AND e.is_del = 0
			 ORDER BY e.email_id DESC LIMIT 1`
		).bind(mailbox).first();
		return new Response(this.renderPage(mailbox, mail), {
			headers: { 'Content-Type': 'text/html; charset=utf-8' },
		});
	},

	renderPage(mailbox, mail) {
		const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => (
			{ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
		const body = mail
			? `<p class="label">最新验证码</p>
			   <p class="code" id="code">${esc(mail.code)}</p>
			   <button onclick="copyCode()">复制验证码</button>
			   <p class="meta">邮箱 ${esc(mailbox)}</p>
			   <p class="meta">来自：${esc(mail.subject)}</p>
			   <p class="meta">收到时间：${esc(mail.create_time)}</p>
			   <script>
			     function copyCode() {
			       const t = document.getElementById('code').innerText;
			       if (navigator.clipboard) { navigator.clipboard.writeText(t); }
			       else {
			         const ta = document.createElement('textarea');
			         ta.value = t; document.body.appendChild(ta); ta.select();
			         document.execCommand('copy'); ta.remove();
			       }
			     }
			   </script>`
			: `<p class="label">暂无验证码</p>
			   <p class="meta">邮箱 ${esc(mailbox)} 还没有收到带验证码的邮件，请稍后再刷新。</p>`;
		return `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>验证码 - ${esc(mailbox)}</title>
<style>
body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"PingFang SC","Microsoft YaHei",sans-serif;background:#f5f7fa;color:#222;margin:0;padding:40px 16px;text-align:center}
.card{max-width:420px;margin:0 auto;background:#fff;border-radius:12px;padding:32px 24px;box-shadow:0 2px 12px rgba(0,0,0,.08)}
.label{color:#666;font-size:15px;margin:0 0 12px}
.code{font-size:44px;font-weight:700;letter-spacing:6px;margin:8px 0 20px;font-family:ui-monospace,Menlo,Consolas,monospace}
button{background:#2563eb;color:#fff;border:0;border-radius:8px;padding:10px 22px;font-size:15px;cursor:pointer}
.meta{color:#888;font-size:13px;margin:6px 0;word-break:break-all}
</style></head><body><div class="card">${body}
<p class="meta">此链接仅供本人使用，请勿转发给他人。</p></div></body></html>`;
	},

	randomToken() {
		const bytes = new Uint8Array(16);
		crypto.getRandomValues(bytes);
		return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
	},

	safeEqual(a, b) {
		if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
		let diff = 0;
		for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
		return diff === 0;
	},
};

export default codeLinkService;
