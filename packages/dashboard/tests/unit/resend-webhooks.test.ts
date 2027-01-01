import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";

async function loadModule() {
  return import(
    new URL("../../src/lib/resend-webhooks.ts", import.meta.url).href
  );
}

test("Resend signature verification accepts current valid payloads and rejects replays", async () => {
  const { verifyResendWebhook } = await loadModule();
  const secretBytes = Buffer.from("test-signing-secret");
  const secret = `whsec_${secretBytes.toString("base64")}`;
  const id = "evt_123";
  const timestamp = "1800000000";
  const payload = '{"type":"email.bounced"}';
  const signature = createHmac("sha256", secretBytes)
    .update(`${id}.${timestamp}.${payload}`)
    .digest("base64");

  assert.equal(
    verifyResendWebhook({
      payload,
      id,
      timestamp,
      signature: `v1,${signature}`,
      secret,
      nowSeconds: 1800000000,
    }),
    true,
  );
  assert.equal(
    verifyResendWebhook({
      payload,
      id,
      timestamp,
      signature: `v1,${signature}`,
      secret,
      nowSeconds: 1800000601,
    }),
    false,
  );
});

test("Resend event parsing bounds recipients and hashes addresses consistently", async () => {
  const { hashEmailRecipient, parseResendDeliveryEvent } = await loadModule();
  const event = parseResendDeliveryEvent({
    type: "email.bounced",
    created_at: "2026-07-30T12:00:00.000Z",
    data: {
      email_id: "email_123",
      to: ["Owner@Example.com"],
      bounce: { type: "Permanent", subType: "Suppressed" },
    },
  });

  assert.equal(event?.type, "email.bounced");
  assert.equal(
    hashEmailRecipient(" Owner@Example.com "),
    hashEmailRecipient("owner@example.com"),
  );
  assert.equal(
    parseResendDeliveryEvent({
      type: "email.bounced",
      created_at: "bad",
      data: { to: [] },
    }),
    null,
  );
});

test("transient soft bounces do not permanently suppress while hard bounces and complaints do", async () => {
  const { isSuppressingResendEvent, shouldSuppressEmail } = await loadModule();

  assert.equal(
    isSuppressingResendEvent({
      type: "email.bounced",
      created_at: "2027-01-01T00:00:00.000Z",
      data: { bounce: { type: "Transient", subType: "MailboxFull" } },
    }),
    false,
  );
  assert.equal(
    isSuppressingResendEvent({
      type: "email.bounced",
      created_at: "2027-01-01T00:00:00.000Z",
      data: { bounce: { type: "Undetermined" } },
    }),
    false,
  );
  assert.equal(
    isSuppressingResendEvent({
      type: "email.bounced",
      created_at: "2027-01-01T00:00:00.000Z",
      data: { bounce: { type: "Permanent", subType: "General" } },
    }),
    true,
  );
  assert.equal(isSuppressingResendEvent("email.complained"), true);
  assert.equal(isSuppressingResendEvent("email.suppressed"), true);

  assert.equal(shouldSuppressEmail(null, "optional"), false);
  assert.equal(shouldSuppressEmail({ reason: "user_unsubscribed" }, "optional"), true);
  assert.equal(shouldSuppressEmail({ reason: "user_unsubscribed" }, "service"), false);
  assert.equal(shouldSuppressEmail({ reason: "email.bounced" }, "service"), true);
  assert.equal(shouldSuppressEmail({ reason: "email.complained" }, "service"), true);
});

test("Resend webhook route and sender apply bounce classification, service category, and timeout", async () => {
  const fs = await import("node:fs/promises");
  const webhookSrc = await fs.readFile(
    new URL("../../src/app/api/webhooks/resend/route.ts", import.meta.url),
    "utf8",
  );
  const notificationsSrc = await fs.readFile(
    new URL("../../src/lib/notifications.ts", import.meta.url),
    "utf8",
  );

  assert.match(webhookSrc, /isSuppressingResendEvent\(event\)/);
  assert.match(notificationsSrc, /AbortSignal\.timeout\(10_000\)/);
  assert.match(notificationsSrc, /shouldSuppressEmail\(suppression,\s*payload\.category \|\| 'optional'\)/);
  assert.ok((notificationsSrc.match(/category:\s*'service'/g) || []).length >= 4);
});
