import { serve } from "https://deno.land/std@0.201.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const RUKAPAY_API_KEY = Deno.env.get("RUKAPAY_SANDBOX_API_KEY");
const RUKAPAY_BEARER_TOKEN = Deno.env.get("RUKAPAY_PARTNER_BEARER_TOKEN");

const corsHeaders = {
  "Access-Control-Allow-Origin": Deno.env.get("APP_ORIGIN") ?? "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    return json({ error: "Supabase function configuration is incomplete" }, 500);
  }
  if (!RUKAPAY_API_KEY) {
    return json({ error: "Sandbox is not configured: RUKAPAY_SANDBOX_API_KEY is missing" }, 503);
  }

  const authorization = req.headers.get("Authorization");
  const token = authorization?.replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "Sign-in required" }, 401);

  const authClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await authClient.auth.getUser(token);
  if (authError || !authData.user) return json({ error: "Invalid session" }, 401);

  let input: Record<string, unknown>;
  try {
    input = await req.json();
  } catch {
    return json({ error: "Request body must be valid JSON" }, 400);
  }

  const amount = Number(input.amount);
  const phoneNumber = String(input.phoneNumber ?? "").replace(/[\s+()-]/g, "");
  const mnoProvider = String(input.mnoProvider ?? "").toUpperCase();

  if (!Number.isSafeInteger(amount) || amount < 100) {
    return json({ error: "Amount must be a whole UGX amount of at least 100" }, 400);
  }
  if (!/^256\d{9}$/.test(phoneNumber)) {
    return json({ error: "Phone number must use Uganda format 256XXXXXXXXX" }, 400);
  }
  if (!["MTN", "AIRTEL"].includes(mnoProvider)) {
    return json({ error: "mnoProvider must be MTN or AIRTEL" }, 400);
  }

  const partnerReference = `GH-SBX-${crypto.randomUUID()}`;
  const callbackUrl = `${SUPABASE_URL}/functions/v1/rukapay-sandbox-webhook`;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "x-api-key": RUKAPAY_API_KEY,
  };
  if (RUKAPAY_BEARER_TOKEN) headers.Authorization = `Bearer ${RUKAPAY_BEARER_TOKEN}`;

  const providerResponse = await fetch(
    "https://dev-api.rukapay.net/api/v1/gateway/process-transfer-sandbox",
    {
      method: "POST",
      headers,
      body: JSON.stringify({
        transactionMode: "PARTNER_COLLECT_MNO",
        amount,
        currency: "UGX",
        phoneNumber,
        mnoProvider,
        narration: String(input.narration ?? "Gighub sandbox payment").slice(0, 120),
        partnerReference,
        callbackUrl,
        metadata: { application: "Gighub", environment: "sandbox", initiatedBy: authData.user.id },
      }),
    },
  );

  const raw = await providerResponse.text();
  let providerData: unknown;
  try {
    providerData = JSON.parse(raw);
  } catch {
    providerData = { message: raw.slice(0, 1000) };
  }

  if (!providerResponse.ok) {
    return json({
      error: "RukaPay sandbox rejected the collection request",
      providerStatus: providerResponse.status,
      providerResponse: providerData,
      sandbox: true,
      partnerReference,
    }, 502);
  }

  return json({
    success: true,
    sandbox: true,
    message: "Sandbox collection request submitted. This is not proof of a completed payment.",
    partnerReference,
    providerResponse: providerData,
  });
});
