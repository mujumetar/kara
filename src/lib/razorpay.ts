import API from "../api";

export interface RzpPayload {
  keyId: string;
  razorpayOrderId: string;
  amount: number; // paise
  currency: string;
  orderId: string;
  orderNumber?: string;
  prefill?: { name?: string; email?: string; contact?: string };
}

export type PayResult =
  | { status: "paid"; orderId: string }
  | { status: "dismissed"; orderId: string }
  | { status: "failed"; orderId: string; reason: string };

function loadCheckoutScript(): Promise<void> {
  if ((window as any).Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Couldn't load the payment window. Check your connection."));
    document.body.appendChild(s);
  });
}

/** Opens Razorpay Checkout and resolves once the customer pays, closes the window, or the payment fails. */
export async function payWithRazorpay(p: RzpPayload): Promise<PayResult> {
  await loadCheckoutScript();
  return new Promise((resolve) => {
    let settled = false;
    const done = (r: PayResult) => { if (!settled) { settled = true; resolve(r); } };
    const rzp = new (window as any).Razorpay({
      key: p.keyId,
      order_id: p.razorpayOrderId,
      amount: p.amount,
      currency: p.currency || "INR",
      name: "sndropshipping",
      description: p.orderNumber ? `Order ${p.orderNumber}` : "Your order",
      prefill: p.prefill,
      theme: { color: "#d6246e" },
      retry: { enabled: true, max_count: 3 },
      handler: async (resp: any) => {
        try {
          await API.post("/api/payment/verify", { ...resp, orderId: p.orderId });
          done({ status: "paid", orderId: p.orderId });
        } catch (e: any) {
          // Money may have moved — the webhook will still confirm it; send the customer to the order page.
          done({ status: "failed", orderId: p.orderId, reason: e.response?.data?.message || "We couldn't confirm the payment yet." });
        }
      },
      modal: { ondismiss: () => done({ status: "dismissed", orderId: p.orderId }), confirm_close: true },
    });
    rzp.on("payment.failed", (resp: any) => {
      // Razorpay keeps the window open for retries; only note the reason here.
      (rzp as any)._lastError = resp?.error?.description;
    });
    rzp.open();
  });
}
