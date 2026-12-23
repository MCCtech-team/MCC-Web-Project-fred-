/**
 * Mail settings, read from the environment and nowhere else.
 *
 * Every value has a working default except the API key, so turning mail on is
 * one variable, not five. Nothing here throws: a missing key is a quiet "not
 * configured", because the forms must keep saving whether or not mail works.
 */

const DEFAULT_FROM = "MOSAIC Christian Community <reminder@mosaiclive.org>";

/*
 * Not info@mosaiclive.org. The domain sends through Resend but has no MX
 * record, so it cannot receive at all: every reply bounced, and the form
 * confirmation told people to write to an address that silently swallowed
 * their message. This is the team inbox until mosaiclive.org gets a mailbox.
 */
const DEFAULT_REPLY_TO = "lovederick2000@gmail.com";

function env(name: string): string {
  return (process.env[name] || "").trim();
}

/** The provider key. Never logged, never returned to a caller. */
export function emailApiKey(): string {
  return env("RESEND_API_KEY");
}

/**
 * `MAIL_ENABLED=false` is the kill switch. It exists so mail can be stopped in
 * production without a code change if a loop ever starts sending.
 */
export function isEmailConfigured(): boolean {
  return Boolean(emailApiKey()) && env("MAIL_ENABLED").toLowerCase() !== "false";
}

export function mailFrom(): string {
  return env("MAIL_FROM") || DEFAULT_FROM;
}

export function replyTo(): string {
  return env("MAIL_REPLY_TO") || DEFAULT_REPLY_TO;
}

/** Where the church team's copy of each submission goes. */
export function teamInbox(): string {
  return env("TEAM_NOTIFICATION_EMAIL") || replyTo();
}

/**
 * While this is set, every message goes here instead of its real recipient.
 *
 * This is how mail is tested before the church approves go-live: the real
 * recipient address is written into the subject's note and the body banner, so
 * whoever receives the test can see exactly who the message was for. Unset it
 * and everything routes normally again.
 */
export function testRedirect(): string {
  return env("MAIL_TEST_REDIRECT");
}
