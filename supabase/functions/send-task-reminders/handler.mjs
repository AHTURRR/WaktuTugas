import { buildReminderEmail } from "../_shared/email.mjs";
import { authorizedCron, json } from "../_shared/whatsapp.mjs";

const deadlineFormat = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta", dateStyle: "long", timeStyle: "short",
});

function summarizeOutcomes(results) {
  const counts = {};
  for (const result of results) {
    const outcome = result.status === "fulfilled" ? result.value : "internal_error";
    counts[outcome] = (counts[outcome] ?? 0) + 1;
  }
  return counts;
}

async function runWhatsAppReminders(backend, send) {
  const claims = await backend.rpc("whatsapp_claim_reminders");
  const results = await Promise.allSettled(claims.map(async ({ id, lease }) => {
    const args = { p_id: id, p_lease: lease };
    const [item] = await backend.rpc("whatsapp_prepare_reminder", args);
    if (!item) return "skipped";
    const deadline = deadlineFormat.format(new Date(item.deadline_at));
    const outcome = await send(item.phone,
      'Pengingat WaktuTugas: "' + item.title + '" jatuh tempo ' + deadline + ' WIB.',
      "wt-deadline-" + id,
    );
    await backend.rpc("whatsapp_finish_reminder", { ...args, p_outcome: outcome });
    return outcome;
  }));
  return summarizeOutcomes(results);
}

async function runEmailReminders(backend, sendEmail) {
  const claims = await backend.rpc("email_claim_reminders");
  const results = await Promise.allSettled(claims.map(async ({ id, lease }) => {
    const args = { p_id: id, p_lease: lease };
    const [item] = await backend.rpc("email_prepare_reminder", args);
    if (!item) return "skipped";
    const deadline = deadlineFormat.format(new Date(item.deadline_at));
    const payload = buildReminderEmail({
      title: item.title,
      course: item.course,
      deadline,
    });
    const outcome = await sendEmail(item.email, payload, "wt-email-deadline-" + id);
    await backend.rpc("email_finish_reminder", { ...args, p_outcome: outcome });
    return outcome;
  }));
  return summarizeOutcomes(results);
}

export function remindersHandler(backend, send, secret, sendEmail = null) {
  return async (request) => {
    if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
    if (!await authorizedCron(request, secret)) return json({ error: "unauthorized" }, 401);
    try {
      if (!sendEmail) {
        if (!send) return json({}, 200);
        const counts = await runWhatsAppReminders(backend, send);
        return json(counts, counts.internal_error ? 503 : 200);
      }

      const [waSettled, emailSettled] = await Promise.allSettled([
        send ? runWhatsAppReminders(backend, send) : Promise.resolve({}),
        runEmailReminders(backend, sendEmail),
      ]);

      const waCounts = waSettled.status === "fulfilled" ? waSettled.value : { internal_error: 1 };
      const emailCounts = emailSettled.status === "fulfilled" ? emailSettled.value : { internal_error: 1 };
      const hasError = Boolean(waCounts.internal_error || emailCounts.internal_error);

      return json({ ...waCounts, email: emailCounts }, hasError ? 503 : 200);
    } catch {
      return json({ error: "temporarily_unavailable" }, 503);
    }
  };
}
