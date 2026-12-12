import { verifyEversendSignature } from "./index.ts";

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return buffer;
}

async function sign(body: Uint8Array, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-512" },
    false,
    ["sign"],
  );
  const digest = new Uint8Array(await crypto.subtle.sign("HMAC", key, toArrayBuffer(body)));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

Deno.test("accepts a valid Eversend HMAC-SHA512 signature", async () => {
  const secret = "test-only-webhook-secret";
  const body = new TextEncoder().encode('{"type":"transaction.status","data":{"status":"successful"}}');
  const signature = await sign(body, secret);
  if (!(await verifyEversendSignature(body, signature, secret))) {
    throw new Error("Expected valid signature to pass.");
  }
});

Deno.test("rejects a signature generated with the wrong secret", async () => {
  const body = new TextEncoder().encode('{"type":"transaction.status"}');
  const signature = await sign(body, "correct-secret");
  if (await verifyEversendSignature(body, signature, "wrong-secret")) {
    throw new Error("Expected wrong secret to fail.");
  }
});

Deno.test("rejects a body changed after signing", async () => {
  const secret = "test-only-webhook-secret";
  const signedBody = new TextEncoder().encode('{"amount":1000}');
  const changedBody = new TextEncoder().encode('{"amount":1001}');
  const signature = await sign(signedBody, secret);
  if (await verifyEversendSignature(changedBody, signature, secret)) {
    throw new Error("Expected changed body to fail.");
  }
});

Deno.test("rejects malformed signatures", async () => {
  const body = new TextEncoder().encode("{}");
  if (await verifyEversendSignature(body, "not-a-signature", "secret")) {
    throw new Error("Expected malformed signature to fail.");
  }
});
