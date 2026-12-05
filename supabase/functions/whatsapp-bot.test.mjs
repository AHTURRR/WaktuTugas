import assert from "node:assert/strict";
import { test } from "node:test";
import {
  botWebhookHandler,
  extractSenderPhone,
  parseBotCommand,
} from "./whatsapp-bot/handler.mjs";

const secret = "bot-webhook-test-secret-0000000000";

test("parseBotCommand only matches explicit bot commands and ignores casual chat", () => {
  assert.equal(parseBotCommand("/tugas"), "week_tasks");
  assert.equal(parseBotCommand("  Tugas Minggu Ini "), "week_tasks");
  assert.equal(parseBotCommand("/semua"), "all_tasks");
  assert.equal(parseBotCommand("/jadwal"), "today_schedule");
  assert.equal(parseBotCommand("/menu"), "menu");
  assert.equal(parseBotCommand("halo bro lagi ngerjain tugas ya?"), null);
  assert.equal(parseBotCommand("besok kuliah jam berapa"), null);
});

test("extractSenderPhone normalizes Indonesian JIDs and ignores groups", () => {
  assert.equal(extractSenderPhone({ from: "6285731170341@c.us" }), "+6285731170341");
  assert.equal(extractSenderPhone({ from: "6285731170341@s.whatsapp.net" }), "+6285731170341");
  assert.equal(extractSenderPhone({ from: "120363000000@g.us" }), null);
  assert.equal(extractSenderPhone({ from: "status@broadcast" }), null);
});

test("botWebhookHandler rejects unauthorized requests and replies with weekly tasks for verified users", async () => {
  const sent = [];
  const backend = {
    async findVerifiedUserByPhone(phone) {
      return phone === "+6285731170341" ? "user-1" : null;
    },
    async listOpenTasks(userId) {
      assert.equal(userId, "user-1");
      return [
        {
          id: "t1",
          title: "Makalah Basis Data",
          course: "Basis Data",
          deadline_at: "2026-12-08T10:00:00.000Z",
          remaining_minutes: 90,
        },
      ];
    },
    async listPlannedSessionsBetween() {
      return [];
    },
  };

  const handler = botWebhookHandler(
    backend,
    async (phone, text, key) => {
      sent.push({ phone, text, key });
      return "accepted";
    },
    secret,
    () => new Date("2026-12-05T07:00:00.000Z"),
  );

  // Unauthorized
  const unauth = await handler(
    new Request("https://test.invalid", { method: "POST", body: "{}" }),
  );
  assert.equal(unauth.status, 401);

  // Casual message ignored
  const casual = await handler(
    new Request("https://test.invalid", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-waktutugas-bot-secret": secret,
      },
      body: JSON.stringify({
        event: "message.received",
        data: { id: "m1", from: "6285731170341@c.us", fromMe: false, body: "halo apa kabar" },
      }),
    }),
  );
  assert.equal(casual.status, 200);
  assert.equal(sent.length, 0);

  // Verified user asks /tugas
  const weekRes = await handler(
    new Request("https://test.invalid", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-waktutugas-bot-secret": secret,
      },
      body: JSON.stringify({
        event: "message.received",
        data: { id: "m2", from: "6285731170341@c.us", fromMe: false, body: "/tugas" },
      }),
    }),
  );
  assert.equal(weekRes.status, 200);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].phone, "+6285731170341");
  assert.match(sent[0].text, /Makalah Basis Data/);
  assert.match(sent[0].text, /1 jam 30 mnt/);
  assert.equal(sent[0].key, "wt-bot-m2");

  // Unverified user asks /tugas
  const unverifiedRes = await handler(
    new Request("https://test.invalid", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-waktutugas-bot-secret": secret,
      },
      body: JSON.stringify({
        event: "message.received",
        data: { id: "m3", from: "6281234567890@c.us", fromMe: false, body: "/tugas" },
      }),
    }),
  );
  assert.equal(unverifiedRes.status, 200);
  assert.equal(sent.length, 2);
  assert.match(sent[1].text, /belum terverifikasi/i);

  // @lid sender resolved via OpenWA contacts lookup
  const lidHandler = botWebhookHandler(
    backend,
    async (phone, text, key) => {
      sent.push({ phone, text, key });
      return "accepted";
    },
    secret,
    () => new Date("2026-12-05T07:00:00.000Z"),
    async (lid) => (lid === "45135861690548@lid" ? "+6285731170341" : null),
  );
  const lidRes = await lidHandler(
    new Request("https://test.invalid", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-waktutugas-bot-secret": secret,
      },
      body: JSON.stringify({
        event: "message.received",
        data: { id: "m4", from: "45135861690548@lid", fromMe: false, body: "/tugas" },
      }),
    }),
  );
  assert.equal(lidRes.status, 200);
  assert.equal(sent.length, 3);
  assert.equal(sent[2].phone, "+6285731170341");
  assert.match(sent[2].text, /Makalah Basis Data/);
});
