# Trayaksh Corporation — Date-Wise Party Ledger & MTM Register

**Trayaksh Corporation** is a fast, mobile-friendly Progressive Web App (PWA) designed for daily party accounting, automatic balance carry-forward, unsaved MTM previews, and instant WhatsApp PDF statement sharing. Built to run on **GitHub Pages** with **Firebase Firestore (Free Spark Plan)**, it provides real-time cloud sync across mobile and desktop devices with strict Admin and Staff security.

---

## Key Features

### 1. Date-Wise Ledger & Automatic Carry-Forward
- **OLD / New Party Support:** Quickly select existing parties or create new ones on the fly.
- **Auto Carry-Forward Math:** Yesterday's **Saved Clear Balance** (`Opening Credit + Added Credit − Debit`) automatically carries forward as today's **Opening Credit**.
- **Unsaved MTM Preview:** Subtract **MTM** to view the net balance on screen or in MTM PDFs without ever altering or deducting from the saved clear balance.
- **All-Days Party History:** Open any party to inspect its complete day-by-day balance statement and timestamped individual entry log (including which staff member entered each transaction).

### 2. Clean Single-Panel Interface & 10 Built-In Themes
- **2.5-Second Welcome Splash Screen:** Launches with the **TC** app icon, welcome banner, progress bar, and *Developed by: Hit Govani* in fancy script.
- **Single-Panel Accordion Controls:** Clicking any control button (`Show All Parties`, `Update Party Name`, `Export / WhatsApp PDF`, `PDF Customize`, `Staff & Admin Users`, `App Themes (10)`, or `Change Admin Password & Profile`) automatically closes other open panels so the screen stays clutter-free.
- **10 Admin-Only App Themes:** Switch instantly between *Classic Mono, Royal Navy, Emerald Ledger, Imperial Gold, Crimson Exec, Indigo Corp, Ocean Teal, Midnight Dark, Terracotta,* and *Plum Velvet*—synced across devices via Firebase.

### 3. Customizable WhatsApp PDF Statements
- **MTM vs. Non-MTM Selection:** Generate either a **Non-MTM PDF** (Credit, Debit, and Saved Clear Balance only) or an **MTM PDF** (includes MTM deduction and unsaved net balance).
- **Full Header & Footer Customization:** Upload a **Company Logo** and edit **Company Name, Tagline, Address, Contact Number, Email/Web, GSTIN, Extra Note/Terms, and Developer Credit**—with individual **Header / Footer / Hide** placement for every field.
- **1-Tap WhatsApp Sharing:** Opens the native mobile share sheet with the PDF attached directly (and auto-downloads + opens WhatsApp Web on desktop).

### 4. Role-Based Security & Blind Staff Entry
- **Mobile Number + Password Login:** Secure Firebase Authentication with zero SMS/OTP charges.
- **Zero-Leak Blind Staff Portal:** Staff accounts can **never** view party balances, totals, history, PDFs, or themes—enforced server-side by `firestore.rules`.
- **Granular Staff Permissions:** Admin can enable or disable individual switches per staff member: **Active/Disabled**, **Add Credit**, **Add Debit**, **Add MTM**, and **Add New Party**.
- **In-App Admin Controls:** Promote Staff to Admin, add multiple Admins, demote other Admins, and update your own Admin password directly inside the app.

---

## Technical Specifications

| Specification | Details |
| :--- | :--- |
| **Application Type** | Progressive Web App (PWA) — Installable on Android, iOS & Desktop |
| **Frontend Stack** | HTML5, CSS3 (10 CSS Variable Themes), Vanilla JavaScript (ES Modules) |
| **PDF Engine** | `jsPDF` + `jspdf-autotable` (Client-side A4 statement generation) |
| **Backend & Database** | Firebase Authentication + Cloud Firestore (Real-time sync) |
| **Hosting Platform** | GitHub Pages (Static HTTPS hosting) |
| **Operating Cost** | ₹0 / Free (Firebase Spark Plan + GitHub Pages) |
| **Security Model** | Server-side Firestore Security Rules (`admin` vs. `staff` role isolation) |

---

## Uses of the Application
- **Daily Party Khata & Trading Register:** Track daily incoming credits, outgoing debits, and running clear balances for every client or party.
- **MTM Margin & Risk Checking:** Preview temporary MTM deductions against available balances without corrupting the official carried-forward ledger.
- **Multi-Staff Data Collection:** Allow office or field staff to log daily credits, debits, or MTM entries from their own phones while keeping business totals completely private.
- **Instant Client Reporting:** Share clean, GST-ready, branded PDF account statements with parties on WhatsApp in seconds.

---

## Benefits of Using This App
- **100% Free to Run:** No monthly SaaS subscriptions, no server bills, and no SMS OTP fees.
- **Zero Calculation Errors:** Eliminates manual carry-forward mistakes by automatically calculating daily opening and closing balances.
- **Complete Data Privacy:** Server-side rules guarantee that staff cannot see sensitive party balances or financial history—even if they inspect the browser.
- **Works Anywhere:** Access your live ledger from any phone or computer with instant cloud sync and home-screen PWA installation.
- **Professional Branding:** Custom logos, GSTIN, address, and flexible Header/Footer PDF layouts give every WhatsApp statement a polished corporate look.

---

*Developed by: Hit Govani*
