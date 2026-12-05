import { json, mac, normalizePhone } from "../_shared/whatsapp.mjs";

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

function formatDuration(minutes) {
  const m = Math.max(0, Math.round(Number(minutes) || 0));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h === 0) return `${rem} mnt`;
  if (rem === 0) return `${h} jam`;
  return `${h} jam ${rem} mnt`;
}

export function extractSenderPhone(msg) {
  const candidates = [
    msg?.senderPhone,
    msg?.phone,
    msg?.from,
    msg?.chatId,
    msg?.remoteJid,
  ];
  for (const raw of candidates) {
    if (typeof raw !== "string" || !raw.trim()) continue;
    const trimmed = raw.trim();
    if (
      trimmed.endsWith("@g.us") ||
      trimmed.endsWith("@broadcast") ||
      trimmed === "status@broadcast" ||
      trimmed.endsWith("@lid")
    ) {
      continue;
    }
    const bare = trimmed.split("@")[0].split(":")[0].replace(/[^\d+]/g, "");
    if (!bare) continue;
    const withPlus = bare.startsWith("628") ? "+" + bare : bare;
    const normalized = normalizePhone(withPlus);
    if (normalized) return normalized;
  }
  return null;
}

export function parseBotCommand(text) {
  if (typeof text !== "string") return null;
  const normalized = text.trim().toLowerCase().replace(/\s+/g, " ");
  if (!normalized || normalized.length > 48) return null;

  if (
    normalized === "/tugas" ||
    normalized === "tugas" ||
    normalized === "/minggu" ||
    normalized === "minggu ini" ||
    normalized === "tugas minggu ini"
  ) {
    return "week_tasks";
  }
  if (
    normalized === "/semua" ||
    normalized === "semua" ||
    normalized === "semua tugas"
  ) {
    return "all_tasks";
  }
  if (
    normalized === "/jadwal" ||
    normalized === "jadwal" ||
    normalized === "hari ini" ||
    normalized === "jadwal hari ini"
  ) {
    return "today_schedule";
  }
  if (
    normalized === "/menu" ||
    normalized === "menu" ||
    normalized === "/help" ||
    normalized === "help" ||
    normalized === "bantuan"
  ) {
    return "menu";
  }
  return null;
}

function formatTasksReply(tasks, heading, emptyMessage, now) {
  if (!tasks.length) return emptyMessage;
  const lines = [heading, ""];
  tasks.slice(0, 15).forEach((t, idx) => {
    const dl = new Date(t.deadline_at);
    const overdue = dl.getTime() < now.getTime();
    const coursePart = t.course && t.course.trim() ? ` (${t.course.trim()})` : "";
    const tag = overdue ? " [TERLEWAT]" : "";
    lines.push(
      `${idx + 1}. *${t.title}*${coursePart}${tag}\n   Tenggat: ${deadlineFormat.format(dl)} WIB · Sisa ${formatDuration(t.remaining_minutes)}`,
    );
  });
  if (tasks.length > 15) {
    lines.push("", `...dan ${tasks.length - 15} tugas lainnya di aplikasi WaktuTugas.`);
  }
  lines.push("", "Ketik */menu* untuk melihat perintah lainnya.");
  return lines.join("\n");
}

function formatScheduleReply(sessions, taskTitleById) {
  if (!sessions.length) {
    return "Belum ada sesi belajar terjadwal untuk hari ini.\n\nKetik */tugas* untuk cek tugas minggu ini atau */menu* untuk bantuan.";
  }
  const lines = ["*Jadwal Belajar Hari Ini (WIB)*", ""];
  sessions.slice(0, 15).forEach((s, idx) => {
    const title = taskTitleById.get(s.task_id) ?? "Sesi Belajar";
    const startStr = timeFormat.format(new Date(s.starts_at));
    const endStr = timeFormat.format(new Date(s.ends_at));
    lines.push(`${idx + 1}. ${startStr}–${endStr} WIB · *${title}*`);
  });
  lines.push("", "Semangat belajar! Ketik */tugas* untuk melihat tenggat minggu ini.");
  return lines.join("\n");
}

function menuReply() {
  return [
    "*Bot Asisten WaktuTugas*",
    "",
    "Gunakan perintah berikut untuk mengecek tugas & jadwal Anda:",
    "• */tugas* — Tugas belum selesai dalam 7 hari ke depan",
    "• */semua* — Semua tugas yang belum selesai",
    "• */jadwal* — Jadwal sesi belajar hari ini (WIB)",
    "• */menu* — Tampilkan menu bantuan ini",
  ].join("\n");
}

async function authorizedWebhook(request, secret) {
  if (!secret || secret.length < 16) return false;
  const received = request.headers.get("x-waktutugas-bot-secret") ?? "";
  const actual = await mac(secret, received);
  const expected = await mac(secret, secret);
  let diff = 0;
  for (let i = 0; i < expected.length; i++) {
    diff |= expected.charCodeAt(i) ^ actual.charCodeAt(i);
  }
  return diff === 0;
}

export function createBotBackend(env, fetcher = fetch) {
  const url = env.get("SUPABASE_URL");
  const key = env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) throw new Error("database_configuration");

  async function query(path) {
    const response = await fetcher(url + path, {
      method: "GET",
      headers: {
        apikey: key,
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(10000),
      redirect: "error",
    });
    if (!response.ok) throw new Error("database_request");
    const text = await response.text();
    return text ? JSON.parse(text) : [];
  }

  return {
    async findVerifiedUserByPhone(phone) {
      const params = new URLSearchParams({
        phone: "eq." + phone,
        verified_at: "not.is.null",
        select: "user_id",
        limit: "1",
      });
      const rows = await query("/rest/v1/whatsapp_settings?" + params);
      return rows[0]?.user_id ?? null;
    },
    async listOpenTasks(userId, maxDeadlineIso = null) {
      const params = new URLSearchParams({
        user_id: "eq." + userId,
        remaining_minutes: "gt.0",
        select: "id,title,course,deadline_at,remaining_minutes",
        order: "deadline_at.asc",
        limit: "30",
      });
      if (maxDeadlineIso) {
        params.set("deadline_at", "lte." + maxDeadlineIso);
      }
      return await query("/rest/v1/tasks?" + params);
    },
    async listPlannedSessionsBetween(userId, startIso, endIso) {
      const params = new URLSearchParams({
        user_id: "eq." + userId,
        status: "eq.planned",
        select: "id,task_id,starts_at,ends_at",
        order: "starts_at.asc",
        limit: "30",
      });
      params.append("starts_at", "gte." + startIso);
      params.append("starts_at", "lt." + endIso);
      return await query("/rest/v1/sessions?" + params);
    },
  };
}

export function extractSenderLid(msg) {
  const candidates = [msg?.from, msg?.chatId, msg?.remoteJid];
  for (const raw of candidates) {
    if (typeof raw === "string" && raw.trim().endsWith("@lid")) {
      return raw.trim();
    }
  }
  return null;
}

export function createOpenWaLidResolver(env, fetcher = fetch) {
  const url = env.get("OPENWA_URL");
  const session = env.get("OPENWA_SESSION_ID");
  const key = env.get("OPENWA_API_KEY");
  if (!url || !session || !key) return async () => null;
  const base = new URL(url);

  return async (lid) => {
    try {
      const endpoint = new URL(
        `/api/sessions/${encodeURIComponent(session)}/contacts/${encodeURIComponent(lid)}`,
        base,
      );
      const response = await fetcher(endpoint, {
        method: "GET",
        headers: { "X-API-Key": key },
        redirect: "error",
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) return null;
      const body = await response.json().catch(() => null);
      const rawNum =
        typeof body?.number === "string" && body.number.trim()
          ? body.number.trim()
          : typeof body?.id === "string"
            ? body.id.split("@")[0]
            : "";
      const digits = rawNum.replace(/[^\d+]/g, "");
      if (!digits) return null;
      const withPlus = digits.startsWith("628") ? "+" + digits : digits;
      return normalizePhone(withPlus);
    } catch {
      return null;
    }
  };
}

export function botWebhookHandler(
  backend,
  send,
  secret,
  nowFn = () => new Date(),
  resolveLidPhone = null,
) {
  return async (request) => {
    if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
    if (!await authorizedWebhook(request, secret)) return json({ error: "unauthorized" }, 401);

    let payload;
    try {
      payload = await request.json();
    } catch {
      return json({ error: "invalid_json" }, 400);
    }

    const event = typeof payload?.event === "string" ? payload.event : "message.received";
    if (event !== "message.received" && event !== "message") {
      return json({ ignored: "event" }, 200);
    }

    const msg = payload?.data ?? payload?.payload ?? payload;
    if (!msg || msg.fromMe === true || msg.isGroup === true) {
      return json({ ignored: "self_or_group" }, 200);
    }

    const text =
      typeof msg.body === "string"
        ? msg.body
        : typeof msg.text === "string"
          ? msg.text
          : "";
    const command = parseBotCommand(text);
    if (!command) {
      return json({ ignored: "not_a_command" }, 200);
    }

    let phone = extractSenderPhone(msg);
    if (!phone && resolveLidPhone) {
      const lid = extractSenderLid(msg);
      if (lid) {
        phone = await resolveLidPhone(lid);
      }
    }
    if (!phone) {
      return json({ ignored: "unrecognized_sender" }, 200);
    }

    const messageId =
      typeof msg.id === "string" && msg.id.trim()
        ? msg.id.trim()
        : crypto.randomUUID();
    const idempotencyKey = "wt-bot-" + messageId;

    try {
      if (command === "menu") {
        const outcome = await send(phone, menuReply(), idempotencyKey);
        return json({ command, outcome }, 200);
      }

      const userId = await backend.findVerifiedUserByPhone(phone);
      if (!userId) {
        const outcome = await send(
          phone,
          "Nomor WhatsApp ini belum terverifikasi di WaktuTugas.\n\nBuka aplikasi WaktuTugas → *Akun → Pengingat WhatsApp* untuk memverifikasi nomor Anda terlebih dahulu.",
          idempotencyKey,
        );
        return json({ command, verified: false, outcome }, 200);
      }

      const now = nowFn();
      let replyText = "";

      if (command === "week_tasks") {
        const weekAhead = new Date(now.getTime() + 7 * 86_400_000).toISOString();
        const tasks = await backend.listOpenTasks(userId, weekAhead);
        replyText = formatTasksReply(
          tasks,
          "*Tugas Belum Selesai Minggu Ini*",
          "Keren! Tidak ada tugas belum selesai yang jatuh tempo dalam 7 hari ke depan.\n\nKetik */semua* untuk cek seluruh tugas atau */menu* untuk bantuan.",
          now,
        );
      } else if (command === "all_tasks") {
        const tasks = await backend.listOpenTasks(userId, null);
        replyText = formatTasksReply(
          tasks,
          "*Semua Tugas Belum Selesai*",
          "Semua tugas Anda sudah selesai!\n\nKetik */menu* untuk melihat perintah lainnya.",
          now,
        );
      } else if (command === "today_schedule") {
        const todayKey = dayKeyFormat.format(now);
        const startIso = `${todayKey}T00:00:00+07:00`;
        const endIso = `${todayKey}T23:59:59+07:00`;
        const [sessions, tasks] = await Promise.all([
          backend.listPlannedSessionsBetween(userId, startIso, endIso),
          backend.listOpenTasks(userId, null),
        ]);
        const titleById = new Map(tasks.map((t) => [t.id, t.title]));
        replyText = formatScheduleReply(sessions, titleById);
      }

      const outcome = await send(phone, replyText, idempotencyKey);
      return json({ command, outcome }, 200);
    } catch {
      return json({ error: "temporarily_unavailable" }, 503);
    }
  };
}
