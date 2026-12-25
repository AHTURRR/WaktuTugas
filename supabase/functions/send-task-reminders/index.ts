import { emailGatewayFromEnv } from "../_shared/email.mjs";
import { gatewayFromEnv, supabaseBackend } from "../_shared/whatsapp.mjs";
import { remindersHandler } from "./handler.mjs";

function safeWhatsAppGateway() {
  try {
    return gatewayFromEnv(Deno.env);
  } catch {
    return null;
  }
}

Deno.serve(remindersHandler(
  supabaseBackend(Deno.env),
  safeWhatsAppGateway(),
  Deno.env.get("WHATSAPP_CRON_SECRET"),
  emailGatewayFromEnv(Deno.env),
));
