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
  apiKey: "AIzaSyCV7Lxm9SoQa-W3S4V_mAWgZ-ag4pl8A50",
  authDomain: "trayaksh-corporation-6460a.firebaseapp.com",
  projectId: "trayaksh-corporation-6460a",
  storageBucket: "trayaksh-corporation-6460a.firebasestorage.app",
  messagingSenderId: "695033725215",
  appId: "1:695033725215:web:fd8d7d6825837772f1b02a"
};

export function isFirebaseConfigured() {
  return (
    firebaseConfig.apiKey &&
    firebaseConfig.apiKey !== "YOUR_API_KEY" &&
    firebaseConfig.projectId &&
    firebaseConfig.projectId !== "YOUR_PROJECT_ID"
  );
}
