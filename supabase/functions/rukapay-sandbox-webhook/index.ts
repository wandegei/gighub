import { serve } from "https://deno.land/std@0.201.0/http/server.ts";

const RUKAPAY_API_KEY = Deno.env.get("RUKAPAY_SANDBOX_API_KEY");
const RUKAPAY_BEARER_TOKEN = Deno.env.get("RUKAPAY_PARTNER_BEARER_TOKEN");

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!RUKAPAY_API_KEY) return json({ error: "Sandbox is not configured" }, 503);

  let event: Record<string, unknown>;
  try {
    event = await req.json();
  } catch {
    return json({ error: "Invalid callback JSON" }, 400);
  }

  const transaction = (event.transaction && typeof event.transaction === "object")
    ? event.transaction as Record<string, unknown>
    : {};
  const partnerReference = String(
    event.partnerReference ?? transaction.partnerReference ?? event.reference ?? "",
  ).trim();

  if (!/^GH-SBX-[0-9a-f-]{36}$/i.test(partnerReference)) {
    return json({ error: "Missing or invalid sandbox partnerReference" }, 400);
  }

  const headers: Record<string, string> = { "x-api-key": RUKAPAY_API_KEY };
  if (RUKAPAY_BEARER_TOKEN) headers.Authorization = `Bearer ${RUKAPAY_BEARER_TOKEN}`;

  const statusResponse = await fetch(
    `https://dev-api.rukapay.net/api/v1/gateway/transactions/${encodeURIComponent(partnerReference)}/status`,
    { headers },
  );
  const raw = await statusResponse.text();
  let statusData: Record<string, unknown>;
  try {
    statusData = JSON.parse(raw);
  } catch {
    statusData = { message: raw.slice(0, 1000) };
  }

  if (!statusResponse.ok) {
    return json({
      received: true,
      verified: false,
      sandbox: true,
      partnerReference,
      providerStatus: statusResponse.status,
    }, 502);
  }

  const verifiedTransaction = (
    statusData.transaction && typeof statusData.transaction === "object"
  ) ? statusData.transaction as Record<string, unknown> : {};
  const verifiedReference = String(
    verifiedTransaction.partnerReference ?? verifiedTransaction.reference ?? "",
  );
  if (verifiedReference !== partnerReference) {
    return json({ received: true, verified: false, sandbox: true }, 409);
  }

  // Deliberately return only a minimal status summary and make no database,
  // wallet, job, or escrow changes in this smoke-test endpoint.
  return json({
    received: true,
    verified: true,
    sandbox: true,
    partnerReference,
    transactionStatus: String(verifiedTransaction.status ?? "UNKNOWN"),
    message: "Provider status was re-queried. No application payment state was changed.",
  });
});
