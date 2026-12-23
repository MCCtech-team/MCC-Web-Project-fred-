import { saveRecord } from "./store";
import { sendEmail } from "./email/send";
import type { CommunicationLog } from "./types";

export function createCopyableWhatsAppMessage(template: string, values: Record<string, string>) {
  return Object.entries(values).reduce((message, [key, value]) => message.replaceAll(`{{${key}}}`, value || ""), template);
}

/**
 * Kept as the name the rest of the app knows, now that a provider exists.
 * Returns the same small shape as before: callers never see the key, the
 * provider's raw error, or a thrown exception.
 */
export async function sendEmailIfConfigured(input: { to: string; subject: string; html: string; text: string }) {
  const result = await sendEmail(input);
  return result.ok
    ? { ok: true, channel: "email" as const, message: "Sent." }
    : { ok: false, channel: "email" as const, message: result.error };
}

export async function logCommunication(input: Omit<CommunicationLog, "id" | "createdAt">) {
  return saveRecord("communicationLogs", "create", undefined, {
    ...input,
    createdAt: new Date().toISOString()
  });
}

export async function notifyAdmin(message: string, targetType = "system", targetId = "") {
  return logCommunication({
    targetType,
    targetId,
    channel: "whatsapp_manual",
    message,
    status: "draft",
    sentBy: "",
    sentAt: ""
  });
}
