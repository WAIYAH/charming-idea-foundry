#!/usr/bin/env node
// Plays Safaricom's STK Push callback against the local API, so a booking's viewing fee moves
// from pending to held (or failed) without a phone. Use it with MPESA_ENV=mock in .dev.vars.
//
//   node scripts/simulate-mpesa-callback.mjs <CheckoutRequestID> <amountKes> [paid|cancelled] [baseUrl]
//
// The CheckoutRequestID is in the escrow row of a pending booking:
//   pnpm wrangler d1 execute uoem-cribs-db --local \
//     --command "SELECT checkout_request_id, amount_kes FROM escrow_transactions WHERE status = 'pending'"
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

/** Reads a value from .dev.vars (KEY=VALUE lines). */
export function readDevVar(name) {
  const line = readFileSync(new URL("../.dev.vars", import.meta.url), "utf8")
    .split(/\r?\n/)
    .find((l) => l.startsWith(`${name}=`));
  if (!line) throw new Error(`${name} is not set in .dev.vars`);
  return line.slice(name.length + 1).trim();
}

/** The JSON body Daraja POSTs to CallBackURL (shape from the Daraja STK Push docs). */
export function stkCallbackBody({ checkoutRequestId, amountKes, paid, phone = 254708374149 }) {
  const stkCallback = {
    MerchantRequestID: `sim-${Date.now()}`,
    CheckoutRequestID: checkoutRequestId,
    ResultCode: paid ? 0 : 1032,
    ResultDesc: paid
      ? "The service request is processed successfully."
      : "Request cancelled by user",
  };
  if (paid) {
    stkCallback.CallbackMetadata = {
      Item: [
        { Name: "Amount", Value: amountKes },
        {
          Name: "MpesaReceiptNumber",
          Value: `SIM${Math.random().toString(36).slice(2, 9).toUpperCase()}`,
        },
        { Name: "TransactionDate", Value: 20261211103000 },
        { Name: "PhoneNumber", Value: phone },
      ],
    };
  }
  return { Body: { stkCallback } };
}

export async function sendCallback(baseUrl, body, token = readDevVar("MPESA_CALLBACK_SECRET")) {
  const response = await fetch(`${baseUrl}/api/mpesa/callback?token=${encodeURIComponent(token)}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return { status: response.status, json: await response.json() };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [checkoutRequestId, amount, outcome = "paid", baseUrl = "http://localhost:5173"] =
    process.argv.slice(2);
  if (!checkoutRequestId || !amount) {
    console.error(
      "Usage: node scripts/simulate-mpesa-callback.mjs <CheckoutRequestID> <amountKes> [paid|cancelled] [baseUrl]",
    );
    process.exit(1);
  }
  const body = stkCallbackBody({
    checkoutRequestId,
    amountKes: Number(amount),
    paid: outcome !== "cancelled",
  });
  const result = await sendCallback(baseUrl, body);
  console.log(result.status, JSON.stringify(result.json));
}
