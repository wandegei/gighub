// Read-only Eversend Developers v1 connectivity check.
// This function never creates a collection, payout, quote, or wallet transfer.
const corsHeaders = {
  "Access-Control-Allow-Origin": "null",
  "Access-Control-Allow-Headers": "content-type, x-diagnostic-key",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function constantTimeEqual(left: string, right: string): boolean {
  const a = new TextEncoder().encode(left);
  const b = new TextEncoder().encode(right);
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) mismatch |= a[i] ^ b[i];
  return mismatch === 0;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const diagnosticKey = Deno.env.get("EVERSEND_DIAGNOSTIC_KEY");
  const clientId = Deno.env.get("EVERSEND_CLIENT_ID");
  const clientSecret = Deno.env.get("EVERSEND_CLIENT_SECRET");

  if (!diagnosticKey || !clientId || !clientSecret) {
    return json({ error: "Read-only diagnostic is not configured." }, 503);
  }

  const suppliedKey = req.headers.get("x-diagnostic-key") ?? "";
  if (!constantTimeEqual(suppliedKey, diagnosticKey)) {
    return json({ error: "Unauthorized." }, 401);
  }

  try {
    const tokenResponse = await fetch("https://api.eversend.co/v1/auth/token", {
      method: "GET",
      headers: {
        clientId,
        clientSecret,
        Accept: "application/json",
      },
    });

    const tokenPayload = await tokenResponse.json().catch(() => ({}));
    const token = typeof tokenPayload?.token === "string" ? tokenPayload.token : "";

    if (!tokenResponse.ok || !token) {
      return json({
        ok: false,
        stage: "authentication",
        provider_status: tokenResponse.status,
        message: "Eversend did not issue an API token. Check the server-side credentials and account API access.",
      }, 502);
    }

    const walletsResponse = await fetch("https://api.eversend.co/v1/wallets", {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
    });

    if (!walletsResponse.ok) {
      return json({
        ok: false,
        stage: "wallet_read",
        provider_status: walletsResponse.status,
        message: "Authentication succeeded, but Eversend wallet retrieval failed.",
      }, 502);
    }

    const walletPayload = await walletsResponse.json().catch(() => null);
    const rows = Array.isArray(walletPayload)
      ? walletPayload
      : Array.isArray(walletPayload?.data)
        ? walletPayload.data
        : Array.isArray(walletPayload?.wallets)
          ? walletPayload.wallets
          : [];

    const currencies = [...new Set(
      rows
        .map((item: Record<string, unknown>) => {
          const value = item.currency ?? item.currencyCode ?? item.code;
          return typeof value === "string" ? value : null;
        })
        .filter((value: string | null): value is string => Boolean(value)),
    )];

    return json({
      ok: true,
      stage: "complete",
      authenticated: true,
      wallets_endpoint_status: walletsResponse.status,
      wallet_count: rows.length,
      currencies,
      money_moved: false,
      message: "Eversend Developers v1 authentication and read-only wallet access succeeded. No collection or payout was created.",
    });
  } catch {
    return json({
      ok: false,
      stage: "network",
      message: "Could not reach Eversend. No collection or payout was created.",
    }, 502);
  }
});
