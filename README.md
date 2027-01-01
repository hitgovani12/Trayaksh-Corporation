# Trayaksh Corporation — v3 (Complete Live Deployment Package)

A mobile-responsive, GitHub Pages-ready PWA built for **Trayaksh Corporation**, powered by **Firebase Firestore (100% Free Spark Plan)** with **Mobile Number + Password** login, strict Admin/Staff security, **Single-Panel Accordion toggles**, **10 Admin Themes**, **2.5-second Welcome Splash Screen**, and **Customizable WhatsApp PDF Export**.

---

## Complete Feature List (v3)
- **2.5-Second Welcome Splash Screen:** Displays the `TC` app icon, welcome message, loading bar, and *Developed by: Hit Govani* in fancy script (auto-dismisses reliably + tap-to-skip).
- **Single-Panel Accordion Controls:** Clicking any toggle button automatically hides all other open sections so only ONE section is visible at a time.
- **10 Built-In App Themes (Admin Only):** Classic Mono, Royal Navy, Emerald Ledger, Imperial Gold, Crimson Exec, Indigo Corp, Ocean Teal, Midnight Dark, Terracotta, and Plum Velvet — syncs across devices via Firebase Cloud (`app_meta/app_theme`).
- **Date-Wise Carry-Forward & Unsaved MTM:** Previous day's Saved Clear Balance (`Credit Total − Debit`) carries forward automatically into today's Opening Credit. MTM displays live without ever altering the saved balance.
- **PDF Customize Panel:** Upload Company Logo + edit Company Name, Tagline, Address, Contact Number, Email/Web, GSTIN, Note/Terms, and Developer Credit — choose `Header`, `Footer`, or `Hide` individually for each item.
- **WhatsApp PDF Export (MTM / Non-MTM):** Share party PDF directly to WhatsApp on mobile (native share sheet) or auto-download + WhatsApp Web on desktop.
- **Blind Staff Portal + Server-Side Lock:** Admin creates staff accounts (Mobile + Password) and toggles individual switches (`Active`, `Add Credit`, `Add Debit`, `Add MTM`, `Add New Party`). Staff can NEVER view balances or ledger history.

---

## Part 1: Set Up Free Firebase Backend (No Card Required)

1. **Create Firebase Project**
   - Go to https://console.firebase.google.com and click **Create a project**.
   - Name it `trayaksh-corporation` and keep the **Spark Plan (Free)**.
2. **Enable Mobile + Password Sign-In**
   - Open **Build -> Authentication -> Get started -> Sign-in method**.
   - Click **Email/Password**, turn **Enable** ON, and click **Save**.
   *(The app maps 10-digit mobile numbers to `<mobile>@trayaksh.app` automatically at Rs. 0 cost.)*
3. **Create Firestore Database**
   - Open **Build -> Firestore Database -> Create database**.
   - Choose **Start in production mode** and select `asia-south1 (Mumbai)`.
4. **Publish Security Rules**
   - Inside Firestore Database, click the **Rules** tab.
   - Replace everything with the exact contents of **`firestore.rules`** from this ZIP and click **Publish**.
5. **Copy Your Web Config into `firebase-config.js`**
   - Click the Gear icon -> **Project settings -> General -> Your apps -> Web (`</>`)**.
   - Register the app as `Trayaksh Web` and copy the `firebaseConfig` object.
   - Open **`firebase-config.js`** and replace `"YOUR_API_KEY"`, `"YOUR_PROJECT_ID"`, etc., with your real values, then save.

---

## Part 2: Publish Live on GitHub Pages

1. **Create Repository**
   - Log in to https://github.com and click **New repository**.
   - Name it `trayaksh-corporation`, select **Public**, and click **Create repository**.
2. **Upload All Extracted Files**
   - Unzip `trayaksh-corporation-v3.zip` on your phone or computer.
   - Inside your new GitHub repo, click **uploading an existing file** (or **Add file -> Upload files**).
   - Drag and drop ALL files from the extracted folder directly into the repository root:
     - `index.html`
     - `styles.css`
     - `app.js`
     - `firebase-config.js` *(edited with your Firebase keys)*
     - `manifest.json`
     - `sw.js`
     - `.nojekyll`
     - `README.md`
     - `icons/` folder (`icon-192.png` and `icon-512.png`)
   - Click **Commit changes**.
3. **Enable GitHub Pages**
   - Go to your repository **Settings -> Pages** (in the left sidebar under *Code and automation*).
   - Under **Build and deployment -> Source**, select **Deploy from a branch**.
   - Under **Branch**, choose **`main`** and folder **`/ (root)`**, then click **Save**.
   - Wait 1–2 minutes and refresh the Pages settings screen until your live link appears:
     `https://<your-username>.github.io/trayaksh-corporation/`
4. **Authorize Your GitHub Domain in Firebase**
   - Open **Firebase Console -> Build -> Authentication -> Settings -> Authorized domains**.
   - Click **Add domain**, enter `<your-username>.github.io`, and click **Add**.

---

## Part 3: First Launch & Install as Phone App (PWA)

1. Open your live GitHub Pages URL on Chrome (Android) or Safari (iPhone).
2. After the 2.5-second splash screen, tap the **Admin Setup** tab.
3. Enter your Name, 10-digit Mobile Number, and Password (min 6 characters), then tap **Register Master Admin**.
   *(The Admin Setup tab permanently locks afterward so only you can create Staff accounts.)*
4. Tap the **Install** button in the top bar (or Chrome menu -> **Add to Home screen**) to install **Trayaksh Corporation** as a standalone app on your phone!

---

*Developed by: Hit Govani*
