import { Resend } from 'resend';

let resendClient: Resend | null | undefined;

function getResend() {
	if (resendClient !== undefined) return resendClient;
	const apiKey = process.env.RESEND_API_KEY;
	resendClient = apiKey ? new Resend(apiKey) : null;
	return resendClient;
}

function getFrom() {
	// Resend only accepts senders on a domain verified in your Resend account.
	return process.env.EMAIL_FROM || 'Nagi <onboarding@resend.dev>';
}

// Without email, sign-up skips verification and password reset is unavailable.
export function isEmailEnabled() {
	return Boolean(process.env.RESEND_API_KEY);
}

export function escapeHtml(value: string) {
	return value.replace(
		/[&<>"']/g,
		(c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!
	);
}

export function actionEmail({
	heading,
	body,
	buttonText,
	url,
	footer
}: {
	heading: string;
	body: string;
	buttonText: string;
	url: string;
	footer: string;
}) {
	const href = escapeHtml(url);
	const html = `<!doctype html>
<html><body style="margin:0;padding:32px 16px;background:#f5f5f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#171717">
  <div style="max-width:420px;margin:0 auto;background:#fff;border-radius:12px;padding:32px">
    <p style="margin:0 0 24px;font-size:20px;font-weight:700">Nagi</p>
    <h1 style="margin:0 0 12px;font-size:18px">${escapeHtml(heading)}</h1>
    <p style="margin:0 0 24px;font-size:14px;line-height:1.5;color:#525252">${escapeHtml(body)}</p>
    <a href="${href}" style="display:inline-block;background:#171717;color:#fff;text-decoration:none;font-size:14px;font-weight:500;padding:10px 18px;border-radius:8px">${escapeHtml(buttonText)}</a>
    <p style="margin:24px 0 0;font-size:12px;line-height:1.5;color:#a3a3a3">${escapeHtml(footer)}</p>
  </div>
</body></html>`;
	const text = `${heading}\n\n${body}\n\n${buttonText}: ${url}\n\n${footer}`;
	return { html, text };
}

export async function sendEmail(
	to: string,
	subject: string,
	content: { html: string; text: string }
) {
	const resend = getResend();
	if (!resend) return;
	const { error } = await resend.emails.send({ from: getFrom(), to, subject, ...content });
	if (error) console.error(`[email] failed to send "${subject}" to ${to}:`, error);
}

/** Sends one email per recipient, so addresses aren't exposed to each other. */
export async function sendBulkEmail(
	to: string[],
	subject: string,
	content: { html: string; text: string }
) {
	const resend = getResend();
	if (!resend) return;
	const from = getFrom();
	// Resend's batch endpoint accepts at most 100 emails per call.
	for (let i = 0; i < to.length; i += 100) {
		const batch = to.slice(i, i + 100).map((addr) => ({ from, to: addr, subject, ...content }));
		const { error } = await resend.batch.send(batch);
		if (error) console.error(`[email] failed to send "${subject}" batch:`, error);
	}
}
