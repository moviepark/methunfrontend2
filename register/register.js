const API_BASE = "https://methunbackend.onrender.com/api";

function showMsg(text, type = "") {
  const el = document.getElementById("formMsg");
  el.textContent = text;
  el.className = "msg " + type;
}

function setLoading(isLoading) {
  const btn = document.getElementById("submitBtn");
  btn.disabled = isLoading;
  btn.textContent = isLoading ? "Creating account..." : "Register";
}

async function parseResponse(response) {
  const text = await response.text();
  if (!text) return "";
  try { return JSON.parse(text); } catch (e) { return text; }
}

document.getElementById("registerForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  const fullName = document.getElementById("fullName").value.trim();
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  const confirmPassword = document.getElementById("confirmPassword").value;
  const domainRole = document.getElementById("domainRole").value;
  const phoneNumber = document.getElementById("phoneNumber").value.trim();

  if (!fullName || !email || !password || !confirmPassword || !domainRole || !phoneNumber) {
    showMsg("All fields are required.", "error");
    return;
  }

  if (password !== confirmPassword) {
    showMsg("Passwords do not match.", "error");
    return;
  }

  if (password.length < 6) {
    showMsg("Password must be at least 6 characters.", "error");
    return;
  }

  const body = { email, password, fullName, domainRole, phoneNumber };

  setLoading(true);
  showMsg("Creating account. Render may take a few seconds to wake up...", "");

  try {
    const response = await fetch(API_BASE + "/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify(body)
    });

    const data = await parseResponse(response);

    if (!response.ok) {
      showMsg(typeof data === "string" ? data : (data.message || data.error || "Registration failed."), "error");
      return;
    }

    showMsg("Account created successfully. Redirecting to login...", "success");
    setTimeout(() => window.location.href = "../login/login.html", 900);

  } catch (error) {
    showMsg("Network/CORS error: " + error.message, "error");
  } finally {
    setLoading(false);
  }
});
