# Trayaksh Corporation — v4 (In-App Password Change + Make Admin)

A mobile-responsive, GitHub Pages-ready PWA built for **Trayaksh Corporation**, powered by **Firebase Firestore (100% Free Spark Plan)** with **Mobile Number + Password** login, strict Admin/Staff security, **Single-Panel Accordion toggles**, **10 Admin Themes**, **2.5-second Welcome Splash Screen**, and **Customizable WhatsApp PDF Export**.

---

## New in v4
- **In-App Change Admin Password & Profile (`Change Admin Password & Profile` panel):**
  - Update your Firebase Admin login password directly inside the app using your current password + new password (powered by Firebase `reauthenticateWithCredential` + `updatePassword`, no Firebase Console needed).
  - Edit your Admin display name anytime.
- **Promote Staff to Admin & Add Multiple Admins (`Staff & Admin Users` panel):**
  - Create a new account directly as **Staff (Blind Entry)** or **Admin (Full Access)**.
  - Tap **Make Admin** on any existing Staff card to promote them to full Admin immediately.
  - Tap **Make Staff** or toggle **Active/Disabled** on any *other* Admin account anytime (your own current session is protected against accidental self-lockout).
  - Live role sync: if a user is logged in when promoted or demoted, their screen switches automatically.

---

## Upgrading from v3 on GitHub Pages (Takes 1 Minute)
1. Unzip `trayaksh-corporation-v4.zip`.
2. **Keep your existing `firebase-config.js` on GitHub!** (Do NOT upload the blank placeholder `firebase-config.js`, or copy your existing keys into it first.)
3. Upload the updated files (`index.html`, `styles.css`, `app.js`, `sw.js`, `README.md`) to the root of your `Trayaksh-Corporation` GitHub repository and commit.
4. No changes are needed to `firestore.rules` if you already published v3 rules (included in this ZIP for fresh setups).
5. Refresh your live link once—the service worker (`trayaksh-corp-v4.0.0`) updates automatically.

---

*Developed by: Hit Govani*
