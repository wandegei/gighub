import { createClient } from "npm:@supabase/supabase-js@2.98.0";

const MAX_BODY_BYTES = 256 * 1024;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return buffer;
}

function fromHex(value: string): Uint8Array | null {
  if (!/^[0-9a-f]{128}$/i.test(value)) return null;
  const bytes = new Uint8Array(value.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = Number.parseInt(value.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < a.length; i++) difference |= a[i] ^ b[i];
  return difference === 0;
}

export async function verifyEversendSignature(
  rawBody: Uint8Array,
  signatureHeader: string,
  secret: string,
): Promise<boolean> {
  const received = fromHex(signatureHeader.trim());
  if (!received || !secret) return false;

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-512" },
    false,
    ["sign"],
  );
  const digest = new Uint8Array(await crypto.subtle.sign("HMAC", key, toArrayBuffer(rawBody)));
  return constantTimeEqual(digest, received);
}

async function fingerprint(rawBody: Uint8Array): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", toArrayBuffer(rawBody)));
  return toHex(digest);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function optionalString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, 200) : null;
}

function optionalAmount(value: unknown): number | null {
  if (typeof value !== "number" && typeof value !== "string") return null;
  const amount = Number(value);
  return Number.isFinite(amount) && amount >= 0 ? amount : null;
}

async function handleWebhook(req: Request): Promise<Response> {
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);

  const webhookSecret = Deno.env.get("EVERSEND_WEBHOOK_SECRET");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!webhookSecret || !supabaseUrl || !serviceRoleKey) {
    return json({ error: "Webhook receiver is not configured." }, 503);
  }

  const signature = req.headers.get("x-eversend-signature");
  if (!signature) return json({ error: "Missing signature." }, 401);

  const rawBody = new Uint8Array(await req.arrayBuffer());
  if (rawBody.byteLength === 0 || rawBody.byteLength > MAX_BODY_BYTES) {
    return json({ error: "Invalid webhook body size." }, 413);
  }

  const verified = await verifyEversendSignature(rawBody, signature, webhookSecret);
  if (!verified) return json({ error: "Invalid webhook signature." }, 401);

  let payload: unknown;
  try {
    payload = JSON.parse(new TextDecoder().decode(rawBody));
  } catch {
    return json({ error: "Signed webhook body is not valid JSON." }, 400);
  }
  if (!isRecord(payload)) return json({ error: "Invalid webhook payload." }, 400);

  const event = isRecord(payload.data) ? payload.data : payload;
  const eventType = optionalString(event.eventType) ?? optionalString(payload.type);
  const transactionId = optionalString(event.transactionId);
  const transactionRef = optionalString(event.transactionRef) ?? optionalString(event.reference);
  const eventStatus = optionalString(event.status);
  const amount = optionalAmount(event.amount);
  const currency = optionalString(event.currency);

  // Store only reconciliation fields. Do not persist raw webhook bodies, phone
  // numbers, emails, bank details, tokens, or other unnecessary personal data.
  const eventMetadata = {
    provider_event_type: eventType,
    provider_transaction_type: optionalString(event.type),
    created_at: optionalString(event.createdAt),
    updated_at: optionalString(event.updatedAt),
    destination_country: optionalString(event.destinationCountry),
  };

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const eventFingerprint = await fingerprint(rawBody);
  const { data, error } = await supabase
    .from("eversend_webhook_events")
    .upsert(
      {
        provider: "eversend",
        event_fingerprint: eventFingerprint,
        event_type: eventType,
        provider_transaction_id: transactionId,
        transaction_ref: transactionRef,
        event_status: eventStatus,
        amount,
        currency,
        event_metadata: eventMetadata,
        processing_status: "received",
        verified_at: new Date().toISOString(),
      },
      { onConflict: "provider,event_fingerprint", ignoreDuplicates: true },
    )
    .select("id")
    .maybeSingle();

  if (error) {
    // Return non-2xx so Eversend can retry; never acknowledge an unpersisted event.
    return json({ error: "Could not persist verified webhook." }, 500);
  }

  return json({
    received: true,
    duplicate: !data,
    reconciliation: "pending",
    message: "Signature verified and event durably recorded. No wallet or escrow balance was changed.",
  });
}

if (import.meta.main) {
  Deno.serve(handleWebhook);
}
