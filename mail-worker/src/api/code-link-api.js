import app from '../hono/hono';
import result from '../model/result';
import codeLinkService from '../service/code-link-service';

// Admin-only: create (or regenerate) a shareable verification-code link
// for a mailbox. Body: { "email": "admin@example.com" }
app.post('/code-link', async (c) => {
	const link = await codeLinkService.createLink(c, await c.req.json());
	return c.json(result.ok(link));
});
