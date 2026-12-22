const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000/api"
).replace(/\/$/, "");

export function getAdminToken() {
  return localStorage.getItem("uttam_admin_token");
}
export function setAdminToken(token) {
  localStorage.setItem("uttam_admin_token", token);
}
export function clearAdminToken() {
  localStorage.removeItem("uttam_admin_token");
}

export async function api(path, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };
  const token = getAdminToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`${API_URL}${path}`, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new Error(data.message || `Request failed (${response.status})`);
  return data;
}

export async function loadRazorpayScript() {
  if (window.Razorpay) return true;
  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export async function payBooking({
  bookingType,
  bookingId,
  name,
  phone,
  onSuccess,
  onFailure,
}) {
  const loaded = await loadRazorpayScript();
  if (!loaded) throw new Error("Razorpay checkout could not be loaded.");
  const order = await api("/payments/razorpay/order", {
    method: "POST",
    body: JSON.stringify({ bookingType, bookingId }),
  });
  if (!order.keyId || !order.orderId || !order.amount) {
    throw new Error(
      "Razorpay is not configured correctly. Check the backend Razorpay keys.",
    );
  }
  const checkout = new window.Razorpay({
    key: order.keyId,
    amount: order.amount,
    currency: order.currency,
    name: "Uttam Library",
    description: `${bookingType} booking`,
    order_id: order.orderId,
    prefill: { name, contact: phone },
    handler: async (result) => {
      try {
        const verified = await api("/payments/razorpay/verify", {
          method: "POST",
          body: JSON.stringify({ bookingType, bookingId, ...result }),
        });
        onSuccess?.(verified);
      } catch (error) {
        onFailure?.(error);
      }
    },
    modal: {
      ondismiss: () =>
        onFailure?.(
          new Error("Payment cancelled. The resource remains available."),
        ),
    },
    theme: { color: "#9a6a08" },
  });
  checkout.on("payment.failed", (event) =>
    onFailure?.(new Error(event.error?.description || "Payment failed.")),
  );
  checkout.open();
}
