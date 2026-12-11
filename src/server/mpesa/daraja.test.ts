// @vitest-environment node
import { describe, expect, it } from "vitest";

import { darajaPassword, darajaTimestamp, parseStkCallback } from "./daraja";

describe("Daraja helpers", () => {
  it("formats the timestamp in East Africa Time (UTC+3)", () => {
    expect(darajaTimestamp(new Date("2026-12-11T21:30:05Z"))).toBe("20261212003005");
  });

  it("builds the STK password as base64(shortcode + passkey + timestamp)", () => {
    expect(darajaPassword("174379", "passkey", "20261211103000")).toBe(
      btoa("174379passkey20261211103000"),
    );
  });
});

describe("parseStkCallback", () => {
  const paid = {
    Body: {
      stkCallback: {
        MerchantRequestID: "29115-34620561-1",
        CheckoutRequestID: "ws_CO_191220191020363925",
        ResultCode: 0,
        ResultDesc: "The service request is processed successfully.",
        CallbackMetadata: {
          Item: [
            { Name: "Amount", Value: 200 },
            { Name: "MpesaReceiptNumber", Value: "NLJ7RT61SV" },
            { Name: "TransactionDate", Value: 20191219102115 },
            { Name: "PhoneNumber", Value: 254708374149 },
          ],
        },
      },
    },
  };

  it("reads a successful payment", () => {
    expect(parseStkCallback(paid)).toEqual({
      checkoutRequestId: "ws_CO_191220191020363925",
      merchantRequestId: "29115-34620561-1",
      resultCode: 0,
      resultDesc: "The service request is processed successfully.",
      amountKes: 200,
      receipt: "NLJ7RT61SV",
      phone: "254708374149",
    });
  });

  it("reads a cancelled payment without metadata", () => {
    const cancelled = {
      Body: {
        stkCallback: {
          MerchantRequestID: "m",
          CheckoutRequestID: "ws_CO_1",
          ResultCode: 1032,
          ResultDesc: "Request cancelled by user",
        },
      },
    };
    expect(parseStkCallback(cancelled)).toMatchObject({
      resultCode: 1032,
      amountKes: null,
      receipt: null,
    });
  });

  it("rejects bodies that aren't STK callbacks", () => {
    expect(parseStkCallback(null)).toBeNull();
    expect(parseStkCallback({ Body: {} })).toBeNull();
    expect(parseStkCallback({ Body: { stkCallback: { CheckoutRequestID: "" } } })).toBeNull();
  });
});
