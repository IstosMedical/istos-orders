/* ==========================================================
   ISTOS MEDICAL
   ORDER VERIFICATION SYSTEM

   File: js/app.js
   Version: 2.0
   ========================================================== */

"use strict";

import {
  auth,
  waitForAuth,
  loginWithGoogle,
  logout,
  saveOrder
} from "./firebase.js";

/* CONFIGURATION */

const CONFIG = {
  DOCUMENT_KEY: "istosOrderDocuments",
  REVIEW_KEY: "istosOrderReviewDraft",
  HISTORY_KEY: "istosOrderHistory",
  VERSION: "2.0"
};

/* DOM */

const byId = (id) => document.getElementById(id);

const form = byId("reviewForm");
const messageBox = byId("reviewMessage");

let currentDocuments = null;
let currentReview = null;
let dirty = false;
let initialized = false;

/* ==========================================================
   UTILITIES
   ========================================================== */

function parseJSON(text, fallback = null) {
  try {
    return text ? JSON.parse(text) : fallback;
  } catch {
    return fallback;
  }
}

function showMessage(text, type = "info") {
  if (!messageBox) return;

  messageBox.textContent = text;
  messageBox.className = `alert alert-${type}`;
  messageBox.style.display = "block";
}

function escapeHTML(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function dateString() {
  return new Date().toISOString().slice(0, 10);
}

function downloadFile(data, filename) {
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

/* ==========================================================
   AUTHENTICATION BAR
   ========================================================== */

function createAuthBar() {
  const container = document.createElement("div");

  container.className = "form-card";
  container.style.marginBottom = "20px";

  const status = document.createElement("p");
  status.style.marginBottom = "12px";

  const button = document.createElement("button");
  button.type = "button";
  button.className = "action-button";

  container.append(status, button);

  form?.before(container);

  function update() {
    const user = auth.currentUser;

    status.textContent = user
      ? `Connected: ${user.email}`
      : "Connect your authorized Google account to save shared records.";

    button.textContent = user
      ? "Disconnect Google"
      : "Continue with Google";
  }

  button.addEventListener("click", async () => {
    try {
      if (auth.currentUser) {
        await logout();
      } else {
        await loginWithGoogle();
      }

      update();
    } catch (error) {
      showMessage(error.message, "danger");
    }
  });

  return update;
}

/* ==========================================================
   LOAD SESSION
   ========================================================== */

function loadSession() {
  currentDocuments = parseJSON(
    sessionStorage.getItem(CONFIG.DOCUMENT_KEY)
  );

  if (
    !currentDocuments?.quotation ||
    !currentDocuments?.purchaseOrder
  ) {
    return false;
  }

  byId("verificationId").value =
    currentDocuments.verificationId ||
    `ISTOS-VERIFY-${Date.now()}`;

  byId("verificationStatus").value = "Pending Review";

  byId("quotationFilename").value =
    currentDocuments.quotation.filename || "";

  byId("poFilename").value =
    currentDocuments.purchaseOrder.filename || "";

  return true;
}

/* ==========================================================
   FORM DATA
   ========================================================== */

function captureFields() {
  const data = {};

  form.querySelectorAll("[name]").forEach((field) => {
    if (field.type === "checkbox") {
      data[field.name] = field.checked;
    } else if (field.type === "radio") {
      if (field.checked) {
        data[field.name] = field.value;
      }
    } else {
      data[field.name] = field.value.trim();
    }
  });

  return data;
}

function restoreFields(data) {
  Object.entries(data || {}).forEach(([name, value]) => {
    const field = form.elements.namedItem(name);

    if (!field) return;

    if (field.type === "checkbox") {
      field.checked = Boolean(value);
    } else {
      field.value = String(value ?? "");
    }
  });
}

function recordToFields(record) {
  const q = record.quotation || {};
  const p = record.purchaseOrder || {};

  return {
    quoteNumber: q.quotationNumber,
    quoteDate: q.quotationDate,
    quoteCustomer: q.customerName,
    quoteAddress: q.billingAddress,
    quoteAttention: q.kindAttention,
    quoteItems: q.materialDetails,
    quoteTotal: q.totalValue,
    quoteDiscount: q.discount,
    quotePayment: q.paymentTerms,
    quoteDelivery: q.deliveryTerms,
    quoteFreight: q.freight,
    quoteWarranty: q.warranty,
    quoteInstallation: q.installation,
    quoteConditions: q.otherConditions,

    poNumber: p.poNumber,
    poDate: p.poDate,
    poCustomer: p.customerName,
    poAddress: p.billingAddress,
    poDeliveryAddress: p.deliveryAddress,
    poItems: p.materialDetails,
    poTotal: p.totalValue,
    poDiscount: p.discount,
    poPayment: p.paymentTerms,
    poDelivery: p.deliveryTerms,
    poFreight: p.freight,
    poWarranty: p.warranty,
    poInstallation: p.installation,
    poConditions: p.otherConditions,

    reviewerName: record.reviewerName,
    reviewNotes: record.observations?.notes,
    reviewStatus: record.reviewStatus
  };
}

/* ==========================================================
   BUILD REVIEW RECORD
   ========================================================== */

function buildRecord() {
  const d = captureFields();

  return {
    application: "ISTOS Order Verification System",
    version: CONFIG.VERSION,

    verificationId: byId("verificationId").value,

    recordType: "Quotation vs Purchase Order Review",

    approvalStatus: "NOT APPROVED",
    dispatchAuthorized: false,

    reviewMode: "MANUAL",
    savedAt: new Date().toISOString(),

    documents: {
      quotation: {
        filename: currentDocuments.quotation.filename || "",
        fileSize: currentDocuments.quotation.fileSize || 0
      },
      purchaseOrder: {
        filename: currentDocuments.purchaseOrder.filename || "",
        fileSize: currentDocuments.purchaseOrder.fileSize || 0
      }
    },

    reviewStatus: d.reviewStatus || "Draft",
    reviewerName: d.reviewerName || "",

    quotation: {
      quotationNumber: d.quoteNumber || "",
      quotationDate: d.quoteDate || "",
      customerName: d.quoteCustomer || "",
      billingAddress: d.quoteAddress || "",
      kindAttention: d.quoteAttention || "",
      materialDetails: d.quoteItems || "",
      totalValue: d.quoteTotal || "",
      discount: d.quoteDiscount || "",
      paymentTerms: d.quotePayment || "",
      deliveryTerms: d.quoteDelivery || "",
      freight: d.quoteFreight || "",
      warranty: d.quoteWarranty || "",
      installation: d.quoteInstallation || "",
      otherConditions: d.quoteConditions || ""
    },

    purchaseOrder: {
      poNumber: d.poNumber || "",
      poDate: d.poDate || "",
      customerName: d.poCustomer || "",
      billingAddress: d.poAddress || "",
      deliveryAddress: d.poDeliveryAddress || "",
      materialDetails: d.poItems || "",
      totalValue: d.poTotal || "",
      discount: d.poDiscount || "",
      paymentTerms: d.poPayment || "",
      deliveryTerms: d.poDelivery || "",
      freight: d.poFreight || "",
      warranty: d.poWarranty || "",
      installation: d.poInstallation || "",
      otherConditions: d.poConditions || ""
    },

    observations: {
      reviewer: d.reviewerName || "",
      notes: d.reviewNotes || "",
      status: d.reviewStatus || "Draft"
    },

    rawFormData: d
  };
}

/* ==========================================================
   LOCAL BACKUP
   ========================================================== */

function saveLocalBackup(record) {
  try {
    const history = parseJSON(
      localStorage.getItem(CONFIG.HISTORY_KEY),
      []
    );

    if (!Array.isArray(history)) {
      throw new Error("Invalid local history.");
    }

    const index = history.findIndex(
      (item) => item.verificationId === record.verificationId
    );

    if (index >= 0) {
      history[index] = record;
    } else {
      history.push(record);
    }

    localStorage.setItem(
      CONFIG.HISTORY_KEY,
      JSON.stringify(history)
    );

    return true;
  } catch (error) {
    console.error("Local backup failed:", error);
    return false;
  }
}

/* ==========================================================
   SAVE REVIEW
   ========================================================== */

async function saveReview() {
  if (!currentDocuments) {
    showMessage("Please upload both documents first.", "warning");
    return;
  }

  const button = byId("saveReviewButton");
  const record = buildRecord();

  button.disabled = true;
  button.textContent = "Saving...";

  try {
    if (!auth.currentUser) {
      throw new Error(
        "Connect your authorized Google account before saving."
      );
    }

    await saveOrder(record);

    const backupSaved = saveLocalBackup(record);

    try {
      sessionStorage.setItem(
        CONFIG.REVIEW_KEY,
        JSON.stringify(record)
      );
    } catch (error) {
      console.warn("Session backup unavailable:", error);
    }

    currentReview = record;
    dirty = false;

    showMessage(
      backupSaved
        ? "Review saved to Firebase and local history successfully."
        : "Review saved to Firebase. Local backup was unavailable.",
      "success"
    );

  } catch (error) {
    console.error("Firebase save failed:", error);

    showMessage(
      `Shared save failed: ${error.message}. ` +
      "The review has not been confirmed as saved to Firebase.",
      "danger"
    );

  } finally {
    button.disabled = false;
    button.textContent = "💾 Save Review Draft";
  }
}

/* ==========================================================
   RESTORE SAVED RECORD
   ========================================================== */

function restoreDraft() {
  const record = parseJSON(
    sessionStorage.getItem(CONFIG.REVIEW_KEY)
  );

  if (
    !record ||
    record.verificationId !== byId("verificationId").value
  ) {
    return false;
  }

  restoreFields(
    record.rawFormData || recordToFields(record)
  );

  currentReview = record;
  return true;
}

/* ==========================================================
   JSON EXPORT
   ========================================================== */

function downloadJSON() {
  if (!currentDocuments) {
    showMessage("No review session available.", "warning");
    return;
  }

  const record = buildRecord();

  downloadFile(
    record,
    `ISTOS-Review-${record.verificationId}-${dateString()}.json`
  );

  showMessage(
    "JSON downloaded. This remains an unapproved review.",
    "success"
  );
}

/* ==========================================================
   PDF REPORT
   ========================================================== */

function downloadPDF() {
  if (!currentDocuments) {
    showMessage("No review session available.", "warning");
    return;
  }

  const record = buildRecord();
  const q = record.quotation;
  const p = record.purchaseOrder;

  const rows = [
    ["Document Number", q.quotationNumber, p.poNumber],
    ["Document Date", q.quotationDate, p.poDate],
    ["Customer", q.customerName, p.customerName],
    ["Billing Address", q.billingAddress, p.billingAddress],
    ["Attention / Delivery Address", q.kindAttention, p.deliveryAddress],
    ["Equipment / Materials", q.materialDetails, p.materialDetails],
    ["Total Including GST", q.totalValue, p.totalValue],
    ["Discount", q.discount, p.discount],
    ["Payment", q.paymentTerms, p.paymentTerms],
    ["Delivery", q.deliveryTerms, p.deliveryTerms],
    ["Freight", q.freight, p.freight],
    ["Warranty", q.warranty, p.warranty],
    ["Installation", q.installation, p.installation],
    ["Other Conditions", q.otherConditions, p.otherConditions]
  ];

  const tableRows = rows.map(([label, a, b]) => `
    <tr>
      <th>${escapeHTML(label)}</th>
      <td>${escapeHTML(a || "Not specified")}</td>
      <td>${escapeHTML(b || "Not specified")}</td>
    </tr>
  `).join("");

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>ISTOS Order Review</title>

<style>
@page { size: A4; margin: 15mm; }

body {
  font-family: Arial, sans-serif;
  font-size: 11px;
  color: #243047;
  line-height: 1.5;
}

h1 { color: #7042a5; font-size: 22px; }

h2 { margin-top: 25px; font-size: 15px; }

table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
}

th, td {
  border: 1px solid #dce1eb;
  padding: 9px;
  text-align: left;
  vertical-align: top;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

thead th {
  background: #7042a5;
  color: white;
}

tbody th { background: #f4f2f8; }

tr { break-inside: avoid; }

.notes {
  padding: 15px;
  background: #fff9e9;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.warning {
  margin-top: 25px;
  padding: 15px;
  border: 1px solid #dc2626;
  color: #991b1b;
  font-weight: bold;
}
</style>
</head>

<body>

<h1>ISTOS MEDICAL PRIVATE LIMITED</h1>

<p>Quotation vs Purchase Order Review Report</p>

<p>
<strong>Verification ID:</strong>
${escapeHTML(record.verificationId)}
<br>
<strong>Reviewed By:</strong>
${escapeHTML(record.reviewerName)}
<br>
<strong>Review Status:</strong>
${escapeHTML(record.reviewStatus)}
</p>

<h2>1. Document Review</h2>

<table>
<thead>
<tr>
<th>Parameter</th>
<th>ISTOS Quotation</th>
<th>Customer PO / WO</th>
</tr>
</thead>
<tbody>${tableRows}</tbody>
</table>

<h2>2. Reviewer Observations</h2>

<div class="notes">
${escapeHTML(record.observations.notes)}
</div>

<h2>3. Approval Status</h2>

<p>Approval: NOT APPROVED</p>
<p>Dispatch Authorized: NO</p>

<div class="warning">
INTERNAL REVIEW DRAFT ONLY.
This document does not authorize dispatch.
</div>

</body>
</html>`;

  const printWindow = window.open("", "_blank");

  if (!printWindow) {
    showMessage("Please allow pop-ups.", "warning");
    return;
  }

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();

  printWindow.addEventListener(
    "load",
    () => {
      printWindow.focus();
      printWindow.print();
    },
    { once: true }
  );
}

/* ==========================================================
   INITIALIZATION
   ========================================================== */

async function initialize() {
  if (!form || initialized) return;

  initialized = true;

  const updateAuthBar = createAuthBar();

  await waitForAuth();
  updateAuthBar();

  const sessionExists = loadSession();

  if (sessionExists) {
    const restored = restoreDraft();

    if (restored) {
      showMessage("Previous review restored.", "info");
    }
  } else {
    showMessage(
      "No upload session found. Open Order History or upload documents.",
      "warning"
    );
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
  });

  form.addEventListener("input", () => {
    dirty = true;
  });

  form.addEventListener("change", () => {
    dirty = true;
  });

  byId("saveReviewButton")?.addEventListener(
    "click",
    saveReview
  );

  byId("downloadReviewButton")?.addEventListener(
    "click",
    downloadJSON
  );

  byId("downloadPDFButton")?.addEventListener(
    "click",
    downloadPDF
  );
}

window.addEventListener("beforeunload", (event) => {
  if (!dirty) return;

  event.preventDefault();
  event.returnValue = "";
});

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initialize);
} else {
  initialize();
}
