// =========================================================================
// TRAYAKSH CORPORATION — Firebase Configuration (100% FREE Spark Plan)
// =========================================================================
// Paste your Firebase Web App config below from:
// Firebase Console -> Project Settings -> Your Apps -> Web App (</>)
//
// Leave "YOUR_API_KEY" as-is if you want to test the app immediately
// using the built-in Local Demo Mode.
// =========================================================================

export const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.firebasestorage.app",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_APP_ID"
};

export function isFirebaseConfigured() {
  return (
    firebaseConfig.apiKey &&
    firebaseConfig.apiKey !== "YOUR_API_KEY" &&
    firebaseConfig.projectId &&
    firebaseConfig.projectId !== "YOUR_PROJECT_ID"
  );
}
