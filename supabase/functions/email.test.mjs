import assert from "node:assert/strict";
import { test } from "node:test";
import { brevoEmail, buildReminderEmail, emailGatewayFromEnv, resendEmail } from "./_shared/email.mjs";
import { remindersHandler } from "./send-task-reminders/handler.mjs";

const secret = "only-for-local-tests-000000000000000000";

test("buildReminderEmail escapes HTML and includes course when present", () => {
  const mail = buildReminderEmail({
    title: "Laporan <Basis Data> & SQL",
    course: "Sistem Informasi",
    deadline: "6 Desember 2026 pukul 10.00",
  });
  assert.match(mail.subject, /Laporan <Basis Data> & SQL/);
  assert.match(mail.text, /Mata kuliah: Sistem Informasi/);
  assert.match(mail.html, /Laporan &lt;Basis Data&gt; &amp; SQL/);
  assert.match(mail.html, /Sistem Informasi/);
});

test("brevoEmail and resendEmail classify outcomes properly", async () => {
  const statuses = [201, 429, 503, 400];
  const sendBrevo = brevoEmail(
    { apiKey: "brevo-test", fromEmail: "no-reply@example.test", fromName: "WaktuTugas" },
    async (url, init) => {
      assert.equal(url, "https://api.brevo.com/v3/smtp/email");
      assert.equal(init.headers["api-key"], "brevo-test");
      const body = JSON.parse(init.body);
      assert.equal(body.sender.email, "no-reply@example.test");
      assert.equal(body.to[0].email, "mhs@example.test");
      return Response.json({}, { status: statuses.shift() });
    },
  );
  const payload = buildReminderEmail({ title: "Tugas 1", course: null, deadline: "Besok" });
  for (const expected of ["accepted", "retry", "retry", "failed"]) {
    assert.equal(await sendBrevo("mhs@example.test", payload, "id-1"), expected);
  }

  const sendResend = resendEmail(
    { apiKey: "re_test", fromEmail: "no-reply@example.test" },
    async (url, init) => {
      assert.equal(url, "https://api.resend.com/emails");
      assert.equal(init.headers.Authorization, "Bearer re_test");
      assert.equal(init.headers["Idempotency-Key"], "id-2");
      return Response.json({ id: "em_1" }, { status: 200 });
    },
  );
  assert.equal(await sendResend("mhs@example.test", payload, "id-2"), "accepted");

  assert.equal(emailGatewayFromEnv(new Map()), null);
  assert.equal(typeof emailGatewayFromEnv(new Map([
    ["BREVO_API_KEY", "k"],
    ["EMAIL_FROM", "a@b.test"],
  ])), "function");
});

test("remindersHandler runs email channel even when WhatsApp has no claims", async () => {
  const finished = [];
  const backend = {
    async rpc(name, body) {
      if (name === "whatsapp_claim_reminders") return [];
      if (name === "email_claim_reminders") return [{ id: "e1", lease: "l1" }];
      if (name === "email_prepare_reminder") {
        return [{
          email: "student@example.test",
          title: "Makalah Etika",
          course: "Etika Profesi",
          deadline_at: "2026-12-06T03:00:00.000Z",
        }];
      }
      if (name === "email_finish_reminder") {
        finished.push(body);
        return null;
      }
      throw new Error("unexpected rpc: " + name);
    },
  };
  const sentEmails = [];
  const worker = remindersHandler(
    backend,
    async () => "accepted",
    secret,
    async (to, payload, id) => {
      sentEmails.push({ to, subject: payload.subject, id });
      return "accepted";
    },
  );
  const res = await worker(new Request("https://test.invalid", {
    method: "POST",
    headers: { "x-reminder-cron-secret": secret },
  }));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { email: { accepted: 1 } });
  assert.equal(sentEmails.length, 1);
  assert.equal(sentEmails[0].to, "student@example.test");
  assert.equal(sentEmails[0].id, "wt-email-deadline-e1");
  assert.deepEqual(finished, [{ p_id: "e1", p_lease: "l1", p_outcome: "accepted" }]);
});
