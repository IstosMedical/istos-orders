/* ISTOS Order Verification v2.1
   Shared Firestore Order History - No Login */

"use strict";

import {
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

const byId = id => document.getElementById(id);

const el = {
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
let sharedLoaded = false;

function parseJSON(text, fallback = null) {
  try {
    return text ? JSON.parse(text) : fallback;
  } catch {
    return fallback;
  }
}

function message(text, type = "info") {
  if (!el.message) return;

  el.message.textContent = text;
  el.message.className = `alert alert-${type}`;
  el.message.style.display = "block";
}

function localHistory() {
  try {
    const data = parseJSON(
      localStorage.getItem(CONFIG.HISTORY_KEY), []
    );

    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function validRecord(record) {
  return Boolean(
    record &&
    typeof record === "object" &&
    !Array.isArray(record) &&
    typeof record.verificationId === "string" &&
    /^ISTOS-VERIFY-[A-Za-z0-9_-]+$/.test(
      record.verificationId
    ) &&
    record.quotation &&
    record.purchaseOrder
  );
}

function safeRecord(record) {
  return {
    ...record,
    approvalStatus: "NOT APPROVED",
    dispatchAuthorized: false
  };
}

function status(record) {
  return record.reviewStatus || "Draft";
}

function customer(record) {
  return (
    record.quotation?.customerName ||
    record.purchaseOrder?.customerName ||
    "Not specified"
  );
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

function updateSummary() {
  el.total.textContent = records.length;

  el.drafts.textContent = records.filter(
    r => status(r) === "Draft"
  ).length;

  el.clarification.textContent = records.filter(
    r => status(r) === "Clarification Required"
  ).length;

  el.approved.textContent = "0";
}

function filteredRecords() {
  const query = el.search.value.trim().toLowerCase();
  const selectedStatus = el.filter.value;

  return records.filter(record => {
    const text = [
      record.verificationId,
      record.quotation?.customerName,
      record.purchaseOrder?.customerName,
      record.quotation?.quotationNumber,
      record.purchaseOrder?.poNumber
    ].map(v => String(v || "")).join(" ").toLowerCase();

    return (
      (!query || text.includes(query)) &&
      (!selectedStatus || status(record) === selectedStatus)
    );
  });
}

function cell(value) {
  const td = document.createElement("td");
  td.textContent = String(value ?? "");
  return td;
}

function button(label, action, id, danger = false) {
  const btn = document.createElement("button");

  btn.type = "button";
  btn.className =
    "history-action-btn" + (danger ? " danger" : "");

  btn.textContent = label;
  btn.dataset.action = action;
  btn.dataset.id = id;

  return btn;
}

function render() {
  if (!el.table) return;

  updateSummary();

  const filtered = filteredRecords().sort(
    (a, b) =>
      new Date(b.savedAt || 0) -
      new Date(a.savedAt || 0)
  );

  el.table.replaceChildren();

  el.count.textContent =
    `Showing ${filtered.length} of ${records.length} records`;

  el.empty.hidden = filtered.length > 0;

  for (const record of filtered) {
    const tr = document.createElement("tr");

    tr.appendChild(cell(record.verificationId));
    tr.appendChild(cell(customer(record)));
    tr.appendChild(cell(record.quotation?.quotationNumber));
    tr.appendChild(cell(record.purchaseOrder?.poNumber));
    tr.appendChild(cell(status(record)));

    const approval = cell("NOT APPROVED");
    approval.className = "history-status not-approved";
    tr.appendChild(approval);

    tr.appendChild(cell(formatDate(record.savedAt)));

    const actionsCell = document.createElement("td");
    const actions = document.createElement("div");
    actions.className = "history-actions";

    actions.appendChild(
      button("Open", "open", record.verificationId)
    );

    actions.appendChild(
      button("Download", "download", record.verificationId)
    );

    if (sharedLoaded) {
      actions.appendChild(
        button("Delete", "delete", record.verificationId, true)
      );
    }

    actionsCell.appendChild(actions);
    tr.appendChild(actionsCell);
    el.table.appendChild(tr);
  }
}

async function refreshHistory() {
  try {
    records = (await getAllOrders())
      .filter(validRecord)
      .map(safeRecord);

    sharedLoaded = true;

    render();

    message(
      `Connected to Firebase. ${records.length} shared records loaded.`,
      "success"
    );

  } catch (error) {
    console.error("Firestore error:", error);

    records = localHistory()
      .filter(validRecord)
      .map(safeRecord);

    sharedLoaded = false;

    render();

    message(
      `Firebase unavailable: ${error.message}. ` +
      "Showing local records only. These are not synchronized.",
      "danger"
    );
  }
}

function openRecord(id) {
  const record = records.find(
    r => r.verificationId === id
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
    message(error.message, "danger");
  }
}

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
    r => r.verificationId === id
  );

  if (!record) return;

  downloadJSON(
    record,
    `ISTOS-Review-${id}.json`
  );
}

function exportHistory() {
  if (!records.length) {
    message("No records available to export.", "warning");
    return;
  }

  downloadJSON(
    {
      application: "ISTOS Order Verification System",
      exportedAt: new Date().toISOString(),
      source: sharedLoaded ? "Firestore" : "Local Backup",
      records
    },
    `ISTOS-Order-History-${new Date()
      .toISOString()
      .slice(0, 10)}.json`
  );
}

async function importJSON(file) {
  if (!file) return;

  if (!sharedLoaded) {
    message(
      "Firebase must be connected before importing shared records.",
      "warning"
    );
    return;
  }

  if (
    !file.name.toLowerCase().endsWith(".json") ||
    file.size > CONFIG.MAX_IMPORT_SIZE
  ) {
    message("Invalid JSON file or file too large.", "danger");
    return;
  }

  try {
    const parsed = JSON.parse(await file.text());

    const incoming = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.records)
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

      if (records.some(
        r => r.verificationId === record.verificationId
      )) {
        skipped++;
        continue;
      }

      await saveOrder(record);

      records.push(record);
      imported++;
    }

    await refreshHistory();

    message(
      `Imported ${imported} records. Skipped ${skipped}.`,
      "success"
    );

  } catch (error) {
    console.error(error);
    message(`Import failed: ${error.message}`, "danger");
  }
}

async function deleteRecord(id) {
  if (!sharedLoaded) {
    message("Shared database is unavailable.", "warning");
    return;
  }

  if (!window.confirm(
    `Delete verification ${id} from Firebase?`
  )) return;

  try {
    await removeOrder(id);

    const local = localHistory().filter(
      r => r.verificationId !== id
    );

    localStorage.setItem(
      CONFIG.HISTORY_KEY,
      JSON.stringify(local)
    );

    await refreshHistory();

    message("Record deleted successfully.", "success");

  } catch (error) {
    message(`Delete failed: ${error.message}`, "danger");
  }
}

function initializeEvents() {
  el.search?.addEventListener("input", render);
  el.filter?.addEventListener("change", render);

  el.importButton?.addEventListener(
    "click",
    () => el.importInput?.click()
  );

  el.importInput?.addEventListener(
    "change",
    async event => {
      await importJSON(event.target.files?.[0]);
      event.target.value = "";
    }
  );

  el.exportButton?.addEventListener(
    "click",
    exportHistory
  );

  el.table?.addEventListener("click", async event => {
    const btn = event.target.closest("button[data-action]");
    if (!btn) return;

    const { action, id } = btn.dataset;

    if (action === "open") openRecord(id);
    if (action === "download") downloadRecord(id);
    if (action === "delete") await deleteRecord(id);
  });
}

function initialize() {
  initializeEvents();
  refreshHistory();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initialize);
} else {
  initialize();
}
