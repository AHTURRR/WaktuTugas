import { emailGatewayFromEnv } from "../_shared/email.mjs";
import { gatewayFromEnv } from "../_shared/whatsapp.mjs";
import { createMorningBriefBackend, morningBriefHandler } from "./handler.mjs";

function safeWhatsAppGateway() {
  try {
    return gatewayFromEnv(Deno.env);
  } catch {
    return null;
  }
}

Deno.serve(
  morningBriefHandler(
    createMorningBriefBackend(Deno.env),
    (...args: [string, string, string]) => {
      const gw = safeWhatsAppGateway();
      return gw ? gw(...args) : Promise.resolve("retry");
    },
    emailGatewayFromEnv(Deno.env),
    Deno.env.get("WHATSAPP_CRON_SECRET"),
  ),
);
