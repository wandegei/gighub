import { createClient } from "npm:@supabase/supabase-js@2";

const allowedOrigin = Deno.env.get("APP_ALLOWED_ORIGIN");
const corsHeaders = {
  "Access-Control-Allow-Origin": allowedOrigin ?? "null",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const clientId = Deno.env.get("EVERSEND_CLIENT_ID");
  const clientSecret = Deno.env.get("EVERSEND_CLIENT_SECRET");
  const requestOrigin = req.headers.get("Origin");

  if (!supabaseUrl || !anonKey || !serviceRoleKey || !clientId || !clientSecret || !allowedOrigin) {
    return json({ error: "Payment service is not configured." }, 503);
  }

  if (requestOrigin && requestOrigin !== allowedOrigin) return json({ error: "Origin not allowed." }, 403);

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return json({ error: "Authentication required." }, 401);

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await userClient.auth.getUser();
  if (authError || !authData.user) return json({ error: "Invalid or expired session." }, 401);

  let body: { job_id?: string; phone?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON body." }, 400);
  }

  const jobId = body.job_id?.trim();
  const phone = body.phone?.trim();
  if (!jobId || !phone || !/^\+[1-9]\d{7,14}$/.test(phone)) {
    return json({ error: "A valid job_id and international phone number are required." }, 400);
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: job, error: jobError } = await admin
    .from("jobs")
    .select("id, client_id, title, agreed_amount, status")
    .eq("id", jobId)
    .maybeSingle();

  if (jobError) return json({ error: "Unable to verify this job." }, 500);
  if (!job) return json({ error: "Job not found." }, 404);
  if (job.client_id !== authData.user.id) return json({ error: "Only the job client can fund this job." }, 403);
  if (job.status !== "pending") return json({ error: "This job is not awaiting payment." }, 409);

  const amount = Number(job.agreed_amount);
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    return json({ error: "The agreed job amount must be a positive whole number of UGX." }, 400);
  }

  const transactionRef = `GH${crypto.randomUUID().replaceAll("-", "").toUpperCase()}`;
  const { error: insertError } = await admin.from("payments").insert({
    job_id: job.id,
    tx_ref: transactionRef,
    amount,
    status: "pending",
  });
  if (insertError) return json({ error: "Could not create the payment record. Please retry once." }, 500);

  try {
    const tokenResponse = await fetch("https://api.eversend.co/v1/auth/token", {
      method: "GET",
      headers: { clientId, clientSecret, Accept: "application/json" },
    });
    const tokenPayload = await tokenResponse.json();
    if (!tokenResponse.ok || !tokenPayload?.token) {
      await admin.from("payments").update({ status: "failed" }).eq("tx_ref", transactionRef);
      return json({ error: "Eversend authentication failed. No payment was initiated." }, 502);
    }

    const collectionResponse = await fetch("https://api.eversend.co/v1/collections/momo", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tokenPayload.token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        phone,
        amount,
        country: "UG",
        currency: "UGX",
        transactionRef,
        customer: { email: authData.user.email ?? "" },
      }),
    });

    const providerPayload = await collectionResponse.json().catch(() => ({}));
    if (!collectionResponse.ok) {
      await admin.from("payments").update({ status: "failed" }).eq("tx_ref", transactionRef);
      return json({ error: "Eversend did not accept the collection request.", provider_status: collectionResponse.status }, 502);
    }

    // Acceptance is not proof of payment. A verified Eversend webhook and BlindPay
    // reconciliation must confirm funds before Gighub marks a job as funded.
    return json({
      status: "pending",
      transaction_ref: transactionRef,
      amount,
      currency: "UGX",
      provider: "eversend",
      message: "Payment request submitted. Waiting for verified payment confirmation.",
      provider_response: providerPayload,
    }, 202);
  } catch {
    await admin.from("payments").update({ status: "failed" }).eq("tx_ref", transactionRef);
    return json({ error: "Could not reach Eversend. No successful payment has been confirmed." }, 502);
  }
});
