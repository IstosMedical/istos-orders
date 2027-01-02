/* ==========================================================
   ISTOS MEDICAL PRIVATE LIMITED
   ORDER VERIFICATION & DISPATCH CONTROL SYSTEM

   File: js/app.js
   Version: 1.2

   FEATURES:
   - Manual quotation and PO review
   - Local order history
   - Save and update verification records
   - Restore previously saved reviews
   - JSON export
   - PDF print / Save as PDF
   - Unsaved changes protection

   IMPORTANT:
   - No automatic PDF extraction
   - No automatic comparison
   - No dispatch authorization
   - No Firebase database writes
   ========================================================== */

"use strict";

/* ==========================================================
   1. CONFIGURATION
   ========================================================== */

const CONFIG = {
  DOCUMENT_STORAGE_KEY: "istosOrderDocuments",
  REVIEW_STORAGE_KEY: "istosOrderReviewDraft",
  HISTORY_STORAGE_KEY: "istosOrderHistory",

  APP_VERSION: "1.2",
  DOWNLOAD_PREFIX: "ISTOS-Order-Review"
};

/* ==========================================================
   2. DOM ELEMENTS
   ========================================================== */

const reviewForm = document.getElementById("reviewForm");

const verificationIdField =
  document.getElementById("verificationId");

const verificationStatusField =
  document.getElementById("verificationStatus");

const quotationFilenameField =
  document.getElementById("quotationFilename");

const poFilenameField =
  document.getElementById("poFilename");

const saveReviewButton =
  document.getElementById("saveReviewButton");

const downloadReviewButton =
  document.getElementById("downloadReviewButton");

const downloadPDFButton =
  document.getElementById("downloadPDFButton");

const reviewMessage =
  document.getElementById("reviewMessage");

/* ==========================================================
   3. APPLICATION STATE
   ========================================================== */

let currentDocuments = null;
let currentReview = null;

let hasUnsavedChanges = false;
let isInitializing = true;

/* ==========================================================
   4. UTILITIES
   ========================================================== */

function safeJSONParse(value) {
  if (!value) return null;

  try {
    return JSON.parse(value);
  } catch (error) {
    console.error("JSON parsing failed:", error);
    return null;
  }
}

function showMessage(message, type = "info") {
  if (!reviewMessage) return;

  reviewMessage.textContent = message;
  reviewMessage.className = `alert alert-${type}`;
  reviewMessage.style.display = "block";
}

function getDateString() {
  return new Date().toISOString().slice(0, 10);
}

function generateVerificationId() {
  return `ISTOS-VERIFY-${Date.now()}`;
}

function escapeHTML(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function displayValue(value) {
  const text = String(value ?? "").trim();
  return escapeHTML(text || "Not specified");
}

/* ==========================================================
   5. LOAD DOCUMENT METADATA
   ========================================================== */

function loadDocumentMetadata() {
  try {
    const stored = sessionStorage.getItem(
      CONFIG.DOCUMENT_STORAGE_KEY
    );

    const metadata = safeJSONParse(stored);

    if (
      !metadata ||
      !metadata.quotation ||
      !metadata.purchaseOrder
    ) {
      return null;
    }

    return metadata;
  } catch (error) {
    console.error("Document metadata error:", error);
    return null;
  }
}

/* ==========================================================
   6. POPULATE SESSION INFORMATION
   ========================================================== */

function populateVerificationSession(metadata) {
  if (!metadata) {
    if (verificationIdField) {
      verificationIdField.value = "NO-UPLOAD-SESSION";
    }

    if (verificationStatusField) {
      verificationStatusField.value = "Upload Required";
    }

    if (quotationFilenameField) {
      quotationFilenameField.value = "No quotation selected";
    }

    if (poFilenameField) {
      poFilenameField.value = "No PO selected";
    }

    return;
  }

  if (verificationIdField) {
    verificationIdField.value =
      metadata.verificationId || generateVerificationId();
  }

  if (verificationStatusField) {
    verificationStatusField.value = "Pending Review";
  }

  if (quotationFilenameField) {
    quotationFilenameField.value =
      metadata.quotation.filename || "";
  }

  if (poFilenameField) {
    poFilenameField.value =
      metadata.purchaseOrder.filename || "";
  }
}

/* ==========================================================
   7. CAPTURE FORM DATA
   ========================================================== */

function captureFormData() {
  const data = {};

  if (!reviewForm) return data;

  const fields = reviewForm.querySelectorAll(
    "input[name], textarea[name], select[name]"
  );

  fields.forEach((field) => {
    if (!field.name) return;

    if (field.type === "checkbox") {
      data[field.name] = field.checked;
    } else if (field.type === "radio") {
      if (field.checked) {
        data[field.name] = field.value;
      }
    } else {
      data[field.name] = String(field.value ?? "").trim();
    }
  });

  return data;
}

/* ==========================================================
   8. RESTORE FORM DATA
   ========================================================== */

function restoreFormData(data) {
  if (!reviewForm || !data) return;

  Object.entries(data).forEach(([name, value]) => {
    const field = reviewForm.elements.namedItem(name);

    if (!field) return;

    if (field instanceof RadioNodeList) {
      field.value = String(value ?? "");
    } else if (field.type === "checkbox") {
      field.checked = Boolean(value);
    } else {
      field.value = String(value ?? "");
    }
  });
}

/* ==========================================================
   9. BUILD REVIEW RECORD
   ========================================================== */

function buildReviewRecord() {
  const data = captureFormData();

  return {
    application: "ISTOS Order Verification System",
    version: CONFIG.APP_VERSION,

    verificationId:
      verificationIdField?.value || generateVerificationId(),

    recordType: "Quotation vs Purchase Order Review",

    approvalStatus: "NOT APPROVED",
    dispatchAuthorized: false,

    reviewMode: "MANUAL",

    savedAt: new Date().toISOString(),

    documents: {
      quotation: {
        filename:
          currentDocuments?.quotation?.filename || "",
        fileSize:
          currentDocuments?.quotation?.fileSize || 0
      },

      purchaseOrder: {
        filename:
          currentDocuments?.purchaseOrder?.filename || "",
        fileSize:
          currentDocuments?.purchaseOrder?.fileSize || 0
      }
    },

    reviewStatus: data.reviewStatus || "Draft",
    reviewerName: data.reviewerName || "",

    quotation: {
      quotationNumber: data.quoteNumber || "",
      quotationDate: data.quoteDate || "",
      customerName: data.quoteCustomer || "",
      billingAddress: data.quoteAddress || "",
      kindAttention: data.quoteAttention || "",
      materialDetails: data.quoteItems || "",
      totalValue: data.quoteTotal || "",
      discount: data.quoteDiscount || "",
      paymentTerms: data.quotePayment || "",
      deliveryTerms: data.quoteDelivery || "",
      freight: data.quoteFreight || "",
      warranty: data.quoteWarranty || "",
      installation: data.quoteInstallation || "",
      otherConditions: data.quoteConditions || ""
    },

    purchaseOrder: {
      poNumber: data.poNumber || "",
      poDate: data.poDate || "",
      customerName: data.poCustomer || "",
      billingAddress: data.poAddress || "",
      deliveryAddress: data.poDeliveryAddress || "",
      materialDetails: data.poItems || "",
      totalValue: data.poTotal || "",
      discount: data.poDiscount || "",
      paymentTerms: data.poPayment || "",
      deliveryTerms: data.poDelivery || "",
      freight: data.poFreight || "",
      warranty: data.poWarranty || "",
      installation: data.poInstallation || "",
      otherConditions: data.poConditions || ""
    },

    observations: {
      reviewer: data.reviewerName || "",
      notes: data.reviewNotes || "",
      status: data.reviewStatus || "Draft"
    },

    rawFormData: data
  };
}

/* ==========================================================
   10. SAVE TO ORDER HISTORY
   ========================================================== */

function saveReviewToHistory(record) {
  try {
    const stored = localStorage.getItem(
      CONFIG.HISTORY_STORAGE_KEY
    );

    const history = stored ? JSON.parse(stored) : [];

    if (!Array.isArray(history)) {
      throw new Error("Invalid history format.");
    }

    const safeRecord = {
      ...record,
      approvalStatus: "NOT APPROVED",
      dispatchAuthorized: false
    };

    const index = history.findIndex(
      (item) =>
        item.verificationId === safeRecord.verificationId
    );

    if (index >= 0) {
      history[index] = safeRecord;
    } else {
      history.push(safeRecord);
    }

    localStorage.setItem(
      CONFIG.HISTORY_STORAGE_KEY,
      JSON.stringify(history)
    );

    return true;
  } catch (error) {
    console.error("History save failed:", error);
    return false;
  }
}

/* ==========================================================
   11. SAVE REVIEW DRAFT
   ========================================================== */

function saveReviewDraft() {
  if (!currentDocuments) {
    showMessage(
      "Please upload both documents first.",
      "warning"
    );
    return false;
  }

  try {
    const record = buildReviewRecord();

    // Save to history first
    if (!saveReviewToHistory(record)) {
      throw new Error("Unable to save Order History.");
    }

    // Save current session
    sessionStorage.setItem(
      CONFIG.REVIEW_STORAGE_KEY,
      JSON.stringify(record)
    );

    currentReview = record;
    hasUnsavedChanges = false;

    showMessage(
      "Review saved successfully! It is now available in Order History.",
      "success"
    );

    return true;
  } catch (error) {
    console.error("Review save failed:", error);

    showMessage(
      "Unable to save review. Please check browser storage.",
      "danger"
    );

    return false;
  }
}

/* ==========================================================
   12. RESTORE OLD / IMPORTED RECORDS
   ========================================================== */

function convertRecordToFormData(record) {
  const q = record.quotation || {};
  const p = record.purchaseOrder || {};

  return {
    quoteNumber: q.quotationNumber || "",
    quoteDate: q.quotationDate || "",
    quoteCustomer: q.customerName || "",
    quoteAddress: q.billingAddress || "",
    quoteAttention: q.kindAttention || "",
    quoteItems: q.materialDetails || "",
    quoteTotal: q.totalValue || "",
    quoteDiscount: q.discount || "",
    quotePayment: q.paymentTerms || "",
    quoteDelivery: q.deliveryTerms || "",
    quoteFreight: q.freight || "",
    quoteWarranty: q.warranty || "",
    quoteInstallation: q.installation || "",
    quoteConditions: q.otherConditions || "",

    poNumber: p.poNumber || "",
    poDate: p.poDate || "",
    poCustomer: p.customerName || "",
    poAddress: p.billingAddress || "",
    poDeliveryAddress: p.deliveryAddress || "",
    poItems: p.materialDetails || "",
    poTotal: p.totalValue || "",
    poDiscount: p.discount || "",
    poPayment: p.paymentTerms || "",
    poDelivery: p.deliveryTerms || "",
    poFreight: p.freight || "",
    poWarranty: p.warranty || "",
    poInstallation: p.installation || "",
    poConditions: p.otherConditions || "",

    reviewerName: record.reviewerName || "",
    reviewNotes: record.observations?.notes || "",
    reviewStatus: record.reviewStatus || "Draft"
  };
}

function loadSavedReviewDraft() {
  try {
    const stored = sessionStorage.getItem(
      CONFIG.REVIEW_STORAGE_KEY
    );

    const record = safeJSONParse(stored);

    if (!record) return false;

    if (
      record.verificationId !==
      verificationIdField?.value
    ) {
      return false;
    }

    restoreFormData(
      record.rawFormData ||
      convertRecordToFormData(record)
    );

    currentReview = record;
    hasUnsavedChanges = false;

    return true;
  } catch (error) {
    console.error("Restore failed:", error);
    return false;
  }
}

/* ==========================================================
   13. DOWNLOAD JSON
   ========================================================== */

function downloadJSON() {
  if (!currentDocuments) {
    showMessage("Please upload documents first.", "warning");
    return;
  }

  const record = buildReviewRecord();

  const blob = new Blob(
    [JSON.stringify(record, null, 2)],
    { type: "application/json" }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  const safeId = record.verificationId.replace(
    /[^a-zA-Z0-9-_]/g,
    "_"
  );

  link.href = url;
  link.download =
    `${CONFIG.DOWNLOAD_PREFIX}-${safeId}-${getDateString()}.json`;

  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);

  showMessage(
    "JSON downloaded. This is an unverified review.",
    "success"
  );
}

/* ==========================================================
   14. PDF REPORT GENERATOR
   ========================================================== */

function downloadReviewPDF() {
  if (!currentDocuments) {
    showMessage(
      "Please upload documents first.",
      "warning"
    );
    return;
  }

  const review = buildReviewRecord();
  const q = review.quotation;
  const p = review.purchaseOrder;

  const rows = [
    ["Document Number", q.quotationNumber, p.poNumber],
    ["Document Date", q.quotationDate, p.poDate],
    ["Customer", q.customerName, p.customerName],
    ["Billing Address", q.billingAddress, p.billingAddress],
    ["Kind Attention / Delivery Address",
      q.kindAttention, p.deliveryAddress],
    ["Equipment / Materials",
      q.materialDetails, p.materialDetails],
    ["Total Value Including GST",
      q.totalValue, p.totalValue],
    ["Discount", q.discount, p.discount],
    ["Payment Terms", q.paymentTerms, p.paymentTerms],
    ["Delivery Terms", q.deliveryTerms, p.deliveryTerms],
    ["Freight", q.freight, p.freight],
    ["Warranty", q.warranty, p.warranty],
    ["Installation & Training",
      q.installation, p.installation],
    ["Other Conditions",
      q.otherConditions, p.otherConditions]
  ];

  const tableRows = rows.map(([label, quote, po]) => `
    <tr>
      <th>${escapeHTML(label)}</th>
      <td>${displayValue(quote)}</td>
      <td>${displayValue(po)}</td>
    </tr>
  `).join("");

  const html = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <title>ISTOS Order Review</title>

      <style>
        @page {
          size: A4;
          margin: 15mm;
        }

        body {
          font-family: Arial, sans-serif;
          font-size: 11px;
          color: #243047;
          line-height: 1.5;
        }

        .header {
          border-bottom: 3px solid #7042a5;
          padding-bottom: 15px;
          margin-bottom: 20px;
        }

        .company {
          color: #7042a5;
          font-size: 22px;
          font-weight: bold;
        }

        .subtitle {
          color: #65738a;
        }

        .meta {
          background: #f5f1fa;
          padding: 14px;
          margin-bottom: 20px;
        }

        h2 {
          font-size: 15px;
          margin-top: 25px;
        }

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

        tbody th {
          background: #f4f2f8;
          width: 22%;
        }

        tr {
          break-inside: avoid;
        }

        .notes {
          background: #fff9e9;
          padding: 15px;
          border: 1px solid #ead9a5;
          white-space: pre-wrap;
          overflow-wrap: anywhere;
        }

        .warning {
          border: 1px solid #dc2626;
          color: #991b1b;
          padding: 15px;
          margin-top: 25px;
          font-weight: bold;
        }

        .footer {
          margin-top: 30px;
          font-size: 10px;
          color: #65738a;
        }
      </style>
    </head>

    <body>
      <div class="header">
        <div class="company">
          ISTOS MEDICAL PRIVATE LIMITED
        </div>
        <div class="subtitle">
          Quotation vs Purchase Order Review Report
        </div>
      </div>

      <div class="meta">
        <strong>Verification ID:</strong>
        ${displayValue(review.verificationId)}
        <br>
        <strong>Reviewed By:</strong>
        ${displayValue(review.reviewerName)}
        <br>
        <strong>Review Status:</strong>
        ${displayValue(review.reviewStatus)}
        <br>
        <strong>Generated On:</strong>
        ${displayValue(new Date().toLocaleString("en-IN"))}
      </div>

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
        ${displayValue(review.observations.notes)}
      </div>

      <h2>3. Approval Status</h2>

      <p><strong>Approval:</strong> NOT APPROVED</p>
      <p><strong>Dispatch Authorized:</strong> NO</p>

      <div class="warning">
        INTERNAL REVIEW DRAFT ONLY.
        This document does not authorize dispatch.
        Commercial variations require approval.
      </div>

      <div class="footer">
        ISTOS MEDICAL PRIVATE LIMITED<br>
        Generated from ISTOS Order Verification System.
      </div>
    </body>
    </html>
  `;

  const printWindow = window.open("", "_blank");

  if (!printWindow) {
    showMessage(
      "Please allow pop-ups to print the PDF report.",
      "warning"
    );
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
   15. UNSAVED CHANGES
   ========================================================== */

function markUnsavedChanges() {
  if (!isInitializing) {
    hasUnsavedChanges = true;
  }
}

function initializeChangeTracking() {
  if (!reviewForm) return;

  reviewForm.addEventListener(
    "input",
    markUnsavedChanges
  );

  reviewForm.addEventListener(
    "change",
    markUnsavedChanges
  );
}

window.addEventListener("beforeunload", (event) => {
  if (!hasUnsavedChanges) return;

  event.preventDefault();
  event.returnValue = "";
});

/* ==========================================================
   16. BUTTON EVENTS
   ========================================================== */

reviewForm?.addEventListener("submit", (event) => {
  event.preventDefault();
});

saveReviewButton?.addEventListener(
  "click",
  saveReviewDraft
);

downloadReviewButton?.addEventListener(
  "click",
  downloadJSON
);

downloadPDFButton?.addEventListener(
  "click",
  downloadReviewPDF
);

/* ==========================================================
   17. INITIALIZE APPLICATION
   ========================================================== */

function initializeReviewApplication() {
  if (!reviewForm) {
    console.error("Review form not found.");
    return;
  }

  currentDocuments = loadDocumentMetadata();

  populateVerificationSession(currentDocuments);

  const restored = loadSavedReviewDraft();

  initializeChangeTracking();

  isInitializing = false;
  hasUnsavedChanges = false;

  if (!currentDocuments) {
    showMessage(
      "No upload session found. Please upload both PDFs.",
      "warning"
    );
  } else if (restored) {
    showMessage(
      "Previously saved review restored successfully.",
      "info"
    );
  }

  console.log(
    "ISTOS Order Verification v1.2 initialized."
  );
}

/* ==========================================================
   18. START
   ========================================================== */

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    initializeReviewApplication
  );
} else {
  initializeReviewApplication();
}
