const API_BASE = "https://methunbackend.onrender.com/api";

function showMsg(text, type = "") {
  const el = document.getElementById("formMsg");
  el.textContent = text;
  el.className = "msg " + type;
}

function setLoading(isLoading) {
  const btn = document.getElementById("submitBtn");
  btn.disabled = isLoading;
  btn.textContent = isLoading ? "Logging in..." : "Login";
}

async function parseResponse(response) {
  const text = await response.text();
  if (!text) return "";
  try { return JSON.parse(text); } catch (e) { return text; }
}

function decodeJwt(token) {
  try {
    const payload = token.split(".")[1];
    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(decodeURIComponent(escape(window.atob(base64))));
  } catch (e) {
    return {};
  }
}

function pickToken(data) {
  if (!data || typeof data === "string") return "";
  return data.token || data.jwt || data.accessToken || data.access_token || data.bearerToken || "";
}

function pickRole(data, jwtPayload) {
  if (!data || typeof data === "string") data = {};
  return data.domainRole || data.role || data.authority || data.userRole ||
         jwtPayload.domainRole || jwtPayload.role || jwtPayload.authority ||
         (Array.isArray(jwtPayload.authorities) ? String(jwtPayload.authorities[0] || "").replace("ROLE_", "") : "") ||
         "UNKNOWN";
}

function pickAccountId(data, jwtPayload) {
  if (!data || typeof data === "string") data = {};
  return data.accountId || data.id || data.userId || data.account_id ||
         jwtPayload.accountId || jwtPayload.id || jwtPayload.userId || "";
}

document.getElementById("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  if (!email || !password) {
    showMsg("Email and password are required.", "error");
    return;
  }

  setLoading(true);
  showMsg("Connecting to backend. Render may take a few seconds to wake up...", "");

  try {
    const response = await fetch(API_BASE + "/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({ email, password })
    });

    const data = await parseResponse(response);

    if (!response.ok) {
      showMsg(typeof data === "string" ? data : (data.message || data.error || "Login failed."), "error");
      return;
    }

    const token = pickToken(data);
    if (!token) {
      showMsg("Login succeeded but backend did not return a JWT token.", "error");
      return;
    }

    const payload = decodeJwt(token);
    const role = pickRole(data, payload);
    const accountId = pickAccountId(data, payload);

    localStorage.setItem("token", token);
    localStorage.setItem("domainRole", role);
    localStorage.setItem("accountId", accountId);
    localStorage.setItem("email", email);

    showMsg("Login successful. Opening dashboard...", "success");
    setTimeout(() => window.location.href = "../db/db.html", 700);

  } catch (error) {
    showMsg("Network/CORS error: " + error.message, "error");
  } finally {
    setLoading(false);
  }
});
