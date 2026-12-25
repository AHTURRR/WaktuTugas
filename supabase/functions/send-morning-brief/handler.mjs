import { authorizedCron, json } from "../_shared/whatsapp.mjs";

const dateHeadingFormat = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});

const deadlineFormat = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

const timeFormat = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  hour: "2-digit",
  minute: "2-digit",
});

const dayKeyFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatDuration(minutes) {
  const m = Math.max(0, Math.round(Number(minutes) || 0));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h === 0) return `${rem} mnt`;
  if (rem === 0) return `${h} jam`;
  return `${h} jam ${rem} mnt`;
}

export function buildMorningBriefContent({
  now,
  todaySessions,
  openTasks,
  latestHandoffNote,
}) {
  const dateHeading = dateHeadingFormat.format(now);
  const titleById = new Map(openTasks.map((t) => [t.id, t.title]));
  const totalSessionMinutes = todaySessions.reduce((sum, s) => {
    const diff = Math.round(
      (new Date(s.ends_at).getTime() - new Date(s.starts_at).getTime()) / 60000,
    );
    return sum + Math.max(0, diff);
  }, 0);
  const urgentTask = openTasks[0] ?? null;

  const waLines = [
    `*Selamat pagi! Ringkasan WaktuTugas*`,
    `${dateHeading}`,
    "",
  ];

  if (todaySessions.length > 0) {
    waLines.push(
      `*Sesi fokus hari ini (${todaySessions.length} sesi · ${formatDuration(totalSessionMinutes)}):*`,
    );
    todaySessions.slice(0, 6).forEach((s, idx) => {
      const title = titleById.get(s.task_id) ?? "Sesi Belajar";
      waLines.push(
        `${idx + 1}. ${timeFormat.format(new Date(s.starts_at))}–${timeFormat.format(new Date(s.ends_at))} WIB · *${title}*`,
      );
    });
  } else {
    waLines.push("Belum ada sesi belajar terjadwal hari ini.");
  }

  if (urgentTask) {
    const coursePart =
      urgentTask.course && urgentTask.course.trim()
        ? ` (${urgentTask.course.trim()})`
        : "";
    waLines.push(
      "",
      `*Tugas paling mendesak:*`,
      `• *${urgentTask.title}*${coursePart} — tenggat ${deadlineFormat.format(new Date(urgentTask.deadline_at))} WIB (sisa ${formatDuration(urgentTask.remaining_minutes)})`,
    );
  }

  if (latestHandoffNote && latestHandoffNote.trim()) {
    waLines.push("", `*Catatan titik lanjut terakhir:*`, `"${latestHandoffNote.trim()}"`);
  }

  waLines.push("", "Semoga hari ini lancar dan tenang! Ketik */tugas* kapan saja untuk cek daftar tugas.");
  const whatsappText = waLines.join("\n");

  const subject = `Ringkasan Pagi WaktuTugas — ${dateHeading}`;

  const sessionsHtml = todaySessions.length
    ? `<ul style="margin:8px 0 0;padding-left:18px;color:#27272a;font-size:14px;line-height:1.6;">${todaySessions
        .slice(0, 8)
        .map((s) => {
          const title = titleById.get(s.task_id) ?? "Sesi Belajar";
          return `<li><strong>${escapeHtml(timeFormat.format(new Date(s.starts_at)))}–${escapeHtml(timeFormat.format(new Date(s.ends_at)))} WIB</strong> · ${escapeHtml(title)}</li>`;
        })
        .join("")}</ul>`
    : `<p style="margin:8px 0 0;color:#52525b;font-size:14px;">Belum ada sesi belajar terjadwal hari ini.</p>`;

  const urgentHtml = urgentTask
    ? `<div style="background:#fef9c3;border-radius:12px;padding:14px;margin:16px 0;">
        <p style="margin:0 0 4px;font-size:12px;font-weight:700;text-transform:uppercase;color:#854d0e;">Tugas Paling Mendesak</p>
        <p style="margin:0 0 4px;font-size:15px;font-weight:700;color:#18181b;">${escapeHtml(urgentTask.title)}${urgentTask.course ? ` (${escapeHtml(urgentTask.course)})` : ""}</p>
        <p style="margin:0;font-size:13px;color:#52525b;">Tenggat: ${escapeHtml(deadlineFormat.format(new Date(urgentTask.deadline_at)))} WIB · Sisa ${escapeHtml(formatDuration(urgentTask.remaining_minutes))}</p>
      </div>`
    : "";

  const handoffHtml =
    latestHandoffNote && latestHandoffNote.trim()
      ? `<div style="background:#f4f4f5;border-radius:12px;padding:14px;margin:16px 0;">
          <p style="margin:0 0 4px;font-size:12px;font-weight:700;text-transform:uppercase;color:#52525b;">Catatan Titik Lanjut Terakhir</p>
          <p style="margin:0;font-size:14px;color:#27272a;">&ldquo;${escapeHtml(latestHandoffNote.trim())}&rdquo;</p>
        </div>`
      : "";

  const html = `<!doctype html>
<html lang="id">
<body style="margin:0;padding:24px;background:#f7f7f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#18181b;">
  <div style="max-width:540px;margin:0 auto;background:#ffffff;border:1px solid #e4e4e7;border-radius:16px;padding:24px;">
    <p style="margin:0 0 6px;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#16a34a;">WaktuTugas · Morning Brief</p>
    <h1 style="margin:0 0 4px;font-size:20px;color:#18181b;">Selamat pagi!</h1>
    <p style="margin:0 0 16px;font-size:14px;color:#71717a;">${escapeHtml(dateHeading)}</p>
    <div style="background:#f4f4f5;border-radius:12px;padding:14px;">
      <p style="margin:0;font-size:14px;font-weight:700;color:#18181b;">Sesi Fokus Hari Ini (${todaySessions.length} sesi · ${escapeHtml(formatDuration(totalSessionMinutes))})</p>
      ${sessionsHtml}
    </div>
    ${urgentHtml}
    ${handoffHtml}
    <p style="margin:16px 0 0;font-size:13px;color:#71717a;">
      Anda menerima ringkasan pagi ini karena Morning Brief aktif di pengaturan akun WaktuTugas.
    </p>
  </div>
</body>
</html>`;

  return {
    whatsappText,
    emailPayload: {
      subject,
      text: whatsappText.replaceAll("*", ""),
      html,
    },
  };
}

export function createMorningBriefBackend(env, fetcher = fetch) {
  const url = env.get("SUPABASE_URL");
  const key = env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) throw new Error("database_configuration");

  async function rest(path, { method = "GET", body, prefer } = {}) {
    const headers = {
      apikey: key,
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
    };
    if (prefer) headers.Prefer = prefer;
    const response = await fetcher(url + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
      redirect: "error",
    });
    if (!response.ok) throw new Error("database_request");
    const text = await response.text();
    return text ? JSON.parse(text) : null;
  }

  return {
    async listRecipients() {
      return (await rest("/rest/v1/rpc/morning_brief_recipients", { method: "POST", body: {} })) ?? [];
    },
    async listSentToday(briefDate) {
      const params = new URLSearchParams({
        brief_date: "eq." + briefDate,
        select: "user_id,channel",
      });
      return (await rest("/rest/v1/morning_brief_deliveries?" + params)) ?? [];
    },
    async recordDelivery(userId, briefDate, channel, status) {
      await rest("/rest/v1/morning_brief_deliveries", {
        method: "POST",
        prefer: "resolution=ignore-duplicates",
        body: { user_id: userId, brief_date: briefDate, channel, status },
      });
    },
    async listOpenTasks(userId) {
      const params = new URLSearchParams({
        user_id: "eq." + userId,
        remaining_minutes: "gt.0",
        select: "id,title,course,deadline_at,remaining_minutes",
        order: "deadline_at.asc",
        limit: "20",
      });
      return (await rest("/rest/v1/tasks?" + params)) ?? [];
    },
    async listTodayPlannedSessions(userId, startIso, endIso) {
      const params = new URLSearchParams({
        user_id: "eq." + userId,
        status: "eq.planned",
        select: "id,task_id,starts_at,ends_at",
        order: "starts_at.asc",
        limit: "20",
      });
      params.append("starts_at", "gte." + startIso);
      params.append("starts_at", "lt." + endIso);
      return (await rest("/rest/v1/sessions?" + params)) ?? [];
    },
    async getLatestHandoffNote(userId) {
      const params = new URLSearchParams({
        user_id: "eq." + userId,
        status: "eq.completed",
        handoff_note: "not.is.null",
        select: "handoff_note",
        order: "closed_at.desc",
        limit: "1",
      });
      const rows = (await rest("/rest/v1/sessions?" + params)) ?? [];
      return rows[0]?.handoff_note ?? null;
    },
  };
}

export function morningBriefHandler(
  backend,
  sendWhatsApp,
  sendEmail,
  secret,
  nowFn = () => new Date(),
) {
  return async (request) => {
    if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
    if (!await authorizedCron(request, secret)) return json({ error: "unauthorized" }, 401);

    try {
      const now = nowFn();
      const briefDate = dayKeyFormat.format(now);
      const startIso = `${briefDate}T00:00:00+07:00`;
      const endIso = `${briefDate}T23:59:59+07:00`;

      const [recipients, sentRows] = await Promise.all([
        backend.listRecipients(),
        backend.listSentToday(briefDate),
      ]);
      const sentSet = new Set(sentRows.map((r) => `${r.user_id}|${r.channel}`));

      const stats = {
        briefDate,
        emailSent: 0,
        whatsappSent: 0,
        skipped: 0,
        failed: 0,
      };

      for (const user of recipients) {
        try {
          const needEmail =
            Boolean(user.email_enabled && user.email && sendEmail) &&
            !sentSet.has(`${user.user_id}|email`);
          const needWa =
            Boolean(user.whatsapp_enabled && user.phone && sendWhatsApp) &&
            !sentSet.has(`${user.user_id}|whatsapp`);

          if (!needEmail && !needWa) {
            stats.skipped += 1;
            continue;
          }

          const [openTasks, todaySessions, latestHandoffNote] = await Promise.all([
            backend.listOpenTasks(user.user_id),
            backend.listTodayPlannedSessions(user.user_id, startIso, endIso),
            backend.getLatestHandoffNote(user.user_id),
          ]);

          if (openTasks.length === 0 && todaySessions.length === 0) {
            stats.skipped += 1;
            continue;
          }

          const brief = buildMorningBriefContent({
            now,
            todaySessions,
            openTasks,
            latestHandoffNote,
          });

          if (needEmail) {
            const outcome = await sendEmail(
              user.email,
              brief.emailPayload,
              `wt-brief-email-${user.user_id}-${briefDate}`,
            );
            if (outcome === "accepted") {
              await backend.recordDelivery(user.user_id, briefDate, "email", "accepted");
              stats.emailSent += 1;
            } else {
              stats.failed += 1;
            }
          }

          if (needWa) {
            const outcome = await sendWhatsApp(
              user.phone,
              brief.whatsappText,
              `wt-brief-wa-${user.user_id}-${briefDate}`,
            );
            if (outcome === "accepted") {
              await backend.recordDelivery(user.user_id, briefDate, "whatsapp", "accepted");
              stats.whatsappSent += 1;
            } else {
              stats.failed += 1;
            }
          }
        } catch {
          stats.failed += 1;
        }
      }

      return json(stats, 200);
    } catch {
      return json({ error: "temporarily_unavailable" }, 503);
    }
  };
}
