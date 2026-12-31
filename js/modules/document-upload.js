/* ==========================================================
   ISTOS MEDICAL PRIVATE LIMITED
   ORDER VERIFICATION & DISPATCH CONTROL SYSTEM

   File: js/modules/document-upload.js
   Version: 1.0

   Purpose:
   - Handle quotation PDF selection
   - Handle customer PO / WO selection
   - Validate uploaded files
   - Display selected file information
   - Validate document confirmation
   - Store temporary document metadata
   - Navigate to review screen
   ========================================================== */


"use strict";


/* ==========================================================
   1. CONFIGURATION
   ========================================================== */

const CONFIG = {

  MAX_FILE_SIZE_MB: 15,

  ALLOWED_EXTENSION: ".pdf",

  STORAGE_KEY: "istosOrderDocuments",

  REVIEW_PAGE: "review.html"

};


/* ==========================================================
   2. DOM ELEMENTS
   ========================================================== */

const uploadForm =
  document.getElementById("uploadForm");

const quotationInput =
  document.getElementById("quotationFile");

const poInput =
  document.getElementById("poFile");

const quotationDropZone =
  document.getElementById("quotationDropZone");

const poDropZone =
  document.getElementById("poDropZone");

const quotationFileDetails =
  document.getElementById("quotationFileDetails");

const poFileDetails =
  document.getElementById("poFileDetails");

const quotationFileName =
  document.getElementById("quotationFileName");

const poFileName =
  document.getElementById("poFileName");

const quotationFileSize =
  document.getElementById("quotationFileSize");

const poFileSize =
  document.getElementById("poFileSize");

const quotationConfirmed =
  document.getElementById("quotationConfirmed");

const poConfirmed =
  document.getElementById("poConfirmed");

const uploadMessage =
  document.getElementById("uploadMessage");

const continueButton =
  document.getElementById("continueButton");


/* ==========================================================
   3. APPLICATION STATE
   ========================================================== */

const selectedDocuments = {

  quotation: null,

  purchaseOrder: null

};


/* ==========================================================
   4. UTILITY FUNCTIONS
   ========================================================== */


/**
 * Format file size into readable text.
 *
 * @param {number} bytes
 * @returns {string}
 */

function formatFileSize(bytes) {

  if (!Number.isFinite(bytes) || bytes < 0) {
    return "Unknown size";
  }

  if (bytes < 1024) {
    return `${bytes} Bytes`;
  }

  if (bytes < 1024 * 1024) {

    return `${(bytes / 1024).toFixed(2)} KB`;

  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;

}


/**
 * Display a validation message.
 *
 * @param {string} message
 * @param {string} type
 */

function showMessage(message, type = "warning") {

  if (!uploadMessage) {
    console.warn(message);
    return;
  }

  uploadMessage.textContent = message;

  uploadMessage.className = `alert alert-${type}`;

  uploadMessage.style.display = "block";

  uploadMessage.scrollIntoView({

    behavior: "smooth",

    block: "nearest"

  });

}


/**
 * Hide the validation message.
 */

function hideMessage() {

  if (!uploadMessage) return;

  uploadMessage.textContent = "";

  uploadMessage.style.display = "none";

}


/* ==========================================================
   5. FILE VALIDATION
   ========================================================== */


/**
 * Validate the selected PDF.
 *
 * @param {File} file
 * @returns {object}
 */

function validatePDF(file) {

  if (!file) {

    return {

      valid: false,

      message: "Please select a PDF document."

    };

  }


  const filename = file.name.toLowerCase();

  const isPDFExtension =
    filename.endsWith(CONFIG.ALLOWED_EXTENSION);

  if (!isPDFExtension) {

    return {

      valid: false,

      message: "Only PDF documents are allowed."

    };

  }


  /*
   * Some browsers may return an empty MIME type.
   * Therefore, an empty MIME type is permitted
   * when the filename has a PDF extension.
   */

  if (
    file.type &&
    file.type !== "application/pdf"
  ) {

    return {

      valid: false,

      message: "The selected file is not recognized as a PDF."

    };

  }


  const maxBytes =
    CONFIG.MAX_FILE_SIZE_MB * 1024 * 1024;


  if (file.size === 0) {

    return {

      valid: false,

      message: "The selected PDF file is empty."

    };

  }


  if (file.size > maxBytes) {

    return {

      valid: false,

      message:
        `PDF file size must not exceed ${CONFIG.MAX_FILE_SIZE_MB} MB.`

    };

  }


  return {

    valid: true,

    message: "PDF validation successful."

  };

}


/* ==========================================================
   6. UPDATE FILE INFORMATION
   ========================================================== */


/**
 * Display selected quotation information.
 *
 * @param {File} file
 */

function displayQuotationDetails(file) {

  if (!file) return;

  if (quotationFileName) {

    quotationFileName.textContent = file.name;

  }

  if (quotationFileSize) {

    quotationFileSize.textContent =
      `File size: ${formatFileSize(file.size)}`;

  }

  if (quotationFileDetails) {

    quotationFileDetails.style.display = "block";

  }

}


/**
 * Display selected purchase order information.
 *
 * @param {File} file
 */

function displayPODetails(file) {

  if (!file) return;

  if (poFileName) {

    poFileName.textContent = file.name;

  }

  if (poFileSize) {

    poFileSize.textContent =
      `File size: ${formatFileSize(file.size)}`;

  }

  if (poFileDetails) {

    poFileDetails.style.display = "block";

  }

}


/* ==========================================================
   7. FILE SELECTION HANDLERS
   ========================================================== */


/**
 * Handle ISTOS quotation selection.
 *
 * @param {File} file
 */

function handleQuotationSelection(file) {

  hideMessage();

  const validation = validatePDF(file);

  if (!validation.valid) {

    selectedDocuments.quotation = null;

    if (quotationFileDetails) {
      quotationFileDetails.style.display = "none";
    }

    showMessage(validation.message, "danger");

    return;

  }


  selectedDocuments.quotation = file;

  displayQuotationDetails(file);

  console.log(
    "Quotation selected:",
    file.name
  );

}


/**
 * Handle customer PO selection.
 *
 * @param {File} file
 */

function handlePOSelection(file) {

  hideMessage();

  const validation = validatePDF(file);

  if (!validation.valid) {

    selectedDocuments.purchaseOrder = null;

    if (poFileDetails) {
      poFileDetails.style.display = "none";
    }

    showMessage(validation.message, "danger");

    return;

  }


  selectedDocuments.purchaseOrder = file;

  displayPODetails(file);

  console.log(
    "Purchase Order selected:",
    file.name
  );

}


/* ==========================================================
   8. FILE INPUT EVENTS
   ========================================================== */

if (quotationInput) {

  quotationInput.addEventListener(
    "change",
    (event) => {

      const file =
        event.target.files?.[0] || null;

      handleQuotationSelection(file);

    }
  );

}


if (poInput) {

  poInput.addEventListener(
    "change",
    (event) => {

      const file =
        event.target.files?.[0] || null;

      handlePOSelection(file);

    }
  );

}


/* ==========================================================
   9. DRAG AND DROP SUPPORT
   ========================================================== */


/**
 * Enable drag and drop on an upload zone.
 *
 * @param {HTMLElement} dropZone
 * @param {HTMLInputElement} fileInput
 * @param {Function} fileHandler
 */

function setupDragAndDrop(
  dropZone,
  fileInput,
  fileHandler
) {

  if (!dropZone || !fileInput) return;


  dropZone.addEventListener(
    "dragover",
    (event) => {

      event.preventDefault();

      dropZone.classList.add("drag-over");

    }
  );


  dropZone.addEventListener(
    "dragleave",
    (event) => {

      event.preventDefault();

      dropZone.classList.remove("drag-over");

    }
  );


  dropZone.addEventListener(
    "drop",
    (event) => {

      event.preventDefault();

      dropZone.classList.remove("drag-over");

      const file =
        event.dataTransfer?.files?.[0] || null;

      if (!file) {

        showMessage(
          "No file was detected.",
          "danger"
        );

        return;

      }

      /*
       * Keep the File object in application state.
       * This avoids relying on programmatically
       * assigning files to an input element.
       */

      fileHandler(file);

    }
  );

}


/* ==========================================================
   10. INITIALIZE DRAG AND DROP
   ========================================================== */

setupDragAndDrop(

  quotationDropZone,

  quotationInput,

  handleQuotationSelection

);


setupDragAndDrop(

  poDropZone,

  poInput,

  handlePOSelection

);


/* ==========================================================
   11. DOCUMENT CONFIRMATION
   ========================================================== */


/**
 * Check whether the user confirmed both documents.
 *
 * @returns {boolean}
 */

function validateConfirmations() {

  if (!quotationConfirmed?.checked) {

    showMessage(
      "Please confirm that Document A is the ISTOS quotation.",
      "warning"
    );

    return false;

  }


  if (!poConfirmed?.checked) {

    showMessage(
      "Please confirm that Document B is the customer Purchase Order / Work Order.",
      "warning"
    );

    return false;

  }


  return true;

}


/* ==========================================================
   12. PREPARE DOCUMENT METADATA
   ========================================================== */


/**
 * Create a lightweight document record.
 *
 * Actual PDF files are not stored here.
 *
 * @returns {object}
 */

function prepareDocumentMetadata() {

  const quotation =
    selectedDocuments.quotation;

  const purchaseOrder =
    selectedDocuments.purchaseOrder;


  return {

    verificationId:
      `ISTOS-VERIFY-${Date.now()}`,

    createdAt:
      new Date().toISOString(),

    status:
      "Pending Review",

    quotation: {

      filename: quotation.name,

      fileSize: quotation.size,

      fileType:
        quotation.type || "application/pdf"

    },

    purchaseOrder: {

      filename: purchaseOrder.name,

      fileSize: purchaseOrder.size,

      fileType:
        purchaseOrder.type || "application/pdf"

    }

  };

}


/* ==========================================================
   13. SAVE TEMPORARY METADATA
   ========================================================== */


/**
 * Store metadata for the review screen.
 *
 * sessionStorage is used because this
 * is an initial browser-based prototype.
 *
 * @param {object} metadata
 */

function saveDocumentMetadata(metadata) {

  try {

    sessionStorage.setItem(

      CONFIG.STORAGE_KEY,

      JSON.stringify(metadata)

    );

    return true;

  } catch (error) {

    console.error(
      "Unable to save document metadata:",
      error
    );

    showMessage(
      "Unable to prepare the review session. Please check browser storage settings.",
      "danger"
    );

    return false;

  }

}


/* ==========================================================
   14. FORM SUBMISSION
   ========================================================== */

if (uploadForm) {

  uploadForm.addEventListener(
    "submit",
    (event) => {

      event.preventDefault();

      hideMessage();


      /* Validate quotation */

      if (!selectedDocuments.quotation) {

        showMessage(
          "Please select the ISTOS quotation PDF.",
          "danger"
        );

        return;

      }


      /* Validate purchase order */

      if (!selectedDocuments.purchaseOrder) {

        showMessage(
          "Please select the customer Purchase Order / Work Order PDF.",
          "danger"
        );

        return;

      }


      /* Revalidate files */

      const quotationValidation =
        validatePDF(selectedDocuments.quotation);

      const poValidation =
        validatePDF(selectedDocuments.purchaseOrder);


      if (!quotationValidation.valid) {

        showMessage(
          quotationValidation.message,
          "danger"
        );

        return;

      }


      if (!poValidation.valid) {

        showMessage(
          poValidation.message,
          "danger"
        );

        return;

      }


      /* Check confirmation boxes */

      if (!validateConfirmations()) {

        return;

      }


      /* Disable button during processing */

      if (continueButton) {

        continueButton.disabled = true;

        continueButton.textContent =
          "Preparing Review...";

      }


      try {

        const metadata =
          prepareDocumentMetadata();


        const saved =
          saveDocumentMetadata(metadata);


        if (!saved) {

          return;

        }


        console.log(
          "Document metadata prepared:",
          metadata
        );


        /*
         * Navigate to review.html.
         *
         * PDF contents have NOT been uploaded
         * or automatically extracted.
         */

        window.location.href =
          CONFIG.REVIEW_PAGE;


      } catch (error) {

        console.error(
          "Document preparation failed:",
          error
        );

        showMessage(
          "An unexpected error occurred while preparing the review.",
          "danger"
        );

      } finally {

        if (continueButton) {

          continueButton.disabled = false;

          continueButton.textContent =
            "Continue to Review →";

        }

      }

    }
  );

}


/* ==========================================================
   15. INITIALIZATION MESSAGE
   ========================================================== */

console.log(
  "ISTOS Order Verification - Document Upload Module Loaded"
);
