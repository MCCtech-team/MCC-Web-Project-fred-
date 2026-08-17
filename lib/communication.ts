import { saveRecord } from "./store";
import type { CommunicationLog } from "./types";

export function createCopyableWhatsAppMessage(template: string, values: Record<string, string>) {
  return Object.entries(values).reduce((message, [key, value]) => message.replaceAll(`{{${key}}}`, value || ""), template);
}

export async function sendEmailIfConfigured() {
  return {
    ok: false,
    channel: "email",
    message: "Email provider is not configured. Use manual copy for now."
  };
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
