/* ==========================================================
   ISTOS MEDICAL PRIVATE LIMITED
   ORDER VERIFICATION & DISPATCH CONTROL SYSTEM

   File: js/modules/order-history.js
   Version: 1.0

   Purpose:
   - Maintain local order verification history
   - Import previously exported review JSON
   - Search and filter reviews
   - Reopen saved records
   - Export history backups
   - Delete draft records

   SECURITY:
   Imported records are always treated as unapproved.
   ========================================================== */

"use strict";

/* ==========================================================
   1. CONFIGURATION
   ========================================================== */

const CONFIG = {
  HISTORY_KEY: "istosOrderHistory",
  REVIEW_KEY: "istosOrderReviewDraft",
  DOCUMENT_KEY: "istosOrderDocuments",
  MAX_IMPORT_SIZE: 5 * 1024 * 1024,
  REVIEW_PAGE: "review.html"
};

/* ==========================================================
   2. DOM ELEMENTS
   ========================================================== */

const elements = {
  tableBody: document.getElementById("historyTableBody"),
  emptyState: document.getElementById("historyEmpty"),
  search: document.getElementById("historySearch"),
  statusFilter: document.getElementById("historyStatusFilter"),
  count: document.getElementById("historyCount"),
  message: document.getElementById("historyMessage"),

  totalReviews: document.getElementById("totalReviews"),
  draftReviews: document.getElementById("draftReviews"),
  clarificationReviews:
    document.getElementById("clarificationReviews"),
  approvedReviews:
    document.getElementById("approvedReviews"),

  importButton:
    document.getElementById("importHistoryButton"),
  importInput:
    document.getElementById("historyImportInput"),
  exportButton:
    document.getElementById("exportHistoryButton")
};

/* ==========================================================
   3. APPLICATION STATE
   ========================================================== */

let historyRecords = [];

/* ==========================================================
   4. STORAGE UTILITIES
   ========================================================== */

function loadHistory() {
  try {
    const stored = localStorage.getItem(CONFIG.HISTORY_KEY);

    if (!stored) return [];

    const parsed = JSON.parse(stored);

    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error("Unable to load history:", error);
    showMessage(
      "Unable to read saved history from this browser.",
      "danger"
    );
    return [];
  }
}

function saveHistory() {
  try {
    localStorage.setItem(
      CONFIG.HISTORY_KEY,
      JSON.stringify(historyRecords)
    );

    return true;
  } catch (error) {
    console.error("Unable to save history:", error);

    showMessage(
      "Unable to save history. Browser storage may be full.",
      "danger"
    );

    return false;
  }
}

/* ==========================================================
   5. MESSAGE HANDLING
   ========================================================== */

function showMessage(message, type = "info") {
  if (!elements.message) return;

  elements.message.textContent = message;
  elements.message.className = `alert alert-${type}`;
  elements.message.style.display = "block";
}

function hideMessage() {
  if (!elements.message) return;

  elements.message.textContent = "";
  elements.message.style.display = "none";
}

/* ==========================================================
   6. RECORD VALIDATION
   ========================================================== */

function isValidReview(record) {
  return (
    record &&
    typeof record === "object" &&
    !Array.isArray(record) &&
    typeof record.verificationId === "string" &&
    record.verificationId.trim() !== "" &&
    record.quotation &&
    typeof record.quotation === "object" &&
    record.purchaseOrder &&
    typeof record.purchaseOrder === "object"
  );
}

/*
 * A JSON file can be edited outside the application.
 * Therefore, imported approval fields cannot be trusted.
 */

function normalizeRecord(record) {
  return {
    ...record,

    verificationId: record.verificationId.trim(),

    approvalStatus: "NOT APPROVED",
    dispatchAuthorized: false,

    reviewStatus:
      record.reviewStatus ||
      record.observations?.status ||
      "Draft",

    importedAt: new Date().toISOString()
  };
}

/* ==========================================================
   7. IMPORT RECORDS
   ========================================================== */

function importRecords(records) {
  let imported = 0;
  let duplicates = 0;
  let invalid = 0;

  for (const record of records) {
    if (!isValidReview(record)) {
      invalid++;
      continue;
    }

    const normalized = normalizeRecord(record);

    const exists = historyRecords.some(
      (existing) =>
        existing.verificationId === normalized.verificationId
    );

    if (exists) {
      duplicates++;
      continue;
    }

    historyRecords.push(normalized);
    imported++;
  }

  if (imported > 0 && !saveHistory()) {
    historyRecords = loadHistory();
    return;
  }

  renderHistory();

  showMessage(
    `Import completed. Added: ${imported}. ` +
    `Duplicates skipped: ${duplicates}. ` +
    `Invalid records: ${invalid}.`,
    imported > 0 ? "success" : "warning"
  );
}

async function handleJSONImport(file) {
  if (!file) return;

  if (!file.name.toLowerCase().endsWith(".json")) {
    showMessage("Please select a JSON file.", "danger");
    return;
  }

  if (file.size > CONFIG.MAX_IMPORT_SIZE) {
    showMessage(
      "JSON file must not exceed 5 MB.",
      "danger"
    );
    return;
  }

  try {
    const text = await file.text();
    const parsed = JSON.parse(text);

    let records;

    if (Array.isArray(parsed)) {
      records = parsed;
    } else if (
      parsed &&
      Array.isArray(parsed.records)
    ) {
      records = parsed.records;
    } else {
      records = [parsed];
    }

    importRecords(records);
  } catch (error) {
    console.error("JSON import failed:", error);

    showMessage(
      "Unable to import JSON. Please check the file format.",
      "danger"
    );
  }
}

/* ==========================================================
   8. EXPORT HISTORY
   ========================================================== */

function exportHistory() {
  if (!historyRecords.length) {
    showMessage(
      "There are no records available to export.",
      "warning"
    );
    return;
  }

  const exportData = {
    application: "ISTOS Order Verification System",
    exportType: "Order History Backup",
    exportedAt: new Date().toISOString(),
    recordCount: historyRecords.length,
    records: historyRecords
  };

  const blob = new Blob(
    [JSON.stringify(exportData, null, 2)],
    { type: "application/json" }
  );

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;

  link.download =
    `ISTOS-Order-History-${new Date()
      .toISOString()
      .slice(0, 10)}.json`;

  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);

  showMessage(
    "Order history backup downloaded successfully.",
    "success"
  );
}

/* ==========================================================
   9. FORMAT UTILITIES
   ========================================================== */

function formatDate(value) {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return date.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short"
  });
}

function getCustomer(record) {
  return (
    record.quotation?.customerName ||
    record.purchaseOrder?.customerName ||
    "Not specified"
  );
}

function getReviewStatus(record) {
  return (
    record.reviewStatus ||
    record.observations?.status ||
    "Draft"
  );
}

/* ==========================================================
   10. SUMMARY STATISTICS
   ========================================================== */

function updateSummary() {
  const total = historyRecords.length;

  const drafts = historyRecords.filter(
    (record) => getReviewStatus(record) === "Draft"
  ).length;

  const clarification = historyRecords.filter(
    (record) =>
      getReviewStatus(record) === "Clarification Required"
  ).length;

  /*
   * Approval workflow has not been implemented.
   * No locally stored record is dispatch-approved.
   */
  const approved = 0;

  elements.totalReviews.textContent = total;
  elements.draftReviews.textContent = drafts;
  elements.clarificationReviews.textContent = clarification;
  elements.approvedReviews.textContent = approved;
}

/* ==========================================================
   11. SEARCH AND FILTER
   ========================================================== */

function getFilteredRecords() {
  const searchText =
    elements.search?.value.trim().toLowerCase() || "";

  const statusFilter =
    elements.statusFilter?.value || "";

  return historyRecords.filter((record) => {
    const searchable = [
      record.verificationId,
      record.quotation?.customerName,
      record.purchaseOrder?.customerName,
      record.quotation?.quotationNumber,
      record.purchaseOrder?.poNumber
    ]
      .map((value) => String(value || ""))
      .join(" ")
      .toLowerCase();

    const matchesSearch =
      !searchText || searchable.includes(searchText);

    const matchesStatus =
      !statusFilter ||
      getReviewStatus(record) === statusFilter;

    return matchesSearch && matchesStatus;
  });
}

/* ==========================================================
   12. CREATE TABLE CELLS SAFELY
   ========================================================== */

function createCell(text) {
  const td = document.createElement("td");
  td.textContent = String(text ?? "");
  return td;
}

function createActionButton(label, action, id, danger = false) {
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
   13. RENDER HISTORY TABLE
   ========================================================== */

function renderHistory() {
  if (!elements.tableBody) return;

  updateSummary();

  const filtered = getFilteredRecords().sort(
    (a, b) =>
      new Date(b.savedAt || b.importedAt || 0) -
      new Date(a.savedAt || a.importedAt || 0)
  );

  elements.tableBody.replaceChildren();

  elements.count.textContent =
    `Showing ${filtered.length} of ${historyRecords.length} records`;

  elements.emptyState.hidden = filtered.length > 0;

  for (const record of filtered) {
    const row = document.createElement("tr");

    row.appendChild(createCell(record.verificationId));
    row.appendChild(createCell(getCustomer(record)));

    row.appendChild(
      createCell(
        record.quotation?.quotationNumber || "Not specified"
      )
    );

    row.appendChild(
      createCell(
        record.purchaseOrder?.poNumber || "Not specified"
      )
    );

    const statusCell = createCell(getReviewStatus(record));
    row.appendChild(statusCell);

    const approvalCell = createCell("NOT APPROVED");
    approvalCell.className = "history-status not-approved";
    row.appendChild(approvalCell);

    row.appendChild(
      createCell(
        formatDate(record.savedAt || record.importedAt)
      )
    );

    const actionsCell = document.createElement("td");
    const actions = document.createElement("div");
    actions.className = "history-actions";

    actions.appendChild(
      createActionButton(
        "Open",
        "open",
        record.verificationId
      )
    );

    actions.appendChild(
      createActionButton(
        "Download",
        "download",
        record.verificationId
      )
    );

    actions.appendChild(
      createActionButton(
        "Delete",
        "delete",
        record.verificationId,
        true
      )
    );

    actionsCell.appendChild(actions);
    row.appendChild(actionsCell);

    elements.tableBody.appendChild(row);
  }
}

/* ==========================================================
   14. OPEN PREVIOUS REVIEW
   ========================================================== */

function openReview(id) {
  const record = historyRecords.find(
    (item) => item.verificationId === id
  );

  if (!record) {
    showMessage("Review record not found.", "danger");
    return;
  }

  /*
   * Existing app.js restores reviews from sessionStorage.
   * Populate the expected storage keys.
   */

  const documentMetadata = {
    verificationId: record.verificationId,
    createdAt: record.savedAt || record.importedAt,
    status: "Pending Review",

    quotation: {
      filename:
        record.documents?.quotation?.filename ||
        "Previously imported quotation",
      fileSize:
        record.documents?.quotation?.fileSize || 0
    },

    purchaseOrder: {
      filename:
        record.documents?.purchaseOrder?.filename ||
        "Previously imported purchase order",
      fileSize:
        record.documents?.purchaseOrder?.fileSize || 0
    }
  };

  try {
    sessionStorage.setItem(
      CONFIG.DOCUMENT_KEY,
      JSON.stringify(documentMetadata)
    );

    sessionStorage.setItem(
      CONFIG.REVIEW_KEY,
      JSON.stringify(record)
    );

    window.location.href = CONFIG.REVIEW_PAGE;
  } catch (error) {
    console.error("Unable to open review:", error);

    showMessage(
      "Unable to open the review. Browser storage may be unavailable.",
      "danger"
    );
  }
}

/* ==========================================================
   15. DOWNLOAD INDIVIDUAL RECORD
   ========================================================== */

function downloadRecord(id) {
  const record = historyRecords.find(
    (item) => item.verificationId === id
  );

  if (!record) return;

  const blob = new Blob(
    [JSON.stringify(record, null, 2)],
    { type: "application/json" }
  );

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;

  const safeId = id.replace(/[^a-zA-Z0-9-_]/g, "_");

  link.download = `ISTOS-Review-${safeId}.json`;

  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ==========================================================
   16. DELETE RECORD
   ========================================================== */

function deleteRecord(id) {
  const confirmed = window.confirm(
    `Delete verification ${id} from this browser?\n\n` +
    "This cannot be undone unless you have a JSON backup."
  );

  if (!confirmed) return;

  const previousRecords = [...historyRecords];

  historyRecords = historyRecords.filter(
    (record) => record.verificationId !== id
  );

  if (!saveHistory()) {
    historyRecords = previousRecords;
    return;
  }

  renderHistory();

  showMessage(
    `Verification ${id} deleted from local history.`,
    "success"
  );
}

/* ==========================================================
   17. EVENT HANDLERS
   ========================================================== */

function initializeEvents() {
  elements.search?.addEventListener(
    "input",
    renderHistory
  );

  elements.statusFilter?.addEventListener(
    "change",
    renderHistory
  );

  elements.importButton?.addEventListener(
    "click",
    () => elements.importInput?.click()
  );

  elements.importInput?.addEventListener(
    "change",
    async (event) => {
      const file = event.target.files?.[0];

      await handleJSONImport(file);

      event.target.value = "";
    }
  );

  elements.exportButton?.addEventListener(
    "click",
    exportHistory
  );

  elements.tableBody?.addEventListener(
    "click",
    (event) => {
      const button = event.target.closest(
        "button[data-action]"
      );

      if (!button) return;

      const action = button.dataset.action;
      const id = button.dataset.id;

      if (action === "open") {
        openReview(id);
      }

      if (action === "download") {
        downloadRecord(id);
      }

      if (action === "delete") {
        deleteRecord(id);
      }
    }
  );
}

/* ==========================================================
   18. INITIALIZATION
   ========================================================== */

function initializeHistory() {
  historyRecords = loadHistory();

  initializeEvents();
  renderHistory();

  console.log(
    "ISTOS Order History initialized:",
    historyRecords.length,
    "records"
  );
}

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    initializeHistory
  );
} else {
  initializeHistory();
}
