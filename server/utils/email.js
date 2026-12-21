// Sending email, through Resend (https://resend.com, free for 3,000 a month).
//
// RESEND_API_KEY turns it on. EMAIL_FROM is the sender, e.g.
// "Nostosa <hello@yourdomain.com>"; until a domain is verified in Resend, its
// test sender (onboarding@resend.dev) only delivers to the Resend account's own
// address. For local testing without a key, EMAIL_LOG_LINKS=true prints each
// email to the server console instead. Never set that on the live server.

const RESEND_URL = "https://api.resend.com/emails";

const emailReady = () => Boolean(process.env.RESEND_API_KEY) || process.env.EMAIL_LOG_LINKS === "true";

const sendEmail = async ({ to, subject, text, html }) => {
  if (!process.env.RESEND_API_KEY) {
    if (process.env.EMAIL_LOG_LINKS !== "true") throw new Error("Email is not set up");
    console.log(`\n[email, not sent: EMAIL_LOG_LINKS] to ${to}\nSubject: ${subject}\n\n${text}\n`);
    return;
  }
  const response = await fetch(RESEND_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM || "Nostosa <onboarding@resend.dev>",
      to: [to],
      subject,
      text,
      html,
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) {
    const detail = (await response.text().catch(() => "")).slice(0, 200);
    throw new Error(`Resend answered ${response.status}: ${detail}`);
  }
};

module.exports = { emailReady, sendEmail };
