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
  let statusData: unknown;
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
      providerResponse: statusData,
    }, 502);
  }

  // Intentionally no database or wallet updates here. This smoke-test callback
  // proves the provider can be queried; settlement logic is a separate reviewed phase.
  return json({
    received: true,
    verified: true,
    sandbox: true,
    partnerReference,
    providerResponse: statusData,
    message: "Provider status was re-queried. No wallet, job, or escrow state was changed.",
  });
});
