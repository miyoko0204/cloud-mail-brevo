import brevoService from '../service/brevo-service';
import app from '../hono/hono';
app.post('/webhooks/brevo', async (c) => {
	try {
		// Brevo does not sign webhooks, so the bearer token set when the
		// webhook is created in the Brevo dashboard is the only
		// authentication. Fail closed: with no secret configured, every
		// call is rejected. The secret is set as a Worker secret
		// BREVO_WEBHOOK_TOKEN (never in code); it is not set yet at
		// deploy time, so this endpoint returns 401 until the next step
		// (browser task) sets the secret and creates the webhook.
		const secret = c.env.BREVO_WEBHOOK_TOKEN;
		const auth = c.req.header('Authorization');
		if (!secret || auth !== `Bearer ${secret}`) {
			return c.text('unauthorized', 401);
		}
		await brevoService.webhooks(c, await c.req.json());
		return c.text('success', 200);
	} catch (e) {
		return c.text(e.message, 500);
	}
});
