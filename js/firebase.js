/* ==========================================================
   ISTOS MEDICAL PRIVATE LIMITED
   ORDER VERIFICATION SYSTEM

   File: js/firebase.js
   Version: 2.0
   ========================================================== */

"use strict";

import {
  initializeApp
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";

import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

import {
  getFirestore,
  collection,
  doc,
  setDoc,
  getDocs,
  deleteDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

/* FIREBASE CONFIGURATION */

const firebaseConfig = {
  apiKey: "AIzaSyDeFOcyOL74hpjsjm9kmBjLlwh_lUBHYoQ",
  authDomain: "istos-order-verification.firebaseapp.com",
  projectId: "istos-order-verification",
  storageBucket: "istos-order-verification.firebasestorage.app",
  messagingSenderId: "584799414513",
  appId: "1:584799414513:web:c9f8545063b03d49432150"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const provider = new GoogleAuthProvider();

const COLLECTION_NAME = "orderVerifications";

/* ==========================================================
   AUTHENTICATION
   ========================================================== */

function waitForAuth() {
  return new Promise((resolve) => {
    const unsubscribe = onAuthStateChanged(
      auth,
      (user) => {
        unsubscribe();
        resolve(user);
      },
      (error) => {
        console.error("Authentication error:", error);
        unsubscribe();
        resolve(null);
      }
    );
  });
}

async function loginWithGoogle() {
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

async function logout() {
  await signOut(auth);
}

/* ==========================================================
   FIRESTORE OPERATIONS
   ========================================================== */

function requireUser() {
  if (!auth.currentUser) {
    throw new Error("Please connect your Google account first.");
  }

  return auth.currentUser;
}

function safeDocumentId(id) {
  const value = String(id || "").trim();

  if (!value || value.includes("/")) {
    throw new Error("Invalid verification ID.");
  }

  return value;
}

async function saveOrder(record) {
  const user = requireUser();

  const id = safeDocumentId(record.verificationId);

  const safeRecord = {
    ...record,

    verificationId: id,

    approvalStatus: "NOT APPROVED",
    dispatchAuthorized: false,

    lastUpdatedBy: user.uid,
    lastUpdatedEmail: user.email || "",

    updatedAt: serverTimestamp()
  };

  await setDoc(
    doc(db, COLLECTION_NAME, id),
    safeRecord
  );

  return id;
}

async function getAllOrders() {
  requireUser();

  const snapshot = await getDocs(
    collection(db, COLLECTION_NAME)
  );

  return snapshot.docs.map((item) => ({
    ...item.data(),
    verificationId: item.id
  }));
}

async function removeOrder(id) {
  requireUser();

  await deleteDoc(
    doc(db, COLLECTION_NAME, safeDocumentId(id))
  );
}

/* ==========================================================
   EXPORTS
   ========================================================== */

export {
  app,
  auth,
  db,
  waitForAuth,
  loginWithGoogle,
  logout,
  saveOrder,
  getAllOrders,
  removeOrder
};
