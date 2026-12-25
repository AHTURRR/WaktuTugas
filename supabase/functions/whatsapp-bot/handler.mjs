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

const weekdayFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Jakarta",
  weekday: "short",
});

const WEEKDAY_MAP = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

function formatDuration(minutes) {
  const m = Math.max(0, Math.round(Number(minutes) || 0));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h === 0) return `${rem} mnt`;
  if (rem === 0) return `${h} jam`;
  return `${h} jam ${rem} mnt`;
}

function formatMinuteOfDay(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, "0")}.${String(m).padStart(2, "0")}`;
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

export function extractSenderLid(msg) {
  const candidates = [msg?.from, msg?.chatId, msg?.remoteJid];
  for (const raw of candidates) {
    if (typeof raw === "string" && raw.trim().endsWith("@lid")) {
      return raw.trim();
    }
  }
  return null;
}

export function parseBotCommand(text) {
  if (typeof text !== "string") return null;
  const trimmed = text.trim();
  if (!trimmed || trimmed.length > 300) return null;

  const lower = trimmed.toLowerCase().replace(/\s+/g, " ");

  // Parameterized commands (require slash prefix to avoid casual chat collisions)
  if (lower === "/cari" || lower.startsWith("/cari ")) {
    return { type: "search_tasks", arg: trimmed.slice(5).trim() };
  }
  if (lower === "/selesai" || lower.startsWith("/selesai ")) {
    return { type: "complete_task", arg: trimmed.slice(8).trim() };
  }
  if (lower === "/tambah" || lower.startsWith("/tambah ")) {
    return { type: "add_task", arg: trimmed.slice(7).trim() };
  }

  if (lower.length > 48) return null;

  if (
    lower === "/tugas" ||
    lower === "tugas" ||
    lower === "/minggu" ||
    lower === "minggu ini" ||
    lower === "tugas minggu ini"
  ) {
    return { type: "week_tasks", arg: "" };
  }
  if (lower === "/besok" || lower === "besok" || lower === "tugas besok") {
    return { type: "urgent_tasks", arg: "" };
  }
  if (lower === "/terlewat" || lower === "terlewat" || lower === "/telat") {
    return { type: "overdue_tasks", arg: "" };
  }
  if (lower === "/semua" || lower === "semua" || lower === "semua tugas") {
    return { type: "all_tasks", arg: "" };
  }
  if (
    lower === "/jadwal" ||
    lower === "jadwal" ||
    lower === "hari ini" ||
    lower === "jadwal hari ini"
  ) {
    return { type: "schedule_day", arg: "today" };
  }
  if (lower === "/jadwal besok" || lower === "jadwal besok") {
    return { type: "schedule_day", arg: "tomorrow" };
  }
  if (
    lower === "/ringkasan" ||
    lower === "ringkasan" ||
    lower === "/statistik" ||
    lower === "/status"
  ) {
    return { type: "summary", arg: "" };
  }
  if (
    lower === "/menu" ||
    lower === "menu" ||
    lower === "/help" ||
    lower === "help" ||
    lower === "bantuan"
  ) {
    return { type: "menu", arg: "" };
  }
  return null;
}

export function parseAddTaskInput(arg) {
  if (typeof arg !== "string" || !arg.trim()) return null;
  const parts = arg.split("|").map((p) => p.trim());
  if (parts.length < 3) return null;
  const [title, deadlineRaw, minutesRaw, courseRaw] = parts;
  if (!title || title.length > 120) return null;

  const dtMatch = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2})[:.](\d{2}))?$/.exec(
    deadlineRaw,
  );
  if (!dtMatch) return null;
  const [, y, m, d, hRaw, minRaw] = dtMatch;
  const hh = String(hRaw !== undefined ? Number(hRaw) : 23).padStart(2, "0");
  const mm = String(minRaw !== undefined ? Number(minRaw) : 59).padStart(2, "0");
  if (Number(hh) > 23 || Number(mm) > 59) return null;
  const deadlineIso = `${y}-${m}-${d}T${hh}:${mm}:00+07:00`;
  const parsedDate = new Date(deadlineIso);
  if (Number.isNaN(parsedDate.getTime())) return null;
  // Tolak tanggal kalender yang tidak valid seperti 2026-02-31
  if (dayKeyFormat.format(parsedDate) !== `${y}-${m}-${d}`) return null;

  const minutes = Number(minutesRaw.replace(/[^\d]/g, ""));
  if (!Number.isInteger(minutes) || minutes < 5 || minutes > 6000) return null;

  const course =
    courseRaw && courseRaw.trim() ? courseRaw.trim().slice(0, 100) : null;
  return {
    title,
    deadline_at: parsedDate.toISOString(),
    remaining_minutes: minutes,
    course,
  };
}

function formatTasksReply(tasks, heading, emptyMessage, now, showCompleteHint = true) {
  if (!tasks.length) return emptyMessage;
  const todayKey = dayKeyFormat.format(now);
  const tomorrowKey = dayKeyFormat.format(new Date(now.getTime() + 86_400_000));
  const lines = [heading, ""];

  tasks.slice(0, 15).forEach((t, idx) => {
    const dl = new Date(t.deadline_at);
    const dlKey = dayKeyFormat.format(dl);
    const overdue = dl.getTime() < now.getTime();
    const coursePart = t.course && t.course.trim() ? ` (${t.course.trim()})` : "";
    const tag = overdue
      ? " [TERLEWAT]"
      : dlKey === todayKey
        ? " [HARI INI]"
        : dlKey === tomorrowKey
          ? " [BESOK]"
          : "";
    lines.push(
      `${idx + 1}. *${t.title}*${coursePart}${tag}\n   Tenggat: ${deadlineFormat.format(dl)} WIB · Sisa ${formatDuration(t.remaining_minutes)}`,
    );
  });
  if (tasks.length > 15) {
    lines.push("", `...dan ${tasks.length - 15} tugas lainnya di aplikasi WaktuTugas.`);
  }
  if (showCompleteHint) {
    lines.push("", "Tips: ketik */selesai 1* untuk menandai tugas #1 selesai, atau */menu* untuk perintah lain.");
  }
  return lines.join("\n");
}

function formatScheduleReply(label, sessions, activities, taskTitleById) {
  const lines = [`*Jadwal ${label} (WIB)*`, ""];
  if (!sessions.length && !activities.length) {
    return `Belum ada sesi belajar maupun kegiatan tercatat untuk ${label.toLowerCase()}.\n\nKetik */tugas* untuk cek tugas minggu ini atau */menu* untuk bantuan.`;
  }

  if (sessions.length) {
    lines.push("*Sesi Belajar:*");
    sessions.slice(0, 15).forEach((s, idx) => {
      const title = taskTitleById.get(s.task_id) ?? "Sesi Belajar";
      const startStr = timeFormat.format(new Date(s.starts_at));
      const endStr = timeFormat.format(new Date(s.ends_at));
      lines.push(`${idx + 1}. ${startStr}–${endStr} WIB · *${title}*`);
    });
  }

  if (activities.length) {
    if (sessions.length) lines.push("");
    lines.push("*Kegiatan & Acara:*");
    activities.slice(0, 15).forEach((a, idx) => {
      const name = (a.label || "Kegiatan").trim();
      lines.push(
        `${idx + 1}. ${formatMinuteOfDay(a.start_minute)}–${formatMinuteOfDay(a.end_minute)} WIB · ${name}`,
      );
    });
  }

  lines.push("", "Ketik */tugas* untuk melihat tenggat minggu ini atau */ringkasan* untuk statistik belajar.");
  return lines.join("\n");
}

function formatSummaryReply({ openTasks, completedSessions7d, now }) {
  const overdueCount = openTasks.filter(
    (t) => new Date(t.deadline_at).getTime() < now.getTime(),
  ).length;
  const weekAheadMs = now.getTime() + 7 * 86_400_000;
  const dueWeekCount = openTasks.filter(
    (t) => new Date(t.deadline_at).getTime() <= weekAheadMs,
  ).length;
  const totalRemainingMin = openTasks.reduce(
    (sum, t) => sum + (Number(t.remaining_minutes) || 0),
    0,
  );
  const completedMinutes7d = completedSessions7d.reduce((sum, s) => {
    const measured = Number(s.measured_focus_minutes);
    if (measured > 0) return sum + measured;
    const diff = Math.round(
      (new Date(s.ends_at).getTime() - new Date(s.starts_at).getTime()) / 60000,
    );
    return sum + Math.max(0, diff);
  }, 0);

  const lines = [
    "*Ringkasan WaktuTugas Anda*",
    "",
    `• Tugas belum selesai: *${openTasks.length} tugas* (sisa ${formatDuration(totalRemainingMin)})`,
    `• Tenggat 7 hari ke depan: *${dueWeekCount} tugas*${overdueCount > 0 ? ` (${overdueCount} terlewat)` : ""}`,
    `• Progres 7 hari terakhir: *${completedSessions7d.length} sesi selesai* (${formatDuration(completedMinutes7d)})`,
  ];

  if (openTasks.length > 0) {
    const next = openTasks[0];
    lines.push(
      "",
      `*Paling Mendesak:*`,
      `• *${next.title}* — ${deadlineFormat.format(new Date(next.deadline_at))} WIB (${formatDuration(next.remaining_minutes)})`,
    );
  }

  lines.push("", "Ketik */menu* untuk melihat semua perintah bot.");
  return lines.join("\n");
}

function menuReply() {
  return [
    "*Bot Asisten WaktuTugas*",
    "",
    "*Cek Tugas:*",
    "• */tugas* — Tugas belum selesai 7 hari ke depan",
    "• */besok* — Tugas mendesak (hari ini & besok)",
    "• */terlewat* — Tugas yang melewati tenggat",
    "• */semua* — Semua tugas belum selesai",
    "• */cari <kata>* — Cari tugas / mata kuliah",
    "",
    "*Jadwal & Statistik:*",
    "• */jadwal* — Sesi belajar & acara hari ini",
    "• */jadwal besok* — Sesi belajar & acara besok",
    "• */ringkasan* — Statistik progres & beban tugas",
    "",
    "*Aksi Cepat:*",
    "• */selesai <nomor>* — Tandai tugas selesai (mis. `/selesai 1`)",
    "• */tambah* — Tambah tugas baru langsung dari WA",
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

export function createOpenWaLidResolver(env, fetcher = fetch) {
  const url = env.get("OPENWA_URL");
  const session = env.get("OPENWA_SESSION_ID");
  const key = env.get("OPENWA_API_KEY");
  if (!url || !session || !key) return async () => null;
  let base;
  try {
    base = new URL(url);
  } catch {
    return async () => null;
  }
  if (base.protocol !== "https:") return async () => null;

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

export function createBotBackend(env, fetcher = fetch) {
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

  async function bumpRevision(userId) {
    try {
      const rows = await rest(
        `/rest/v1/planner_state?user_id=eq.${encodeURIComponent(userId)}&select=revision`,
      );
      const nextRev = (rows?.[0]?.revision ?? 0) + 1;
      await rest(`/rest/v1/planner_state?user_id=eq.${encodeURIComponent(userId)}`, {
        method: "PATCH",
        body: { revision: nextRev },
      });
    } catch {
      // Non-fatal
    }
  }

  return {
    async findVerifiedUserByPhone(phone) {
      const params = new URLSearchParams({
        phone: "eq." + phone,
        verified_at: "not.is.null",
        select: "user_id",
        limit: "1",
      });
      const rows = (await rest("/rest/v1/whatsapp_settings?" + params)) ?? [];
      return rows[0]?.user_id ?? null;
    },
    async listOpenTasks(userId, maxDeadlineIso = null) {
      const params = new URLSearchParams({
        user_id: "eq." + userId,
        remaining_minutes: "gt.0",
        select: "id,title,course,deadline_at,remaining_minutes",
        order: "deadline_at.asc",
        limit: "50",
      });
      if (maxDeadlineIso) {
        params.set("deadline_at", "lte." + maxDeadlineIso);
      }
      return (await rest("/rest/v1/tasks?" + params)) ?? [];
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
      return (await rest("/rest/v1/sessions?" + params)) ?? [];
    },
    async listCompletedSessionsSince(userId, sinceIso) {
      const params = new URLSearchParams({
        user_id: "eq." + userId,
        status: "eq.completed",
        select: "id,starts_at,ends_at,measured_focus_minutes",
        order: "ends_at.desc",
        limit: "100",
      });
      params.append("ends_at", "gte." + sinceIso);
      return (await rest("/rest/v1/sessions?" + params)) ?? [];
    },
    async listActivitiesForDay(userId, dateKey, weekday) {
      const params = new URLSearchParams({
        user_id: "eq." + userId,
        or: `(date.eq.${dateKey},weekday.eq.${weekday})`,
        select: "id,kind,label,start_minute,end_minute",
        order: "start_minute.asc",
        limit: "30",
      });
      return (await rest("/rest/v1/activities?" + params)) ?? [];
    },
    async markTaskCompleted(userId, taskId) {
      await rest(
        `/rest/v1/tasks?id=eq.${encodeURIComponent(taskId)}&user_id=eq.${encodeURIComponent(userId)}`,
        {
          method: "PATCH",
          body: { remaining_minutes: 0 },
        },
      );
      await bumpRevision(userId);
    },
    async createTask(userId, task) {
      const rows = await rest("/rest/v1/tasks", {
        method: "POST",
        prefer: "return=representation",
        body: {
          user_id: userId,
          title: task.title,
          course: task.course,
          deadline_at: task.deadline_at,
          remaining_minutes: task.remaining_minutes,
        },
      });
      await bumpRevision(userId);
      return rows?.[0] ?? null;
    },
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
    const parsedCmd = parseBotCommand(text);
    if (!parsedCmd) {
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
      if (parsedCmd.type === "menu") {
        const outcome = await send(phone, menuReply(), idempotencyKey);
        return json({ command: parsedCmd.type, outcome }, 200);
      }

      const userId = await backend.findVerifiedUserByPhone(phone);
      if (!userId) {
        const outcome = await send(
          phone,
          "Nomor WhatsApp ini belum terverifikasi di WaktuTugas.\n\nBuka aplikasi WaktuTugas → *Akun → Pengingat WhatsApp* untuk memverifikasi nomor Anda terlebih dahulu.",
          idempotencyKey,
        );
        return json({ command: parsedCmd.type, verified: false, outcome }, 200);
      }

      const now = nowFn();
      let replyText = "";

      if (parsedCmd.type === "week_tasks") {
        const weekAhead = new Date(now.getTime() + 7 * 86_400_000).toISOString();
        const tasks = await backend.listOpenTasks(userId, weekAhead);
        replyText = formatTasksReply(
          tasks,
          "*Tugas Belum Selesai Minggu Ini*",
          "Keren! Tidak ada tugas belum selesai yang jatuh tempo dalam 7 hari ke depan.\n\nKetik */semua* untuk cek seluruh tugas atau */menu* untuk bantuan.",
          now,
        );
      } else if (parsedCmd.type === "urgent_tasks") {
        const twoDaysAhead = new Date(now.getTime() + 48 * 3_600_000).toISOString();
        const tasks = await backend.listOpenTasks(userId, twoDaysAhead);
        replyText = formatTasksReply(
          tasks,
          "*Tugas Mendesak (Hari Ini & Besok)*",
          "Aman! Tidak ada tugas yang jatuh tempo hari ini atau besok.\n\nKetik */tugas* untuk melihat tugas 7 hari ke depan.",
          now,
        );
      } else if (parsedCmd.type === "overdue_tasks") {
        const tasks = await backend.listOpenTasks(userId, now.toISOString());
        replyText = formatTasksReply(
          tasks,
          "*Tugas Melewati Tenggat*",
          "Mantap! Tidak ada tugas yang melewati tenggat saat ini.",
          now,
        );
      } else if (parsedCmd.type === "all_tasks") {
        const tasks = await backend.listOpenTasks(userId, null);
        replyText = formatTasksReply(
          tasks,
          "*Semua Tugas Belum Selesai*",
          "Semua tugas Anda sudah selesai!\n\nKetik */menu* untuk melihat perintah lainnya.",
          now,
        );
      } else if (parsedCmd.type === "search_tasks") {
        const kw = parsedCmd.arg.trim().toLowerCase();
        if (!kw) {
          replyText = "Gunakan format: */cari <kata kunci>*\nContoh: `/cari basis data` atau `/cari makalah`";
        } else {
          const allTasks = await backend.listOpenTasks(userId, null);
          const matched = allTasks.filter(
            (t) =>
              (t.title ?? "").toLowerCase().includes(kw) ||
              (t.course ?? "").toLowerCase().includes(kw),
          );
          replyText = formatTasksReply(
            matched,
            `*Hasil Pencarian: "${parsedCmd.arg.trim()}"*`,
            `Tidak ditemukan tugas aktif dengan kata kunci *"${parsedCmd.arg.trim()}"*.`,
            now,
            false,
          );
        }
      } else if (parsedCmd.type === "schedule_day") {
        const targetDate =
          parsedCmd.arg === "tomorrow"
            ? new Date(now.getTime() + 86_400_000)
            : now;
        const targetKey = dayKeyFormat.format(targetDate);
        const targetWeekday = WEEKDAY_MAP[weekdayFormat.format(targetDate)] ?? 1;
        const startIso = `${targetKey}T00:00:00+07:00`;
        const endIso = `${targetKey}T23:59:59+07:00`;
        const [sessions, tasks, activities] = await Promise.all([
          backend.listPlannedSessionsBetween(userId, startIso, endIso),
          backend.listOpenTasks(userId, null),
          backend.listActivitiesForDay
            ? backend.listActivitiesForDay(userId, targetKey, targetWeekday)
            : Promise.resolve([]),
        ]);
        const titleById = new Map(tasks.map((t) => [t.id, t.title]));
        replyText = formatScheduleReply(
          parsedCmd.arg === "tomorrow" ? "Besok" : "Hari Ini",
          sessions,
          activities,
          titleById,
        );
      } else if (parsedCmd.type === "summary") {
        const sevenDaysAgo = new Date(now.getTime() - 7 * 86_400_000).toISOString();
        const [openTasks, completedSessions7d] = await Promise.all([
          backend.listOpenTasks(userId, null),
          backend.listCompletedSessionsSince
            ? backend.listCompletedSessionsSince(userId, sevenDaysAgo)
            : Promise.resolve([]),
        ]);
        replyText = formatSummaryReply({ openTasks, completedSessions7d, now });
      } else if (parsedCmd.type === "complete_task") {
        const num = Number(parsedCmd.arg);
        if (!Number.isInteger(num) || num < 1) {
          replyText =
            "Gunakan format: */selesai <nomor>*\nContoh: ketik */tugas* dulu, lalu balas `/selesai 1` untuk menandai tugas #1 selesai.";
        } else {
          const openTasks = await backend.listOpenTasks(userId, null);
          const target = openTasks[num - 1];
          if (!target) {
            replyText = `Tugas nomor #${num} tidak ditemukan (saat ini ada ${openTasks.length} tugas belum selesai). Ketik */tugas* untuk melihat nomor terbaru.`;
          } else {
            await backend.markTaskCompleted(userId, target.id);
            replyText = `Tugas *${target.title}* berhasil ditandai *selesai*!\n\nBuka aplikasi WaktuTugas untuk menyinkronkan jadwal terbaru, atau ketik */tugas* untuk cek sisa tugas.`;
          }
        }
      } else if (parsedCmd.type === "add_task") {
        const parsedTask = parseAddTaskInput(parsedCmd.arg);
        if (!parsedTask) {
          replyText = [
            "Format tambah tugas:",
            "`/tambah Judul | YYYY-MM-DD HH:MM | menit | Mata Kuliah`",
            "",
            "Contoh:",
            "`/tambah Makalah Etika | 2026-12-10 23:59 | 90 | Etika Profesi`",
          ].join("\n");
        } else {
          await backend.createTask(userId, parsedTask);
          const courseLine = parsedTask.course ? `\n• Mata kuliah: ${parsedTask.course}` : "";
          replyText = [
            "Tugas baru berhasil ditambahkan ke WaktuTugas!",
            "",
            `• Judul: *${parsedTask.title}*${courseLine}`,
            `• Tenggat: ${deadlineFormat.format(new Date(parsedTask.deadline_at))} WIB`,
            `• Estimasi: ${formatDuration(parsedTask.remaining_minutes)}`,
          ].join("\n");
        }
      }

      const outcome = await send(phone, replyText, idempotencyKey);
      return json({ command: parsedCmd.type, outcome }, 200);
    } catch {
      return json({ error: "temporarily_unavailable" }, 503);
    }
  };
}
