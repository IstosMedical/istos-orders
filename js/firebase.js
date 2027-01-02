/* ==========================================================
   ISTOS MEDICAL PRIVATE LIMITED
   ORDER VERIFICATION SYSTEM

   File: js/firebase.js
   Purpose: Firebase initialization
   ========================================================== */

import { initializeApp }
  from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";

import {
  getAuth
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

import {
  getFirestore
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

// Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyDeFOcyOL74hpjsjm9kmBjLlwh_lUBHYoQ",
  authDomain: "istos-order-verification.firebaseapp.com",
  projectId: "istos-order-verification",
  storageBucket: "istos-order-verification.firebasestorage.app",
  messagingSenderId: "584799414513",
  appId: "1:584799414513:web:c9f8545063b03d49432150"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase Authentication
const auth = getAuth(app);

// Initialize Firestore
const db = getFirestore(app);

// Export services
export {
  app,
  auth,
  db
};

console.log("ISTOS Firebase initialized successfully");
