const API_BASE = "https://methunbackend.onrender.com/api";

function token() { return localStorage.getItem("token") || ""; }
function role() { return localStorage.getItem("domainRole") || "UNKNOWN"; }
function accountId() { return localStorage.getItem("accountId") || ""; }

function isAdmin() { return role() === "CAMPAIGN_DIRECTOR"; }
function isOrganizer() { return role() === "FIELD_ORGANIZER"; }
function isVolunteer() { return role() === "OUTREACH_VOLUNTEER"; }

function logout() {
  localStorage.clear();
  window.location.href = "../login/login.html";
}

function requireLogin() {
  if (!token()) {
    window.location.href = "../login/login.html";
    return false;
  }
  return true;
}

function setupUserBadge() {
  const badge = document.getElementById("userBadge");
  badge.textContent = `${role()}${accountId() ? " • ID " + accountId() : ""}`;
  if (isAdmin()) badge.classList.add("admin");
}

function applyRolePermissions() {
  // CAMPAIGN_DIRECTOR is admin in the frontend: full privileges.
  if (isAdmin()) return;

  if (isOrganizer()) {
    disableActions(["events-delete", "voters-delete", "shifts-delete", "interactions-create", "interactions-delete"]);
  }

  if (isVolunteer()) {
    disableActions(["events-create", "events-delete", "voters-create", "voters-delete", "shifts-create", "shifts-delete", "interactions-delete"]);
  }
}

function disableActions(actions) {
  actions.forEach(action => {
    document.querySelectorAll(`[data-action="${action}"]`).forEach(btn => {
      btn.disabled = true;
      btn.title = "Disabled for your frontend role. Backend security is final.";
    });
  });
}

function setupTabs() {
  const buttons = document.querySelectorAll(".tab-btn");
  buttons.forEach(btn => {
    btn.addEventListener("click", () => {
      buttons.forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      document.querySelectorAll(".panel").forEach(panel => panel.classList.remove("active"));
      document.getElementById("panel-" + btn.dataset.tab).classList.add("active");
    });
  });
}

function val(id) {
  const el = document.getElementById(id);
  return el ? el.value.trim() : "";
}

function toApiDate(value) {
  if (!value) return "";
  return value.length === 16 ? value + ":00" : value;
}

function pretty(data) {
  if (typeof data === "string") return data;
  return JSON.stringify(data, null, 2);
}

function showResult(data) {
  document.getElementById("result").textContent = pretty(data);
}

function toast(message, type = "") {
  const old = document.querySelector(".toast");
  if (old) old.remove();
  const el = document.createElement("div");
  el.className = "toast " + type;
  el.textContent = message;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

async function readResponse(response) {
  const text = await response.text();
  if (!text) return "";
  try { return JSON.parse(text); } catch (e) { return text; }
}

async function api(method, path, body = null, showLoading = true) {
  if (!token()) {
    showResult("Please login first. JWT token not found.");
    return null;
  }

  const headers = { "Authorization": "Bearer " + token(), "Accept": "application/json" };
  const options = { method, headers };

  if (body !== null && method !== "GET" && method !== "DELETE") {
    headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }

  if (showLoading) {
    showResult("Sending request...\n\n" + method + " " + API_BASE + path + "\n\n" + (body ? JSON.stringify(body, null, 2) : "No request body"));
  }

  try {
    const response = await fetch(API_BASE + path, options);
    const data = await readResponse(response);

    if (!response.ok) {
      const errorText = typeof data === "string" ? data : (data.message || data.error || pretty(data));
      showResult("HTTP " + response.status + "\n" + errorText);
      toast("Request failed: HTTP " + response.status, "error");
      return null;
    }

    showResult(data === "" ? "Success. Server returned empty response." : data);
    toast("Operation successful", "success");
    return data;
  } catch (error) {
    showResult("Network/CORS error: " + error.message + "\n\nCheck that your Render backend is awake and Spring CORS allows your frontend domain.");
    toast("Network error", "error");
    return null;
  }
}

function idOf(obj, keys) {
  if (!obj) return "";
  for (const key of keys) {
    if (obj[key] !== undefined && obj[key] !== null) return obj[key];
  }
  return "";
}

function nestedId(obj, directKeys, nestedKeys, nestedIdKeys) {
  const direct = idOf(obj, directKeys);
  if (direct !== "") return direct;
  for (const key of nestedKeys) {
    if (obj[key]) return idOf(obj[key], nestedIdKeys);
  }
  return "";
}

function escapeHtml(value) {
  if (value === null || value === undefined || value === "") return "—";
  return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function normalizeList(data) {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  if (Array.isArray(data.content)) return data.content;
  if (Array.isArray(data.data)) return data.data;
  if (Array.isArray(data.items)) return data.items;
  return [data];
}

function renderTable(tableId, rows, columns) {
  const tbody = document.querySelector("#" + tableId + " tbody");
  const list = normalizeList(rows);
  tbody.innerHTML = "";

  if (!list.length) {
    const count = document.querySelectorAll("#" + tableId + " thead th").length;
    tbody.innerHTML = `<tr><td colspan="${count}" class="empty">No records found.</td></tr>`;
    return;
  }

  list.forEach(row => {
    const tr = document.createElement("tr");
    tr.innerHTML = columns.map(fn => `<td>${escapeHtml(fn(row))}</td>`).join("");
    tbody.appendChild(tr);
  });
}

/* Events */
async function eventsCreate() {
  const body = {
    eventTitle: val("ev_title"),
    eventType: val("ev_type"),
    location: val("ev_location"),
    scheduledDate: toApiDate(val("ev_date")),
    targetCapacity: Number(val("ev_capacity"))
  };

  if (!body.eventTitle || !body.eventType || !body.location || !body.scheduledDate || !body.targetCapacity) {
    showResult("Please fill all Create Event fields.");
    return;
  }

  const data = await api("POST", "/events", body);
  if (data) eventsGetAll(false);
}

async function eventsGetAll(show = true) {
  const data = await api("GET", "/events", null, show);
  if (data) renderTable("ev_table", data, [
    r => idOf(r, ["eventId", "id", "outreachEventId"]),
    r => r.eventTitle || r.title || r.name,
    r => r.eventType || r.type,
    r => r.location,
    r => r.scheduledDate || r.date,
    r => r.targetCapacity || r.capacity
  ]);
}

async function eventsGetById() {
  const id = val("ev_getid");
  if (!id) { showResult("Enter Event ID."); return; }
  await api("GET", "/events/" + encodeURIComponent(id));
}

async function eventsDelete() {
  const id = val("ev_delid");
  if (!id) { showResult("Enter Event ID to delete."); return; }
  if (!confirm("Delete event #" + id + "?")) return;
  const data = await api("DELETE", "/events/" + encodeURIComponent(id));
  if (data !== null) eventsGetAll(false);
}

/* Voters */
async function votersCreate() {
  const body = {
    firstName: val("v_first"),
    lastName: val("v_last"),
    electoralDistrict: val("v_district"),
    contactNumber: val("v_contact"),
    supportScore: Number(val("v_score")),
    engagementStatus: val("v_status")
  };

  if (!body.firstName || !body.lastName || !body.electoralDistrict || !body.contactNumber) {
    showResult("Please fill all required Voter fields.");
    return;
  }

  const data = await api("POST", "/voters", body);
  if (data) votersGetAll(false);
}

async function votersGetAll(show = true) {
  const data = await api("GET", "/voters", null, show);
  if (data) renderTable("v_table", data, [
    r => idOf(r, ["voterId", "id"]),
    r => [r.firstName, r.lastName].filter(Boolean).join(" "),
    r => r.electoralDistrict || r.district,
    r => r.contactNumber || r.phoneNumber,
    r => r.supportScore,
    r => r.engagementStatus || r.status
  ]);
}

async function votersGetById() {
  const id = val("v_getid");
  if (!id) { showResult("Enter Voter ID."); return; }
  await api("GET", "/voters/" + encodeURIComponent(id));
}

async function votersDelete() {
  const id = val("v_delid");
  if (!id) { showResult("Enter Voter ID to delete."); return; }
  if (!confirm("Delete voter #" + id + "?")) return;
  const data = await api("DELETE", "/voters/" + encodeURIComponent(id));
  if (data !== null) votersGetAll(false);
}

/* Shifts */
async function shiftsCreate() {
  const body = {
    eventId: Number(val("s_eventid")),
    startTime: toApiDate(val("s_start")),
    endTime: toApiDate(val("s_end")),
    shiftStatus: val("s_status")
  };

  if (!body.eventId || !body.startTime || !body.endTime || !body.shiftStatus) {
    showResult("Please fill all Create Shift fields.");
    return;
  }

  const data = await api("POST", "/shifts", body);
  if (data) shiftsGetAll(false);
}

async function shiftsReserve() {
  const shiftId = val("s_reserveid");
  const accId = val("s_reserveacc");
  if (!shiftId || !accId) { showResult("Shift ID and Volunteer Account ID are required."); return; }

  const data = await api("POST", "/shifts/" + encodeURIComponent(shiftId) + "/reserve?accountId=" + encodeURIComponent(accId));
  if (data) shiftsGetAll(false);
}

async function shiftsGetAll(show = true) {
  const data = await api("GET", "/shifts", null, show);
  if (data) renderTable("s_table", data, [
    r => idOf(r, ["shiftId", "id"]),
    r => nestedId(r, ["eventId"], ["event", "outreachEvent"], ["eventId", "id"]),
    r => r.startTime,
    r => r.endTime,
    r => r.shiftStatus || r.status
  ]);
}

async function shiftsGetById() {
  const id = val("s_getid");
  if (!id) { showResult("Enter Shift ID."); return; }
  await api("GET", "/shifts/" + encodeURIComponent(id));
}

async function shiftsDelete() {
  const id = val("s_delid");
  if (!id) { showResult("Enter Shift ID to delete."); return; }
  if (!confirm("Delete shift #" + id + "?")) return;
  const data = await api("DELETE", "/shifts/" + encodeURIComponent(id));
  if (data !== null) shiftsGetAll(false);
}

/* Interactions */
async function interactionsCreate() {
  const body = {
    voterId: Number(val("i_voterid")),
    volunteerId: Number(val("i_volid")),
    interactionChannel: val("i_channel"),
    sentimentDetected: val("i_sentiment"),
    policyIssueTag: val("i_tag"),
    interactionNotes: val("i_notes")
  };

  if (!body.voterId || !body.volunteerId || !body.interactionChannel || !body.sentimentDetected) {
    showResult("Please fill Voter ID, Volunteer ID, Channel and Sentiment.");
    return;
  }

  const data = await api("POST", "/interactions/log", body);
  if (data) interactionsGetAll(false);
}

async function interactionsGetAll(show = true) {
  const data = await api("GET", "/interactions", null, show);
  if (data) renderTable("i_table", data, [
    r => idOf(r, ["interactionId", "id"]),
    r => nestedId(r, ["voterId"], ["voter", "voterProfile"], ["voterId", "id"]),
    r => nestedId(r, ["volunteerId"], ["volunteer", "account", "user"], ["accountId", "id", "userId"]),
    r => r.interactionChannel || r.channel,
    r => r.sentimentDetected || r.sentiment,
    r => r.policyIssueTag || r.issueTag
  ]);
}

async function interactionsGetById() {
  const id = val("i_getid");
  if (!id) { showResult("Enter Interaction ID."); return; }
  await api("GET", "/interactions/" + encodeURIComponent(id));
}

async function interactionsDelete() {
  const id = val("i_delid");
  if (!id) { showResult("Enter Interaction ID to delete."); return; }
  if (!confirm("Delete interaction #" + id + "?")) return;
  const data = await api("DELETE", "/interactions/" + encodeURIComponent(id));
  if (data !== null) interactionsGetAll(false);
}

async function pingBackend() {
  showResult("Checking backend...");
  try {
    const response = await fetch(API_BASE.replace("/api", "") + "/", { method: "GET" });
    showResult("Backend responded with HTTP " + response.status + ". If your APIs work, connection is OK.");
  } catch (error) {
    showResult("Backend ping failed: " + error.message + "\nThe API requests may still work if the root path is blocked.");
  }
}

const actionMap = {
  "events-create": eventsCreate,
  "events-getall": eventsGetAll,
  "events-getid": eventsGetById,
  "events-delete": eventsDelete,
  "voters-create": votersCreate,
  "voters-getall": votersGetAll,
  "voters-getid": votersGetById,
  "voters-delete": votersDelete,
  "shifts-create": shiftsCreate,
  "shifts-reserve": shiftsReserve,
  "shifts-getall": shiftsGetAll,
  "shifts-getid": shiftsGetById,
  "shifts-delete": shiftsDelete,
  "interactions-create": interactionsCreate,
  "interactions-getall": interactionsGetAll,
  "interactions-getid": interactionsGetById,
  "interactions-delete": interactionsDelete
};

document.addEventListener("DOMContentLoaded", () => {
  if (!requireLogin()) return;

  setupUserBadge();
  applyRolePermissions();
  setupTabs();

  document.querySelectorAll("[data-action]").forEach(btn => {
    btn.addEventListener("click", () => {
      const fn = actionMap[btn.dataset.action];
      if (fn) fn();
    });
  });

  document.getElementById("logoutBtn").addEventListener("click", logout);
  document.getElementById("clearResult").addEventListener("click", () => showResult("Cleared."));
  document.getElementById("pingBackend").addEventListener("click", pingBackend);

  eventsGetAll(false);
});
