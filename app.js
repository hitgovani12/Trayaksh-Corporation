import { firebaseConfig, isFirebaseConfigured } from './firebase-config.js';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

// =========================================================================
// STATE & CONSTANTS
// =========================================================================
const AUTH_DOMAIN_SUFFIX = '@trayaksh.app';
const DEMO_STORAGE_KEY = 'trayaksh_corp_demo_db_v4';
const PDF_CFG_LOCAL_KEY = 'trayaksh_corp_pdf_settings_v3';
const THEME_LOCAL_KEY = 'trayaksh_corp_theme_v3';

const APP_THEMES = [
  { id: 'mono',       name: 'Classic Mono',   tag: 'Pure B&W',      swatches: ['#000000', '#ffffff', '#e5e5e5'], meta: '#000000' },
  { id: 'navy',       name: 'Royal Navy',     tag: 'Corporate Blue', swatches: ['#0f2557', '#1e3a8a', '#eff4fb'], meta: '#0f2557' },
  { id: 'emerald',    name: 'Emerald Ledger', tag: 'Finance Green',  swatches: ['#064e3b', '#047857', '#ecfdf5'], meta: '#064e3b' },
  { id: 'gold',       name: 'Imperial Gold',  tag: 'Charcoal Gold',  swatches: ['#1c1917', '#a16207', '#fdfaf3'], meta: '#1c1917' },
  { id: 'crimson',    name: 'Crimson Exec',   tag: 'Executive Red',  swatches: ['#7f1d1d', '#991b1b', '#fef2f2'], meta: '#7f1d1d' },
  { id: 'indigo',     name: 'Indigo Corp',    tag: 'Modern Indigo',  swatches: ['#312e81', '#4338ca', '#eef2ff'], meta: '#312e81' },
  { id: 'teal',       name: 'Ocean Teal',     tag: 'Fresh Teal',     swatches: ['#134e4a', '#0f766e', '#f0fdfa'], meta: '#134e4a' },
  { id: 'dark',       name: 'Midnight Dark',  tag: 'Dark Mode',      swatches: ['#070b13', '#3b82f6', '#131a2a'], meta: '#070b13' },
  { id: 'terracotta', name: 'Terracotta',     tag: 'Warm Copper',    swatches: ['#7c2d12', '#c2410c', '#fff7ed'], meta: '#7c2d12' },
  { id: 'plum',       name: 'Plum Velvet',    tag: 'Royal Violet',   swatches: ['#4c1d95', '#7e22ce', '#faf5ff'], meta: '#4c1d95' }
];

const DEFAULT_PDF_SETTINGS = {
  theme: 'dark',
  logoDataUrl: '',
  companyName: 'Trayaksh Corporation',
  tagline: '',
  address: '',
  contact: '',
  email: '',
  gst: '',
  note: '',
  devCredit: 'Developed by: Hit Govani',
  positions: {
    logo: 'header',
    companyName: 'header',
    tagline: 'hide',
    address: 'header',
    contact: 'header',
    email: 'footer',
    gst: 'header',
    note: 'footer',
    devCredit: 'footer'
  }
};

const PDF_FIELD_LABELS = {
  logo: 'Logo',
  companyName: 'Company Name',
  tagline: 'Tagline',
  address: 'Address',
  contact: 'Contact No.',
  email: 'Email/Web',
  gst: 'GST No.',
  note: 'Note/Terms',
  devCredit: 'Developer Credit'
};

let app = null;
let auth = null;
let db = null;
let secondaryApp = null;
let secondaryAuth = null;

let isDemoMode = false;
let currentUserProfile = null;
let parties = [];
let transactions = [];
let allUsersList = [];
let adminList = [];
let staffList = [];
let pdfSettings = cloneDefaultPdfSettings();
let currentThemeId = loadLocalTheme();
let unsubscribers = [];
let partyEntryMode = 'old';
let staffPartyMode = 'old';
let modalPartyId = null;
let deferredPwaPrompt = null;

function cloneDefaultPdfSettings() {
  return {
    ...DEFAULT_PDF_SETTINGS,
    positions: { ...DEFAULT_PDF_SETTINGS.positions }
  };
}

function mergePdfSettings(raw) {
  const base = cloneDefaultPdfSettings();
  if (!raw || typeof raw !== 'object') return base;
  return {
    ...base,
    ...raw,
    positions: {
      ...base.positions,
      ...(raw.positions || {})
    }
  };
}

// =========================================================================
// DOM HELPERS
// =========================================================================
const $ = (id) => document.getElementById(id);

function showToast(msg, type = 'default') {
  const el = $('toast');
  el.textContent = msg;
  el.className = `toast ${type}`;
  clearTimeout(el._timer);
  el._timer = setTimeout(() => el.classList.add('hidden'), 3200);
}

function todayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function shiftDateISO(iso, deltaDays) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function formatDisplayDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d}-${m}-${y}`;
}

function fmtRs(val) {
  const num = Number(val) || 0;
  const sign = num < 0 ? '-' : '';
  const abs = Math.abs(num);
  return `${sign}₹${abs.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function fmtPdfRs(val) {
  const num = Number(val) || 0;
  const sign = num < 0 ? '-' : '';
  const abs = Math.abs(num);
  return `${sign}Rs. ${abs.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function mobileToEmail(mobile) {
  const digits = String(mobile || '').replace(/\D/g, '');
  if (digits.length !== 10) throw new Error('Enter a valid 10-digit mobile number.');
  return `${digits}${AUTH_DOMAIN_SUFFIX}`;
}

function cleanNum(val) {
  const n = parseFloat(val);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// =========================================================================
// SINGLE-PANEL ACCORDION CONTROLLER (ONLY ONE PANEL OPEN AT A TIME)
// =========================================================================
function closeAllPanels() {
  document.querySelectorAll('[data-toggle-panel]').forEach((btn) => {
    const target = $(btn.dataset.togglePanel);
    if (target) target.classList.add('hidden');
    btn.classList.remove('active');
    btn.setAttribute('aria-expanded', 'false');
    const st = btn.querySelector('.t-state');
    if (st) st.textContent = 'Show';
  });
}

function openExclusivePanel(panelId, toggleIfOpen = false) {
  const target = $(panelId);
  const btn = document.querySelector(`[data-toggle-panel="${panelId}"]`);
  if (!target) return;
  const wasOpen = !target.classList.contains('hidden');

  closeAllPanels();

  if (toggleIfOpen && wasOpen) {
    return;
  }

  target.classList.remove('hidden');
  if (btn) {
    btn.classList.add('active');
    btn.setAttribute('aria-expanded', 'true');
    const st = btn.querySelector('.t-state');
    if (st) st.textContent = 'Hide';
  }
  target.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// =========================================================================
// 10 BUILT-IN THEMES ENGINE (ADMIN ONLY CONTROL)
// =========================================================================
function loadLocalTheme() {
  try {
    const saved = localStorage.getItem(THEME_LOCAL_KEY);
    if (saved && APP_THEMES.some((t) => t.id === saved)) return saved;
  } catch (_) {}
  return 'mono';
}

function applyTheme(themeId, { persistLocal = true } = {}) {
  const theme = APP_THEMES.find((t) => t.id === themeId) || APP_THEMES[0];
  currentThemeId = theme.id;
  document.documentElement.setAttribute('data-theme', theme.id);
  const meta = $('meta-theme-color');
  if (meta) meta.setAttribute('content', theme.meta);
  if (persistLocal) {
    try { localStorage.setItem(THEME_LOCAL_KEY, theme.id); } catch (_) {}
  }
  const pill = $('active-theme-pill');
  if (pill) pill.textContent = theme.name;
  renderThemeGrid();
}

function renderThemeGrid() {
  const grid = $('theme-grid');
  if (!grid) return;
  grid.innerHTML = APP_THEMES.map((t) => `
    <button type="button" class="theme-card ${t.id === currentThemeId ? 'active' : ''}" data-pick-theme="${t.id}">
      <div class="theme-swatches">
        <span class="swatch-dot" style="background:${t.swatches[0]}"></span>
        <span class="swatch-dot" style="background:${t.swatches[1]}"></span>
        <span class="swatch-dot" style="background:${t.swatches[2]}"></span>
      </div>
      <div class="theme-name">${escapeHtml(t.name)}</div>
      <div class="theme-tag">${escapeHtml(t.tag)}</div>
    </button>
  `).join('');
}

async function dbSaveTheme(themeId) {
  applyTheme(themeId, { persistLocal: true });
  const theme = APP_THEMES.find((t) => t.id === themeId) || APP_THEMES[0];

  if (isDemoMode) {
    const data = loadDemoDb();
    data.themeId = theme.id;
    saveDemoDb(data);
    showToast(`Theme changed to ${theme.name}`, 'success');
    return;
  }

  if (db && currentUserProfile?.role === 'admin') {
    try {
      await setDoc(doc(db, 'app_meta', 'app_theme'), {
        themeId: theme.id,
        updatedAt: serverTimestamp()
      });
      showToast(`Theme "${theme.name}" synced to Firebase Cloud!`, 'success');
    } catch (err) {
      console.warn('Theme cloud save error:', err.message);
      showToast(`Theme "${theme.name}" applied locally.`, 'success');
    }
  }
}

// =========================================================================
// LEDGER MATH ENGINE (DATE-WISE CARRY FORWARD — MTM NEVER UPDATES SAVED BAL)
// =========================================================================
function computePartyLedger(partyId) {
  const pTxs = transactions
    .filter((t) => t.partyId === partyId)
    .sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return (a.createdAtMs || 0) - (b.createdAtMs || 0);
    });

  const byDate = new Map();
  for (const tx of pTxs) {
    if (!byDate.has(tx.date)) {
      byDate.set(tx.date, { date: tx.date, addedCredit: 0, debit: 0, mtm: 0, txs: [] });
    }
    const row = byDate.get(tx.date);
    const amt = Number(tx.amount) || 0;
    if (tx.type === 'credit') row.addedCredit += amt;
    else if (tx.type === 'debit') row.debit += amt;
    else if (tx.type === 'mtm') row.mtm += amt;
    row.txs.push(tx);
  }

  const dates = Array.from(byDate.keys()).sort();
  let runningClear = 0;
  let totalCreditEver = 0;
  let totalDebitEver = 0;
  const dailyRows = [];

  for (const dt of dates) {
    const d = byDate.get(dt);
    const opening = runningClear;
    const creditTotal = opening + d.addedCredit;
    const clearBalance = creditTotal - d.debit;
    const afterMtm = clearBalance - d.mtm;

    totalCreditEver += d.addedCredit;
    totalDebitEver += d.debit;
    runningClear = clearBalance;

    dailyRows.push({
      date: dt,
      opening,
      addedCredit: d.addedCredit,
      creditTotal,
      debit: d.debit,
      clearBalance,
      mtm: d.mtm,
      afterMtm,
      txs: d.txs
    });
  }

  return {
    dailyRows,
    allTxs: pTxs,
    latestClearBalance: runningClear,
    totalCreditEver,
    totalDebitEver
  };
}

function getPartySnapshotForDate(partyId, targetDate) {
  const { dailyRows } = computePartyLedger(partyId);
  let opening = 0;
  let todayAddedCr = 0;
  let todayDr = 0;
  let todayMtm = 0;

  for (const row of dailyRows) {
    if (row.date < targetDate) {
      opening = row.clearBalance;
    } else if (row.date === targetDate) {
      opening = row.opening;
      todayAddedCr = row.addedCredit;
      todayDr = row.debit;
      todayMtm = row.mtm;
    }
  }

  const creditTotal = opening + todayAddedCr;
  const clearBalance = creditTotal - todayDr;
  const afterMtm = clearBalance - todayMtm;

  return {
    opening,
    todayAddedCr,
    creditTotal,
    todayDr,
    clearBalance,
    todayMtm,
    afterMtm
  };
}

// =========================================================================
// PDF CUSTOMIZATION SETTINGS
// =========================================================================
function loadLocalPdfSettings() {
  try {
    const raw = localStorage.getItem(PDF_CFG_LOCAL_KEY);
    if (raw) return mergePdfSettings(JSON.parse(raw));
  } catch (_) {}
  return cloneDefaultPdfSettings();
}

function saveLocalPdfSettings(cfg) {
  try {
    localStorage.setItem(PDF_CFG_LOCAL_KEY, JSON.stringify(cfg));
  } catch (_) {}
}

function renderPdfCustomizeForm() {
  const cfg = pdfSettings;
  $('pdf-cfg-theme').value = cfg.theme || 'dark';
  $('pdf-cfg-companyName').value = cfg.companyName || '';
  $('pdf-cfg-tagline').value = cfg.tagline || '';
  $('pdf-cfg-address').value = cfg.address || '';
  $('pdf-cfg-contact').value = cfg.contact || '';
  $('pdf-cfg-email').value = cfg.email || '';
  $('pdf-cfg-gst').value = cfg.gst || '';
  $('pdf-cfg-note').value = cfg.note || '';
  $('pdf-cfg-devCredit').value = cfg.devCredit || '';

  for (const key of Object.keys(DEFAULT_PDF_SETTINGS.positions)) {
    const sel = $(`pdf-pos-${key}`);
    if (sel) sel.value = cfg.positions[key] || 'hide';
  }

  updateLogoPreviewUI(cfg.logoDataUrl);
  updatePdfLayoutSummary();
}

function updateLogoPreviewUI(dataUrl) {
  const img = $('pdf-logo-preview-img');
  const ph = $('pdf-logo-placeholder');
  const rmBtn = $('pdf-logo-remove-btn');
  if (dataUrl) {
    img.src = dataUrl;
    img.classList.remove('hidden');
    ph.classList.add('hidden');
    rmBtn.classList.remove('hidden');
  } else {
    img.src = '';
    img.classList.add('hidden');
    ph.classList.remove('hidden');
    rmBtn.classList.add('hidden');
  }
}

function readPdfCustomizeForm() {
  const positions = {};
  for (const key of Object.keys(DEFAULT_PDF_SETTINGS.positions)) {
    const sel = $(`pdf-pos-${key}`);
    positions[key] = sel ? sel.value : 'hide';
  }
  return {
    theme: $('pdf-cfg-theme').value || 'dark',
    logoDataUrl: pdfSettings.logoDataUrl || '',
    companyName: $('pdf-cfg-companyName').value.trim(),
    tagline: $('pdf-cfg-tagline').value.trim(),
    address: $('pdf-cfg-address').value.trim(),
    contact: $('pdf-cfg-contact').value.trim(),
    email: $('pdf-cfg-email').value.trim(),
    gst: $('pdf-cfg-gst').value.trim().toUpperCase(),
    note: $('pdf-cfg-note').value.trim(),
    devCredit: $('pdf-cfg-devCredit').value.trim(),
    positions
  };
}

function updatePdfLayoutSummary() {
  const cfg = readPdfCustomizeForm();
  const hItems = [];
  const fItems = [];
  for (const [key, label] of Object.entries(PDF_FIELD_LABELS)) {
    const hasContent = key === 'logo' ? Boolean(cfg.logoDataUrl) : Boolean(cfg[key]);
    const pos = cfg.positions[key];
    if (pos === 'header') hItems.push(hasContent ? label : `${label} (empty)`);
    else if (pos === 'footer') fItems.push(hasContent ? label : `${label} (empty)`);
  }
  $('summary-header-items').textContent = hItems.length ? hItems.join(', ') : 'None selected';
  $('summary-footer-items').textContent = fItems.length ? fItems.join(', ') : 'None selected';
}

function resizeLogoFileToDataUrl(file, maxDim = 260) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          const ratio = Math.min(maxDim / w, maxDim / h);
          w = Math.max(1, Math.round(w * ratio));
          h = Math.max(1, Math.round(h * ratio));
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/png'));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

async function dbSavePdfSettings(cfg) {
  pdfSettings = mergePdfSettings(cfg);
  saveLocalPdfSettings(pdfSettings);

  if (isDemoMode) {
    const data = loadDemoDb();
    data.pdfSettings = pdfSettings;
    saveDemoDb(data);
    showToast('PDF customization saved (Demo)!', 'success');
    return;
  }

  if (db) {
    try {
      await setDoc(doc(db, 'app_meta', 'pdf_settings'), {
        ...pdfSettings,
        updatedAt: serverTimestamp()
      });
      showToast('PDF customization saved to Firebase Cloud!', 'success');
    } catch (err) {
      console.warn('Firestore pdf_settings write error:', err.message);
      showToast('Saved locally! Publish updated firestore.rules to sync PDF settings to cloud.', 'default');
    }
  }
}

// =========================================================================
// DEMO MODE DATABASE (LOCALSTORAGE SIMULATION)
// =========================================================================
function loadDemoDb() {
  const raw = localStorage.getItem(DEMO_STORAGE_KEY);
  if (raw) {
    try { return JSON.parse(raw); } catch (_) {}
  }
  const yest = shiftDateISO(todayISO(), -1);
  const seed = {
    parties: [
      { id: 'p_demo_1', name: 'Shreeji Traders' },
      { id: 'p_demo_2', name: 'Patel Enterprise' }
    ],
    transactions: [
      {
        id: 'tx_demo_1',
        partyId: 'p_demo_1',
        date: yest,
        type: 'credit',
        amount: 100,
        note: 'Opening receipt',
        enteredByUid: 'demo_admin',
        enteredByName: 'Hit Govani (Admin)',
        createdAtMs: Date.now() - 86400000
      },
      {
        id: 'tx_demo_2',
        partyId: 'p_demo_1',
        date: yest,
        type: 'debit',
        amount: 50,
        note: 'Yesterday debit',
        enteredByUid: 'demo_admin',
        enteredByName: 'Hit Govani (Admin)',
        createdAtMs: Date.now() - 86300000
      },
      {
        id: 'tx_demo_3',
        partyId: 'p_demo_1',
        date: yest,
        type: 'mtm',
        amount: 30,
        note: 'Unsaved MTM preview',
        enteredByUid: 'demo_admin',
        enteredByName: 'Hit Govani (Admin)',
        createdAtMs: Date.now() - 86200000
      }
    ],
    users: [
      {
        uid: 'demo_admin',
        name: 'Hit Govani',
        mobile: '9876543210',
        role: 'admin',
        active: true,
        permissions: { addCredit: true, addDebit: true, addMtm: true, addNewParty: true }
      },
      {
        uid: 'demo_staff_1',
        name: 'Demo Staff',
        mobile: '9999999999',
        role: 'staff',
        active: true,
        permissions: { addCredit: true, addDebit: true, addMtm: true, addNewParty: false }
      }
    ],
    pdfSettings: cloneDefaultPdfSettings(),
    themeId: loadLocalTheme()
  };
  localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(seed));
  return seed;
}

function saveDemoDb(data) {
  localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(data));
}

function syncFromDemoDb() {
  const data = loadDemoDb();
  const usersArr = Array.isArray(data.users) ? data.users : (data.staff || []);
  parties = data.parties.sort((a, b) => a.name.localeCompare(b.name));
  transactions = data.transactions;
  allUsersList = usersArr;
  adminList = usersArr.filter((u) => u.role === 'admin').sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  staffList = usersArr.filter((u) => u.role === 'staff').sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  if (currentUserProfile) {
    const freshMe = usersArr.find((u) => u.uid === currentUserProfile.uid);
    if (freshMe) currentUserProfile = { ...freshMe };
  }
  pdfSettings = mergePdfSettings(data.pdfSettings || loadLocalPdfSettings());
  if (data.themeId) applyTheme(data.themeId, { persistLocal: true });
  renderAll();
}

function enterDemo(role) {
  isDemoMode = true;
  clearListeners();
  closeAllPanels();
  const data = loadDemoDb();
  const usersArr = Array.isArray(data.users) ? data.users : [];
  if (role === 'admin') {
    currentUserProfile = usersArr.find((u) => u.role === 'admin') || {
      uid: 'demo_admin',
      name: 'Hit Govani',
      mobile: '9876543210',
      role: 'admin',
      active: true
    };
  } else {
    currentUserProfile = usersArr.find((u) => u.role === 'staff') || {
      uid: 'demo_staff_1',
      name: 'Demo Staff',
      mobile: '9999999999',
      role: 'staff',
      active: true,
      permissions: { addCredit: true, addDebit: true, addMtm: true, addNewParty: false }
    };
  }
  showAppShell();
  syncFromDemoDb();
  showToast(`Opened in Local Demo Mode (${role.toUpperCase()})`, 'success');
}

// =========================================================================
// FIREBASE INITIALIZATION & AUTH
// =========================================================================
function initFirebaseIfConfigured() {
  pdfSettings = loadLocalPdfSettings();
  applyTheme(loadLocalTheme(), { persistLocal: false });

  const banner = $('firebase-status-banner');
  if (!isFirebaseConfigured()) {
    banner.textContent = 'Firebase keys are not set yet in firebase-config.js. Use "Preview Demo Mode" below to test immediately, or follow README.md to connect your free Firebase Spark database.';
    banner.classList.remove('hidden');
    return;
  }
  try {
    app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
    secondaryApp = initializeApp(firebaseConfig, 'StaffCreatorApp');
    secondaryAuth = getAuth(secondaryApp);

    // Fetch public global theme & setup status
    getDoc(doc(db, 'app_meta', 'setup')).then((snap) => {
      if (snap.exists()) $('tab-setup-btn').classList.add('hidden');
    }).catch(() => {});

    getDoc(doc(db, 'app_meta', 'app_theme')).then((snap) => {
      if (snap.exists() && snap.data()?.themeId) {
        applyTheme(snap.data().themeId, { persistLocal: true });
      }
    }).catch(() => {});

    onAuthStateChanged(auth, async (user) => {
      if (isDemoMode) return;
      if (!user) {
        clearListeners();
        closeAllPanels();
        currentUserProfile = null;
        $('app-shell').classList.add('hidden');
        $('auth-screen').classList.remove('hidden');
        return;
      }
      try {
        const uSnap = await getDoc(doc(db, 'users', user.uid));
        if (!uSnap.exists()) {
          await signOut(auth);
          showToast('Account profile not found. Contact Admin.', 'error');
          return;
        }
        currentUserProfile = { uid: user.uid, ...uSnap.data() };
        showAppShell();
        attachFirestoreListeners();
      } catch (err) {
        console.error(err);
        showToast('Error loading account profile: ' + err.message, 'error');
      }
    });
  } catch (err) {
    console.error(err);
    banner.textContent = 'Firebase init error: ' + err.message;
    banner.classList.remove('hidden');
  }
}

function clearListeners() {
  for (const unsub of unsubscribers) {
    try { unsub(); } catch (_) {}
  }
  unsubscribers = [];
}

function attachFirestoreListeners() {
  clearListeners();
  if (!db || !currentUserProfile) return;

  // Live theme listener (Admin changes reflect everywhere)
  const unsubTheme = onSnapshot(
    doc(db, 'app_meta', 'app_theme'),
    (snap) => {
      if (snap.exists() && snap.data()?.themeId) {
        applyTheme(snap.data().themeId, { persistLocal: true });
      }
    },
    () => {}
  );
  unsubscribers.push(unsubTheme);

  const unsubMe = onSnapshot(doc(db, 'users', currentUserProfile.uid), (snap) => {
    if (!snap.exists()) return;
    const prevRole = currentUserProfile?.role;
    const nextProfile = { uid: snap.id, ...snap.data() };
    currentUserProfile = nextProfile;

    // If an Admin disabled this Admin account while logged in, sign out immediately
    if (nextProfile.role === 'admin' && nextProfile.active === false) {
      showToast('Your Admin account was disabled. Signing out...', 'error');
      signOut(auth).catch(() => {});
      return;
    }

    // If role was changed live (Staff <-> Admin), switch workspace & listeners cleanly
    if (prevRole && prevRole !== nextProfile.role) {
      if (nextProfile.role !== 'admin') {
        transactions = [];
        allUsersList = [];
        adminList = [];
        staffList = [];
      }
      showAppShell();
      attachFirestoreListeners();
      showToast(`Your role was updated to ${nextProfile.role.toUpperCase()}.`, 'success');
      return;
    }

    renderUserHeader();
    if (currentUserProfile.role === 'admin') {
      renderAdminSecurityForm();
    } else {
      renderStaffWorkspace();
    }
  });
  unsubscribers.push(unsubMe);

  const unsubParties = onSnapshot(
    query(collection(db, 'parties'), orderBy('name', 'asc')),
    (snap) => {
      parties = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      renderPartyDropdowns();
      if (currentUserProfile.role === 'admin') {
        refreshAdminCalculations();
        renderAllPartiesTable();
      }
    },
    (err) => console.warn('Parties listener:', err.message)
  );
  unsubscribers.push(unsubParties);

  if (currentUserProfile.role === 'admin') {
    const unsubTx = onSnapshot(
      collection(db, 'transactions'),
      (snap) => {
        transactions = snap.docs.map((d) => {
          const data = d.data();
          const ts = data.createdAt?.toMillis ? data.createdAt.toMillis() : (data.createdAtMs || 0);
          return { id: d.id, ...data, createdAtMs: ts };
        });
        refreshAdminCalculations();
        renderAllPartiesTable();
        refreshUpdatePartyPreview();
        if (modalPartyId) openPartyLedgerModal(modalPartyId);
      },
      (err) => showToast('Transactions read error: ' + err.message, 'error')
    );
    unsubscribers.push(unsubTx);

    const unsubUsers = onSnapshot(
      collection(db, 'users'),
      (snap) => {
        allUsersList = snap.docs.map((d) => ({ uid: d.id, ...d.data() }));
        adminList = allUsersList
          .filter((u) => u.role === 'admin')
          .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        staffList = allUsersList
          .filter((u) => u.role === 'staff')
          .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        renderUsersLists();
      },
      (err) => console.warn('Users listener:', err.message)
    );
    unsubscribers.push(unsubUsers);

    const unsubPdfCfg = onSnapshot(
      doc(db, 'app_meta', 'pdf_settings'),
      (snap) => {
        if (snap.exists()) {
          pdfSettings = mergePdfSettings(snap.data());
          saveLocalPdfSettings(pdfSettings);
          renderPdfCustomizeForm();
        }
      },
      () => {
        pdfSettings = loadLocalPdfSettings();
        renderPdfCustomizeForm();
      }
    );
    unsubscribers.push(unsubPdfCfg);
  }
}

// =========================================================================
// DATA MUTATIONS (FIREBASE OR DEMO)
// =========================================================================
async function dbCreateParty(name) {
  const clean = name.trim();
  if (!clean) throw new Error('Enter a party name.');
  const dup = parties.find((p) => p.name.toLowerCase() === clean.toLowerCase());
  if (dup) return dup.id;

  if (isDemoMode) {
    const data = loadDemoDb();
    const id = 'p_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
    data.parties.push({ id, name: clean });
    saveDemoDb(data);
    syncFromDemoDb();
    return id;
  }
  const ref = await addDoc(collection(db, 'parties'), {
    name: clean,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
  return ref.id;
}

async function dbRenameParty(partyId, newName) {
  const clean = newName.trim();
  if (!clean) throw new Error('Enter a valid party name.');
  if (isDemoMode) {
    const data = loadDemoDb();
    const p = data.parties.find((x) => x.id === partyId);
    if (p) p.name = clean;
    saveDemoDb(data);
    syncFromDemoDb();
    return;
  }
  await updateDoc(doc(db, 'parties', partyId), {
    name: clean,
    updatedAt: serverTimestamp()
  });
}

async function dbDeleteParty(partyId) {
  if (isDemoMode) {
    const data = loadDemoDb();
    data.parties = data.parties.filter((x) => x.id !== partyId);
    data.transactions = data.transactions.filter((t) => t.partyId !== partyId);
    saveDemoDb(data);
    syncFromDemoDb();
    return;
  }
  const related = transactions.filter((t) => t.partyId === partyId);
  for (const tx of related) {
    await deleteDoc(doc(db, 'transactions', tx.id));
  }
  await deleteDoc(doc(db, 'parties', partyId));
}

async function dbAddTransaction({ partyId, date, type, amount, note }) {
  const amt = cleanNum(amount);
  if (!amt) return;
  const payload = {
    partyId,
    date,
    type,
    amount: amt,
    note: (note || '').trim(),
    enteredByUid: currentUserProfile.uid,
    enteredByName: `${currentUserProfile.name} (${currentUserProfile.role === 'admin' ? 'Admin' : 'Staff'})`,
    createdAtMs: Date.now()
  };

  if (isDemoMode) {
    const data = loadDemoDb();
    data.transactions.push({ id: 'tx_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6), ...payload });
    saveDemoDb(data);
    syncFromDemoDb();
    return;
  }
  await addDoc(collection(db, 'transactions'), {
    ...payload,
    createdAt: serverTimestamp()
  });
}

async function dbDeleteTransaction(txId) {
  if (isDemoMode) {
    const data = loadDemoDb();
    data.transactions = data.transactions.filter((t) => t.id !== txId);
    saveDemoDb(data);
    syncFromDemoDb();
    return;
  }
  await deleteDoc(doc(db, 'transactions', txId));
}

async function dbCreateUser({ name, mobile, password, role = 'staff', permissions }) {
  const email = mobileToEmail(mobile);
  const cleanName = name.trim();
  if (!cleanName) throw new Error('Enter user name.');
  if (password.length < 6) throw new Error('Password must be at least 6 characters.');
  const safeRole = role === 'admin' ? 'admin' : 'staff';
  const safePerms = permissions || { addCredit: true, addDebit: true, addMtm: false, addNewParty: false };

  if (isDemoMode) {
    const data = loadDemoDb();
    if (!Array.isArray(data.users)) data.users = [];
    if (data.users.some((u) => u.mobile === mobile)) {
      throw new Error('Mobile number already exists in Demo.');
    }
    data.users.push({
      uid: `demo_${safeRole}_${Date.now()}`,
      name: cleanName,
      mobile,
      role: safeRole,
      active: true,
      permissions: safePerms
    });
    saveDemoDb(data);
    syncFromDemoDb();
    return;
  }

  const cred = await createUserWithEmailAndPassword(secondaryAuth, email, password);
  const newUid = cred.user.uid;
  await signOut(secondaryAuth);

  await setDoc(doc(db, 'users', newUid), {
    name: cleanName,
    mobile,
    role: safeRole,
    active: true,
    permissions: safePerms,
    createdAt: serverTimestamp()
  });
}

async function dbUpdateUserRecord(targetUid, updates) {
  if (isDemoMode) {
    const data = loadDemoDb();
    const u = (data.users || []).find((x) => x.uid === targetUid);
    if (u) {
      if (typeof updates.name === 'string') u.name = updates.name;
      if (typeof updates.role === 'string') u.role = updates.role;
      if (typeof updates.active === 'boolean') u.active = updates.active;
      if (updates.permissions) u.permissions = { ...(u.permissions || {}), ...updates.permissions };
    }
    saveDemoDb(data);
    syncFromDemoDb();
    return;
  }
  await updateDoc(doc(db, 'users', targetUid), {
    ...updates,
    updatedAt: serverTimestamp()
  });
}

async function dbChangeMyPassword({ currentPassword, newPassword }) {
  if (!currentPassword || currentPassword.length < 6) {
    throw new Error('Enter your current password.');
  }
  if (!newPassword || newPassword.length < 6) {
    throw new Error('New password must be at least 6 characters.');
  }
  if (currentPassword === newPassword) {
    throw new Error('New password must be different from your current password.');
  }

  if (isDemoMode) {
    return;
  }

  const user = auth?.currentUser;
  if (!user || !user.email) {
    throw new Error('You must be signed in with Firebase to change your password.');
  }
  const credential = EmailAuthProvider.credential(user.email, currentPassword);
  try {
    await reauthenticateWithCredential(user, credential);
  } catch (err) {
    if (err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
      throw new Error('Current password is incorrect.');
    }
    throw err;
  }
  await updatePassword(user, newPassword);
}

// =========================================================================
// UI RENDERING
// =========================================================================
function renderUserHeader() {
  if (!currentUserProfile) return;
  const isAdmin = currentUserProfile.role === 'admin';
  $('user-role-badge').textContent = isAdmin ? 'ADMIN' : 'STAFF';
  $('user-name-label').textContent = `${currentUserProfile.name} (${currentUserProfile.mobile})`;
  $('storage-mode-badge').textContent = isDemoMode ? 'DEMO LOCAL' : 'FIREBASE CLOUD';
  $('header-themes-btn').classList.toggle('hidden', !isAdmin);
}

function showAppShell() {
  $('auth-screen').classList.add('hidden');
  $('app-shell').classList.remove('hidden');
  renderUserHeader();
  closeAllPanels();

  if (currentUserProfile.role === 'admin') {
    $('admin-view').classList.remove('hidden');
    $('staff-view').classList.add('hidden');
    if (!$('admin-date').value) $('admin-date').value = todayISO();
    renderPdfCustomizeForm();
    renderThemeGrid();
    renderAdminSecurityForm();
  } else {
    $('admin-view').classList.add('hidden');
    $('staff-view').classList.remove('hidden');
    if (!$('staff-date').value) $('staff-date').value = todayISO();
    renderStaffWorkspace();
  }
}

function renderAll() {
  renderPartyDropdowns();
  if (!currentUserProfile) return;
  if (currentUserProfile.role === 'admin') {
    refreshAdminCalculations();
    renderAllPartiesTable();
    refreshUpdatePartyPreview();
    renderUsersLists();
    renderPdfCustomizeForm();
    renderThemeGrid();
    renderAdminSecurityForm();
    if (modalPartyId) openPartyLedgerModal(modalPartyId);
  } else {
    renderStaffWorkspace();
  }
}

function renderPartyDropdowns() {
  const selects = ['admin-party-select', 'upd-party-select', 'pdf-party-select', 'staff-party-select'];
  for (const id of selects) {
    const el = $(id);
    if (!el) continue;
    const prev = el.value;
    el.innerHTML = '<option value="">-- Select Party --</option>' +
      parties.map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)}</option>`).join('');
    if (prev && parties.some((p) => p.id === prev)) {
      el.value = prev;
    }
  }
}

function refreshAdminCalculations() {
  const date = $('admin-date').value || todayISO();
  const partyId = partyEntryMode === 'old' ? $('admin-party-select').value : '';
  const inputCr = cleanNum($('entry-credit').value);
  const inputDr = cleanNum($('entry-debit').value);
  const rawMtm = $('entry-mtm').value;

  let opening = 0;
  let savedTodayCr = 0;
  let savedTodayDr = 0;
  let savedTodayMtm = 0;

  if (partyId) {
    const snap = getPartySnapshotForDate(partyId, date);
    opening = snap.opening;
    savedTodayCr = snap.todayAddedCr;
    savedTodayDr = snap.todayDr;
    savedTodayMtm = snap.todayMtm;
  }

  const displayMtm = rawMtm !== '' ? cleanNum(rawMtm) : savedTodayMtm;
  const totalCredit = opening + savedTodayCr + inputCr;
  const totalDebit = savedTodayDr + inputDr;
  const savedClear = totalCredit - totalDebit;
  const afterMtm = savedClear - displayMtm;

  $('calc-opening').textContent = fmtRs(opening);
  $('calc-today-saved').textContent = `Cr ${fmtRs(savedTodayCr)} | Dr ${fmtRs(savedTodayDr)}`;
  $('live-credit-total').textContent = fmtRs(totalCredit);
  $('live-debit-total').textContent = `- ${fmtRs(totalDebit)}`;
  $('live-saved-clear').textContent = fmtRs(savedClear);
  $('live-mtm-val').textContent = `- ${fmtRs(displayMtm)}`;
  $('live-after-mtm').textContent = fmtRs(afterMtm);
}

function renderAllPartiesTable() {
  const date = $('admin-date').value || todayISO();
  $('all-parties-date-lbl').textContent = formatDisplayDate(date);
  const q = ($('search-parties-input').value || '').trim().toLowerCase();

  const filtered = parties.filter((p) => p.name.toLowerCase().includes(q));
  $('all-parties-count').textContent = `${filtered.length} ${filtered.length === 1 ? 'Party' : 'Parties'}`;

  let grandCr = 0;
  let grandDr = 0;
  let grandClear = 0;

  if (!filtered.length) {
    $('all-parties-tbody').innerHTML = '<tr><td colspan="7" class="empty-cell">No matching parties found.</td></tr>';
  } else {
    const rowsHtml = filtered.map((p) => {
      const s = getPartySnapshotForDate(p.id, date);
      grandCr += s.creditTotal;
      grandDr += s.todayDr;
      grandClear += s.clearBalance;
      return `
        <tr>
          <td><strong>${escapeHtml(p.name)}</strong></td>
          <td class="num">${fmtRs(s.opening)}</td>
          <td class="num num-credit">${fmtRs(s.todayAddedCr)}</td>
          <td class="num num-debit">${fmtRs(s.todayDr)}</td>
          <td class="num"><strong>${fmtRs(s.clearBalance)}</strong></td>
          <td class="num num-mtm">${s.todayMtm > 0 ? `${fmtRs(s.todayMtm)} (Net ${fmtRs(s.afterMtm)})` : '—'}</td>
          <td>
            <button type="button" class="btn btn-sm btn-outline" data-open-party="${escapeHtml(p.id)}">All Days</button>
          </td>
        </tr>
      `;
    }).join('');
    $('all-parties-tbody').innerHTML = rowsHtml;
  }

  $('kpi-total-cr').textContent = fmtRs(grandCr);
  $('kpi-total-dr').textContent = fmtRs(grandDr);
  $('kpi-total-clear').textContent = fmtRs(grandClear);
}

function refreshUpdatePartyPreview() {
  const pid = $('upd-party-select').value;
  const date = $('admin-date').value || todayISO();
  if (!pid) {
    $('upd-rename-input').value = '';
    $('upd-current-clear').textContent = fmtRs(0);
    $('upd-preview-clear').textContent = fmtRs(0);
    return;
  }
  const p = parties.find((x) => x.id === pid);
  if (p && document.activeElement !== $('upd-rename-input')) {
    $('upd-rename-input').value = p.name;
  }
  const snap = getPartySnapshotForDate(pid, date);
  const addCr = cleanNum($('upd-add-credit').value);
  const addDr = cleanNum($('upd-add-debit').value);
  $('upd-current-clear').textContent = fmtRs(snap.clearBalance);
  $('upd-preview-clear').textContent = fmtRs(snap.clearBalance + addCr - addDr);
}

function renderAdminSecurityForm() {
  if (!currentUserProfile || currentUserProfile.role !== 'admin') return;
  const pill = $('sec-mobile-pill');
  if (pill) pill.textContent = `Mobile: ${currentUserProfile.mobile || ''}`;
  const nameInput = $('sec-admin-name');
  if (nameInput && document.activeElement !== nameInput) {
    nameInput.value = currentUserProfile.name || '';
  }
}

function renderUsersLists() {
  const totalPill = $('users-total-pill');
  if (totalPill) {
    totalPill.textContent = `${adminList.length} Admin${adminList.length === 1 ? '' : 's'} · ${staffList.length} Staff`;
  }

  // 1. Render Admin Accounts
  const adminBox = $('admin-list-container');
  if (adminBox) {
    if (!adminList.length) {
      adminBox.innerHTML = '<p class="empty-cell">No admin accounts found.</p>';
    } else {
      adminBox.innerHTML = adminList.map((a) => {
        const isMe = currentUserProfile && a.uid === currentUserProfile.uid;
        return `
          <div class="staff-item" data-user-uid="${escapeHtml(a.uid)}">
            <div class="staff-item-top" style="margin-bottom:0;">
              <div class="staff-meta">
                <strong>${escapeHtml(a.name)}<span class="role-tag-admin">Admin</span>${isMe ? '<span class="role-tag-you">YOU</span>' : ''}</strong>
                <span>Mobile: ${escapeHtml(a.mobile)}</span>
              </div>
              <div class="staff-actions-row">
                ${isMe
                  ? '<span class="tiny-note" style="margin-top:0;">Current Session</span>'
                  : `
                    <label class="check-pill">
                      <input type="checkbox" data-user-toggle="active" ${a.active ? 'checked' : ''} />
                      <span>${a.active ? 'Active' : 'Disabled'}</span>
                    </label>
                    <button type="button" class="btn btn-sm btn-outline" data-demote-admin="${escapeHtml(a.uid)}">Make Staff</button>
                  `
                }
              </div>
            </div>
          </div>
        `;
      }).join('');
    }
  }

  // 2. Render Staff Accounts (with Make Admin promotion button)
  const staffBox = $('staff-list-container');
  if (!staffBox) return;
  if (!staffList.length) {
    staffBox.innerHTML = '<p class="empty-cell">No staff members added yet.</p>';
    return;
  }
  staffBox.innerHTML = staffList.map((s) => {
    const perms = s.permissions || {};
    return `
      <div class="staff-item" data-user-uid="${escapeHtml(s.uid)}">
        <div class="staff-item-top">
          <div class="staff-meta">
            <strong>${escapeHtml(s.name)}</strong>
            <span>Mobile: ${escapeHtml(s.mobile)}</span>
          </div>
          <div class="staff-actions-row">
            <label class="check-pill">
              <input type="checkbox" data-user-toggle="active" ${s.active ? 'checked' : ''} />
              <span>${s.active ? 'Active' : 'Disabled'}</span>
            </label>
            <button type="button" class="btn btn-sm btn-promote" data-promote-staff="${escapeHtml(s.uid)}">Make Admin</button>
          </div>
        </div>
        <div class="perm-grid" style="margin-bottom:0;">
          <label class="check-pill">
            <input type="checkbox" data-staff-perm="addCredit" ${perms.addCredit ? 'checked' : ''} />
            <span>Add Credit</span>
          </label>
          <label class="check-pill">
            <input type="checkbox" data-staff-perm="addDebit" ${perms.addDebit ? 'checked' : ''} />
            <span>Add Debit</span>
          </label>
          <label class="check-pill">
            <input type="checkbox" data-staff-perm="addMtm" ${perms.addMtm ? 'checked' : ''} />
            <span>Add MTM</span>
          </label>
          <label class="check-pill">
            <input type="checkbox" data-staff-perm="addNewParty" ${perms.addNewParty ? 'checked' : ''} />
            <span>Add New Party</span>
          </label>
        </div>
      </div>
    `;
  }).join('');
}

function renderStaffWorkspace() {
  if (!currentUserProfile || currentUserProfile.role !== 'staff') return;
  const active = currentUserProfile.active === true;
  $('staff-disabled-card').style.display = active ? 'none' : 'block';
  $('staff-entry-card').style.display = active ? 'block' : 'none';
  if (!active) return;

  const perms = currentUserProfile.permissions || {};
  $('staff-credit-field').classList.toggle('hidden', !perms.addCredit);
  $('staff-debit-field').classList.toggle('hidden', !perms.addDebit);
  $('staff-mtm-field').classList.toggle('hidden', !perms.addMtm);

  const canNew = !!perms.addNewParty;
  $('staff-party-mode-toggle').classList.toggle('hidden', !canNew);
  if (!canNew) {
    staffPartyMode = 'old';
    $('staff-old-party-wrap').classList.remove('hidden');
    $('staff-new-party-wrap').classList.add('hidden');
  }

  const anyEntryPerm = perms.addCredit || perms.addDebit || perms.addMtm;
  $('staff-no-perms-msg').classList.toggle('hidden', anyEntryPerm);
  $('staff-submit-btn').disabled = !anyEntryPerm;
}

// =========================================================================
// PARTY ALL-DAYS LEDGER MODAL
// =========================================================================
function openPartyLedgerModal(partyId) {
  const p = parties.find((x) => x.id === partyId);
  if (!p) return;
  modalPartyId = partyId;

  const ledger = computePartyLedger(partyId);
  $('modal-party-title').textContent = `${p.name} — All-Days Credit & Balance`;
  $('modal-total-cr').textContent = fmtRs(ledger.totalCreditEver);
  $('modal-total-dr').textContent = fmtRs(ledger.totalDebitEver);
  $('modal-clear-bal').textContent = fmtRs(ledger.latestClearBalance);

  if (!ledger.dailyRows.length) {
    $('modal-daily-tbody').innerHTML = '<tr><td colspan="7" class="empty-cell">No daily records yet.</td></tr>';
  } else {
    $('modal-daily-tbody').innerHTML = ledger.dailyRows.map((r) => `
      <tr>
        <td><strong>${formatDisplayDate(r.date)}</strong></td>
        <td class="num">${fmtRs(r.opening)}</td>
        <td class="num num-credit">${fmtRs(r.addedCredit)}</td>
        <td class="num">${fmtRs(r.creditTotal)}</td>
        <td class="num num-debit">${fmtRs(r.debit)}</td>
        <td class="num"><strong>${fmtRs(r.clearBalance)}</strong></td>
        <td class="num num-mtm">${r.mtm > 0 ? `${fmtRs(r.mtm)} (Net ${fmtRs(r.afterMtm)})` : '—'}</td>
      </tr>
    `).join('');
  }

  if (!ledger.allTxs.length) {
    $('modal-tx-tbody').innerHTML = '<tr><td colspan="5" class="empty-cell">No entries recorded.</td></tr>';
  } else {
    $('modal-tx-tbody').innerHTML = [...ledger.allTxs].reverse().map((tx) => `
      <tr>
        <td>${formatDisplayDate(tx.date)}</td>
        <td><span class="type-pill type-${escapeHtml(tx.type)}">${escapeHtml(tx.type)}</span></td>
        <td class="num"><strong>${fmtRs(tx.amount)}</strong></td>
        <td>${escapeHtml(tx.enteredByName || '')}${tx.note ? ' — ' + escapeHtml(tx.note) : ''}</td>
        <td><button type="button" class="btn btn-sm btn-danger-outline" data-del-tx="${escapeHtml(tx.id)}">Delete</button></td>
      </tr>
    `).join('');
  }

  $('ledger-modal').classList.remove('hidden');
}

// =========================================================================
// CUSTOMIZABLE PDF ENGINE (HEADER / FOOTER SELECTION + WHATSAPP SHARE)
// =========================================================================
function collectPlacedItems(cfg, zone) {
  const pos = cfg.positions || {};
  const lines = [];
  const hasLogo = pos.logo === zone && Boolean(cfg.logoDataUrl);

  const pushText = (text, style = 'normal') => {
    const clean = String(text || '').trim();
    if (clean) lines.push({ text: clean, style });
  };

  if (pos.companyName === zone) pushText(cfg.companyName, 'title');
  if (pos.tagline === zone) pushText(cfg.tagline, 'subtitle');
  if (pos.address === zone && cfg.address) {
    String(cfg.address).split(/\r?\n/).forEach((ln) => pushText(ln, 'normal'));
  }

  const metaParts = [];
  if (pos.contact === zone && cfg.contact) metaParts.push(`Ph: ${cfg.contact}`);
  if (pos.email === zone && cfg.email) metaParts.push(cfg.email);
  if (pos.gst === zone && cfg.gst) metaParts.push(`GSTIN: ${cfg.gst}`);
  if (metaParts.length) pushText(metaParts.join('  |  '), 'meta');

  if (pos.note === zone) pushText(cfg.note, 'note');
  if (pos.devCredit === zone) pushText(cfg.devCredit, 'credit');

  return { hasLogo, lines };
}

function buildPartyPdf({ partyId, includeMtm, scope, customMtmOverride = null, isSample = false }) {
  const { jsPDF } = window.jspdf;
  const cfg = mergePdfSettings(readPdfCustomizeForm());
  const selectedDate = $('admin-date').value || todayISO();

  let partyName = 'Sample Party (Preview)';
  let ledger = {
    dailyRows: [
      { date: shiftDateISO(selectedDate, -1), opening: 0, addedCredit: 100, creditTotal: 100, debit: 50, clearBalance: 50, mtm: 30, afterMtm: 20 },
      { date: selectedDate, opening: 50, addedCredit: 0, creditTotal: 50, debit: 0, clearBalance: 50, mtm: 30, afterMtm: 20 }
    ]
  };
  let snap = { opening: 50, todayAddedCr: 0, creditTotal: 50, todayDr: 0, clearBalance: 50, todayMtm: 30, afterMtm: 20 };

  if (!isSample) {
    const party = parties.find((x) => x.id === partyId);
    if (!party) throw new Error('Please select a party first.');
    partyName = party.name;
    ledger = computePartyLedger(partyId);
    snap = getPartySnapshotForDate(partyId, selectedDate);
  }

  const docPdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = 210;
  const pageH = 297;
  const isDarkHeader = cfg.theme !== 'light';

  const headerZone = collectPlacedItems(cfg, 'header');
  const footerZone = collectPlacedItems(cfg, 'footer');

  const leftMargin = 14;
  const logoSize = 18;
  const textStartX = headerZone.hasLogo ? leftMargin + logoSize + 5 : leftMargin;
  const maxHeaderTextW = 132 - (headerZone.hasLogo ? logoSize + 5 : 0);

  const renderedHeaderLines = [];
  let textBlockH = 0;
  for (const item of headerZone.lines) {
    let fontSize = 8.8;
    let fontStyle = 'normal';
    let lineH = 4.4;
    if (item.style === 'title') { fontSize = 16; fontStyle = 'bold'; lineH = 6.8; }
    else if (item.style === 'subtitle') { fontSize = 9.5; fontStyle = 'italic'; lineH = 4.6; }
    else if (item.style === 'meta') { fontSize = 8.5; fontStyle = 'bold'; lineH = 4.4; }
    else if (item.style === 'credit') { fontSize = 8.2; fontStyle = 'italic'; lineH = 4.2; }

    docPdf.setFont('helvetica', fontStyle);
    docPdf.setFontSize(fontSize);
    const wrapped = docPdf.splitTextToSize(item.text, Math.max(60, maxHeaderTextW));
    renderedHeaderLines.push({ wrapped, fontSize, fontStyle, lineH });
    textBlockH += wrapped.length * lineH + 0.6;
  }

  const minBannerH = headerZone.hasLogo ? 28 : 24;
  const headerH = Math.max(minBannerH, textBlockH + 12);

  if (isDarkHeader) {
    docPdf.setFillColor(0, 0, 0);
    docPdf.rect(0, 0, pageW, headerH, 'F');
    docPdf.setTextColor(255, 255, 255);
  } else {
    docPdf.setFillColor(255, 255, 255);
    docPdf.rect(0, 0, pageW, headerH, 'F');
    docPdf.setDrawColor(0, 0, 0);
    docPdf.setLineWidth(0.7);
    docPdf.line(14, headerH, pageW - 14, headerH);
    docPdf.setTextColor(0, 0, 0);
  }

  if (headerZone.hasLogo) {
    const logoY = (headerH - logoSize) / 2;
    if (isDarkHeader) {
      docPdf.setFillColor(255, 255, 255);
      docPdf.roundedRect(leftMargin - 1, logoY - 1, logoSize + 2, logoSize + 2, 2, 2, 'F');
    }
    try {
      docPdf.addImage(cfg.logoDataUrl, 'PNG', leftMargin, logoY, logoSize, logoSize, undefined, 'FAST');
    } catch (_) {}
  }

  let curY = 9;
  for (const block of renderedHeaderLines) {
    docPdf.setFont('helvetica', block.fontStyle);
    docPdf.setFontSize(block.fontSize);
    for (const ln of block.wrapped) {
      docPdf.text(ln, textStartX, curY);
      curY += block.lineH;
    }
    curY += 0.6;
  }

  const modeLabel = includeMtm ? 'Statement (With MTM)' : 'Statement (Non-MTM)';
  docPdf.setFont('helvetica', 'bold');
  docPdf.setFontSize(9.5);
  docPdf.text(modeLabel, pageW - 14, 11, { align: 'right' });
  docPdf.setFont('helvetica', 'normal');
  docPdf.setFontSize(8.8);
  docPdf.text(`Date: ${formatDisplayDate(selectedDate)}`, pageW - 14, 17, { align: 'right' });

  const footerWrapped = [];
  let footerTextH = 0;
  const maxFooterTextW = footerZone.hasLogo ? 148 : 162;
  for (const item of footerZone.lines) {
    const fs = item.style === 'title' ? 10 : 8.2;
    const fst = item.style === 'title' || item.style === 'meta' ? 'bold' : 'normal';
    docPdf.setFont('helvetica', fst);
    docPdf.setFontSize(fs);
    const wrapped = docPdf.splitTextToSize(item.text, maxFooterTextW);
    footerWrapped.push({ wrapped, fs, fst, lh: fs * 0.45 + 0.8 });
    footerTextH += wrapped.length * (fs * 0.45 + 0.8);
  }
  const footerLogoSize = 11;
  const footerH = Math.max(15, Math.max(footerTextH, footerZone.hasLogo ? footerLogoSize : 0) + 8);

  const partyTitleY = headerH + 10;
  docPdf.setTextColor(0, 0, 0);
  docPdf.setFont('helvetica', 'bold');
  docPdf.setFontSize(13);
  docPdf.text(`Party Name: ${partyName}`, 14, partyTitleY);

  const effectiveMtm = customMtmOverride !== null && customMtmOverride !== ''
    ? cleanNum(customMtmOverride)
    : snap.todayMtm;
  const netAfterMtm = snap.clearBalance - effectiveMtm;

  const summaryRows = [
    ['Previous Balance (Opening Credit)', fmtPdfRs(snap.opening)],
    ['Added Credit (' + formatDisplayDate(selectedDate) + ')', fmtPdfRs(snap.todayAddedCr)],
    ['Credit Total', fmtPdfRs(snap.creditTotal)],
    ['Minus Debit', fmtPdfRs(snap.todayDr)],
    ['Available Clear Balance (Saved)', fmtPdfRs(snap.clearBalance)]
  ];

  if (includeMtm) {
    summaryRows.push(['Minus MTM (Unsaved — Does Not Affect Saved Balance)', fmtPdfRs(effectiveMtm)]);
    summaryRows.push(['Net Balance After MTM (Unsaved)', fmtPdfRs(netAfterMtm)]);
  }

  docPdf.autoTable({
    startY: partyTitleY + 5,
    margin: { left: 14, right: 14, bottom: footerH + 6 },
    head: [['Description', 'Amount']],
    body: summaryRows,
    theme: 'grid',
    headStyles: { fillColor: [0, 0, 0], textColor: [255, 255, 255], fontStyle: 'bold' },
    columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
    didParseCell(data) {
      if (data.section === 'body' && data.row.index === 4) {
        data.cell.styles.fillColor = [235, 235, 235];
      }
      if (includeMtm && data.section === 'body' && data.row.index === 6) {
        data.cell.styles.fillColor = [254, 243, 199];
      }
    }
  });

  if (scope === 'all_days' && ledger.dailyRows.length) {
    const startY = docPdf.lastAutoTable.finalY + 9;
    docPdf.setTextColor(0, 0, 0);
    docPdf.setFont('helvetica', 'bold');
    docPdf.setFontSize(11);
    docPdf.text('Day-Wise Ledger History', 14, startY);

    const headCols = includeMtm
      ? [['Date', 'Opening Cr', 'Added Cr', 'Credit Total', 'Debit', 'Clear Bal', 'MTM (Unsaved)', 'After MTM']]
      : [['Date', 'Opening Cr', 'Added Cr', 'Credit Total', 'Debit', 'Clear Balance']];

    const bodyRows = ledger.dailyRows.map((r) => {
      if (includeMtm) {
        return [
          formatDisplayDate(r.date),
          fmtPdfRs(r.opening),
          fmtPdfRs(r.addedCredit),
          fmtPdfRs(r.creditTotal),
          fmtPdfRs(r.debit),
          fmtPdfRs(r.clearBalance),
          r.mtm > 0 ? fmtPdfRs(r.mtm) : '-',
          fmtPdfRs(r.afterMtm)
        ];
      }
      return [
        formatDisplayDate(r.date),
        fmtPdfRs(r.opening),
        fmtPdfRs(r.addedCredit),
        fmtPdfRs(r.creditTotal),
        fmtPdfRs(r.debit),
        fmtPdfRs(r.clearBalance)
      ];
    });

    docPdf.autoTable({
      startY: startY + 4,
      margin: { left: 14, right: 14, bottom: footerH + 6 },
      head: headCols,
      body: bodyRows,
      theme: 'striped',
      styles: { fontSize: 8.4 },
      headStyles: { fillColor: [0, 0, 0], textColor: [255, 255, 255] },
      columnStyles: {
        1: { halign: 'right' },
        2: { halign: 'right' },
        3: { halign: 'right' },
        4: { halign: 'right' },
        5: { halign: 'right', fontStyle: 'bold' },
        6: { halign: 'right' },
        7: { halign: 'right' }
      }
    });
  }

  const pageCount = docPdf.internal.getNumberOfPages();
  const footerTopY = pageH - footerH;
  for (let i = 1; i <= pageCount; i++) {
    docPdf.setPage(i);
    docPdf.setDrawColor(180, 180, 180);
    docPdf.setLineWidth(0.35);
    docPdf.line(14, footerTopY, pageW - 14, footerTopY);

    let fTextX = 14;
    if (footerZone.hasLogo) {
      try {
        docPdf.addImage(cfg.logoDataUrl, 'PNG', 14, footerTopY + 3, footerLogoSize, footerLogoSize, undefined, 'FAST');
      } catch (_) {}
      fTextX = 14 + footerLogoSize + 4;
    }

    let fy = footerTopY + 6;
    docPdf.setTextColor(70, 70, 70);
    for (const block of footerWrapped) {
      docPdf.setFont('helvetica', block.fst);
      docPdf.setFontSize(block.fs);
      for (const ln of block.wrapped) {
        docPdf.text(ln, fTextX, fy);
        fy += block.lh;
      }
    }

    docPdf.setFont('helvetica', 'normal');
    docPdf.setFontSize(8);
    docPdf.setTextColor(110, 110, 110);
    docPdf.text(`Page ${i} of ${pageCount}`, pageW - 14, pageH - 5, { align: 'right' });
  }

  const safeParty = partyName.replace(/[^a-zA-Z0-9_-]+/g, '_');
  const tag = includeMtm ? 'MTM' : 'NonMTM';
  const filename = isSample
    ? `Trayaksh_Custom_PDF_Preview.pdf`
    : `Trayaksh_${safeParty}_${tag}_${selectedDate}.pdf`;

  const brandHeader = cfg.companyName || 'TRAYAKSH CORPORATION';
  const waTextLines = [
    `*${brandHeader.toUpperCase()}*`,
    `Party: *${partyName}*`,
    `Date: ${formatDisplayDate(selectedDate)}`,
    `Credit Total: ${fmtRs(snap.creditTotal)}`,
    `Debit: ${fmtRs(snap.todayDr)}`,
    `Available Clear Balance: *${fmtRs(snap.clearBalance)}*`
  ];
  if (includeMtm) {
    waTextLines.push(`MTM (Unsaved): ${fmtRs(effectiveMtm)}`);
    waTextLines.push(`After MTM Balance: *${fmtRs(netAfterMtm)}*`);
  }

  return { docPdf, filename, waText: waTextLines.join('\n') };
}

async function handleExportPdf({ partyId, includeMtm, scope, shareToWhatsapp, customMtmOverride = null, isSample = false }) {
  try {
    const { docPdf, filename, waText } = buildPartyPdf({ partyId, includeMtm, scope, customMtmOverride, isSample });
    if (!shareToWhatsapp) {
      docPdf.save(filename);
      showToast(`Downloaded ${filename}`, 'success');
      return;
    }

    const pdfBlob = docPdf.output('blob');
    const pdfFile = new File([pdfBlob], filename, { type: 'application/pdf' });

    if (navigator.canShare && navigator.canShare({ files: [pdfFile] })) {
      await navigator.share({
        title: `${filename}`,
        text: waText,
        files: [pdfFile]
      });
      showToast('PDF shared successfully!', 'success');
    } else {
      docPdf.save(filename);
      const waUrl = `https://wa.me/?text=${encodeURIComponent(waText + '\n\n(PDF statement downloaded — attach file here)')}`;
      window.open(waUrl, '_blank', 'noopener');
      showToast('PDF downloaded & WhatsApp opened!', 'success');
    }
  } catch (err) {
    if (err.name !== 'AbortError') {
      showToast(err.message || 'Could not generate PDF.', 'error');
    }
  }
}

// =========================================================================
// EVENT WIRING
// =========================================================================
function bindEvents() {
  // Password show/hide buttons
  document.querySelectorAll('[data-toggle-pwd]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const inp = $(btn.dataset.togglePwd);
      const show = inp.type === 'password';
      inp.type = show ? 'text' : 'password';
      btn.textContent = show ? 'Hide' : 'Show';
    });
  });

  // Auth tabs
  document.querySelectorAll('[data-auth-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-auth-tab]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const isSetup = btn.dataset.authTab === 'setup';
      $('login-form').classList.toggle('hidden', isSetup);
      $('setup-form').classList.toggle('hidden', !isSetup);
    });
  });

  // Login submit
  $('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!auth) {
      showToast('Configure Firebase in firebase-config.js or use Demo Mode.', 'error');
      return;
    }
    const btn = $('login-submit-btn');
    btn.disabled = true;
    btn.textContent = 'Signing in...';
    try {
      const email = mobileToEmail($('login-mobile').value);
      const pwd = $('login-password').value;
      isDemoMode = false;
      await signInWithEmailAndPassword(auth, email, pwd);
      showToast('Signed in successfully!', 'success');
    } catch (err) {
      showToast('Login failed: Check mobile number & password.', 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Login';
    }
  });

  // Master Admin Setup
  $('setup-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!auth || !db) {
      showToast('Configure Firebase in firebase-config.js first.', 'error');
      return;
    }
    const btn = $('setup-submit-btn');
    btn.disabled = true;
    btn.textContent = 'Setting up...';
    try {
      const name = $('setup-name').value.trim();
      const mobile = $('setup-mobile').value.replace(/\D/g, '');
      const email = mobileToEmail(mobile);
      const pwd = $('setup-password').value;

      const setupSnap = await getDoc(doc(db, 'app_meta', 'setup'));
      if (setupSnap.exists()) {
        throw new Error('Admin account is already registered. Please use Sign In.');
      }

      const cred = await createUserWithEmailAndPassword(auth, email, pwd);
      await setDoc(doc(db, 'users', cred.user.uid), {
        name,
        mobile,
        role: 'admin',
        active: true,
        createdAt: serverTimestamp()
      });
      await setDoc(doc(db, 'app_meta', 'setup'), {
        initialized: true,
        adminUid: cred.user.uid,
        createdAt: serverTimestamp()
      });

      $('tab-setup-btn').classList.add('hidden');
      showToast('Master Admin registered!', 'success');
    } catch (err) {
      showToast(err.message || 'Setup failed.', 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Register Master Admin';
    }
  });

  // Demo Mode
  $('enter-demo-admin-btn').addEventListener('click', () => enterDemo('admin'));
  $('enter-demo-staff-btn').addEventListener('click', () => enterDemo('staff'));

  // Logout
  $('logout-btn').addEventListener('click', async () => {
    clearListeners();
    closeAllPanels();
    if (isDemoMode) {
      isDemoMode = false;
      currentUserProfile = null;
      $('app-shell').classList.add('hidden');
      $('auth-screen').classList.remove('hidden');
      showToast('Exited Demo Mode.');
      return;
    }
    if (auth) await signOut(auth);
  });

  // Header Quick Themes Button (Admin Only — respects single-panel accordion)
  $('header-themes-btn').addEventListener('click', () => {
    if (currentUserProfile?.role !== 'admin') return;
    openExclusivePanel('panel-themes', true);
  });

  // Theme Grid Click (Admin Only)
  $('theme-grid').addEventListener('click', (e) => {
    const card = e.target.closest('[data-pick-theme]');
    if (!card || currentUserProfile?.role !== 'admin') return;
    dbSaveTheme(card.dataset.pickTheme);
  });

  // Date controls
  $('admin-date').addEventListener('change', () => {
    refreshAdminCalculations();
    renderAllPartiesTable();
    refreshUpdatePartyPreview();
  });
  $('prev-day-btn').addEventListener('click', () => {
    $('admin-date').value = shiftDateISO($('admin-date').value || todayISO(), -1);
    $('admin-date').dispatchEvent(new Event('change'));
  });
  $('next-day-btn').addEventListener('click', () => {
    $('admin-date').value = shiftDateISO($('admin-date').value || todayISO(), 1);
    $('admin-date').dispatchEvent(new Event('change'));
  });
  $('today-btn').addEventListener('click', () => {
    $('admin-date').value = todayISO();
    $('admin-date').dispatchEvent(new Event('change'));
  });

  // OLD / New Party toggle
  $('party-mode-toggle').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-mode]');
    if (!btn) return;
    partyEntryMode = btn.dataset.mode;
    $('party-mode-toggle').querySelectorAll('.seg-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    $('old-party-wrap').classList.toggle('hidden', partyEntryMode !== 'old');
    $('new-party-wrap').classList.toggle('hidden', partyEntryMode !== 'new');
    refreshAdminCalculations();
  });

  ['admin-party-select', 'entry-credit', 'entry-debit', 'entry-mtm'].forEach((id) => {
    $(id).addEventListener('input', refreshAdminCalculations);
    $(id).addEventListener('change', refreshAdminCalculations);
  });

  // Save Credit / Debit (MTM remains unsaved to balance)
  $('save-entry-btn').addEventListener('click', async () => {
    const date = $('admin-date').value || todayISO();
    const cr = cleanNum($('entry-credit').value);
    const dr = cleanNum($('entry-debit').value);
    const note = $('entry-note').value;

    try {
      let partyId = $('admin-party-select').value;
      if (partyEntryMode === 'new') {
        const newName = $('admin-new-party-name').value.trim();
        if (!newName) throw new Error('Enter the new party name.');
        partyId = await dbCreateParty(newName);
        partyEntryMode = 'old';
        $('party-mode-toggle').querySelectorAll('.seg-btn').forEach((b) => {
          b.classList.toggle('active', b.dataset.mode === 'old');
        });
        $('old-party-wrap').classList.remove('hidden');
        $('new-party-wrap').classList.add('hidden');
        $('admin-new-party-name').value = '';
        setTimeout(() => { $('admin-party-select').value = partyId; refreshAdminCalculations(); }, 150);
      }

      if (!partyId) throw new Error('Select a party first.');
      if (!cr && !dr) {
        showToast('Party ready. Enter Credit or Debit to save (MTM is display-only).', 'default');
        return;
      }

      if (cr > 0) await dbAddTransaction({ partyId, date, type: 'credit', amount: cr, note });
      if (dr > 0) await dbAddTransaction({ partyId, date, type: 'debit', amount: dr, note });

      $('entry-credit').value = '';
      $('entry-debit').value = '';
      $('entry-note').value = '';
      refreshAdminCalculations();
      showToast('Saved! Clear balance updated for ' + formatDisplayDate(date), 'success');
    } catch (err) {
      showToast(err.message || 'Save failed.', 'error');
    }
  });

  $('open-selected-ledger-btn').addEventListener('click', () => {
    const pid = $('admin-party-select').value;
    if (!pid) return showToast('Select an existing party first.', 'error');
    openPartyLedgerModal(pid);
  });

  // Quick WhatsApp PDF (Closes other panels, opens Export PDF exclusively)
  $('quick-pdf-btn').addEventListener('click', () => {
    const pid = $('admin-party-select').value;
    openExclusivePanel('panel-export-pdf', false);
    if (pid) $('pdf-party-select').value = pid;
    if ($('entry-mtm').value !== '') {
      $('pdf-custom-mtm').value = $('entry-mtm').value;
    }
  });

  // Jump to PDF Customize (Closes Export PDF, opens PDF Customize exclusively)
  $('jump-to-pdf-customize').addEventListener('click', () => {
    openExclusivePanel('panel-pdf-customize', false);
  });

  // SINGLE-PANEL ACCORDION TOGGLE BUTTONS (Only one open at any time)
  document.querySelectorAll('[data-toggle-panel]').forEach((btn) => {
    btn.addEventListener('click', () => {
      openExclusivePanel(btn.dataset.togglePanel, true);
    });
  });

  // All Parties
  $('search-parties-input').addEventListener('input', renderAllPartiesTable);
  $('all-parties-tbody').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-open-party]');
    if (btn) openPartyLedgerModal(btn.dataset.openParty);
  });

  // Update Party Panel
  ['upd-party-select', 'upd-add-credit', 'upd-add-debit'].forEach((id) => {
    $(id).addEventListener('input', refreshUpdatePartyPreview);
    $(id).addEventListener('change', refreshUpdatePartyPreview);
  });

  $('upd-rename-btn').addEventListener('click', async () => {
    const pid = $('upd-party-select').value;
    const newName = $('upd-rename-input').value.trim();
    if (!pid) return showToast('Select a party first.', 'error');
    if (!newName) return showToast('Enter a new party name.', 'error');
    try {
      await dbRenameParty(pid, newName);
      showToast('Party name updated!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  $('upd-save-tx-btn').addEventListener('click', async () => {
    const pid = $('upd-party-select').value;
    const date = $('admin-date').value || todayISO();
    const cr = cleanNum($('upd-add-credit').value);
    const dr = cleanNum($('upd-add-debit').value);
    if (!pid) return showToast('Select a party first.', 'error');
    if (!cr && !dr) return showToast('Enter Credit or Debit amount.', 'error');
    try {
      if (cr > 0) await dbAddTransaction({ partyId: pid, date, type: 'credit', amount: cr, note: 'Updated via Party Panel' });
      if (dr > 0) await dbAddTransaction({ partyId: pid, date, type: 'debit', amount: dr, note: 'Updated via Party Panel' });
      $('upd-add-credit').value = '';
      $('upd-add-debit').value = '';
      refreshUpdatePartyPreview();
      showToast('Credit/Debit applied & Clear Balance updated!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  $('upd-delete-party-btn').addEventListener('click', async () => {
    const pid = $('upd-party-select').value;
    if (!pid) return showToast('Select a party first.', 'error');
    const p = parties.find((x) => x.id === pid);
    if (!confirm(`Delete "${p?.name}" and ALL its date-wise ledger history permanently?`)) return;
    try {
      await dbDeleteParty(pid);
      showToast('Party deleted.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // Export PDF Panel
  document.querySelectorAll('input[name="pdf-mode"]').forEach((radio) => {
    radio.addEventListener('change', () => {
      const isMtm = document.querySelector('input[name="pdf-mode"]:checked').value === 'mtm';
      $('pdf-custom-mtm-wrap').classList.toggle('hidden', !isMtm);
    });
  });

  $('share-whatsapp-pdf-btn').addEventListener('click', () => {
    const pid = $('pdf-party-select').value;
    const scope = $('pdf-scope-select').value;
    const includeMtm = document.querySelector('input[name="pdf-mode"]:checked').value === 'mtm';
    const customMtm = $('pdf-custom-mtm').value;
    handleExportPdf({ partyId: pid, includeMtm, scope, shareToWhatsapp: true, customMtmOverride: customMtm });
  });

  $('download-pdf-btn').addEventListener('click', () => {
    const pid = $('pdf-party-select').value;
    const scope = $('pdf-scope-select').value;
    const includeMtm = document.querySelector('input[name="pdf-mode"]:checked').value === 'mtm';
    const customMtm = $('pdf-custom-mtm').value;
    handleExportPdf({ partyId: pid, includeMtm, scope, shareToWhatsapp: false, customMtmOverride: customMtm });
  });

  // PDF Customize Panel Events
  $('pdf-cfg-logo-input').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeLogoFileToDataUrl(file, 260);
      pdfSettings.logoDataUrl = dataUrl;
      updateLogoPreviewUI(dataUrl);
      updatePdfLayoutSummary();
      showToast('Logo loaded! Click "Save PDF Settings" to keep it.', 'success');
    } catch (err) {
      showToast(err.message || 'Could not process logo.', 'error');
    }
  });

  $('pdf-logo-remove-btn').addEventListener('click', () => {
    pdfSettings.logoDataUrl = '';
    $('pdf-cfg-logo-input').value = '';
    updateLogoPreviewUI('');
    updatePdfLayoutSummary();
  });

  $('panel-pdf-customize').addEventListener('input', updatePdfLayoutSummary);
  $('panel-pdf-customize').addEventListener('change', updatePdfLayoutSummary);

  $('save-pdf-cfg-btn').addEventListener('click', async () => {
    const nextCfg = readPdfCustomizeForm();
    await dbSavePdfSettings(nextCfg);
  });

  $('preview-sample-pdf-btn').addEventListener('click', () => {
    handleExportPdf({ partyId: '', includeMtm: true, scope: 'all_days', shareToWhatsapp: false, isSample: true });
  });

  $('reset-pdf-cfg-btn').addEventListener('click', async () => {
    if (!confirm('Reset all PDF header/footer settings back to defaults?')) return;
    pdfSettings = cloneDefaultPdfSettings();
    $('pdf-cfg-logo-input').value = '';
    renderPdfCustomizeForm();
    await dbSavePdfSettings(pdfSettings);
  });

  // Staff & Admin User Management
  $('staff-role-select').addEventListener('change', () => {
    const isAdminRole = $('staff-role-select').value === 'admin';
    $('new-user-perm-grid').classList.toggle('hidden', isAdminRole);
    $('new-user-admin-note').classList.toggle('hidden', !isAdminRole);
    $('create-staff-btn').textContent = isAdminRole ? 'Add Admin Account' : 'Add Staff Account';
  });

  $('add-staff-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = $('create-staff-btn');
    const role = $('staff-role-select').value === 'admin' ? 'admin' : 'staff';
    btn.disabled = true;
    btn.textContent = 'Creating...';
    try {
      await dbCreateUser({
        name: $('staff-name').value,
        mobile: $('staff-mobile').value.replace(/\D/g, ''),
        password: $('staff-password').value,
        role,
        permissions: {
          addCredit: $('perm-credit').checked,
          addDebit: $('perm-debit').checked,
          addMtm: $('perm-mtm').checked,
          addNewParty: $('perm-new-party').checked
        }
      });
      $('add-staff-form').reset();
      $('staff-role-select').value = 'staff';
      $('new-user-perm-grid').classList.remove('hidden');
      $('new-user-admin-note').classList.add('hidden');
      $('perm-credit').checked = true;
      $('perm-debit').checked = true;
      showToast(`${role === 'admin' ? 'Admin' : 'Staff'} account created!`, 'success');
    } catch (err) {
      showToast(err.message || 'Could not create user account.', 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Add User Account';
    }
  });

  // Toggle Active / Permissions inside Staff list
  $('staff-list-container').addEventListener('change', async (e) => {
    const item = e.target.closest('[data-user-uid]');
    if (!item) return;
    const uid = item.dataset.userUid;
    const staff = staffList.find((s) => s.uid === uid);
    if (!staff) return;

    try {
      if (e.target.dataset.userToggle === 'active') {
        await dbUpdateUserRecord(uid, { active: e.target.checked });
        showToast(`${staff.name} access ${e.target.checked ? 'enabled' : 'disabled'}.`, 'success');
      } else if (e.target.dataset.staffPerm) {
        const key = e.target.dataset.staffPerm;
        const nextPerms = { ...(staff.permissions || {}), [key]: e.target.checked };
        await dbUpdateUserRecord(uid, { permissions: nextPerms });
        showToast(`Updated permission for ${staff.name}.`, 'success');
      }
    } catch (err) {
      showToast(err.message || 'Update failed.', 'error');
    }
  });

  // Promote Staff -> Admin
  $('staff-list-container').addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-promote-staff]');
    if (!btn) return;
    const uid = btn.dataset.promoteStaff;
    const staff = staffList.find((s) => s.uid === uid);
    if (!staff) return;
    if (!confirm(`Make "${staff.name}" (${staff.mobile}) a full Admin?\n\nThey will be able to view all party balances, customize PDFs, change themes, and manage users.`)) {
      return;
    }
    try {
      await dbUpdateUserRecord(uid, { role: 'admin', active: true });
      showToast(`${staff.name} is now an Admin!`, 'success');
    } catch (err) {
      showToast(err.message || 'Could not promote user.', 'error');
    }
  });

  // Toggle Active or Demote Admin -> Staff inside Admin list
  $('admin-list-container').addEventListener('change', async (e) => {
    const item = e.target.closest('[data-user-uid]');
    if (!item) return;
    const uid = item.dataset.userUid;
    if (uid === currentUserProfile?.uid) return;
    const adm = adminList.find((a) => a.uid === uid);
    if (!adm) return;
    if (e.target.dataset.userToggle === 'active') {
      try {
        await dbUpdateUserRecord(uid, { active: e.target.checked });
        showToast(`Admin ${adm.name} ${e.target.checked ? 'enabled' : 'disabled'}.`, 'success');
      } catch (err) {
        showToast(err.message || 'Update failed.', 'error');
      }
    }
  });

  $('admin-list-container').addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-demote-admin]');
    if (!btn) return;
    const uid = btn.dataset.demoteAdmin;
    if (uid === currentUserProfile?.uid) return;
    const adm = adminList.find((a) => a.uid === uid);
    if (!adm) return;
    if (!confirm(`Change "${adm.name}" (${adm.mobile}) from Admin back to Staff?\n\nThey will lose access to balances, PDFs, themes, and user management.`)) {
      return;
    }
    try {
      const fallbackPerms = adm.permissions || { addCredit: true, addDebit: true, addMtm: false, addNewParty: false };
      await dbUpdateUserRecord(uid, { role: 'staff', permissions: fallbackPerms });
      showToast(`${adm.name} changed to Staff.`, 'success');
    } catch (err) {
      showToast(err.message || 'Could not change role.', 'error');
    }
  });

  // Admin Security Panel: Update Display Name
  $('admin-profile-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const newName = $('sec-admin-name').value.trim();
    if (!newName) return showToast('Enter a valid display name.', 'error');
    const btn = $('sec-save-name-btn');
    btn.disabled = true;
    btn.textContent = 'Saving...';
    try {
      await dbUpdateUserRecord(currentUserProfile.uid, { name: newName });
      currentUserProfile.name = newName;
      renderUserHeader();
      showToast('Admin display name updated!', 'success');
    } catch (err) {
      showToast(err.message || 'Could not update name.', 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Save Name';
    }
  });

  // Admin Security Panel: Change Login Password In-App
  $('change-password-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const currentPassword = $('sec-current-pwd').value;
    const newPassword = $('sec-new-pwd').value;
    const confirmPassword = $('sec-confirm-pwd').value;

    if (newPassword !== confirmPassword) {
      return showToast('New password and confirm password do not match.', 'error');
    }

    const btn = $('sec-change-pwd-btn');
    btn.disabled = true;
    btn.textContent = 'Updating...';
    try {
      await dbChangeMyPassword({ currentPassword, newPassword });
      $('change-password-form').reset();
      showToast(isDemoMode ? 'Password updated (Demo Mode)!' : 'Admin password updated successfully!', 'success');
    } catch (err) {
      showToast(err.message || 'Could not update password.', 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Update Password';
    }
  });

  // Staff Workspace
  $('staff-party-mode-toggle').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-smode]');
    if (!btn) return;
    staffPartyMode = btn.dataset.smode;
    $('staff-party-mode-toggle').querySelectorAll('.seg-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    $('staff-old-party-wrap').classList.toggle('hidden', staffPartyMode !== 'old');
    $('staff-new-party-wrap').classList.toggle('hidden', staffPartyMode !== 'new');
  });

  $('staff-entry-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const perms = currentUserProfile?.permissions || {};
    const date = $('staff-date').value || todayISO();
    const cr = perms.addCredit ? cleanNum($('staff-credit-input').value) : 0;
    const dr = perms.addDebit ? cleanNum($('staff-debit-input').value) : 0;
    const mtm = perms.addMtm ? cleanNum($('staff-mtm-input').value) : 0;
    const note = $('staff-note-input').value;

    const btn = $('staff-submit-btn');
    btn.disabled = true;
    btn.textContent = 'Submitting...';
    try {
      let partyId = $('staff-party-select').value;
      if (staffPartyMode === 'new' && perms.addNewParty) {
        const newName = $('staff-new-party-name').value.trim();
        if (!newName) throw new Error('Enter party name.');
        partyId = await dbCreateParty(newName);
        $('staff-new-party-name').value = '';
      }
      if (!partyId) throw new Error('Select a party name.');
      if (!cr && !dr && !mtm) throw new Error('Enter at least one permitted amount.');

      if (cr > 0) await dbAddTransaction({ partyId, date, type: 'credit', amount: cr, note });
      if (dr > 0) await dbAddTransaction({ partyId, date, type: 'debit', amount: dr, note });
      if (mtm > 0) await dbAddTransaction({ partyId, date, type: 'mtm', amount: mtm, note });

      $('staff-credit-input').value = '';
      $('staff-debit-input').value = '';
      $('staff-mtm-input').value = '';
      $('staff-note-input').value = '';
      showToast('Entry recorded successfully!', 'success');
    } catch (err) {
      showToast(err.message || 'Submission blocked.', 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Submit Entry';
    }
  });

  // Ledger Modal
  $('close-ledger-modal').addEventListener('click', () => {
    modalPartyId = null;
    $('ledger-modal').classList.add('hidden');
  });
  $('ledger-modal').addEventListener('click', (e) => {
    if (e.target === $('ledger-modal')) {
      modalPartyId = null;
      $('ledger-modal').classList.add('hidden');
    }
  });
  $('modal-share-nonmtm').addEventListener('click', () => {
    if (modalPartyId) handleExportPdf({ partyId: modalPartyId, includeMtm: false, scope: 'all_days', shareToWhatsapp: true });
  });
  $('modal-share-mtm').addEventListener('click', () => {
    if (modalPartyId) handleExportPdf({ partyId: modalPartyId, includeMtm: true, scope: 'all_days', shareToWhatsapp: true });
  });
  $('modal-tx-tbody').addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-del-tx]');
    if (!btn) return;
    if (!confirm('Delete this entry? Balances will recalculate automatically.')) return;
    try {
      await dbDeleteTransaction(btn.dataset.delTx);
      showToast('Entry deleted & balances updated.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // PWA Install Prompt
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPwaPrompt = e;
    $('install-pwa-btn').classList.remove('hidden');
  });
  $('install-pwa-btn').addEventListener('click', async () => {
    if (!deferredPwaPrompt) return;
    deferredPwaPrompt.prompt();
    await deferredPwaPrompt.userChoice;
    deferredPwaPrompt = null;
    $('install-pwa-btn').classList.add('hidden');
  });
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

bindEvents();
initFirebaseIfConfigured();
