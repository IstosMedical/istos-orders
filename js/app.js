/* ISTOS Order Verification v2.1
   Review, Firebase Save, JSON and PDF Export */

"use strict";

import { saveOrder } from "./firebase.js";

const CONFIG = {
  DOCUMENT_KEY: "istosOrderDocuments",
  REVIEW_KEY: "istosOrderReviewDraft",
  HISTORY_KEY: "istosOrderHistory"
};

const byId = id => document.getElementById(id);

const form = byId("reviewForm");
const messageBox = byId("reviewMessage");

let documents = null;
let dirty = false;

function parseJSON(text, fallback = null) {
  try {
    return text ? JSON.parse(text) : fallback;
  } catch {
    return fallback;
  }
}

function message(text, type = "info") {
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

function captureFields() {
  const data = {};

  form.querySelectorAll("[name]").forEach(field => {
    if (field.type === "checkbox") {
      data[field.name] = field.checked;
    } else if (field.type === "radio") {
      if (field.checked) data[field.name] = field.value;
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

function buildRecord() {
  const d = captureFields();

  return {
    application: "ISTOS Order Verification System",
    version: "2.1",
    verificationId: byId("verificationId").value,
    recordType: "Quotation vs Purchase Order Review",
    approvalStatus: "NOT APPROVED",
    dispatchAuthorized: false,
    reviewMode: "MANUAL",
    savedAt: new Date().toISOString(),

    documents: {
      quotation: {
        filename: documents.quotation.filename || "",
        fileSize: documents.quotation.fileSize || 0
      },
      purchaseOrder: {
        filename: documents.purchaseOrder.filename || "",
        fileSize: documents.purchaseOrder.fileSize || 0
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

function saveLocalBackup(record) {
  try {
    const history = parseJSON(
      localStorage.getItem(CONFIG.HISTORY_KEY), []
    );

    if (!Array.isArray(history)) return false;

    const index = history.findIndex(
      item => item.verificationId === record.verificationId
    );

    if (index >= 0) history[index] = record;
    else history.push(record);

    localStorage.setItem(
      CONFIG.HISTORY_KEY,
      JSON.stringify(history)
    );

    return true;
  } catch (error) {
    console.warn("Local backup failed:", error);
    return false;
  }
}

async function saveReview() {
  if (!documents) {
    message("Please upload both documents first.", "warning");
    return;
  }

  const button = byId("saveReviewButton");
  button.disabled = true;
  button.textContent = "Saving to Firebase...";

  try {
    const record = buildRecord();

    await saveOrder(record);

    const localSaved = saveLocalBackup(record);

    try {
      sessionStorage.setItem(
        CONFIG.REVIEW_KEY,
        JSON.stringify(record)
      );
    } catch (error) {
      console.warn("Session backup failed:", error);
    }

    dirty = false;

    message(
      localSaved
        ? "Review saved to shared Firebase history and local backup."
        : "Review saved to Firebase. Local backup unavailable.",
      "success"
    );

  } catch (error) {
    console.error(error);

    message(
      `Firebase save failed: ${error.message}`,
      "danger"
    );
  } finally {
    button.disabled = false;
    button.textContent = "💾 Save Review Draft";
  }
}

function downloadJSON() {
  if (!documents) {
    message("No review session found.", "warning");
    return;
  }

  const record = buildRecord();

  downloadObject(
    record,
    `ISTOS-Review-${record.verificationId}.json`
  );
}

function downloadObject(data, filename) {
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

function downloadPDF() {
  if (!documents) {
    message("No review session found.", "warning");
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
    ["Attention / Shipping Address", q.kindAttention, p.deliveryAddress],
    ["Materials", q.materialDetails, p.materialDetails],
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
  color: #243047;
  font-size: 11px;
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
thead th { background: #7042a5; color: white; }
tbody th { background: #f4f2f8; }
tr { break-inside: avoid; }
.notes {
  padding: 15px;
  background: #fff9e9;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.warning {
  padding: 15px;
  margin-top: 25px;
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
${escapeHTML(record.verificationId)}<br>
<strong>Reviewed By:</strong>
${escapeHTML(record.reviewerName)}<br>
<strong>Status:</strong>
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
    message("Please allow pop-ups for PDF printing.", "warning");
    return;
  }

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();

  const printReport = () => {
    printWindow.focus();
    printWindow.print();
  };

  if (printWindow.document.readyState === "complete") {
    printReport();
  } else {
    printWindow.addEventListener(
      "load",
      printReport,
      { once: true }
    );
  }
}

function initialize() {
  if (!form) return;

  documents = parseJSON(
    sessionStorage.getItem(CONFIG.DOCUMENT_KEY)
  );

  if (!documents?.quotation || !documents?.purchaseOrder) {
    message(
      "No upload session found. Open a saved record from Order History or upload documents.",
      "warning"
    );
    return;
  }

  byId("verificationId").value =
    documents.verificationId ||
    `ISTOS-VERIFY-${Date.now()}`;

  byId("verificationStatus").value = "Pending Review";

  byId("quotationFilename").value =
    documents.quotation.filename || "";

  byId("poFilename").value =
    documents.purchaseOrder.filename || "";

  const saved = parseJSON(
    sessionStorage.getItem(CONFIG.REVIEW_KEY)
  );

  if (
    saved &&
    saved.verificationId === byId("verificationId").value
  ) {
    restoreFields(
      saved.rawFormData || recordToFields(saved)
    );
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
  });

  form.addEventListener("input", () => {
    dirty = true;
  });

  form.addEventListener("change", () => {
    dirty = true;
  });

  byId("saveReviewButton")?.addEventListener(
    "click", saveReview
  );

  byId("downloadReviewButton")?.addEventListener(
    "click", downloadJSON
  );

  byId("downloadPDFButton")?.addEventListener(
    "click", downloadPDF
  );
}

window.addEventListener("beforeunload", event => {
  if (!dirty) return;

  event.preventDefault();
  event.returnValue = "";
});

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initialize);
} else {
  initialize();
}
