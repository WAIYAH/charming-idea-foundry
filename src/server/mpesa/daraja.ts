import { z } from "zod";

import { darajaSecret, mpesaMode, type MpesaMode } from "../config";

// Safaricom Daraja: OAuth + Lipa Na M-Pesa Online (STK Push).
// Docs: https://developer.safaricom.co.ke — sandbox first; production needs Go-Live approval.

const BASE_URL: Record<Exclude<MpesaMode, "mock">, string> = {
  sandbox: "https://sandbox.safaricom.co.ke",
  production: "https://api.safaricom.co.ke",
};
const REQUEST_TIMEOUT_MS = 10_000;

export class MpesaError extends Error {
  override name = "MpesaError";
}

/** YYYYMMDDHHmmss in East Africa Time (UTC+3, no daylight saving), as Daraja expects. */
export function darajaTimestamp(date = new Date()): string {
  const eat = new Date(date.getTime() + 3 * 60 * 60 * 1000);
  return eat.toISOString().replace(/[-:T]/g, "").slice(0, 14);
}

export function darajaPassword(shortcode: string, passkey: string, timestamp: string): string {
  return btoa(`${shortcode}${passkey}${timestamp}`);
}

let cachedToken: { mode: MpesaMode; value: string; expiresAt: number } | undefined;

async function accessToken(env: Env, mode: Exclude<MpesaMode, "mock">): Promise<string> {
  if (cachedToken && cachedToken.mode === mode && cachedToken.expiresAt > Date.now() + 60_000) {
    return cachedToken.value;
  }
  const response = await fetch(
    `${BASE_URL[mode]}/oauth/v1/generate?grant_type=client_credentials`,
    {
      headers: {
        Authorization: `Basic ${btoa(`${darajaSecret(env, "MPESA_CONSUMER_KEY")}:${darajaSecret(env, "MPESA_CONSUMER_SECRET")}`)}`,
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    },
  );
  if (!response.ok) throw new MpesaError(`Daraja OAuth failed with HTTP ${response.status}`);
  const body = z
    .object({ access_token: z.string().min(1), expires_in: z.coerce.number().positive() })
    .safeParse(await response.json());
  if (!body.success) throw new MpesaError("Daraja OAuth returned an unexpected response");
  cachedToken = {
    mode,
    value: body.data.access_token,
    expiresAt: Date.now() + body.data.expires_in * 1000,
  };
  return body.data.access_token;
}

export type StkPushRequest = {
  phone: string;
  amountKes: number;
  /** Shown to the payer; Daraja allows at most 12 characters. */
  accountReference: string;
  callbackUrl: string;
};

export type StkPushResult = {
  checkoutRequestId: string;
  merchantRequestId: string;
  customerMessage: string;
};

const stkResponseSchema = z.object({
  MerchantRequestID: z.string().min(1),
  CheckoutRequestID: z.string().min(1),
  ResponseCode: z.string(),
  CustomerMessage: z.string().default(""),
});

export async function sendStkPush(env: Env, request: StkPushRequest): Promise<StkPushResult> {
  const mode = mpesaMode(env);
  if (mode === "mock") {
    // Local development and the client demo: nothing is sent. The tenant completes the payment
    // with the "Simulate payment" buttons (or scripts/simulate-mpesa-callback.mjs).
    const id = crypto.randomUUID().slice(0, 8);
    return {
      checkoutRequestId: `ws_CO_MOCK_${id}`,
      merchantRequestId: `mock-${id}`,
      customerMessage: "Payments are simulated on this site, so no prompt was sent to your phone.",
    };
  }

  const timestamp = darajaTimestamp();
  const response = await fetch(`${BASE_URL[mode]}/mpesa/stkpush/v1/processrequest`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${await accessToken(env, mode)}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      BusinessShortCode: env.MPESA_SHORTCODE,
      Password: darajaPassword(env.MPESA_SHORTCODE, darajaSecret(env, "MPESA_PASSKEY"), timestamp),
      Timestamp: timestamp,
      TransactionType: "CustomerPayBillOnline",
      Amount: request.amountKes,
      PartyA: request.phone,
      PartyB: env.MPESA_SHORTCODE,
      PhoneNumber: request.phone,
      CallBackURL: request.callbackUrl,
      AccountReference: request.accountReference.slice(0, 12),
      TransactionDesc: "Viewing fee",
    }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  const payload: unknown = await response.json().catch(() => null);
  const parsed = stkResponseSchema.safeParse(payload);
  if (!response.ok || !parsed.success || parsed.data.ResponseCode !== "0") {
    throw new MpesaError(
      `STK Push rejected (HTTP ${response.status}): ${JSON.stringify(payload)?.slice(0, 300)}`,
    );
  }
  return {
    checkoutRequestId: parsed.data.CheckoutRequestID,
    merchantRequestId: parsed.data.MerchantRequestID,
    customerMessage: parsed.data.CustomerMessage,
  };
}

const callbackSchema = z.object({
  Body: z.object({
    stkCallback: z.object({
      MerchantRequestID: z.string(),
      CheckoutRequestID: z.string().min(1),
      ResultCode: z.coerce.number().int(),
      ResultDesc: z.string(),
      CallbackMetadata: z
        .object({
          Item: z.array(
            z.object({ Name: z.string(), Value: z.union([z.string(), z.number()]).optional() }),
          ),
        })
        .optional(),
    }),
  }),
});

export type StkCallbackResult = {
  checkoutRequestId: string;
  merchantRequestId: string;
  /** 0 = paid. Anything else failed (e.g. 1032 cancelled by user, 1037 timed out). */
  resultCode: number;
  resultDesc: string;
  amountKes: number | null;
  receipt: string | null;
  phone: string | null;
};

/** Parses Safaricom's STK callback body, or returns null if it isn't one. */
export function parseStkCallback(body: unknown): StkCallbackResult | null {
  const parsed = callbackSchema.safeParse(body);
  if (!parsed.success) return null;
  const cb = parsed.data.Body.stkCallback;
  const item = (name: string) => cb.CallbackMetadata?.Item.find((i) => i.Name === name)?.Value;
  const amount = Number(item("Amount"));
  return {
    checkoutRequestId: cb.CheckoutRequestID,
    merchantRequestId: cb.MerchantRequestID,
    resultCode: cb.ResultCode,
    resultDesc: cb.ResultDesc,
    amountKes: Number.isFinite(amount) && item("Amount") !== undefined ? amount : null,
    receipt: item("MpesaReceiptNumber")?.toString() ?? null,
    phone: item("PhoneNumber")?.toString() ?? null,
  };
}

/**
 * The callback Safaricom would send once the tenant accepts (paid) or cancels the prompt on
 * their phone. Mock mode feeds it to the normal callback handler, so every ledger check applies.
 */
export function simulatedStkCallback(input: {
  checkoutRequestId: string;
  amountKes: number;
  phone: string;
  paid: boolean;
}) {
  const id = crypto.randomUUID().replace(/-/g, "").toUpperCase();
  const stkCallback = {
    MerchantRequestID: `sim-${id.slice(0, 8)}`,
    CheckoutRequestID: input.checkoutRequestId,
    ResultCode: input.paid ? 0 : 1032,
    ResultDesc: input.paid
      ? "The service request is processed successfully."
      : "Request cancelled by user",
    ...(input.paid && {
      CallbackMetadata: {
        Item: [
          { Name: "Amount", Value: input.amountKes },
          { Name: "MpesaReceiptNumber", Value: `SIM${id.slice(8, 15)}` },
          { Name: "TransactionDate", Value: Number(darajaTimestamp()) },
          { Name: "PhoneNumber", Value: Number(input.phone) },
        ],
      },
    }),
  };
  return { Body: { stkCallback } };
}
