/* ISTOS Order Verification v2.1
   Firebase - No Login Test Mode */

import { initializeApp } from
  "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";

import {
  getFirestore,
  collection,
  doc,
  setDoc,
  getDocs,
  deleteDoc
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyDeFOcyOL74hpjsjm9kmBjLlwh_lUBHYoQ",
  authDomain: "istos-order-verification.firebaseapp.com",
  projectId: "istos-order-verification",
  storageBucket: "istos-order-verification.firebasestorage.app",
  messagingSenderId: "584799414513",
  appId: "1:584799414513:web:c9f8545063b03d49432150"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const COLLECTION = "orderVerifications";

function validateId(id) {
  const value = String(id || "").trim();

  if (!/^ISTOS-VERIFY-[A-Za-z0-9_-]+$/.test(value)) {
    throw new Error("Invalid verification reference.");
  }

  return value;
}

function normalizeRecord(record) {
  return {
    ...record,
    verificationId: validateId(record.verificationId),
    approvalStatus: "NOT APPROVED",
    dispatchAuthorized: false
  };
}

async function saveOrder(record) {
  const safeRecord = normalizeRecord(record);

  await setDoc(
    doc(db, COLLECTION, safeRecord.verificationId),
    safeRecord
  );

  return safeRecord.verificationId;
}

async function getAllOrders() {
  const snapshot = await getDocs(collection(db, COLLECTION));

  return snapshot.docs.map(item => ({
    ...item.data(),
    verificationId: item.id,
    approvalStatus: "NOT APPROVED",
    dispatchAuthorized: false
  }));
}

async function removeOrder(id) {
  await deleteDoc(doc(db, COLLECTION, validateId(id)));
}

export {
  app,
  db,
  saveOrder,
  getAllOrders,
  removeOrder
};
