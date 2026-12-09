import emailService from './email-service';
import { emailConst } from '../const/entity-const';
import fileUtils from '../utils/file-utils';

// Brevo transactional email API (no SDK, plain fetch).
// POST https://api.brevo.com/v3/smtp/email
// Free plan: 300 emails/day. Unlike Resend, Brevo accepts free
// public-suffix domains once the domain is verified in Brevo (SPF/DKIM
// records). The sending domain must be verified first, otherwise Brevo
// rejects the send with "sender not valid".
// Returns { data: { id } } to match the Resend/Cloudflare shape used by
// email-service.saveSentEmail (provider message id, stored in the
// resend_email_id column). Delivery webhooks are handled by webhooks()
// below (POST /webhooks/brevo); the message-id in each event is the same
// value stored at send time, so status updates match on resend_email_id.
const brevoService = {

	async sendEmail(brevoToken, params) {
		const body = {
			sender: { name: params.name, email: params.accountEmail },
			to: params.receiveEmail.map(address => ({ email: address })),
			subject: params.subject
		};

		if (params.ccEmail.length > 0) {
			body.cc = params.ccEmail.map(email => ({ email }));
		}

		if (params.bccEmail.length > 0) {
			body.bcc = params.bccEmail.map(email => ({ email }));
		}

		if (params.text) {
			body.textContent = params.text;
		}

		if (params.html) {
			body.htmlContent = params.html;
		}

		if (params.sendType === 'reply' && params.messageId) {
			body.headers = {
				'in-reply-to': params.messageId,
				'references': params.messageId
			};
		}

		const attachments = await this.toBrevoAttachments(params.attachments);
		if (attachments.length > 0) {
			body.attachment = attachments;
		}

		const response = await fetch('https://api.brevo.com/v3/smtp/email', {
			method: 'POST',
			headers: {
				'api-key': brevoToken,
				'Content-Type': 'application/json',
				'Accept': 'application/json'
			},
			body: JSON.stringify(body)
		});

		const result = await response.json().catch(() => ({}));

		if (!response.ok) {
			throw new Error(result.message || `Brevo error ${response.status}`);
		}

		return {
			data: {
				id: result.messageId
			}
		};
	},

	// Brevo delivery webhooks. Brevo sends one JSON event per POST, or a
	// batch (array) when batching is on. Payload fields: event (snake_case),
	// email, message-id (same value returned by sendEmail, stored in the
	// resend_email_id column), reason, ts_event. Events that do not change
	// delivery status (request/opened/click/unique_opened/unsubscribed)
	// are skipped. Unknown message-ids only log a warning and return
	// normally, so Brevo never sees a 500 for a stray event (same guard
	// as the Resend webhook).
	async webhooks(c, body) {
		const events = Array.isArray(body) ? body : [body];
		for (const event of events) {
			if (!event || typeof event !== 'object') {
				continue;
			}
			const params = {
				resendEmailId: event['message-id'],
				status: null,
				message: null
			};
			if (event.event === 'delivered') {
				params.status = emailConst.status.DELIVERED;
			} else if (event.event === 'hard_bounce' || event.event === 'soft_bounce') {
				params.status = emailConst.status.BOUNCED;
				params.message = event.reason || null;
			} else if (event.event === 'deferred') {
				params.status = emailConst.status.DELAYED;
				params.message = event.reason || null;
			} else if (event.event === 'blocked') {
				params.status = emailConst.status.FAILED;
				params.message = event.reason || null;
			} else if (event.event === 'spam') {
				params.status = emailConst.status.COMPLAINED;
			} else if (event.event === 'invalid' || event.event === 'error') {
				params.status = emailConst.status.FAILED;
				params.message = event.reason || null;
			} else {
				// request / opened / click / unique_opened / unsubscribed:
				// no delivery-status change
				continue;
			}
			if (!params.resendEmailId) {
				console.warn(`brevo webhook: event ${event.event} without message-id, skipped`);
				continue;
			}
			const emailRow = await emailService.updateEmailStatus(c, params);
			if (!emailRow) {
				console.warn(`brevo webhook: unknown message-id ${params.resendEmailId}, event ${event.event}`);
			}
		}
	},

	async toBrevoAttachments(attachments = []) {
		const result = [];

		for (const attachment of attachments) {
			const content = await this.toAttachmentBase64(attachment);
			if (!content) {
				continue;
			}

			result.push({
				name: attachment.filename || attachment.name || 'attachment',
				content
			});
		}

		return result;
	},

	async toAttachmentBase64(attachment) {
		let content = attachment.content;

		if (!content) {
			return null;
		}

		if (typeof content === 'string') {
			if (content.startsWith('data:')) {
				content = content.split(',')[1] || content;
			}
			return content.replace(/\s+/g, '');
		}

		const arrayBuffer = await this.toAttachmentArrayBuffer(attachment);
		if (!arrayBuffer) {
			return null;
		}

		const bytes = new Uint8Array(arrayBuffer);
		let binary = '';

		for (let i = 0; i < bytes.length; i += 0x8000) {
			binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
		}

		return btoa(binary);
	},

	async toAttachmentArrayBuffer(attachment) {
		let content = attachment.content;

		if (!content) {
			return null;
		}

		if (content instanceof ArrayBuffer) {
			return content;
		}

		if (content instanceof Uint8Array) {
			return content.buffer.slice(content.byteOffset, content.byteOffset + content.byteLength);
		}

		if (typeof content === 'string') {
			if (content.startsWith('data:')) {
				content = content.split(',')[1] || content;
			}
			return fileUtils.base64ToUint8Array(content.replace(/\s+/g, '')).buffer;
		}

		return content;
	}
};

export default brevoService;
