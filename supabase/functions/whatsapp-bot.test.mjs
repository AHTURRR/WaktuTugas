import assert from "node:assert/strict";
import { test } from "node:test";
import {
  botWebhookHandler,
  extractSenderPhone,
  parseAddTaskInput,
  parseBotCommand,
} from "./whatsapp-bot/handler.mjs";

const secret = "bot-webhook-test-secret-0000000000";

test("parseBotCommand matches explicit commands and ignores casual chat", () => {
  assert.deepEqual(parseBotCommand("/tugas"), { type: "week_tasks", arg: "" });
  assert.deepEqual(parseBotCommand("  Tugas Minggu Ini "), { type: "week_tasks", arg: "" });
  assert.deepEqual(parseBotCommand("/besok"), { type: "urgent_tasks", arg: "" });
  assert.deepEqual(parseBotCommand("/terlewat"), { type: "overdue_tasks", arg: "" });
  assert.deepEqual(parseBotCommand("/semua"), { type: "all_tasks", arg: "" });
  assert.deepEqual(parseBotCommand("/jadwal"), { type: "schedule_day", arg: "today" });
  assert.deepEqual(parseBotCommand("/jadwal besok"), { type: "schedule_day", arg: "tomorrow" });
  assert.deepEqual(parseBotCommand("/ringkasan"), { type: "summary", arg: "" });
  assert.deepEqual(parseBotCommand("/cari basis data"), { type: "search_tasks", arg: "basis data" });
  assert.deepEqual(parseBotCommand("/selesai 2"), { type: "complete_task", arg: "2" });
  assert.deepEqual(parseBotCommand("/tambah Makalah | 2026-12-10 23:59 | 60"), {
    type: "add_task",
    arg: "Makalah | 2026-12-10 23:59 | 60",
  });
  assert.equal(parseBotCommand("halo bro lagi ngerjain tugas ya?"), null);
  assert.equal(parseBotCommand("besok kuliah jam berapa"), null);
});

test("parseAddTaskInput validates and parses WIB task format", () => {
  const parsed = parseAddTaskInput("Makalah Etika | 2026-12-10 23:59 | 90 | Etika Profesi");
  assert.ok(parsed);
  assert.equal(parsed.title, "Makalah Etika");
  assert.equal(parsed.remaining_minutes, 90);
  assert.equal(parsed.course, "Etika Profesi");
  assert.equal(parsed.deadline_at, "2026-12-10T16:59:00.000Z");

  assert.equal(parseAddTaskInput("kurang argumen"), null);
  assert.equal(parseAddTaskInput("Judul | tanggal-salah | 60"), null);
  assert.equal(parseAddTaskInput("Judul | 2026-02-31 23:59 | 60"), null);
  assert.equal(parseAddTaskInput("Judul | 2026-12-10 | 0"), null);
});

test("extractSenderPhone normalizes Indonesian JIDs and ignores groups", () => {
  assert.equal(extractSenderPhone({ from: "6285731170341@c.us" }), "+6285731170341");
  assert.equal(extractSenderPhone({ from: "6285731170341@s.whatsapp.net" }), "+6285731170341");
  assert.equal(extractSenderPhone({ from: "120363000000@g.us" }), null);
  assert.equal(extractSenderPhone({ from: "status@broadcast" }), null);
});

test("botWebhookHandler handles search, summary, schedule, complete, add, and @lid resolution", async () => {
  const sent = [];
  const completedIds = [];
  const createdTasks = [];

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
          deadline_at: "2026-12-06T10:00:00.000Z",
          remaining_minutes: 90,
        },
        {
          id: "t2",
          title: "Presentasi Jaringan",
          course: "Jaringan Komputer",
          deadline_at: "2026-12-09T10:00:00.000Z",
          remaining_minutes: 60,
        },
      ];
    },
    async listPlannedSessionsBetween() {
      return [
        {
          id: "s1",
          task_id: "t1",
          starts_at: "2026-12-05T12:00:00.000Z",
          ends_at: "2026-12-05T13:00:00.000Z",
        },
      ];
    },
    async listCompletedSessionsSince() {
      return [
        {
          id: "c1",
          starts_at: "2026-12-04T12:00:00.000Z",
          ends_at: "2026-12-04T13:00:00.000Z",
          measured_focus_minutes: 55,
        },
      ];
    },
    async listActivitiesForDay() {
      return [
        {
          id: "a1",
          kind: "event",
          label: "[GCal] Rapat Himpunan",
          start_minute: 14 * 60,
          end_minute: 15 * 60,
        },
      ];
    },
    async markTaskCompleted(_userId, taskId) {
      completedIds.push(taskId);
    },
    async createTask(_userId, task) {
      createdTasks.push(task);
      return { id: "t-new", ...task };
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
    async (lid) => (lid === "45135861690548@lid" ? "+6285731170341" : null),
  );

  const sendMsg = (id, body, from = "45135861690548@lid") =>
    handler(
      new Request("https://test.invalid", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-waktutugas-bot-secret": secret,
        },
        body: JSON.stringify({
          event: "message.received",
          data: { id, from, fromMe: false, body },
        }),
      }),
    );

  // /cari
  assert.equal((await sendMsg("m1", "/cari jaringan")).status, 200);
  assert.match(sent.at(-1).text, /Presentasi Jaringan/);
  assert.doesNotMatch(sent.at(-1).text, /Makalah Basis Data/);

  // /jadwal includes both study session and [GCal] activity
  assert.equal((await sendMsg("m2", "/jadwal")).status, 200);
  assert.match(sent.at(-1).text, /Makalah Basis Data/);
  assert.match(sent.at(-1).text, /\[GCal\] Rapat Himpunan/);

  // /ringkasan
  assert.equal((await sendMsg("m3", "/ringkasan")).status, 200);
  assert.match(sent.at(-1).text, /2 tugas/);
  assert.match(sent.at(-1).text, /1 sesi selesai/);
  assert.match(sent.at(-1).text, /55 mnt/);

  // /selesai 1
  assert.equal((await sendMsg("m4", "/selesai 1")).status, 200);
  assert.deepEqual(completedIds, ["t1"]);
  assert.match(sent.at(-1).text, /Makalah Basis Data.*selesai/i);

  // /tambah
  assert.equal(
    (await sendMsg("m5", "/tambah Resume AI | 2026-12-12 20:00 | 45 | AI")).status,
    200,
  );
  assert.equal(createdTasks.length, 1);
  assert.equal(createdTasks[0].title, "Resume AI");
  assert.match(sent.at(-1).text, /Resume AI/);
});
