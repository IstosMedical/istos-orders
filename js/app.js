/* ==========================================================
   ISTOS MEDICAL PRIVATE LIMITED
   ORDER VERIFICATION & DISPATCH CONTROL SYSTEM

   File: js/app.js
   Version: 1.0

   PURPOSE:
   - Initialize document review screen
   - Retrieve quotation and PO metadata
   - Generate verification session details
   - Capture quotation and PO review fields
   - Save and restore review drafts
   - Download review data as JSON
   - Prevent accidental data loss

   IMPORTANT:
   This is a manual review prototype.
   No automated PDF extraction or dispatch approval.
   ========================================================== */

"use strict";


/* ==========================================================
   1. APPLICATION CONFIGURATION
   ========================================================== */

const CONFIG = {

  DOCUMENT_STORAGE_KEY:
    "istosOrderDocuments",

  REVIEW_STORAGE_KEY:
    "istosOrderReviewDraft",

  APP_VERSION:
    "1.0",

  DOWNLOAD_PREFIX:
    "ISTOS-Order-Review"

};


/* ==========================================================
   2. DOM ELEMENTS
   ========================================================== */

const reviewForm =
  document.getElementById("reviewForm");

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
   4. UTILITY FUNCTIONS
   ========================================================== */


/**
 * Get an element by ID.
 *
 * @param {string} id
 * @returns {HTMLElement|null}
 */

function byId(id) {

  return document.getElementById(id);

}


/**
 * Safely parse JSON.
 *
 * @param {string|null} value
 * @returns {object|null}
 */

function safeJSONParse(value) {

  if (!value) return null;

  try {

    return JSON.parse(value);

  } catch (error) {

    console.error(
      "JSON parsing failed:",
      error
    );

    return null;

  }

}


/**
 * Display application message.
 *
 * @param {string} message
 * @param {string} type
 */

function showMessage(message, type = "info") {

  if (!reviewMessage) return;

  reviewMessage.textContent = message;

  reviewMessage.className =
    `alert alert-${type}`;

  reviewMessage.style.display = "block";

  reviewMessage.scrollIntoView({

    behavior: "smooth",

    block: "nearest"

  });

}


/**
 * Hide application message.
 */

function hideMessage() {

  if (!reviewMessage) return;

  reviewMessage.textContent = "";

  reviewMessage.style.display = "none";

}


/**
 * Format date for filenames.
 *
 * @returns {string}
 */

function getDateString() {

  const now = new Date();

  const year = now.getFullYear();

  const month =
    String(now.getMonth() + 1).padStart(2, "0");

  const day =
    String(now.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;

}


/**
 * Generate a fallback verification reference.
 *
 * @returns {string}
 */

function generateVerificationId() {

  return `ISTOS-VERIFY-${Date.now()}`;

}


/* ==========================================================
   5. LOAD DOCUMENT METADATA
   ========================================================== */


/**
 * Retrieve uploaded document metadata.
 *
 * @returns {object|null}
 */

function loadDocumentMetadata() {

  try {

    const storedData =
      sessionStorage.getItem(
        CONFIG.DOCUMENT_STORAGE_KEY
      );

    const metadata =
      safeJSONParse(storedData);

    if (!metadata) {

      console.warn(
        "No document metadata found."
      );

      return null;

    }

    if (
      !metadata.quotation ||
      !metadata.purchaseOrder
    ) {

      console.warn(
        "Document metadata is incomplete."
      );

      return null;

    }

    return metadata;

  } catch (error) {

    console.error(
      "Unable to load document metadata:",
      error
    );

    return null;

  }

}


/* ==========================================================
   6. POPULATE VERIFICATION SESSION
   ========================================================== */


/**
 * Display verification details.
 *
 * @param {object|null} metadata
 */

function populateVerificationSession(metadata) {

  if (!metadata) {

    if (verificationIdField) {

      verificationIdField.value =
        "NO-UPLOAD-SESSION";

    }

    if (verificationStatusField) {

      verificationStatusField.value =
        "Upload Required";

    }

    if (quotationFilenameField) {

      quotationFilenameField.value =
        "No quotation selected";

    }

    if (poFilenameField) {

      poFilenameField.value =
        "No purchase order selected";

    }

    return;

  }


  if (verificationIdField) {

    verificationIdField.value =
      metadata.verificationId ||
      generateVerificationId();

  }


  if (verificationStatusField) {

    verificationStatusField.value =
      "Pending Review";

  }


  if (quotationFilenameField) {

    quotationFilenameField.value =
      metadata.quotation.filename ||
      "Unknown quotation";

  }


  if (poFilenameField) {

    poFilenameField.value =
      metadata.purchaseOrder.filename ||
      "Unknown purchase order";

  }

}


/* ==========================================================
   7. CAPTURE FORM DATA
   ========================================================== */


/**
 * Read all named fields from reviewForm.
 *
 * @returns {object}
 */

function captureFormData() {

  const formData = {};

  if (!reviewForm) return formData;


  const fields =
    reviewForm.querySelectorAll(
      "input[name], textarea[name], select[name]"
    );


  fields.forEach((field) => {

    const name = field.name;

    if (!name) return;


    if (field.type === "checkbox") {

      formData[name] = field.checked;

    } else if (field.type === "radio") {

      if (field.checked) {

        formData[name] = field.value;

      }

    } else {

      formData[name] =
        String(field.value || "").trim();

    }

  });


  return formData;

}


/* ==========================================================
   8. RESTORE FORM DATA
   ========================================================== */


/**
 * Populate form fields from saved data.
 *
 * @param {object} data
 */

function restoreFormData(data) {

  if (!reviewForm || !data) return;


  Object.entries(data).forEach(
    ([fieldName, value]) => {

      const field =
        reviewForm.elements.namedItem(
          fieldName
        );

      if (!field) return;


      if (field.type === "checkbox") {

        field.checked = Boolean(value);

      } else if (field.type === "radio") {

        const radioGroup =
          reviewForm.querySelectorAll(
            `input[name="${fieldName}"]`
          );

        radioGroup.forEach((radio) => {

          radio.checked =
            radio.value === value;

        });

      } else {

        field.value =
          value == null ? "" : String(value);

      }

    }
  );

}


/* ==========================================================
   9. BUILD REVIEW RECORD
   ========================================================== */


/**
 * Create the complete review record.
 *
 * @returns {object}
 */

function buildReviewRecord() {

  const reviewData =
    captureFormData();


  const verificationId =
    verificationIdField?.value ||
    generateVerificationId();


  return {

    application:
      "ISTOS Order Verification System",

    version:
      CONFIG.APP_VERSION,

    verificationId,

    recordType:
      "Quotation vs Purchase Order Review",

    approvalStatus:
      "NOT APPROVED",

    dispatchAuthorized:
      false,

    reviewMode:
      "MANUAL",

    savedAt:
      new Date().toISOString(),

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

    reviewStatus:
      reviewData.reviewStatus || "Draft",

    reviewerName:
      reviewData.reviewerName || "",

    quotation: {

      quotationNumber:
        reviewData.quoteNumber || "",

      quotationDate:
        reviewData.quoteDate || "",

      customerName:
        reviewData.quoteCustomer || "",

      billingAddress:
        reviewData.quoteAddress || "",

      kindAttention:
        reviewData.quoteAttention || "",

      materialDetails:
        reviewData.quoteItems || "",

      totalValue:
        reviewData.quoteTotal || "",

      discount:
        reviewData.quoteDiscount || "",

      paymentTerms:
        reviewData.quotePayment || "",

      deliveryTerms:
        reviewData.quoteDelivery || "",

      freight:
        reviewData.quoteFreight || "",

      warranty:
        reviewData.quoteWarranty || "",

      installation:
        reviewData.quoteInstallation || "",

      otherConditions:
        reviewData.quoteConditions || ""

    },

    purchaseOrder: {

      poNumber:
        reviewData.poNumber || "",

      poDate:
        reviewData.poDate || "",

      customerName:
        reviewData.poCustomer || "",

      billingAddress:
        reviewData.poAddress || "",

      deliveryAddress:
        reviewData.poDeliveryAddress || "",

      materialDetails:
        reviewData.poItems || "",

      totalValue:
        reviewData.poTotal || "",

      discount:
        reviewData.poDiscount || "",

      paymentTerms:
        reviewData.poPayment || "",

      deliveryTerms:
        reviewData.poDelivery || "",

      freight:
        reviewData.poFreight || "",

      warranty:
        reviewData.poWarranty || "",

      installation:
        reviewData.poInstallation || "",

      otherConditions:
        reviewData.poConditions || ""

    },

    observations: {

      reviewer:
        reviewData.reviewerName || "",

      notes:
        reviewData.reviewNotes || "",

      status:
        reviewData.reviewStatus || "Draft"

    },

    rawFormData:
      reviewData

  };

}


/* ==========================================================
   10. SAVE REVIEW DRAFT
   ========================================================== */


/**
 * Save review data in browser session storage.
 *
 * @returns {boolean}
 */

function saveReviewDraft() {

  if (!currentDocuments) {

    showMessage(
      "Please upload both documents before saving a review.",
      "warning"
    );

    return false;

  }


  try {

    const reviewRecord =
      buildReviewRecord();


    sessionStorage.setItem(

      CONFIG.REVIEW_STORAGE_KEY,

      JSON.stringify(reviewRecord)

    );


    currentReview = reviewRecord;

    hasUnsavedChanges = false;


    showMessage(
      "Review draft saved successfully in this browser session.",
      "success"
    );


    console.log(
      "Review draft saved:",
      reviewRecord.verificationId
    );


    return true;

  } catch (error) {

    console.error(
      "Unable to save review:",
      error
    );


    showMessage(
      "Unable to save review draft. Please check browser storage settings.",
      "danger"
    );


    return false;

  }

}


/* ==========================================================
   11. LOAD SAVED REVIEW DRAFT
   ========================================================== */


/**
 * Restore an existing review draft.
 *
 * @returns {boolean}
 */

function loadSavedReviewDraft() {

  try {

    const storedReview =
      sessionStorage.getItem(
        CONFIG.REVIEW_STORAGE_KEY
      );


    const savedReview =
      safeJSONParse(storedReview);


    if (!savedReview) {

      return false;

    }


    const currentId =
      verificationIdField?.value || "";


    /*
     * Restore only when the saved draft belongs
     * to the same verification session.
     */

    if (
      savedReview.verificationId !== currentId
    ) {

      console.log(
        "Saved draft belongs to another verification session."
      );

      return false;

    }


    if (savedReview.rawFormData) {

      restoreFormData(
        savedReview.rawFormData
      );

    }


    currentReview = savedReview;

    hasUnsavedChanges = false;


    console.log(
      "Saved review draft restored."
    );


    return true;

  } catch (error) {

    console.error(
      "Unable to restore review:",
      error
    );

    return false;

  }

}


/* ==========================================================
   12. DOWNLOAD REVIEW DATA
   ========================================================== */


/**
 * Download the current review as JSON.
 */

function downloadReviewData() {

  if (!currentDocuments) {

    showMessage(
      "Please upload the quotation and purchase order first.",
      "warning"
    );

    return;

  }


  try {

    const reviewRecord =
      buildReviewRecord();


    const jsonData =
      JSON.stringify(
        reviewRecord,
        null,
        2
      );


    const blob =
      new Blob(
        [jsonData],
        {
          type: "application/json"
        }
      );


    const downloadUrl =
      URL.createObjectURL(blob);


    const link =
      document.createElement("a");


    const safeVerificationId =
      reviewRecord.verificationId.replace(
        /[^a-zA-Z0-9-_]/g,
        "_"
      );


    link.href = downloadUrl;

    link.download =
      `${CONFIG.DOWNLOAD_PREFIX}-${safeVerificationId}-${getDateString()}.json`;


    document.body.appendChild(link);

    link.click();

    link.remove();


    setTimeout(() => {

      URL.revokeObjectURL(
        downloadUrl
      );

    }, 1000);


    showMessage(
      "Review data downloaded successfully. This file is an unverified draft, not a dispatch authorization.",
      "success"
    );


    console.log(
      "Review data downloaded."
    );

  } catch (error) {

    console.error(
      "Download failed:",
      error
    );


    showMessage(
      "Unable to download review data.",
      "danger"
    );

  }

}


/* ==========================================================
   13. TRACK UNSAVED CHANGES
   ========================================================== */


/**
 * Mark the form as modified.
 */

function markUnsavedChanges() {

  if (isInitializing) return;

  hasUnsavedChanges = true;

}


/**
 * Attach change tracking to the review form.
 */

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


/* ==========================================================
   14. PREVENT ACCIDENTAL NAVIGATION
   ========================================================== */

window.addEventListener(
  "beforeunload",
  (event) => {

    if (!hasUnsavedChanges) return;

    event.preventDefault();

    event.returnValue = "";

  }
);


/* ==========================================================
   15. PREVENT DEFAULT FORM SUBMISSION
   ========================================================== */

if (reviewForm) {

  reviewForm.addEventListener(
    "submit",
    (event) => {

      event.preventDefault();

    }
  );

}


/* ==========================================================
   16. BUTTON EVENT HANDLERS
   ========================================================== */

if (saveReviewButton) {

  saveReviewButton.addEventListener(
    "click",
    () => {

      saveReviewDraft();

    }
  );

}


if (downloadReviewButton) {

  downloadReviewButton.addEventListener(
    "click",
    () => {

      downloadReviewData();

    }
  );

}


/* ==========================================================
   17. INITIALIZE APPLICATION
   ========================================================== */


/**
 * Initialize the document review application.
 */

function initializeReviewApplication() {

  console.log(
    "Initializing ISTOS Order Verification Review..."
  );


  if (!reviewForm) {

    console.error(
      "Review form not found."
    );

    return;

  }


  /*
   * Load uploaded document metadata.
   */

  currentDocuments =
    loadDocumentMetadata();


  /*
   * Populate verification session fields.
   */

  populateVerificationSession(
    currentDocuments
  );


  /*
   * Restore saved review draft.
   */

  const restored =
    loadSavedReviewDraft();


  /*
   * Initialize change tracking.
   */

  initializeChangeTracking();


  /*
   * Mark initialization complete.
   */

  isInitializing = false;

  hasUnsavedChanges = false;


  /*
   * Display appropriate message.
   */

  if (!currentDocuments) {

    showMessage(
      "No valid upload session was found. Please return to the Upload Documents page and select both PDFs.",
      "warning"
    );

  } else if (restored) {

    showMessage(
      "Your previously saved review draft has been restored.",
      "info"
    );

  }


  console.log(
    "ISTOS Review Application Initialized."
  );

}


/* ==========================================================
   18. START APPLICATION
   ========================================================== */

if (document.readyState === "loading") {

  document.addEventListener(
    "DOMContentLoaded",
    initializeReviewApplication
  );

} else {

  initializeReviewApplication();

}

/* ==========================================================
   ISTOS MEDICAL
   PDF REVIEW REPORT GENERATOR
   Version 1.1
   ========================================================== */

function downloadReviewPDF() {

  if (!currentDocuments) {

    showMessage(
      "Please upload quotation and PO documents first.",
      "warning"
    );

    return;
  }

  const review = buildReviewRecord();

  // Escape user-entered text before inserting into HTML.
  function escapeHTML(value) {

    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  }

  function display(value) {

    const text = String(value ?? "").trim();

    return escapeHTML(text || "Not specified");

  }

  function row(label, quotation, purchaseOrder) {

    return `
      <tr>
        <th>${escapeHTML(label)}</th>
        <td>${display(quotation)}</td>
        <td>${display(purchaseOrder)}</td>
      </tr>
    `;

  }

  const quote = review.quotation;
  const po = review.purchaseOrder;

  const reportHTML = `
    <!DOCTYPE html>
    <html lang="en">

    <head>

      <meta charset="UTF-8">

      <title>ISTOS Order Verification Report</title>

      <style>

        @page {
          size: A4;
          margin: 15mm;
        }

        body {
          font-family: Arial, sans-serif;
          color: #243047;
          font-size: 11px;
          line-height: 1.5;
        }

        .header {
          border-bottom: 3px solid #7042a5;
          padding-bottom: 15px;
          margin-bottom: 22px;
        }

        .company {
          color: #7042a5;
          font-size: 22px;
          font-weight: bold;
        }

        .subtitle {
          color: #65738a;
          font-size: 12px;
        }

        h2 {
          font-size: 15px;
          color: #17233b;
          margin-top: 25px;
        }

        .meta {
          background: #f5f1fa;
          padding: 15px;
          border-radius: 6px;
          margin-bottom: 20px;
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
          overflow-wrap: anywhere;
          white-space: pre-wrap;
        }

        thead th {
          background: #7042a5;
          color: white;
        }

        tbody th {
          width: 22%;
          background: #f4f2f8;
        }

        .notes {
          padding: 15px;
          background: #fff9e9;
          border: 1px solid #ead9a5;
          white-space: pre-wrap;
          overflow-wrap: anywhere;
        }

        .warning {
          margin-top: 25px;
          padding: 12px;
          border: 1px solid #dc2626;
          color: #991b1b;
          font-weight: bold;
        }

        .footer {
          margin-top: 30px;
          font-size: 10px;
          color: #65738a;
        }

        tr {
          break-inside: avoid;
        }

        @media screen {
          body {
            max-width: 900px;
            margin: 30px auto;
          }
        }

      </style>

    </head>

    <body>

      <div class="header">

        <div class="company">
          ISTOS MEDICAL PRIVATE LIMITED
        </div>

        <div class="subtitle">
          Quotation vs Purchase Order Verification Report
        </div>

      </div>

      <div class="meta">

        <strong>Verification ID:</strong>
        ${display(review.verificationId)}

        <br>

        <strong>Reviewed By:</strong>
        ${display(review.reviewerName)}

        <br>

        <strong>Review Status:</strong>
        ${display(review.reviewStatus)}

        <br>

        <strong>Generated On:</strong>
        ${display(new Date().toLocaleString("en-IN"))}

      </div>

      <h2>1. Document Comparison</h2>

      <table>

        <thead>

          <tr>
            <th>Parameter</th>
            <th>ISTOS Quotation</th>
            <th>Customer PO / WO</th>
          </tr>

        </thead>

        <tbody>

          ${row(
            "Document Number",
            quote.quotationNumber,
            po.poNumber
          )}

          ${row(
            "Document Date",
            quote.quotationDate,
            po.poDate
          )}

          ${row(
            "Customer",
            quote.customerName,
            po.customerName
          )}

          ${row(
            "Billing Address",
            quote.billingAddress,
            po.billingAddress
          )}

          ${row(
            "Kind Attention / Delivery Address",
            quote.kindAttention,
            po.deliveryAddress
          )}

          ${row(
            "Equipment / Materials",
            quote.materialDetails,
            po.materialDetails
          )}

          ${row(
            "Total Value Including GST",
            quote.totalValue,
            po.totalValue
          )}

          ${row(
            "Discount",
            quote.discount,
            po.discount
          )}

          ${row(
            "Payment Terms",
            quote.paymentTerms,
            po.paymentTerms
          )}

          ${row(
            "Delivery Terms",
            quote.deliveryTerms,
            po.deliveryTerms
          )}

          ${row(
            "Freight",
            quote.freight,
            po.freight
          )}

          ${row(
            "Warranty",
            quote.warranty,
            po.warranty
          )}

          ${row(
            "Installation & Training",
            quote.installation,
            po.installation
          )}

          ${row(
            "Other Conditions",
            quote.otherConditions,
            po.otherConditions
          )}

        </tbody>

      </table>

      <h2>2. Reviewer Observations</h2>

      <div class="notes">
        ${display(review.observations.notes)}
      </div>

      <h2>3. Approval Status</h2>

      <p>
        <strong>Approval:</strong> NOT APPROVED
      </p>

      <p>
        <strong>Dispatch Authorized:</strong> NO
      </p>

      <div class="warning">

        INTERNAL REVIEW DRAFT ONLY

        <br>

        This document does not authorize dispatch.

        Commercial differences must be reviewed
        and approved by authorized ISTOS personnel.

      </div>

      <div class="footer">

        ISTOS MEDICAL PRIVATE LIMITED

        <br>

        Generated from the ISTOS Order Verification System.

      </div>

    </body>

    </html>
  `;

  // Open a temporary report window for printing.
  const printWindow = window.open("", "_blank");

  if (!printWindow) {

    showMessage(
      "Please allow pop-ups to generate the PDF report.",
      "warning"
    );

    return;
  }

  printWindow.document.open();
  printWindow.document.write(reportHTML);
  printWindow.document.close();

  printWindow.addEventListener("load", () => {

    printWindow.focus();
    printWindow.print();

  }, { once: true });

}

/* ==========================================================
   PDF DOWNLOAD BUTTON
   ========================================================== */

const downloadPDFButton =
  document.getElementById("downloadPDFButton");

if (downloadPDFButton) {

  downloadPDFButton.addEventListener(
    "click",
    downloadReviewPDF
  );

}
