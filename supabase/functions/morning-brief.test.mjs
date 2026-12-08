import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildMorningBriefContent,
  morningBriefHandler,
} from "./send-morning-brief/handler.mjs";

const secret = "only-for-local-tests-000000000000000000";

test("buildMorningBriefContent formats sessions, urgent task, and escapes HTML handoff notes", () => {
  const brief = buildMorningBriefContent({
    now: new Date("2026-12-06T00:00:00.000Z"),
    todaySessions: [
      {
        id: "s1",
        task_id: "t1",
        starts_at: "2026-12-06T12:00:00.000Z",
        ends_at: "2026-12-06T13:00:00.000Z",
      },
    ],
    openTasks: [
      {
        id: "t1",
        title: "Makalah <Etika>",
        course: "Etika Profesi",
        deadline_at: "2026-12-07T16:59:00.000Z",
        remaining_minutes: 90,
      },
    ],
    latestHandoffNote: "Lanjut bab 3 & <kesimpulan>",
  });

  assert.match(brief.whatsappText, /Selamat pagi/);
  assert.match(brief.whatsappText, /Makalah <Etika>/);
  assert.match(brief.whatsappText, /Lanjut bab 3/);
  assert.match(brief.emailPayload.html, /Makalah &lt;Etika&gt;/);
  assert.match(brief.emailPayload.html, /&lt;kesimpulan&gt;/);
});

test("morningBriefHandler enforces cron secret, deduplicates per day, and skips empty users", async () => {
  const delivered = [];
  const sentEmail = [];
  const sentWa = [];

  const backend = {
    async listRecipients() {
      return [
        {
          user_id: "u1",
          email: "u1@example.test",
          email_enabled: true,
          phone: "+6285731170341",
          whatsapp_enabled: true,
        },
        {
          user_id: "u2",
          email: "u2@example.test",
          email_enabled: true,
          phone: null,
          whatsapp_enabled: false,
        },
      ];
    },
    async listSentToday() {
      return [{ user_id: "u1", channel: "whatsapp" }];
    },
    async recordDelivery(userId, briefDate, channel, status) {
      delivered.push({ userId, briefDate, channel, status });
    },
    async listOpenTasks(userId) {
      if (userId === "u2") return [];
      return [
        {
          id: "t1",
          title: "Tugas AI",
          course: "AI",
          deadline_at: "2026-12-07T10:00:00.000Z",
          remaining_minutes: 60,
        },
      ];
    },
    async listTodayPlannedSessions() {
      return [];
    },
    async getLatestHandoffNote() {
      return "Review referensi";
    },
  };

  const handler = morningBriefHandler(
    backend,
    async (phone, text) => {
      sentWa.push({ phone, text });
      return "accepted";
    },
    async (email, payload) => {
      sentEmail.push({ email, subject: payload.subject });
      return "accepted";
    },
    secret,
    () => new Date("2026-12-06T00:00:00.000Z"),
  );

  // Unauthorized
  const unauth = await handler(new Request("https://test.invalid", { method: "POST" }));
  assert.equal(unauth.status, 401);

  // Authorized
  const res = await handler(
    new Request("https://test.invalid", {
      method: "POST",
      headers: { "x-reminder-cron-secret": secret },
    }),
  );
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.emailSent, 1);
  assert.equal(body.whatsappSent, 0); // already sent today!
  assert.equal(body.skipped, 1); // u2 has 0 tasks & 0 sessions
  assert.equal(sentEmail.length, 1);
  assert.equal(sentWa.length, 0);
  assert.equal(delivered.length, 1);
  assert.equal(delivered[0].channel, "email");
});
