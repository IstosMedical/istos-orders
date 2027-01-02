/* ==========================================================
   ISTOS MEDICAL
   SHARED ORDER HISTORY

   File: js/modules/order-history.js
   Version: 2.0
   ========================================================== */

"use strict";

import {
  auth,
  waitForAuth,
  loginWithGoogle,
  logout,
  saveOrder,
  getAllOrders,
  removeOrder
} from "../firebase.js";

const CONFIG = {
  HISTORY_KEY: "istosOrderHistory",
  REVIEW_KEY: "istosOrderReviewDraft",
  DOCUMENT_KEY: "istosOrderDocuments",
  MAX_IMPORT_SIZE: 5 * 1024 * 1024
};

const byId = (id) => document.getElementById(id);

const elements = {
  table: byId("historyTableBody"),
  empty: byId("historyEmpty"),
  search: byId("historySearch"),
  filter: byId("historyStatusFilter"),
  count: byId("historyCount"),
  message: byId("historyMessage"),

  total: byId("totalReviews"),
  drafts: byId("draftReviews"),
  clarification: byId("clarificationReviews"),
  approved: byId("approvedReviews"),

  importButton: byId("importHistoryButton"),
  importInput: byId("historyImportInput"),
  exportButton: byId("exportHistoryButton")
};

let records = [];
let loadedFromFirebase = false;

/* ==========================================================
   UTILITIES
   ========================================================== */

function showMessage(text, type = "info") {
  if (!elements.message) return;

  elements.message.textContent = text;
  elements.message.className = `alert alert-${type}`;
  elements.message.style.display = "block";
}

function parseJSON(text, fallback = null) {
  try {
    return text ? JSON.parse(text) : fallback;
  } catch {
    return fallback;
  }
}

function formatDate(value) {
  if (!value) return "Not available";

  const date = value?.toDate
    ? value.toDate()
    : new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return date.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short"
  });
}

function getStatus(record) {
  return record.reviewStatus || "Draft";
}

function getCustomer(record) {
  return (
    record.quotation?.customerName ||
    record.purchaseOrder?.customerName ||
    "Not specified"
  );
}

function safeRecord(record) {
  return {
    ...record,
    approvalStatus: "NOT APPROVED",
    dispatchAuthorized: false
  };
}

function validRecord(record) {
  return Boolean(
    record &&
    typeof record === "object" &&
    !Array.isArray(record) &&
    typeof record.verificationId === "string" &&
    record.verificationId.trim() &&
    record.quotation &&
    record.purchaseOrder
  );
}

/* ==========================================================
   LOCAL BACKUP
   ========================================================== */

function loadLocalHistory() {
  const data = parseJSON(
    localStorage.getItem(CONFIG.HISTORY_KEY),
    []
  );

  return Array.isArray(data) ? data : [];
}

function saveLocalHistory() {
  localStorage.setItem(
    CONFIG.HISTORY_KEY,
    JSON.stringify(records)
  );
}

/* ==========================================================
   AUTHENTICATION
   ========================================================== */

function createAuthBar() {
  const container = document.createElement("div");
  container.className = "form-card";

  const status = document.createElement("p");

  const button = document.createElement("button");
  button.type = "button";
  button.className = "action-button";

  container.append(status, button);

  document.querySelector(".page-heading")?.after(container);

  function update() {
    status.textContent = auth.currentUser
      ? `Connected: ${auth.currentUser.email}`
      : "Connect your authorized Google account to view shared orders.";

    button.textContent = auth.currentUser
      ? "Disconnect Google"
      : "Continue with Google";
  }

  button.addEventListener("click", async () => {
    try {
      if (auth.currentUser) {
        await logout();
        records = loadLocalHistory();
        loadedFromFirebase = false;
        render();
      } else {
        await loginWithGoogle();
        await refreshFromFirebase();
      }

      update();
    } catch (error) {
      showMessage(error.message, "danger");
    }
  });

  update();

  return update;
}

/* ==========================================================
   LOAD FIRESTORE
   ========================================================== */

async function refreshFromFirebase() {
  if (!auth.currentUser) {
    records = loadLocalHistory();
    loadedFromFirebase = false;
    render();

    showMessage(
      "Showing local browser history. Connect Google to view shared records.",
      "warning"
    );

    return;
  }

  try {
    const sharedRecords = await getAllOrders();

    records = sharedRecords
      .filter(validRecord)
      .map(safeRecord);

    loadedFromFirebase = true;

    render();

    showMessage(
      `Loaded ${records.length} shared records from Firebase.`,
      "success"
    );

  } catch (error) {
    console.error("Firestore history error:", error);

    records = loadLocalHistory();
    loadedFromFirebase = false;

    render();

    showMessage(
      `Shared history unavailable: ${error.message}. ` +
      "Showing local backup only.",
      "danger"
    );
  }
}

/* ==========================================================
   SUMMARY
   ========================================================== */

function updateSummary() {
  elements.total.textContent = records.length;

  elements.drafts.textContent = records.filter(
    (r) => getStatus(r) === "Draft"
  ).length;

  elements.clarification.textContent = records.filter(
    (r) => getStatus(r) === "Clarification Required"
  ).length;

  elements.approved.textContent = "0";
}

/* ==========================================================
   FILTERING
   ========================================================== */

function filteredRecords() {
  const query = elements.search.value.trim().toLowerCase();
  const status = elements.filter.value;

  return records.filter((record) => {
    const text = [
      record.verificationId,
      record.quotation?.customerName,
      record.purchaseOrder?.customerName,
      record.quotation?.quotationNumber,
      record.purchaseOrder?.poNumber
    ].join(" ").toLowerCase();

    return (
      (!query || text.includes(query)) &&
      (!status || getStatus(record) === status)
    );
  });
}

/* ==========================================================
   TABLE HELPERS
   ========================================================== */

function cell(value) {
  const td = document.createElement("td");
  td.textContent = String(value ?? "");
  return td;
}

function actionButton(label, action, id, danger = false) {
  const button = document.createElement("button");

  button.type = "button";
  button.className =
    "history-action-btn" + (danger ? " danger" : "");

  button.textContent = label;
  button.dataset.action = action;
  button.dataset.id = id;

  return button;
}

/* ==========================================================
   RENDER HISTORY
   ========================================================== */

function render() {
  if (!elements.table) return;

  updateSummary();

  const filtered = filteredRecords().sort(
    (a, b) =>
      new Date(b.savedAt || 0) -
      new Date(a.savedAt || 0)
  );

  elements.table.replaceChildren();

  elements.count.textContent =
    `Showing ${filtered.length} of ${records.length} records`;

  elements.empty.hidden = filtered.length > 0;

  for (const record of filtered) {
    const tr = document.createElement("tr");

    tr.appendChild(cell(record.verificationId));
    tr.appendChild(cell(getCustomer(record)));

    tr.appendChild(
      cell(record.quotation?.quotationNumber || "")
    );

    tr.appendChild(
      cell(record.purchaseOrder?.poNumber || "")
    );

    tr.appendChild(cell(getStatus(record)));

    const approval = cell("NOT APPROVED");
    approval.className = "history-status not-approved";
    tr.appendChild(approval);

    tr.appendChild(cell(formatDate(record.savedAt)));

    const actionsCell = document.createElement("td");
    const actions = document.createElement("div");

    actions.className = "history-actions";

    actions.appendChild(
      actionButton("Open", "open", record.verificationId)
    );

    actions.appendChild(
      actionButton("Download", "download", record.verificationId)
    );

    actions.appendChild(
      actionButton("Delete", "delete", record.verificationId, true)
    );

    actionsCell.appendChild(actions);
    tr.appendChild(actionsCell);

    elements.table.appendChild(tr);
  }
}

/* ==========================================================
   OPEN RECORD
   ========================================================== */

function openRecord(id) {
  const record = records.find(
    (r) => r.verificationId === id
  );

  if (!record) return;

  const metadata = {
    verificationId: record.verificationId,

    quotation: {
      filename:
        record.documents?.quotation?.filename ||
        "Previous quotation",
      fileSize:
        record.documents?.quotation?.fileSize || 0
    },

    purchaseOrder: {
      filename:
        record.documents?.purchaseOrder?.filename ||
        "Previous purchase order",
      fileSize:
        record.documents?.purchaseOrder?.fileSize || 0
    }
  };

  try {
    sessionStorage.setItem(
      CONFIG.DOCUMENT_KEY,
      JSON.stringify(metadata)
    );

    sessionStorage.setItem(
      CONFIG.REVIEW_KEY,
      JSON.stringify(record)
    );

    window.location.href = "review.html";

  } catch (error) {
    showMessage(error.message, "danger");
  }
}

/* ==========================================================
   DOWNLOAD JSON
   ========================================================== */

function downloadJSON(data, filename) {
  const blob = new Blob(
    [JSON.stringify(data, null, 2)],
    { type: "application/json" }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;

  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function downloadRecord(id) {
  const record = records.find(
    (r) => r.verificationId === id
  );

  if (!record) return;

  downloadJSON(
    record,
    `ISTOS-Review-${id}.json`
  );
}

function exportHistory() {
  if (!records.length) {
    showMessage("No records available to export.", "warning");
    return;
  }

  downloadJSON(
    {
      application: "ISTOS Order Verification System",
      exportedAt: new Date().toISOString(),
      source: loadedFromFirebase ? "Firestore" : "Local Backup",
      records
    },
    `ISTOS-Order-History-${new Date()
      .toISOString()
      .slice(0, 10)}.json`
  );
}

/* ==========================================================
   IMPORT JSON
   ========================================================== */

async function importJSON(file) {
  if (!file) return;

  if (!auth.currentUser) {
    showMessage(
      "Connect your authorized Google account before importing shared records.",
      "warning"
    );
    return;
  }

  if (
    !file.name.toLowerCase().endsWith(".json") ||
    file.size > CONFIG.MAX_IMPORT_SIZE
  ) {
    showMessage("Invalid JSON file or file too large.", "danger");
    return;
  }

  try {
    const parsed = JSON.parse(await file.text());

    const incoming = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed.records)
        ? parsed.records
        : [parsed];

    let imported = 0;
    let skipped = 0;

    for (const item of incoming) {
      if (!validRecord(item)) {
        skipped++;
        continue;
      }

      const record = safeRecord(item);

      const exists = records.some(
        (r) => r.verificationId === record.verificationId
      );

      if (exists) {
        skipped++;
        continue;
      }

      await saveOrder(record);
      imported++;
    }

    await refreshFromFirebase();

    showMessage(
      `Imported ${imported} records. Skipped ${skipped}.`,
      "success"
    );

  } catch (error) {
    console.error("Import error:", error);
    showMessage(error.message, "danger");
  }
}

/* ==========================================================
   DELETE
   ========================================================== */

async function deleteRecord(id) {
  if (!auth.currentUser || !loadedFromFirebase) {
    showMessage(
      "Connect to shared Firebase history before deleting records.",
      "warning"
    );
    return;
  }

  if (!confirm(`Delete verification ${id}?`)) return;

  try {
    await removeOrder(id);

    const local = loadLocalHistory().filter(
      (r) => r.verificationId !== id
    );

    localStorage.setItem(
      CONFIG.HISTORY_KEY,
      JSON.stringify(local)
    );

    await refreshFromFirebase();

    showMessage("Record deleted successfully.", "success");

  } catch (error) {
    showMessage(error.message, "danger");
  }
}

/* ==========================================================
   EVENTS
   ========================================================== */

function initializeEvents() {
  elements.search.addEventListener("input", render);
  elements.filter.addEventListener("change", render);

  elements.importButton.addEventListener(
    "click",
    () => elements.importInput.click()
  );

  elements.importInput.addEventListener(
    "change",
    async (event) => {
      await importJSON(event.target.files?.[0]);
      event.target.value = "";
    }
  );

  elements.exportButton.addEventListener(
    "click",
    exportHistory
  );

  elements.table.addEventListener("click", async (event) => {
    const button = event.target.closest(
      "button[data-action]"
    );

    if (!button) return;

    const { action, id } = button.dataset;

    if (action === "open") openRecord(id);
    if (action === "download") downloadRecord(id);
    if (action === "delete") await deleteRecord(id);
  });
}

/* ==========================================================
   START
   ========================================================== */

async function initialize() {
  initializeEvents();

  const updateAuthBar = createAuthBar();

  records = loadLocalHistory();
  render();

  await waitForAuth();

  updateAuthBar();

  await refreshFromFirebase();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initialize);
} else {
  initialize();
}
