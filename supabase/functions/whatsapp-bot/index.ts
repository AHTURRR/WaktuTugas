import { gatewayFromEnv } from "../_shared/whatsapp.mjs";
import {
  botWebhookHandler,
  createBotBackend,
  createOpenWaLidResolver,
} from "./handler.mjs";

Deno.serve(
  botWebhookHandler(
    createBotBackend(Deno.env),
    (...args: [string, string, string]) => gatewayFromEnv(Deno.env)(...args),
    Deno.env.get("WHATSAPP_BOT_WEBHOOK_SECRET"),
    () => new Date(),
    createOpenWaLidResolver(Deno.env),
  ),
);
