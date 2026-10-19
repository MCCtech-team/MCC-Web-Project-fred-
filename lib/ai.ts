import { generateAiText, type AiUsage } from "./ai/aiRouter";
import { recordAiTokenUsage } from "./aiQuota";
import { redactSettings } from "./redact";
import type { Database } from "./types";

/**
 * Bounds on what reaches the model.
 *
 * The admin AI paths passed whole collections and admin-typed text straight
 * through, so a long transcript or a pasted document could both blow the
 * provider's context limit and send far more personal data than the task
 * needed. Inputs are capped and the church context is trimmed; the callers
 * that summarise people send aggregates rather than rows.
 */
const MAX_CONTEXT_CHARS = 20_000;
const MAX_INPUT_CHARS = 8_000;

function bounded(value: string, limit: number) {
  return value.length > limit ? `${value.slice(0, limit)}\n[truncated]` : value;
}

const unconfirmedAnswer = "I do not have confirmed information on that yet. Please contact the church team for confirmation.";
const privateDataAnswer = "I cannot share private member, prayer, follow-up, attendance, health, or admin-only information. Please contact church admin for approved help.";

type Cta = {
  label: string;
  href: string;
};

function churchContext(db: Database) {
  return JSON.stringify(
    {
      // Settings carry the kiosk QR token and other operational secrets. The
      // model needs the church's public identity, not the credentials.
      settings: redactSettings(db.settings),
      siteSections: db.siteSections.filter((section) => section.status === "published"),
      events: db.events.filter((event) => event.status === "published"),
      departments: db.departments.filter((dept) => dept.status === "published"),
      resources: db.resources.filter((resource) => resource.status === "published"),
      givingItems: db.givingItems.filter((item) => item.status === "published"),
      affirmations: db.affirmations.filter((item) => item.status === "published"),
      bibleReadings: db.bibleReadings.filter((reading) => reading.status === "published").slice(0, 7),
      approvedKnowledge: db.aiKnowledgeBase.filter((item) => item.active && item.status === "published")
    },
    null,
    2
  );
}

function normalize(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}

const categorySynonyms: Record<string, string[]> = {
  services: ["service", "worship", "sunday", "bible study", "gathering", "meeting time", "church time"],
  visiting: ["visit", "visitor", "first time", "location", "address", "come to church", "directions", "new here"],
  membership: ["join", "member", "membership", "profile", "belong"],
  prayer: ["prayer", "pray", "request prayer", "need prayer", "intercession"],
  giving: ["giving", "offering", "tithe", "partnership", "donate", "support"],
  departments: ["choir", "media", "welfare", "ministry", "department", "join a ministry", "serve"],
  resources: ["resource", "notes", "book", "material", "sermon", "pdf"],
  events: ["event", "calendar", "program", "upcoming", "saturday", "sunday"],
  bible_plan: ["bible", "bible plan", "reading", "affirmation", "devotion", "scripture"],
  contact: ["contact", "admin", "speak to someone", "call me", "message leadership"],
  general: ["church", "mosaic", "mcc", "help"]
};

const stopWords = new Set(["the", "a", "an", "and", "or", "to", "of", "for", "in", "on", "at", "is", "are", "be", "i", "we", "you", "me", "my", "our", "your", "with", "about", "want"]);

function words(value: string) {
  return normalize(value).split(" ").filter((word) => word.length > 2 && !stopWords.has(word));
}

function scoreTextBlob(blob: string, question: string) {
  const normalizedBlob = normalize(blob);
  const normalizedQuestion = normalize(question);
  const blobWords = new Set(words(blob));
  let score = 0;
  if (normalizedBlob.includes(normalizedQuestion) && normalizedQuestion.length > 8) score += 35;
  for (const word of words(question)) {
    if (blobWords.has(word)) score += 5;
  }
  return score;
}

function scoreKnowledgeItem(item: Database["aiKnowledgeBase"][number], question: string) {
  if (!item.active || item.status !== "published") return 0;

  const normalizedQuestion = normalize(question);
  const normalizedItemQuestion = normalize(item.question);
  const itemWords = new Set(words(`${item.question} ${item.answer}`));
  const questionWords = words(question);
  const keywords = item.keywords.split(",").flatMap((keyword) => words(keyword));
  const category = normalize(item.category || "general");
  const synonyms = categorySynonyms[category] || [];
  let score = 0;

  if (normalizedQuestion && normalizedQuestion === normalizedItemQuestion) score += 100;
  if (normalizedItemQuestion && normalizedQuestion.includes(normalizedItemQuestion)) score += 45;
  if (normalizedItemQuestion && normalizedItemQuestion.includes(normalizedQuestion)) score += 35;

  for (const keyword of keywords) {
    if (normalizedQuestion.includes(keyword)) score += 10;
  }

  for (const synonym of synonyms) {
    if (normalizedQuestion.includes(normalize(synonym))) score += 25;
  }

  if (category && normalizedQuestion.includes(category)) score += 25;

  for (const word of questionWords) {
    if (itemWords.has(word)) score += 5;
  }

  return score;
}

function knowledgeAnswer(db: Database, question: string) {
  const scored = db.aiKnowledgeBase
    .map((item) => ({ item, score: scoreKnowledgeItem(item, question) }))
    .sort((a, b) => b.score - a.score);
  return scored[0] && scored[0].score >= 25 ? scored[0].item : null;
}

function publicContextScore(db: Database, question: string) {
  const approvedPublicContext = [
    db.settings.churchName,
    db.settings.tagline,
    db.settings.serviceTimes,
    db.settings.location,
    db.settings.mission,
    db.settings.vision,
    ...db.siteSections.filter((item) => item.status === "published").flatMap((item) => [item.title, item.subtitle, item.body]),
    ...db.events.filter((item) => item.status === "published").flatMap((item) => [item.title, item.description, item.date, item.time, item.location, item.category]),
    ...db.departments.filter((item) => item.status === "published").flatMap((item) => [item.name, item.leader, item.purpose, item.meetingSchedule]),
    ...db.resources.filter((item) => item.status === "published").flatMap((item) => [item.title, item.description, item.type]),
    ...db.bibleReadings.filter((item) => item.status === "published").flatMap((item) => [item.title, item.readings, item.reflection, item.monthlyTheme])
  ].join("\n");

  let score = scoreTextBlob(approvedPublicContext, question);
  const normalizedQuestion = normalize(question);
  for (const synonyms of Object.values(categorySynonyms)) {
    for (const synonym of synonyms) {
      if (normalizedQuestion.includes(normalize(synonym))) score += 8;
    }
  }
  return score;
}

function requestsHumanAdmin(question: string) {
  return /\b(speak|talk|contact|connect|route|send|message|reach)\b.*\b(admin|administrator|pastor|leader|human|church)\b/i.test(question) ||
    /\b(admin|administrator|pastor|leader|human)\b.*\b(call|contact|follow up|respond|reply|help)\b/i.test(question) ||
    /\b(urgent|private|personal|talk to someone|i need help|call me|reach me)\b/i.test(question);
}

function requestsPrivateData(question: string) {
  return /\b(who are|list|show|give me|members?|member list|phone|email|address|attendance|health|prayer requests?|follow[-\s]?up notes?|admin notes?)\b/i.test(question) &&
    /\b(member|members|people|prayer|attendance|health|private|admin|phone|email|address)\b/i.test(question);
}

const churchLocationPattern = /\b(where|address|located|location|directions?|how (do|can) i get|find (the )?church|which (street|road)|map|nearest|get there)\b/i;

// Terms that make a question about *people*, not about the building.
const personDataPattern = /\b(member|members|people|visitor|visitors|first[-\s]?timer|attendance|health|prayer requests?|admin notes?|follow[-\s]?up)\b/i;

/**
 * True for "where is the church" and false for "give me members' addresses".
 *
 * The privacy guard blocks any question containing "address", which is correct
 * for member data but also caught the church's own address -- published content
 * that every visitor is meant to see. This distinguishes the two so the guard
 * can stay exactly as strict as it is for anything person-related.
 */
function asksChurchLocation(question: string) {
  return churchLocationPattern.test(question) && !personDataPattern.test(question);
}

function locationAnswer(db: Database): PublicAnswerResult | null {
  const { location, locationAddress, locationAddressZh, serviceTimes } = db.settings;
  const lines = [locationAddress, locationAddressZh].filter(Boolean);
  if (!lines.length && !location) return null;

  const where = lines.length ? lines.join(" / ") : location;
  const times = serviceTimes ? ` Service times are: ${serviceTimes}.` : "";

  return {
    answer: `We meet at ${where}.${times} You can copy the full address from the visit page, in English or Chinese.`,
    confidence: "high",
    source: "mosaic_workflow:location",
    routed: false,
    ctas: [
      { label: "Open visit page", href: "/visit" },
      { label: "View events", href: "/events" }
    ]
  };
}

function workflowAnswer(db: Database, question: string): PublicAnswerResult | null {
  // Checked before service times: "where is Sunday service" matches both, and
  // the asker wants the place. The location answer includes the times anyway.
  if (asksChurchLocation(question)) {
    const answer = locationAnswer(db);
    if (answer) return answer;
  }

  if (/\b(service|services|worship|church time|meeting time|sunday)\b/i.test(question) && db.settings.serviceTimes) {
    return {
      answer: `Our service times are: ${db.settings.serviceTimes}. Would you also like directions, visitor information, or details about upcoming programs?`,
      confidence: "high",
      source: "mosaic_workflow:service_times",
      routed: false,
      ctas: [
        { label: "Open first-timer form", href: "/first-timer" },
        { label: "View events", href: "/events" },
        { label: "Request prayer", href: "/visit" }
      ]
    };
  }

  if (/\b(new here|first time|first-timer|first timer|visitor|visit)\b/i.test(question)) {
    return {
      answer: "Welcome. We're glad you're here. I can help you plan a visit, submit a first-timer form, request prayer, or connect with a department. Would you like to fill the first-timer form?",
      confidence: "high",
      source: "mosaic_workflow:first_timer",
      routed: false,
      ctas: [
        { label: "Open first-timer form", href: "/first-timer" },
        { label: "Request prayer", href: "/visit" },
        { label: "View departments", href: "/departments" }
      ]
    };
  }

  if (/\b(join|membership|member profile|become a member|i want to join)\b/i.test(question)) {
    return {
      answer: "You can start by creating a member profile. After that, the church team can review it and follow up with the next steps. Would you like the membership form?",
      confidence: "high",
      source: "mosaic_workflow:membership",
      routed: false,
      ctas: [{ label: "Create member profile", href: "/membership/create" }]
    };
  }

  if (/\b(need prayer|prayer request|pray for me|request prayer)\b/i.test(question)) {
    return {
      answer: "I'm sorry you're going through that. You can submit a prayer request, and the church team can follow up with care. Would you like me to open the prayer request form?",
      confidence: "high",
      source: "mosaic_workflow:prayer",
      routed: false,
      ctas: [
        { label: "Request prayer", href: "/visit" },
        { label: "Speak to church admin", href: "/visit" }
      ]
    };
  }

  return null;
}

function fallbackResult(source = "safe_fallback"): PublicAnswerResult {
  return {
    answer: unconfirmedAnswer,
    confidence: "low",
    source,
    routed: true,
    ctas: [{ label: "Speak to church admin", href: "/visit" }]
  };
}

export type PublicAnswerResult = {
  answer: string;
  confidence: "low" | "medium" | "high";
  source: string;
  routed: boolean;
  ctas?: Cta[];
};

export async function publicChurchAnswer(db: Database, question: string) {
  if (requestsPrivateData(question) && !asksChurchLocation(question)) {
    return {
      answer: privateDataAnswer,
      confidence: "high",
      source: "privacy_guard",
      routed: false,
      ctas: [{ label: "Speak to church admin", href: "/visit" }]
    } satisfies PublicAnswerResult;
  }
  if (requestsHumanAdmin(question)) return fallbackResult("admin_route_request");

  const workflow = workflowAnswer(db, question);
  if (workflow) return workflow;

  const matchedKnowledge = knowledgeAnswer(db, question);
  if (!matchedKnowledge) return fallbackResult();

  return {
    answer: matchedKnowledge.answer,
    confidence: "high",
    source: `knowledge_base:${matchedKnowledge.category}`,
    routed: false,
    ctas: suggestedCtas(question)
  } satisfies PublicAnswerResult;
}

function suggestedCtas(question: string): Cta[] {
  const normalized = normalize(question);
  const ctas: Cta[] = [];
  if (/(service|time|visit|new|first)/.test(normalized)) ctas.push({ label: "Open first-timer form", href: "/first-timer" });
  if (/(join|member|profile)/.test(normalized)) ctas.push({ label: "Create member profile", href: "/membership/create" });
  if (/(pray|prayer|help)/.test(normalized)) ctas.push({ label: "Request prayer", href: "/visit" });
  if (/(department|serve|ministry)/.test(normalized)) ctas.push({ label: "View departments", href: "/departments" });
  if (/(event|program|calendar)/.test(normalized)) ctas.push({ label: "View events", href: "/events" });
  return ctas.slice(0, 3);
}

export async function adminDraft(db: Database, prompt: string, actorId?: string): Promise<{ text: string; usage?: AiUsage }> {
  const fallback = [
    "Draft prepared for admin review:",
    "",
    prompt.includes("birthday")
      ? "Happy birthday to our beloved member. We pray this new year brings grace, strength, wisdom, and deeper joy in Christ."
      : "Dear MCC family, please take note of this update and prepare to participate fully. More details will be confirmed by the admin team.",
    "",
    "Suggested channels: Telegram announcement, WhatsApp copy, and homepage announcement after approval."
  ].join("\n");

  const response = await generateAiText({
    system:
      "You are MCC's protected admin assistant. Draft church announcements, event descriptions, affirmations, Bible reminders, and Telegram/WhatsApp copy using only the supplied church context. Never claim something was published or sent. Always mark drafts as requiring admin approval.",
    prompt: `Current platform context:\n${bounded(churchContext(db), MAX_CONTEXT_CHARS)}\n\nAdmin request: ${bounded(prompt, MAX_INPUT_CHARS)}`,
    maxTokens: 800,
    temperature: 0.35
  });

  // Record what the provider says it billed. Recording is deliberately after
  // the call: the metered unit is only known once the provider responds.
  if (actorId && response.usage) recordAiTokenUsage(actorId, response.usage);
  return { text: response.ok ? response.text : fallback, usage: response.usage };
}

export async function adminAiText(db: Database, task: string, prompt: string, actorId?: string) {
  const response = await generateAiText({
    system:
      "You are MCC's protected leadership assistant. Use only the supplied church operations data. Do not expose private data outside this admin workflow. Mark every output as draft for admin review before use.",
    prompt: `Task: ${bounded(task, 500)}\n\nChurch operations data:\n${bounded(churchContext(db), MAX_CONTEXT_CHARS)}\n\nInput:\n${bounded(prompt, MAX_INPUT_CHARS)}`,
    maxTokens: 1000,
    temperature: 0.25
  });
  if (actorId && response.usage) recordAiTokenUsage(actorId, response.usage);
  return response;
}

export { unconfirmedAnswer };
