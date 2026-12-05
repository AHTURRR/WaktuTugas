function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function buildReminderEmail({ title, course, deadline }) {
  const safeTitle = String(title ?? "").trim();
  const safeCourse = typeof course === "string" && course.trim() ? course.trim() : null;
  const subject = `Pengingat WaktuTugas: "${safeTitle}" jatuh tempo ${deadline} WIB`;
  const courseLine = safeCourse ? `Mata kuliah: ${safeCourse}\n` : "";
  const text =
    `Halo,\n\n` +
    `Pengingat dari WaktuTugas: tugas Anda mendekati tenggat waktu.\n\n` +
    `Tugas: ${safeTitle}\n` +
    courseLine +
    `Tenggat: ${deadline} WIB\n\n` +
    `Buka aplikasi WaktuTugas untuk meninjau jadwal belajar Anda.\n`;

  const courseHtml = safeCourse
    ? `<p style="margin:0 0 8px;color:#52525b;font-size:14px;"><strong>Mata kuliah:</strong> ${escapeHtml(safeCourse)}</p>`
    : "";

  const html = `<!doctype html>
<html lang="id">
<body style="margin:0;padding:24px;background:#f7f7f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#18181b;">
  <div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e4e4e7;border-radius:16px;padding:24px;">
    <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#16a34a;">WaktuTugas</p>
    <h1 style="margin:0 0 12px;font-size:20px;line-height:1.3;color:#18181b;">Pengingat Tenggat Tugas</h1>
    <p style="margin:0 0 16px;font-size:15px;line-height:1.5;color:#3f3f46;">
      Tugas berikut akan jatuh tempo dalam kurang dari 24 jam:
    </p>
    <div style="background:#f4f4f5;border-radius:12px;padding:16px;margin:0 0 16px;">
      <p style="margin:0 0 8px;font-size:16px;font-weight:700;color:#18181b;">${escapeHtml(safeTitle)}</p>
      ${courseHtml}
      <p style="margin:0;color:#52525b;font-size:14px;"><strong>Tenggat:</strong> ${escapeHtml(deadline)} WIB</p>
    </div>
    <p style="margin:0;font-size:13px;color:#71717a;">
      Anda menerima email ini karena pengingat email aktif di pengaturan akun WaktuTugas Anda.
    </p>
  </div>
</body>
</html>`;

  return { subject, text, html };
}

function classifyEmailStatus(status) {
  if (status >= 200 && status < 300) return "accepted";
  if (status === 429 || status >= 500) return "retry";
  return "failed";
}

export function brevoEmail({ apiKey, fromEmail, fromName = "WaktuTugas" }, fetcher = fetch) {
  if (!apiKey || !fromEmail) throw new Error("email_gateway_configuration");
  return async (toEmail, payload) => {
    try {
      const response = await fetcher("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "api-key": apiKey,
        },
        body: JSON.stringify({
          sender: { name: fromName, email: fromEmail },
          to: [{ email: toEmail }],
          subject: payload.subject,
          textContent: payload.text,
          htmlContent: payload.html,
        }),
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      });
      return classifyEmailStatus(response.status);
    } catch {
      return "retry";
    }
  };
}

export function resendEmail({ apiKey, fromEmail, fromName = "WaktuTugas" }, fetcher = fetch) {
  if (!apiKey || !fromEmail) throw new Error("email_gateway_configuration");
  return async (toEmail, payload, id) => {
    try {
      const response = await fetcher("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + apiKey,
          "Idempotency-Key": id,
        },
        body: JSON.stringify({
          from: `${fromName} <${fromEmail}>`,
          to: [toEmail],
          subject: payload.subject,
          text: payload.text,
          html: payload.html,
        }),
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      });
      return classifyEmailStatus(response.status);
    } catch {
      return "retry";
    }
  };
}

export function emailGatewayFromEnv(env, fetcher = fetch) {
  const fromEmail = env.get("EMAIL_FROM")?.trim();
  const fromName = env.get("EMAIL_FROM_NAME")?.trim() || "WaktuTugas";
  const brevoKey = env.get("BREVO_API_KEY")?.trim();
  if (brevoKey && fromEmail) {
    return brevoEmail({ apiKey: brevoKey, fromEmail, fromName }, fetcher);
  }
  const resendKey = env.get("RESEND_API_KEY")?.trim();
  if (resendKey && fromEmail) {
    return resendEmail({ apiKey: resendKey, fromEmail, fromName }, fetcher);
  }
  return null;
}
