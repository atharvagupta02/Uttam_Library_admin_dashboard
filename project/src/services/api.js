const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000/api"
).replace(/\/$/, "");

export function getAdminToken() {
  return localStorage.getItem("uttam_admin_token");
}
export function setAdminToken(token) {
  localStorage.removeItem("uttam_portal_token");
  localStorage.setItem("uttam_admin_token", token);
}
export function clearAdminToken() {
  localStorage.removeItem("uttam_admin_token");
}
export function setPortalToken(token) {
  localStorage.removeItem("uttam_admin_token");
  localStorage.setItem("uttam_portal_token", token);
}
export function getPortalToken() {
  return localStorage.getItem("uttam_portal_token");
}
export function clearPortalToken() {
  localStorage.removeItem("uttam_portal_token");
}

export function readTokenPayload(token) {
  if (!token) return null;
  try {
    const part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const json = atob(part + "=".repeat((4 - (part.length % 4)) % 4));
    return JSON.parse(json);
  } catch {
    return null;
  }
}

export function isTokenValid(token, role) {
  const payload = readTokenPayload(token);
  if (!payload || !payload.exp || payload.exp * 1000 <= Date.now())
    return false;
  return !role || payload.role === role;
}

function redirectForExpiredToken(token, path) {
  const role = readTokenPayload(token)?.role;
  if (role === "student" || path.includes("/portal/student")) {
    clearPortalToken();
    window.location.replace("/student-login");
  } else if (role === "staff" || path.includes("/portal/staff")) {
    clearPortalToken();
    window.location.replace("/staff-login");
  } else {
    clearAdminToken();
    window.location.replace("/admin-login");
  }
}

export async function api(path, options = {}) {
  const isLogin = path.startsWith("/auth/");
  const portalPage =
    window.location.pathname === "/staff" ||
    window.location.pathname === "/student-portal";
  const token = isLogin
    ? null
    : portalPage
      ? getPortalToken()
      : getAdminToken() || getPortalToken();
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${API_URL}${path}`, { ...options, headers });
  } catch (error) {
    if (error?.name === "TypeError") {
      throw new Error(
        "Cannot connect to the library server. Check that the backend is running and VITE_API_URL points to the correct API.",
      );
    }
    throw error;
  }

  const data = await response.json().catch(() => ({}));
  if (response.status === 401 && token && !isLogin) {
    redirectForExpiredToken(token, path);
    throw new Error("Your session has expired. Redirecting to sign in…");
  }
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
  if (!order.keyId || !order.orderId || !order.amount)
    throw new Error(
      "Razorpay is not configured correctly. Check the backend Razorpay keys.",
    );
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
