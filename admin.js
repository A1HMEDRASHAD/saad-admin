/* ==========================================================================
   لوحة تحكم منصة «ص» (saad-admin) — المحرك البرمجي v3.0 (الجزء 1 من 2)
   - مشروع Firebase: saad-app01
   - المالك الأساسي المثبّت برمجياً: rawialshamal@gmail.com + حسابات احتياطية
   - إدارة الشركاء ومكتبات ص + فصول المناهج المرنة + كتالوج الكتب والمعاينة المجانية
   - إدارة المؤلفين (سحب تلقائي من الكتب) + مركز الدعم وطلبات تحديث بيانات الكتّاب
   - التحكم بقفل المتصفح (App-Only Mode) + الروابط الذكية + محرر سياسة الشركاء
   ========================================================================== */

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  Timestamp
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

/* ==========================================================================
   1. إعدادات Firebase والثوابت
   ========================================================================== */

const FIREBASE_CONFIG = {
  apiKey: "AIzaSyDb6xRfUCCyU5fsV-_uKrZF6Xnxsaw7dSg",
  authDomain: "saad-app01.firebaseapp.com",
  projectId: "saad-app01",
  storageBucket: "saad-app01.firebasestorage.app",
  messagingSenderId: "645662863980",
  appId: "1:645662863980:web:ff7e2e4672eb726f3ede49",
  measurementId: "G-QGXBE05R19"
};

const PRIMARY_FOUNDER = "rawialshamal@gmail.com";
const DEFAULT_SAAD_BRIDGE_URL = "https://saad-bridge.a1hmedrashad.workers.dev";
const DEFAULT_ANDROID_PACKAGE = "com.saad.reader";

const DEFAULT_THEME = {
  brand: "#1e3a5f",
  accent: "#c58b3a",
  ink: "#161b22",
  inkSec: "#525f70",
  bg: "#f5f2ed",
  bgAlt: "#eae4dc",
  orb1: "#5b86b8",
  orb2: "#c58b3a",
  orb3: "#8fa9c4",
  glassAlpha: 72,
  animatedBg: true
};

const DEFAULT_PARTNERS_POLICY = `1. طبيعة الشراكة مع منصة «ص»
توفّر منصة «ص» بنية قراءة رقمية آمنة ومتكاملة لدور النشر والمكتبات الرقمية والمبادرات الثقافية، لعرض إصداراتها داخل تطبيق أندرويد محمي ضد تصوير الشاشة وتسجيلها، مع مزامنة فورية للكتب والاشتراكات عبر مفتاح API خاص بكل شريك.

2. ما تقدّمه منصة «ص» للشريك
• صفحة مستقلة داخل التطبيق تحمل شعار الشريك ونبذته ورابط موقعه الرسمي وزر متابعة يرسل تنبيهات للقراء فور صدور كل كتاب جديد.
• ربط تلقائي بمفتاح API دون تدخل يدوي؛ أي كتاب أو اشتراك يُضاف أو يُعدّل أو يُحذف من موقع الشريك ينعكس لحظياً في «ص».
• حماية عرض الكتب داخل التطبيق وتقييد عدد الأجهزة المسموح بها لكل مشترك وفق الحد الذي يختاره الشريك.
• ظهور أعمال الشريك ضمن خوارزمية الاكتشاف والبحث الذكي وصفحات المؤلفين.

3. التزامات الشريك وحقوق الملكية
• يقرّ الشريك بامتلاكه حقوق النشر الرقمية لجميع الكتب والملفات المرفوعة عبر حسابه، ويتحمل المسؤولية القانونية الكاملة عن محتواها.
• يحتفظ الشريك بملكيته الكاملة لملفاته وقواعد بياناته واشتراكاته، وتتم عمليات الدفع والاشتراك عبر قنوات الشريك المعتمدة أو وفق الاتفاق المبرم.
• يلتزم الشريك بتوفير ملفات سليمة بصيغة PDF أو EPUB وبيانات دقيقة للعنوان والمؤلف والغلاف.

4. سياسة فك الارتباط العادل وحماية القراء
في حال رغبة أي طرف بإنهاء الاستضافة أو عدم تجديدها، يُفعّل وضع «فك الارتباط التدريجي العادل»: يتوقف ربط الاشتراكات الجديدة فوراً، وتبقى الكتب متاحة للقراءة للمشتركين الحاليين فقط حتى نهاية مدة اشتراكهم السارية، حفظاً لثقة القارئ وحقوقه.

5. التحديث والتواصل
تخضع هذه السياسة للتطوير المستمر بما يخدم الشركاء والقراء، ويمكن التواصل مع إدارة منصة «ص» في أي وقت عبر مركز الدعم أو قنوات الشراكة المعتمدة.`;

const TAB_META = {
  overview:      { title: "نظرة عامة والتنبيهات", sub: "متابعة حالة المنصة، تنبيهات الشركاء، وقفل المتصفح" },
  partners:      { title: "الشركاء ومكتبات «ص»", sub: "إدارة دور النشر والمكتبات الرقمية ومكتبات ص وحالة ربط API" },
  curricula:     { title: "المناهج الدراسية والفصول", sub: "إدارة المناهج الدراسية المعزولة وفصولها/أترامها المرنة" },
  books:         { title: "كتالوج الكتب", sub: "رفع كتب مكتبات ص والمناهج مباشرة إلى الخزنة السحابية وضبط المعاينة" },
  authors:       { title: "المؤلفون", sub: "سحب أسماء المؤلفين تلقائياً من الكتب وتحديث صورهم ونبذهم" },
  support:       { title: "الدعم وطلبات الكتّاب", sub: "تذاكر الدعم الفني وطلبات تحديث بيانات المؤلفين والشراكة" },
  subscriptions: { title: "الاشتراكات وأكواد الهدايا", sub: "منح اشتراكات Pro اليدوية وإصدار أكواد التجربة والمسابقات" },
  branding:      { title: "التطبيق، القفل، والجسر", sub: "الهوية، قفل المتصفح للأندرويد، الروابط الذكية، المعاينة، وجسر R2" },
  access:        { title: "حسابات الإدارة الاحتياطية", sub: "حماية الوصول للوحة التحكم عبر بريدات Google إضافية" },
  guide:         { title: "دليل الربط وسياسة الشركاء", sub: "محرر سياسة الشركاء ومرجعك الدائم لحزمة الربط بمفتاح API" }
};

const PARTNER_STATUS_LABELS = {
  active:            { text: "نشط", cls: "pill-ok" },
  disconnecting:     { text: "فك ارتباط عادل", cls: "pill-warn" },
  interrupted_tech:  { text: "توقف تقني مؤقت", cls: "pill-warn" },
  interrupted_legal: { text: "انقطاع تنظيمي", cls: "pill-danger" },
  suspended:         { text: "مخفي تماماً", cls: "pill-neutral" }
};

const TICKET_TYPE_LABELS = {
  support:         { text: "دعم فني", cls: "pill-info" },
  author_update:   { text: "تحديث بيانات كاتب", cls: "pill-accent" },
  partner_inquiry: { text: "طلب شراكة واستضافة", cls: "pill-ok" },
  bug:             { text: "بلاغ خلل", cls: "pill-warn" }
};

const TICKET_STATUS_LABELS = {
  open:     { text: "مفتوحة", cls: "pill-warn" },
  resolved: { text: "تمت المعالجة", cls: "pill-ok" },
  rejected: { text: "مرفوضة", cls: "pill-danger" }
};

const fbApp = initializeApp(FIREBASE_CONFIG);
const auth = getAuth(fbApp);
const db = getFirestore(fbApp);

/* ==========================================================================
   2. الحالة المركزية للوحة التحكم
   ========================================================================== */

const state = {
  user: null,
  isPrimaryFounder: false,
  backupAdmins: [],
  appSettings: {},
  partners: [],
  books: [],
  authors: [],
  tickets: [],
  subscriptions: [],
  coupons: [],
  activeTab: "overview",
  partnerFilter: "all",
  ticketFilter: "all",
  confirmCallback: null
};

/* ==========================================================================
   3. أدوات مساعدة عامة + ضغط الصور + النسخ
   ========================================================================== */

const $ = (id) => document.getElementById(id);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

function escapeHtml(val) {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function normalizeNameKey(name) {
  return String(name || "")
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/\s+/g, " ");
}

function getSaadBridgeUrl() {
  const raw = String(state.appSettings?.saadBridgeUrl || DEFAULT_SAAD_BRIDGE_URL).trim();
  return (raw || DEFAULT_SAAD_BRIDGE_URL).replace(/\/+$/, "");
}

function toMs(val) {
  if (!val) return 0;
  if (typeof val === "number") return val;
  if (val instanceof Date) return val.getTime();
  if (typeof val.toDate === "function") return val.toDate().getTime();
  if (typeof val.seconds === "number") return val.seconds * 1000;
  const parsed = Date.parse(val);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function formatDateAr(val) {
  const ms = toMs(val);
  if (!ms) return "غير محدد";
  try {
    return new Intl.DateTimeFormat("ar-SA", { year: "numeric", month: "short", day: "numeric" }).format(new Date(ms));
  } catch {
    return new Date(ms).toISOString().split("T")[0];
  }
}

function formatDateTimeAr(val) {
  const ms = toMs(val);
  if (!ms) return "لم تتم المزامنة بعد";
  try {
    return new Intl.DateTimeFormat("ar-SA", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toLocaleString("ar-SA");
  }
}

function formatBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1048576) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1048576).toFixed(2)} MB`;
}

function toDateInputVal(val) {
  const ms = toMs(val);
  if (!ms) return "";
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function daysUntil(val) {
  const ms = toMs(val);
  if (!ms) return null;
  return Math.ceil((ms - Date.now()) / 86400000);
}

function generateApiKey() {
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `saad_pk_${hex}`;
}

function generateCouponCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let part = "";
  for (let i = 0; i < 6; i++) {
    part += chars[Math.floor(Math.random() * chars.length)];
  }
  return `SAAD-${part}`;
}

function showToast(title, msg = "", type = "info", duration = 3600) {
  const container = $("toast-container");
  if (!container) return;
  const el = document.createElement("div");
  el.className = `toast toast-${type}`;
  el.innerHTML = `
    <div>
      <div class="toast-title">${escapeHtml(title)}</div>
      ${msg ? `<div class="toast-msg">${escapeHtml(msg)}</div>` : ""}
    </div>
    <button type="button" class="toast-close" aria-label="إغلاق">✕</button>
  `;
  const dismiss = () => {
    el.style.opacity = "0";
    el.style.transform = "translateY(-8px) scale(0.96)";
    el.style.transition = "all 0.18s ease";
    setTimeout(() => el.remove(), 190);
  };
  el.querySelector(".toast-close").addEventListener("click", dismiss);
  container.appendChild(el);
  if (duration > 0) setTimeout(dismiss, duration);
}

async function copyToClipboard(text, successTitle = "تم النسخ بنجاح") {
  try {
    await navigator.clipboard.writeText(text);
    showToast(successTitle, "", "success", 2200);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
    showToast(successTitle, "", "success", 2200);
  }
}

function compressImageFile(file, maxW = 240, maxH = 240, squareCrop = true, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");
        if (squareCrop) {
          const size = Math.min(img.width, img.height);
          const sx = (img.width - size) / 2;
          const sy = (img.height - size) / 2;
          canvas.width = maxW;
          canvas.height = maxH;
          ctx.drawImage(img, sx, sy, size, size, 0, 0, maxW, maxH);
        } else {
          const ratio = Math.min(maxW / img.width, maxH / img.height, 1);
          canvas.width = Math.round(img.width * ratio);
          canvas.height = Math.round(img.height * ratio);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        }
        URL.revokeObjectURL(url);
        let dataUrl = canvas.toDataURL("image/webp", quality);
        if (!dataUrl.startsWith("data:image/webp")) {
          dataUrl = canvas.toDataURL("image/png", quality);
        }
        resolve(dataUrl);
      } catch (err) {
        URL.revokeObjectURL(url);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("تعذّر قراءة ملف الصورة."));
    };
    img.src = url;
  });
}

/* ==========================================================================
   4. النوافذ المنبثقة والتأكيد والتنقل بين التبويبات
   ========================================================================== */

function openModal(id) {
  const backdrop = $("modal-backdrop");
  if (!backdrop) return;
  $$(".modal-dialog", backdrop).forEach((d) => d.classList.add("hidden"));
  const dialog = $(id);
  if (!dialog) return;
  backdrop.classList.remove("hidden");
  backdrop.setAttribute("aria-hidden", "false");
  dialog.classList.remove("hidden");
}

function closeAllModals() {
  const backdrop = $("modal-backdrop");
  if (!backdrop) return;
  $$(".modal-dialog", backdrop).forEach((d) => d.classList.add("hidden"));
  backdrop.classList.add("hidden");
  backdrop.setAttribute("aria-hidden", "true");
  state.confirmCallback = null;
}

function askConfirm(title, msg, onConfirm) {
  $("confirm-title").textContent = title;
  $("confirm-msg").textContent = msg;
  state.confirmCallback = onConfirm;
  openModal("modal-confirm");
}

function closeMobileSidebar() {
  $("admin-sidebar")?.classList.remove("open");
  $("sidebar-scrim")?.classList.add("hidden");
}

function switchTab(tabName) {
  state.activeTab = tabName;
  $$(".nav-item[data-tab]").forEach((b) => b.classList.toggle("active", b.dataset.tab === tabName));
  $$(".tab-panel").forEach((p) => p.classList.toggle("active", p.id === `tab-${tabName}`));
  const meta = TAB_META[tabName] || TAB_META.overview;
  $("topbar-title").textContent = meta.title;
  $("topbar-sub").textContent = meta.sub;
  closeMobileSidebar();
}

/* ==========================================================================
   5. التحقق من صلاحية الدخول الإداري والمصادقة
   ========================================================================== */

async function triggerAdminLogin() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  try {
    await signInWithPopup(auth, provider);
  } catch (err) {
    if (err.code === "auth/popup-blocked" || err.code === "auth/operation-not-supported-in-this-environment") {
      await signInWithRedirect(auth, provider);
    } else if (err.code !== "auth/popup-closed-by-user") {
      showToast("تعذّر تسجيل الدخول", err.message, "error");
    }
  }
}

async function verifyAdminAccess(user) {
  if (!user) {
    $("admin-shell")?.classList.add("hidden");
    $("admin-auth-gate")?.classList.remove("hidden");
    $("auth-denied-box")?.classList.add("hidden");
    return;
  }

  const email = normalizeEmail(user.email);
  const isFounder = email === PRIMARY_FOUNDER;
  let allowed = isFounder;
  let backupAdmins = [];

  try {
    const accSnap = await getDoc(doc(db, "settings", "access"));
    if (accSnap.exists()) {
      backupAdmins = Array.isArray(accSnap.data().backupAdmins)
        ? accSnap.data().backupAdmins.map(normalizeEmail).filter(Boolean)
        : [];
      if (backupAdmins.includes(email)) allowed = true;
    } else if (isFounder) {
      await setDoc(doc(db, "settings", "access"), {
        primaryFounder: PRIMARY_FOUNDER,
        backupAdmins: [],
        updatedAt: serverTimestamp()
      }, { merge: true });
    }
  } catch {
    if (!isFounder) allowed = false;
  }

  if (!allowed) {
    $("admin-shell")?.classList.add("hidden");
    $("admin-auth-gate")?.classList.remove("hidden");
    $("auth-denied-email").textContent = `الحساب (${email}) غير مضاف في قائمة المالك أو الحسابات الإدارية الاحتياطية.`;
    $("auth-denied-box")?.classList.remove("hidden");
    return;
  }

  state.user = user;
  state.isPrimaryFounder = isFounder;
  state.backupAdmins = backupAdmins;

  $("admin-auth-gate")?.classList.add("hidden");
  $("admin-shell")?.classList.remove("hidden");
  $("admin-user-name").textContent = user.displayName || "المشرف";
  $("admin-user-email").textContent = email;
  $("sidebar-role-badge").textContent = isFounder ? "المالك الأساسي" : "حساب إداري احتياطي";

  await loadAllAdminData();
}

/* ==========================================================================
   6. جلب كافة بيانات المنصة من قاعدة البيانات (saad-app01)
   ========================================================================== */

async function loadAllAdminData() {
  try {
    const [appSnap, accessSnap, partnersSnap, booksSnap, authorsSnap, ticketsSnap, subsSnap, couponsSnap] = await Promise.all([
      getDoc(doc(db, "settings", "app")).catch(() => null),
      getDoc(doc(db, "settings", "access")).catch(() => null),
      getDocs(collection(db, "partners")).catch(() => null),
      getDocs(collection(db, "books")).catch(() => null),
      getDocs(collection(db, "authors")).catch(() => null),
      getDocs(collection(db, "supportTickets")).catch(() => null),
      getDocs(collection(db, "subscriptions")).catch(() => null),
      getDocs(collection(db, "coupons")).catch(() => null)
    ]);

    state.appSettings = appSnap?.exists() ? appSnap.data() : {};
    state.backupAdmins = accessSnap?.exists() && Array.isArray(accessSnap.data().backupAdmins)
      ? accessSnap.data().backupAdmins.map(normalizeEmail).filter(Boolean)
      : [];

    const rawPartners = partnersSnap
      ? partnersSnap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((p) => p.trashed !== true)
      : [];

    await Promise.all(rawPartners.map(async (p) => {
      try {
        const privSnap = await getDoc(doc(db, "partners", p.id, "private", "config"));
        p.apiKey = privSnap.exists() ? (privSnap.data().apiKey || "") : "";
      } catch {
        p.apiKey = "";
      }
    }));

    state.partners = rawPartners.sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt));

    state.books = booksSnap
      ? booksSnap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter((b) => b.trashed !== true)
          .sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt))
      : [];

    state.authors = authorsSnap
      ? authorsSnap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), "ar"))
      : [];

    state.tickets = ticketsSnap
      ? ticketsSnap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt))
      : [];

    state.subscriptions = subsSnap
      ? subsSnap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => toMs(b.updatedAt) - toMs(a.updatedAt))
      : [];

    state.coupons = couponsSnap
      ? couponsSnap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt))
      : [];

    populateBrandingForm();
    populateGuideTemplates();
    renderAll();
  } catch (err) {
    showToast("تعذّر تحميل البيانات", err.message, "error", 4500);
  }
}

/* ==========================================================================
   7. نظرة عامة + تنبيهات استضافة الشركاء + حاسبة فك الارتباط العادل
   ========================================================================== */

function getPartnerById(id) {
  return state.partners.find((p) => p.id === id) || null;
}

function getFairDisconnectEndDate(partnerId) {
  const now = Date.now();
  let latestMs = 0;
  let activeCount = 0;

  state.subscriptions.forEach((s) => {
    if (s.active === false) return;
    if (s.partnerId !== partnerId) return;
    const expMs = toMs(s.expiresAt);
    if (s.lifetime || expMs > now) {
      activeCount += 1;
      if (expMs > latestMs) latestMs = expMs;
    }
  });

  return { activeCount, latestMs };
}

function renderOverview() {
  const generalPartners = state.partners.filter((p) => p.type !== "curriculum");
  const saadLibs = state.partners.filter((p) => p.isSaadOwned === true);
  const curricula = state.partners.filter((p) => p.type === "curriculum");
  const now = Date.now();
  const activeSubs = state.subscriptions.filter((s) => s.active !== false && (s.lifetime || toMs(s.expiresAt) > now));
  const activeCoupons = state.coupons.filter((c) => c.active !== false && (c.usedCount || 0) < (c.maxUses || 1));
  const openTickets = state.tickets.filter((t) => !t.status || t.status === "open");

  // عدّاد المؤلفين يشمل المؤلفين المسجلين + الأسماء الفريدة في الكتب
  const authorNamesSet = new Set(state.authors.map((a) => normalizeNameKey(a.name)).filter(Boolean));
  state.books.forEach((b) => {
    const k = normalizeNameKey(b.authorName);
    if (k) authorNamesSet.add(k);
  });

  $("stat-partners").textContent = generalPartners.length;
  $("stat-saad-libs").textContent = saadLibs.length;
  $("stat-books").textContent = state.books.length;
  if ($("stat-authors")) $("stat-authors").textContent = authorNamesSet.size;
  $("stat-curricula").textContent = curricula.length;
  $("stat-subs").textContent = activeSubs.length;
  $("stat-coupons").textContent = activeCoupons.length;
  if ($("stat-tickets")) $("stat-tickets").textContent = openTickets.length;

  const supBadge = $("nav-support-badge");
  if (supBadge) {
    supBadge.textContent = openTickets.length;
    supBadge.classList.toggle("hidden", openTickets.length === 0);
  }

  if ($("quick-toggle-app-only")) $("quick-toggle-app-only").checked = state.appSettings.appOnlyMode === true;
  if ($("quick-toggle-curricula")) $("quick-toggle-curricula").checked = state.appSettings.curriculaEnabled !== false;
  if ($("quick-toggle-unified")) $("quick-toggle-unified").checked = state.appSettings.unifiedEnabled !== false;
  if ($("quick-toggle-partners-portal")) $("quick-toggle-partners-portal").checked = state.appSettings.partnersPortalEnabled !== false;

  const alerts = [];
  state.partners.forEach((p) => {
    if (p.status === "disconnecting") {
      const fair = getFairDisconnectEndDate(p.id);
      alerts.push({
        kind: "warn",
        icon: "hourglass_bottom",
        title: `فك ارتباط تدريجي عادل — ${p.name}`,
        msg: fair.activeCount > 0
          ? `توقّفت التفعيلات الجديدة. يتبقى ${fair.activeCount} مشترك نشط، وآخر اشتراك ينتهي في ${formatDateAr(fair.latestMs)}.`
          : "لا يوجد مشتركون نشطون حالياً — يمكنك إخفاء الشريك نهائياً بأمان.",
        partnerId: p.id
      });
    }

    if (p.hostingExpiresAt && p.status !== "suspended") {
      const rem = daysUntil(p.hostingExpiresAt);
      if (rem !== null && rem <= 30) {
        alerts.push({
          kind: rem <= 0 ? "danger" : "warn",
          icon: rem <= 0 ? "event_busy" : "notifications_active",
          title: rem <= 0
            ? `انتهى اشتراك استضافة الشريك — ${p.name}`
            : `تبقّى ${rem} يوماً على تجديد استضافة — ${p.name}`,
          msg: `تاريخ التجديد المسجّل: ${formatDateAr(p.hostingExpiresAt)}. تواصل مع الشريك للتجديد أو فعّل فك الارتباط العادل.`,
          partnerId: p.id
        });
      }
    }
  });

  const badge = $("nav-alerts-badge");
  if (badge) {
    badge.textContent = alerts.length;
    badge.classList.toggle("hidden", alerts.length === 0);
  }

  const listEl = $("partner-alerts-list");
  if (!listEl) return;
  if (!alerts.length) {
    listEl.innerHTML = `
      <div class="alert-box alert-ok">
        <span class="ms-icon">verified</span>
        <div>
          <strong>جميع الشركاء في وضع مستقر</strong>
          <p>لا توجد اشتراكات استضافة تنتهي خلال 30 يوماً ولا حالات فك ارتباط معلّقة.</p>
        </div>
      </div>`;
    return;
  }

  listEl.innerHTML = alerts.map((a) => `
    <div class="alert-box alert-${a.kind}">
      <span class="ms-icon">${a.icon}</span>
      <div>
        <strong class="safe-text">${escapeHtml(a.title)}</strong>
        <p class="safe-text">${escapeHtml(a.msg)}</p>
      </div>
      <button type="button" class="btn btn-ghost btn-xs" data-edit-partner="${escapeHtml(a.partnerId)}">إدارة الشريك</button>
    </div>`).join("");
}

/* ==========================================================================
   8. حزمة الربط التلقائي للشركاء (API Key) وعرض بطاقات الشركاء والمناهج
   ========================================================================== */

function buildPartnerPushSnippet(partnerId = "PARTNER_ID", apiKey = "YOUR_SAAD_API_KEY") {
  return [
    `// ===== كود الربط التلقائي مع منصة «ص» (Firebase Firestore REST Commit) =====`,
    `const SAAD_PROJECT = "${FIREBASE_CONFIG.projectId}";`,
    `const SAAD_API_KEY = "${FIREBASE_CONFIG.apiKey}";`,
    `const PARTNER_ID   = "${partnerId}";`,
    `const PARTNER_KEY  = "${apiKey}";`,
    ``,
    `const COMMIT_URL = \`https://firestore.googleapis.com/v1/projects/\${SAAD_PROJECT}/databases/(default)/documents:commit?key=\${SAAD_API_KEY}\`;`,
    `const DOC_BASE   = \`projects/\${SAAD_PROJECT}/databases/(default)/documents\`;`,
    ``,
    `async function pushBookToSaad(book) {`,
    `  const bookDocId = \`\${PARTNER_ID}_\${book.id}\`;`,
    `  const body = {`,
    `    writes: [`,
    `      {`,
    `        update: {`,
    `          name: \`\${DOC_BASE}/partnerAuth/\${PARTNER_ID}\`,`,
    `          fields: { key: { stringValue: PARTNER_KEY } }`,
    `        },`,
    `        updateTransforms: [{ fieldPath: "ts", setToServerValue: "REQUEST_TIME" }]`,
    `      },`,
    `      {`,
    `        update: {`,
    `          name: \`\${DOC_BASE}/partners/\${PARTNER_ID}\`,`,
    `          fields: {`,
    `            connectionStatus: { stringValue: "connected" },`,
    `            ...(book.bridgeUrl ? { bridgeUrl: { stringValue: book.bridgeUrl } } : {}),`,
    `            ...(book.verifyUrl ? { verifyUrl: { stringValue: book.verifyUrl } } : {})`,
    `          }`,
    `        },`,
    `        updateMask: {`,
    `          fieldPaths: ["connectionStatus", "lastSyncedAt", "updatedAt", ...(book.bridgeUrl ? ["bridgeUrl"] : []), ...(book.verifyUrl ? ["verifyUrl"] : [])]`,
    `        },`,
    `        updateTransforms: [`,
    `          { fieldPath: "lastSyncedAt", setToServerValue: "REQUEST_TIME" },`,
    `          { fieldPath: "updatedAt", setToServerValue: "REQUEST_TIME" }`,
    `        ]`,
    `      },`,
    `      {`,
    `        update: {`,
    `          name: \`\${DOC_BASE}/books/\${bookDocId}\`,`,
    `          fields: {`,
    `            partnerId:    { stringValue: PARTNER_ID },`,
    `            sourceBookId: { stringValue: String(book.id) },`,
    `            title:        { stringValue: String(book.title || "") },`,
    `            authorName:   { stringValue: String(book.authorName || "") },`,
    `            category:     { stringValue: String(book.category || "") },`,
    `            format:       { stringValue: book.format === "epub" ? "epub" : "pdf" },`,
    `            coverUrl:     { stringValue: String(book.coverUrl || "") },`,
    `            summary:      { stringValue: String(book.summary || "") },`,
    `            fileUrl:      { stringValue: String(book.fileUrl || "") },`,
    `            externalId:   { stringValue: String(book.externalId || book.id) },`,
    `            freeRead:     { booleanValue: Boolean(book.freeRead) },`,
    `            kidsFriendly: { booleanValue: Boolean(book.kidsFriendly) },`,
    `            published:    { booleanValue: book.published !== false },`,
    `            trashed:      { booleanValue: false }`,
    `          }`,
    `        },`,
    `        updateTransforms: [{ fieldPath: "updatedAt", setToServerValue: "REQUEST_TIME" }]`,
    `      }`,
    `    ]`,
    `  };`,
    `  const res = await fetch(COMMIT_URL, {`,
    `    method: "POST",`,
    `    headers: { "Content-Type": "application/json" },`,
    `    body: JSON.stringify(body)`,
    `  });`,
    `  if (!res.ok) throw new Error(await res.text());`,
    `  return res.json();`,
    `}`,
    ``,
    `async function deleteBookFromSaad(localBookId) {`,
    `  const body = {`,
    `    writes: [`,
    `      {`,
    `        update: {`,
    `          name: \`\${DOC_BASE}/partnerAuth/\${PARTNER_ID}\`,`,
    `          fields: { key: { stringValue: PARTNER_KEY } }`,
    `        },`,
    `        updateTransforms: [{ fieldPath: "ts", setToServerValue: "REQUEST_TIME" }]`,
    `      },`,
    `      { delete: \`\${DOC_BASE}/books/\${PARTNER_ID}_\${localBookId}\` }`,
    `    ]`,
    `  };`,
    `  const res = await fetch(COMMIT_URL, {`,
    `    method: "POST",`,
    `    headers: { "Content-Type": "application/json" },`,
    `    body: JSON.stringify(body)`,
    `  });`,
    `  if (!res.ok) throw new Error(await res.text());`,
    `  return res.json();`,
    `}`
  ].join("\n");
}

function buildPartnerOnboardingMessage(partner) {
  const appName = state.appSettings.appName || "ص";
  const maxDev = partner.maxDevices || state.appSettings.defaultMaxDevices || 5;
  const policyLink = `${getSaadBridgeUrl()}/go/partners-policy`;
  return [
    `مرحباً بكم شركاءنا في «${partner.name}» ✨`,
    `تم تفعيل حسابكم للربط التلقائي مع تطبيق القراءة الرقمية «${appName}».`,
    `الربط أوتوماتيكي بالكامل بمفتاح API الخاص بكم؛ بمجرد نشر أي رواية في موقعكم تظهر فوراً في تطبيق «${appName}» دون أي تدخل يدوي.`,
    ``,
    `📌 بيانات الربط السرية الخاصة بكم:`,
    `• معرّف الشريك (Partner ID): ${partner.id}`,
    `• مفتاح الربط السري (API Key): ${partner.apiKey || "(أعد توليده من لوحة ص)"}`,
    `• الحد المعتمد للأجهزة لكل مشترك: ${maxDev} أجهزة`,
    `• سياسة الشركاء الرسمية: ${policyLink}`,
    ``,
    `📋 كود الربط الجاهز لمبرمج موقعكم (أو الذكاء الاصطناعي لديكم):`,
    buildPartnerPushSnippet(partner.id, partner.apiKey || "YOUR_SAAD_API_KEY")
  ].join("\n");
}

function buildPartnerCardHtml(p) {
  const st = PARTNER_STATUS_LABELS[p.status] || PARTNER_STATUS_LABELS.active;
  const booksCount = state.books.filter((b) => b.partnerId === p.id).length;
  const rem = daysUntil(p.hostingExpiresAt);
  const expText = p.hostingExpiresAt
    ? `${formatDateAr(p.hostingExpiresAt)}${rem !== null && rem <= 30 ? ` (${rem <= 0 ? "منتهٍ" : `باقي ${rem} يوم`})` : ""}`
    : "غير محدد";

  const isInternal = Boolean(p.isSaadOwned || p.type === "curriculum");
  const isConnected = p.connectionStatus === "connected";
  const fairInfo = p.status === "disconnecting" ? getFairDisconnectEndDate(p.id) : null;
  const terms = Array.isArray(p.terms) ? p.terms.filter(Boolean) : [];

  return `
    <article class="partner-card glass-panel">
      <div class="partner-card-head">
        <div class="partner-logo-circle">
          ${p.logoUrl ? `<img src="${escapeHtml(p.logoUrl)}" alt="${escapeHtml(p.name)}">` : `<span>${escapeHtml((p.name || "ص").slice(0, 1))}</span>`}
        </div>
        <div class="partner-head-meta">
          <h4 class="safe-text">${escapeHtml(p.name)}</h4>
          <div class="inline-actions" style="gap:5px;">
            <span class="pill-tag ${st.cls}">${st.text}</span>
            ${isInternal
              ? `<span class="pill-tag pill-accent">${p.type === "curriculum" ? escapeHtml(p.country || "منهج دراسي") : "كتب ص · جسر R2"}</span>`
              : `<span class="pill-tag ${isConnected ? "pill-ok" : "pill-warn"}">${isConnected ? "تم الربط ✓" : "بانتظار الربط"}</span>`
            }
          </div>
        </div>
      </div>

      ${p.bio ? `<p class="field-hint safe-text">${escapeHtml(p.bio)}</p>` : ""}
      ${p.type === "curriculum" && terms.length ? `
        <div class="inline-actions" style="gap:5px;">
          ${terms.map((t) => `<span class="pill-tag pill-info">${escapeHtml(t)}</span>`).join("")}
        </div>` : ""}

      <div class="partner-meta-grid">
        <div><span>عدد الكتب</span><strong>${booksCount} كتاب</strong></div>
        <div><span>حد الأجهزة</span><strong>${Number(p.maxDevices) || 5} أجهزة</strong></div>
        <div><span>${isInternal ? "المتابعون" : "آخر مزامنة"}</span><strong>${isInternal ? (Number(p.followersCount) || 0) : escapeHtml(formatDateTimeAr(p.lastSyncedAt))}</strong></div>
        <div><span>تجديد الاستضافة</span><strong>${escapeHtml(expText)}</strong></div>
      </div>

      ${fairInfo ? `
        <div class="alert-box alert-warn" style="padding:8px 10px;">
          <span class="ms-icon" style="font-size:18px;">hourglass_bottom</span>
          <div>
            <strong>فك ارتباط عادل نشط</strong>
            <p>${fairInfo.activeCount > 0 ? `مشتركون متبقون: ${fairInfo.activeCount} — ينتهي آخرهم في ${formatDateAr(fairInfo.latestMs)}` : "انتهت جميع اشتراكات الشريك؛ يمكن الإخفاء النهائي الآن."}</p>
          </div>
        </div>` : ""}

      ${!isInternal ? `
        <div class="partner-key-box">
          <code dir="ltr" title="${escapeHtml(p.apiKey || "")}">${escapeHtml(p.apiKey || "بدون مفتاح")}</code>
          <button type="button" class="btn btn-ghost btn-xs" data-copy-partner-key="${escapeHtml(p.id)}">نسخ المفتاح</button>
        </div>` : ""}

      <div class="partner-card-actions">
        ${!isInternal
          ? `<button type="button" class="btn btn-soft btn-xs" data-copy-partner-guide="${escapeHtml(p.id)}">
               <span class="ms-icon">share</span><span>نسخ حزمة الربط</span>
             </button>`
          : `<button type="button" class="btn btn-soft btn-xs" data-quick-add-book-for="${escapeHtml(p.id)}">
               <span class="ms-icon">cloud_upload</span><span>رفع كتاب هنا</span>
             </button>`
        }
        <button type="button" class="btn btn-ghost btn-xs" data-edit-partner="${escapeHtml(p.id)}">
          <span class="ms-icon">edit</span><span>تعديل</span>
        </button>
        <button type="button" class="btn btn-danger btn-xs" data-del-partner="${escapeHtml(p.id)}">حذف</button>
      </div>
    </article>`;
}

function renderPartners() {
  const listEl = $("partners-list");
  if (!listEl) return;

  $$("[data-pfilter]").forEach((b) => b.classList.toggle("active", b.dataset.pfilter === state.partnerFilter));

  let list = state.partners.filter((p) => p.type !== "curriculum");
  if (state.partnerFilter === "saad") list = list.filter((p) => p.isSaadOwned === true);
  else if (state.partnerFilter === "external") list = list.filter((p) => !p.isSaadOwned);
  else if (state.partnerFilter === "connected") list = list.filter((p) => !p.isSaadOwned && p.connectionStatus === "connected");
  else if (state.partnerFilter === "pending") list = list.filter((p) => !p.isSaadOwned && p.connectionStatus !== "connected");
  else if (state.partnerFilter === "disconnecting") list = list.filter((p) => p.status === "disconnecting");

  listEl.innerHTML = list.length
    ? list.map(buildPartnerCardHtml).join("")
    : `<div class="empty-state">لا توجد مكتبات أو شركاء في هذا التصنيف حالياً. اضغط «إضافة مكتبة تابعة لـ ص» أو «إضافة شريك جديد» للبدء.</div>`;
}

function renderCurricula() {
  const listEl = $("curricula-admin-list");
  if (!listEl) return;
  const list = state.partners.filter((p) => p.type === "curriculum");
  listEl.innerHTML = list.length
    ? list.map(buildPartnerCardHtml).join("")
    : `<div class="empty-state">لم تُضف مناهج دراسية بعد. اضغط «إضافة منهج دراسي» لإنشاء أول منهج معزول بفصوله.</div>`;
}

/* ==========================================================================
   9. إدارة المؤلفين (سحب تلقائي من الكتب + أيقونة افتراضية أو صورة مخصصة)
   ========================================================================== */

function getMergedAuthorsList() {
  const map = new Map();

  state.authors.forEach((a) => {
    const k = normalizeNameKey(a.name);
    if (!k) return;
    map.set(k, { ...a, booksCount: 0, saved: true });
  });

  state.books.forEach((b) => {
    const rawName = String(b.authorName || "").trim();
    const k = normalizeNameKey(rawName);
    if (!k) return;
    if (map.has(k)) {
      map.get(k).booksCount += 1;
    } else {
      map.set(k, {
        id: "",
        name: rawName,
        photoUrl: "",
        bio: "",
        socialUrl: "",
        verified: false,
        booksCount: 1,
        saved: false
      });
    }
  });

  return Array.from(map.values()).sort((a, b) => (b.booksCount - a.booksCount) || String(a.name).localeCompare(String(b.name), "ar"));
}

function renderAuthorsAdmin() {
  const listEl = $("authors-admin-list");
  if (!listEl) return;

  const q = normalizeNameKey($("authors-search-input")?.value || "");
  const list = getMergedAuthorsList().filter((a) => !q || normalizeNameKey(`${a.name} ${a.bio || ""}`).includes(q));

  if (!list.length) {
    listEl.innerHTML = `<div class="empty-state">لا يوجد مؤلفون مطابقون حالياً. اضغط «استيراد الأسماء من الكتب» أو «إضافة مؤلف».</div>`;
    return;
  }

  listEl.innerHTML = list.map((a) => `
    <article class="partner-card glass-panel">
      <div class="partner-card-head">
        <div class="author-default-avatar">
          ${a.photoUrl ? `<img src="${escapeHtml(a.photoUrl)}" alt="${escapeHtml(a.name)}">` : `<span class="ms-icon">history_edu</span>`}
        </div>
        <div class="partner-head-meta">
          <h4 class="safe-text">${escapeHtml(a.name)}</h4>
          <div class="inline-actions" style="gap:5px;">
            <span class="pill-tag pill-info">${a.booksCount} أعمال</span>
            ${a.verified ? `<span class="pill-tag pill-ok">موثّق ✓</span>` : ""}
            <span class="pill-tag ${a.photoUrl ? "pill-accent" : "pill-neutral"}">${a.photoUrl ? "صورة مخصصة" : "أيقونة افتراضية"}</span>
          </div>
        </div>
      </div>

      <p class="field-hint safe-text">${escapeHtml(a.bio || "بدون نبذة بعد — يمكنك إضافتها من زر التعديل.")}</p>

      <div class="partner-card-actions">
        <button type="button" class="btn btn-soft btn-xs" data-edit-author-name="${escapeHtml(a.name)}" data-edit-author-id="${escapeHtml(a.id || "")}">
          <span class="ms-icon">edit</span><span>تعديل الصورة والنبذة</span>
        </button>
        <button type="button" class="btn btn-ghost btn-xs" data-copy-author-link="${escapeHtml(a.name)}">
          <span class="ms-icon">share</span><span>نسخ الرابط</span>
        </button>
        ${a.saved ? `<button type="button" class="btn btn-danger btn-xs" data-del-author="${escapeHtml(a.id)}">حذف</button>` : ""}
      </div>
    </article>`).join("");
}

/* ==========================================================================
   10. مركز الدعم وطلبات تحديث بيانات الكتّاب والشراكة
   ========================================================================== */

function renderSupportTickets() {
  const listEl = $("support-tickets-list");
  if (!listEl) return;

  $$("[data-tkfilter]").forEach((b) => b.classList.toggle("active", b.dataset.tkfilter === state.ticketFilter));

  const filtered = state.tickets.filter((t) => {
    const st = t.status || "open";
    if (state.ticketFilter === "open") return st === "open";
    if (state.ticketFilter === "resolved") return st === "resolved";
    if (state.ticketFilter === "author_update") return t.type === "author_update";
    if (state.ticketFilter === "partner_inquiry") return t.type === "partner_inquiry";
    return true;
  });

  if (!filtered.length) {
    listEl.innerHTML = `<div class="empty-state">لا توجد تذاكر أو طلبات في هذا التصنيف حالياً.</div>`;
    return;
  }

  listEl.innerHTML = filtered.map((t) => {
    const tMeta = TICKET_TYPE_LABELS[t.type] || TICKET_TYPE_LABELS.support;
    const sMeta = TICKET_STATUS_LABELS[t.status || "open"] || TICKET_STATUS_LABELS.open;
    return `
      <article class="ticket-row glass-panel">
        <div class="ticket-row-main">
          <div class="ticket-row-head">
            <strong class="safe-text">${escapeHtml(t.subject || (t.authorName ? `تحديث بيانات: ${t.authorName}` : "تذكرة دعم"))}</strong>
            <span class="pill-tag ${tMeta.cls}">${tMeta.text}</span>
            <span class="pill-tag ${sMeta.cls}">${sMeta.text}</span>
          </div>
          <span class="field-hint safe-text">${escapeHtml(t.userName || "مستخدم")} (${escapeHtml(t.userEmail || "—")}) · ${escapeHtml(formatDateTimeAr(t.createdAt))}</span>
          ${t.message ? `<p class="field-hint safe-text" style="color:var(--ink-primary);">${escapeHtml(String(t.message).slice(0, 140))}</p>` : ""}
        </div>
        ${t.photoUrl ? `<img src="${escapeHtml(t.photoUrl)}" class="ticket-preview-img" alt="">` : ""}
        <div class="inline-actions">
          <button type="button" class="btn btn-primary btn-xs" data-open-ticket="${escapeHtml(t.id)}">مراجعة والرد</button>
        </div>
      </article>`;
  }).join("");
}

/* ==================== نهاية الجزء 1 من 2 (الصق الجزء 2 أسفل هذا السطر مباشرة) ==================== */
/* ==========================================================================
   لوحة تحكم منصة «ص» (saad-admin) — المحرك البرمجي v3.0 (الجزء 2 من 2)
   ========================================================================== */

/* ==========================================================================
   11. إدارة الشركاء والمكتبات والمناهج بالفصول المرنة
   ========================================================================== */

function togglePartnerModalFields() {
  const type = $("p-type")?.value || "publisher";
  const isCurr = type === "curriculum";
  const isInternal = isCurr || Boolean($("p-is-saad")?.checked);

  $("p-curriculum-fields")?.classList.toggle("hidden", !isCurr);
  $("p-api-section")?.classList.toggle("hidden", isInternal);
}

function openPartnerModal(partnerId = null, defaults = {}) {
  const p = partnerId ? getPartnerById(partnerId) : null;
  $("modal-partner-title").textContent = p
    ? `تعديل: ${p.name}`
    : (defaults.type === "curriculum"
        ? "إضافة منهج دراسي جديد"
        : (defaults.isSaadOwned ? "إضافة مكتبة تابعة لـ «ص»" : "إضافة شريك جديد"));

  $("p-id").value = p?.id || "";
  $("p-name").value = p?.name || "";
  $("p-type").value = p?.type || defaults.type || "publisher";
  $("p-is-saad").checked = p ? Boolean(p.isSaadOwned) : Boolean(defaults.isSaadOwned);
  $("p-country").value = p?.country || "";
  $("p-stage").value = p?.stage || "";
  if ($("p-terms")) {
    const termsArr = Array.isArray(p?.terms) ? p.terms : [];
    $("p-terms").value = termsArr.length ? termsArr.join("، ") : (defaults.type === "curriculum" ? "الفصل الدراسي الأول، الفصل الدراسي الثاني" : "");
  }
  $("p-bio").value = p?.bio || "";
  $("p-logo").value = p?.logoUrl || "";
  $("p-website").value = p?.websiteUrl || "";
  $("p-max-devices").value = Number(p?.maxDevices) || Number(state.appSettings.defaultMaxDevices) || 5;
  $("p-hosting-exp").value = toDateInputVal(p?.hostingExpiresAt);
  $("p-status").value = p?.status || "active";
  $("p-status-msg").value = p?.statusMessage || "";
  $("p-api-key").value = p?.apiKey || generateApiKey();

  togglePartnerModalFields();
  openModal("modal-partner");
}

async function savePartnerForm(e) {
  e.preventDefault();
  const id = $("p-id").value.trim();
  const name = $("p-name").value.trim();
  if (!name) return;

  const type = $("p-type").value;
  const isSaadOwned = $("p-is-saad").checked || type === "curriculum";
  const isInternal = isSaadOwned || type === "curriculum";
  const expStr = $("p-hosting-exp").value.trim();
  const hostingExpiresAt = expStr ? Timestamp.fromDate(new Date(`${expStr}T23:59:59`)) : null;
  const apiKey = $("p-api-key").value.trim() || generateApiKey();

  const rawTerms = ($("p-terms")?.value || "").split(/[،,]/).map((s) => s.trim()).filter(Boolean);

  const publicData = {
    name,
    type,
    isSaadOwned,
    country: type === "curriculum" ? $("p-country").value.trim() : "",
    stage: type === "curriculum" ? $("p-stage").value.trim() : "",
    terms: type === "curriculum" ? rawTerms : [],
    bio: $("p-bio").value.trim(),
    logoUrl: $("p-logo").value.trim(),
    websiteUrl: $("p-website").value.trim(),
    maxDevices: Math.max(1, Number($("p-max-devices").value) || 5),
    hostingExpiresAt,
    status: $("p-status").value || "active",
    statusMessage: $("p-status-msg").value.trim(),
    trashed: false,
    updatedAt: serverTimestamp()
  };

  if (isInternal) {
    publicData.bridgeUrl = getSaadBridgeUrl();
    publicData.connectionStatus = "connected";
  } else if (!id) {
    publicData.connectionStatus = "pending";
    publicData.bridgeUrl = "";
    publicData.verifyUrl = "";
  }

  try {
    let targetId = id;
    if (id) {
      await setDoc(doc(db, "partners", id), publicData, { merge: true });
    } else {
      const ref = await addDoc(collection(db, "partners"), {
        ...publicData,
        followersCount: 0,
        createdAt: serverTimestamp()
      });
      targetId = ref.id;
    }

    if (!isInternal) {
      await setDoc(doc(db, "partners", targetId, "private", "config"), {
        apiKey,
        updatedAt: serverTimestamp()
      }, { merge: true });
    }

    closeAllModals();
    await loadAllAdminData();
    showToast(
      "تم حفظ البيانات",
      isInternal
        ? `تم ربط «${name}» تلقائياً بجسر ص السحابي.`
        : `تم ${id ? "تحديث" : "إضافة"} «${name}» وإصدار مفتاح API الخاص به.`,
      "success"
    );
  } catch (err) {
    showToast("تعذّر الحفظ", err.message, "error");
  }
}

/* ==========================================================================
   12. إدارة كتالوج الكتب + الرفع المباشر لـ R2 + الفصول الدراسية والمعاينة
   ========================================================================== */

async function testBridgeConnection() {
  const inputUrl = ($("set-saad-bridge-url")?.value || "").trim().replace(/\/+$/, "") || DEFAULT_SAAD_BRIDGE_URL;
  const statusEl = $("bridge-health-status");
  const btn = $("btn-test-bridge");

  if (btn) btn.disabled = true;
  if (statusEl) statusEl.textContent = "جاري فحص الاتصال بالجسر السحابي...";

  try {
    const res = await fetch(`${inputUrl}/health`, { method: "GET" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      throw new Error(data.error || `استجابة غير متوقعة (رمز ${res.status})`);
    }

    if (data.r2Bound) {
      const extras = [
        data.version ? `v${data.version}` : "",
        data.podcastGateway ? "بودكاست ✓" : "",
        data.smartLinks ? "روابط ذكية ✓" : ""
      ].filter(Boolean).join(" · ");
      if (statusEl) statusEl.textContent = `متصل بنجاح ✓ — خزنة R2 مربوطة (${extras || "جاهز"}).`;
      showToast("الجسر السحابي جاهز", extras || "حاوية R2 مربوطة وتستقبل الرفع المباشر.", "success");
    } else {
      if (statusEl) statusEl.textContent = "الجسر يستجيب لكن المتغير SAAD_BUCKET غير مربوط بحاوية R2 بعد في إعدادات Cloudflare.";
      showToast("تنبيه في الربط", "اربط المتغير SAAD_BUCKET بحاوية التخزين في إعدادات Cloudflare.", "warning", 4800);
    }
  } catch (err) {
    if (statusEl) statusEl.textContent = `تعذّر الوصول إلى الجسر: ${err.message}`;
    showToast("فشل فحص الجسر", err.message, "error", 4500);
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function uploadBookFileToBridge(file) {
  if (!file || !state.user) return;

  const lower = String(file.name || "").toLowerCase();
  const isEpub = lower.endsWith(".epub") || file.type.includes("epub");
  const isPdf = lower.endsWith(".pdf") || file.type.includes("pdf");
  if (!isEpub && !isPdf) {
    return showToast("صيغة غير مدعومة", "يُسمح فقط برفع ملفات PDF أو EPUB.", "warning");
  }

  const partnerId = $("b-partner")?.value || "saad";
  const bridgeUrl = getSaadBridgeUrl();
  const btn = $("btn-upload-book-file");
  const statusEl = $("b-upload-status");

  if (btn) btn.disabled = true;
  if (statusEl) statusEl.textContent = `جاري رفع «${file.name}» (${formatBytes(file.size)}) إلى خزنة ص المحمية...`;

  try {
    const token = await state.user.getIdToken();
    const form = new FormData();
    form.append("file", file);
    form.append("partnerId", partnerId);

    const res = await fetch(`${bridgeUrl}/upload?partnerId=${encodeURIComponent(partnerId)}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: form
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok || !data.key) {
      throw new Error(data.error || `فشل الرفع (رمز ${res.status})`);
    }

    $("b-external-id").value = data.key;
    $("b-file-url").value = "";
    $("b-format").value = data.format || (isEpub ? "epub" : "pdf");

    if (!$("b-title").value.trim()) {
      $("b-title").value = file.name.replace(/\.(pdf|epub)$/i, "").replace(/[_-]+/g, " ").trim();
    }

    if (statusEl) {
      statusEl.textContent = `تم الرفع بنجاح ✓ (${formatBytes(data.size || file.size)}) — محفوظ في الخزنة باسم: ${data.key}`;
    }
    showToast("تم رفع الكتاب بنجاح", "أصبح الملف محفوظاً في خزنة ص دون أي رابط عام مكشوف.", "success");
  } catch (err) {
    if (statusEl) statusEl.textContent = `تعذّر الرفع: ${err.message}`;
    showToast("فشل رفع الملف", err.message, "error", 4800);
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function deleteBookFileFromBridge(r2Key) {
  if (!r2Key || !state.user) return;
  try {
    const token = await state.user.getIdToken();
    await fetch(`${getSaadBridgeUrl()}/delete?key=${encodeURIComponent(r2Key)}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` }
    });
  } catch {
    // لا نمنع حذف السجل إن تعذّر حذف الملف السحابي مؤقتاً
  }
}

function populatePartnerSelects() {
  const all = state.partners;
  const general = state.partners.filter((p) => p.type !== "curriculum");

  const filterSel = $("books-partner-filter");
  if (filterSel) {
    const prev = filterSel.value || "all";
    filterSel.innerHTML = `<option value="all">جميع الشركاء والمناهج (${all.length})</option>` +
      all.map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)}${p.type === "curriculum" ? " (منهج)" : ""}</option>`).join("");
    filterSel.value = all.some((p) => p.id === prev) ? prev : "all";
  }

  const bookPartnerSel = $("b-partner");
  if (bookPartnerSel) {
    bookPartnerSel.innerHTML = all.length
      ? all.map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)}${p.type === "curriculum" ? " [منهج دراسي]" : (p.isSaadOwned ? " [كتب ص]" : "")}</option>`).join("")
      : `<option value="">أضف شريكاً أو مكتبة أولاً</option>`;
  }

  const optsGeneral = general.length
    ? general.map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)}</option>`).join("")
    : `<option value="">لا يوجد شركاء مضافون</option>`;

  if ($("sub-partner-id")) $("sub-partner-id").innerHTML = optsGeneral;
  if ($("cp-partner-id")) $("cp-partner-id").innerHTML = optsGeneral;
}

function syncBookModalTermOptions() {
  const partnerId = $("b-partner")?.value || "";
  const partner = getPartnerById(partnerId);
  const isCurr = partner?.type === "curriculum";
  $("b-term-wrap")?.classList.toggle("hidden", !isCurr);

  const dl = $("b-term-options");
  if (dl && isCurr) {
    const terms = Array.isArray(partner.terms) && partner.terms.length
      ? partner.terms
      : ["الفصل الدراسي الأول", "الفصل الدراسي الثاني", "الملازم والمراجعات"];
    dl.innerHTML = terms.map((t) => `<option value="${escapeHtml(t)}"></option>`).join("");
  }
}

function renderBooksAdmin() {
  const listEl = $("books-admin-list");
  if (!listEl) return;

  const q = String($("books-search-input")?.value || "").trim().toLowerCase();
  const partnerFilter = $("books-partner-filter")?.value || "all";

  const filtered = state.books.filter((b) => {
    if (partnerFilter !== "all" && b.partnerId !== partnerFilter) return false;
    if (q) {
      const hay = `${b.title || ""} ${b.authorName || ""} ${b.category || ""} ${b.term || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (!filtered.length) {
    listEl.innerHTML = `<div class="empty-state">لا توجد كتب مطابقة. اضغط «إضافة كتاب» لإدراج إصدار جديد، أو ستظهر كتب الشركاء هنا تلقائياً فور نشرها من مواقعهم.</div>`;
    return;
  }

  listEl.innerHTML = filtered.map((b) => {
    const partner = getPartnerById(b.partnerId);
    const isCurr = Boolean(b.isCurriculum || partner?.type === "curriculum");
    const isProtectedVault = Boolean(b.externalId && !b.fileUrl);
    return `
      <article class="book-admin-card glass-panel">
        <div class="book-admin-cover">
          ${b.coverUrl ? `<img src="${escapeHtml(b.coverUrl)}" alt="${escapeHtml(b.title)}" loading="lazy">` : `<span>${escapeHtml((b.title || "ص").slice(0, 1))}</span>`}
        </div>
        <div class="book-admin-body">
          <h4 class="safe-text">${escapeHtml(b.title)}</h4>
          <span class="field-hint safe-text">${escapeHtml(b.authorName || "—")} · ${escapeHtml(partner?.name || "غير مرتبط")}</span>
          <div class="inline-actions" style="gap:5px;">
            <span class="pill-tag pill-neutral">${escapeHtml(String(b.format || "pdf").toUpperCase())}</span>
            ${isProtectedVault ? `<span class="pill-tag pill-accent">خزنة محمية</span>` : ""}
            ${isCurr ? `<span class="pill-tag pill-info">${escapeHtml(b.term || "منهج دراسي")}</span>` : ""}
            ${b.freeRead ? `<span class="pill-tag pill-ok">مجاني</span>` : `<span class="pill-tag pill-accent">Pro</span>`}
            ${!b.freeRead && !isCurr && Number(b.previewPercent) > 0 ? `<span class="pill-tag pill-neutral">معاينة ${b.previewPercent}%</span>` : ""}
            ${b.kidsFriendly ? `<span class="pill-tag pill-accent">أطفال</span>` : ""}
            ${b.published === false ? `<span class="pill-tag pill-warn">مسودة</span>` : ""}
            ${b.avgRating ? `<span class="pill-tag pill-neutral">★ ${Number(b.avgRating).toFixed(1)}</span>` : ""}
          </div>
          <div class="book-admin-actions">
            <button type="button" class="btn btn-soft btn-xs" data-edit-book="${escapeHtml(b.id)}">تعديل</button>
            <button type="button" class="btn btn-danger btn-xs" data-del-book="${escapeHtml(b.id)}">حذف</button>
          </div>
        </div>
      </article>`;
  }).join("");
}

function openBookModal(bookId = null, presetPartnerId = null) {
  if (!state.partners.length) {
    return showToast("أضف مكتبة أو شريكاً أولاً", "يجب وجود مكتبة تابعة لـ ص أو منهج دراسي لربط الكتاب به.", "warning");
  }
  const b = bookId ? state.books.find((x) => x.id === bookId) : null;
  $("modal-book-title").textContent = b ? `تعديل كتاب: ${b.title}` : "إضافة كتاب جديد";
  $("b-id").value = b?.id || "";
  $("b-title").value = b?.title || "";
  $("b-author").value = b?.authorName || "";
  $("b-partner").value = b?.partnerId || presetPartnerId || state.partners[0].id;
  $("b-category").value = b?.category || "";
  $("b-format").value = b?.format || "pdf";
  if ($("b-term")) $("b-term").value = b?.term || "";
  $("b-file-url").value = b?.fileUrl || "";
  $("b-external-id").value = b?.externalId || "";
  $("b-cover-url").value = b?.coverUrl || "";
  $("b-summary").value = b?.summary || "";
  $("b-free").checked = Boolean(b?.freeRead);
  $("b-kids").checked = Boolean(b?.kidsFriendly);
  $("b-published").checked = b ? b.published !== false : true;
  if ($("b-preview-enabled")) $("b-preview-enabled").checked = b ? b.previewEnabled !== false : true;
  if ($("b-preview-pct")) $("b-preview-pct").value = b?.previewPercent ?? "";

  syncBookModalTermOptions();

  const statusEl = $("b-upload-status");
  if (statusEl) {
    statusEl.textContent = b?.externalId
      ? `الملف مرتبط حالياً بالخزنة المحمية (${b.externalId}) — يمكنك رفع ملف جديد لاستبداله.`
      : "اختر ملف PDF أو EPUB ليُرفع محمياً دون رابط عام ويُربط تلقائياً بالكتاب.";
  }

  openModal("modal-book");
}

async function saveBookForm(e) {
  e.preventDefault();
  const id = $("b-id").value.trim();
  const title = $("b-title").value.trim();
  const partnerId = $("b-partner").value;
  if (!title || !partnerId) return;

  const partner = getPartnerById(partnerId);
  const isCurriculum = partner?.type === "curriculum";
  const isInternal = Boolean(partner?.isSaadOwned || isCurriculum);
  const rawPrevPct = $("b-preview-pct")?.value.trim();
  const previewPercent = rawPrevPct !== "" && rawPrevPct !== undefined ? Math.min(35, Math.max(0, Number(rawPrevPct) || 0)) : null;

  const payload = {
    title,
    authorName: $("b-author").value.trim(),
    partnerId,
    isCurriculum,
    term: isCurriculum ? ($("b-term")?.value.trim() || "") : "",
    category: $("b-category").value.trim(),
    format: $("b-format").value || "pdf",
    fileUrl: $("b-file-url").value.trim(),
    externalId: $("b-external-id").value.trim(),
    coverUrl: $("b-cover-url").value.trim(),
    summary: $("b-summary").value.trim(),
    freeRead: isCurriculum ? true : $("b-free").checked,
    kidsFriendly: $("b-kids").checked,
    published: $("b-published").checked,
    previewEnabled: $("b-preview-enabled") ? $("b-preview-enabled").checked : true,
    previewPercent,
    trashed: false,
    updatedAt: serverTimestamp()
  };

  try {
    if (isInternal && partner && !partner.bridgeUrl) {
      await setDoc(doc(db, "partners", partner.id), {
        bridgeUrl: getSaadBridgeUrl(),
        connectionStatus: "connected",
        updatedAt: serverTimestamp()
      }, { merge: true });
    }

    if (id) {
      await setDoc(doc(db, "books", id), payload, { merge: true });
    } else {
      await addDoc(collection(db, "books"), {
        ...payload,
        avgRating: 0,
        ratingCount: 0,
        reviewsCount: 0,
        likesCount: 0,
        readsCount: 0,
        createdAt: serverTimestamp()
      });
    }
    closeAllModals();
    await loadAllAdminData();
    showToast("تم حفظ الكتاب", `«${title}» جاهز الآن في تطبيق ص.`, "success");
  } catch (err) {
    showToast("تعذّر حفظ الكتاب", err.message, "error");
  }
}

/* ==========================================================================
   13. إدارة المؤلفين وتذاكر الدعم وتطبيق تحديثات الكتّاب
   ========================================================================== */

function openAuthorModal(authorId = "", presetName = "") {
  const existing = authorId
    ? state.authors.find((a) => a.id === authorId)
    : (presetName ? state.authors.find((a) => normalizeNameKey(a.name) === normalizeNameKey(presetName)) : null);

  $("modal-author-title").textContent = existing ? `تعديل المؤلف: ${existing.name}` : (presetName ? `تخصيص صفحة: ${presetName}` : "إضافة مؤلف جديد");
  $("a-id").value = existing?.id || "";
  $("a-name").value = existing?.name || presetName || "";
  $("a-photo").value = existing?.photoUrl || "";
  $("a-bio").value = existing?.bio || "";
  $("a-social").value = existing?.socialUrl || "";
  $("a-verified").checked = Boolean(existing?.verified);
  openModal("modal-author");
}

async function saveAuthorForm(e) {
  e.preventDefault();
  const id = $("a-id").value.trim();
  const name = $("a-name").value.trim();
  if (!name) return;

  const payload = {
    name,
    nameKey: normalizeNameKey(name),
    photoUrl: $("a-photo").value.trim(),
    bio: $("a-bio").value.trim(),
    socialUrl: $("a-social").value.trim(),
    verified: $("a-verified").checked,
    updatedAt: serverTimestamp()
  };

  try {
    if (id) {
      await setDoc(doc(db, "authors", id), payload, { merge: true });
    } else {
      const dup = state.authors.find((a) => normalizeNameKey(a.name) === payload.nameKey);
      if (dup) {
        await setDoc(doc(db, "authors", dup.id), payload, { merge: true });
      } else {
        await addDoc(collection(db, "authors"), { ...payload, createdAt: serverTimestamp() });
      }
    }
    closeAllModals();
    await loadAllAdminData();
    showToast("تم حفظ بيانات المؤلف", `«${name}» محدّث الآن في تطبيق ص.`, "success");
  } catch (err) {
    showToast("تعذّر الحفظ", err.message, "error");
  }
}

async function importAuthorsFromBooks() {
  const unsaved = getMergedAuthorsList().filter((a) => !a.saved && a.name);
  if (!unsaved.length) {
    return showToast("كل المؤلفين مسجلون بالفعل", "لا توجد أسماء جديدة لاستيرادها من الكتب.", "info");
  }

  try {
    await Promise.all(unsaved.map((a) =>
      addDoc(collection(db, "authors"), {
        name: a.name,
        nameKey: normalizeNameKey(a.name),
        photoUrl: "",
        bio: "",
        socialUrl: "",
        verified: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      })
    ));
    await loadAllAdminData();
    showToast("تم الاستيراد بنجاح", `أُضيف ${unsaved.length} مؤلف من كتالوج الكتب بأيقونة افتراضية.`, "success");
  } catch (err) {
    showToast("تعذّر الاستيراد", err.message, "error");
  }
}

function openTicketModal(ticketId) {
  const t = state.tickets.find((x) => x.id === ticketId);
  if (!t) return;

  $("tk-id").value = t.id;
  $("tk-status").value = t.status || "open";
  $("tk-reply").value = t.adminReply || "";

  const tMeta = TICKET_TYPE_LABELS[t.type] || TICKET_TYPE_LABELS.support;
  $("tk-detail-box").innerHTML = `
    <div class="inline-actions" style="margin-bottom:8px;">
      <span class="pill-tag ${tMeta.cls}">${tMeta.text}</span>
      <span class="field-hint">${escapeHtml(formatDateTimeAr(t.createdAt))}</span>
    </div>
    <strong>${escapeHtml(t.subject || (t.authorName ? `طلب تحديث بيانات كاتب: ${t.authorName}` : "تذكرة دعم"))}</strong><br>
    المرسل: <strong>${escapeHtml(t.userName || "مستخدم")}</strong> (<span dir="ltr">${escapeHtml(t.userEmail || "—")}</span>)
    ${t.contact ? `<br>وسيلة التواصل: <span dir="ltr">${escapeHtml(t.contact)}</span>` : ""}
    ${t.authorName ? `<br>اسم المؤلف المطلوب تحديثه: <strong>${escapeHtml(t.authorName)}</strong>` : ""}
    ${t.bio ? `<br>النبذة المقترحة: ${escapeHtml(t.bio)}` : ""}
    ${t.socialUrl ? `<br>الرابط المقترح: <a href="${escapeHtml(t.socialUrl)}" target="_blank" rel="noopener" dir="ltr" style="color:var(--brand);text-decoration:underline;">${escapeHtml(t.socialUrl)}</a>` : ""}
    ${t.photoUrl ? `<div style="margin-top:10px;display:flex;align-items:center;gap:10px;"><img src="${escapeHtml(t.photoUrl)}" class="ticket-preview-img" alt=""><span class="field-hint">الصورة المرفقة بالطلب</span></div>` : ""}
    ${t.message ? `<div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--border-subtle);white-space:pre-wrap;">${escapeHtml(t.message)}</div>` : ""}
  `;

  const canApplyAuthor = t.type === "author_update" && Boolean(String(t.authorName || "").trim());
  $("tk-author-apply-bar")?.classList.toggle("hidden", !canApplyAuthor);
  openModal("modal-ticket");
}

async function applyAuthorUpdateFromTicket() {
  const id = $("tk-id").value.trim();
  const t = state.tickets.find((x) => x.id === id);
  if (!t || !t.authorName) return;

  const name = String(t.authorName).trim();
  const nameKey = normalizeNameKey(name);
  const existing = state.authors.find((a) => normalizeNameKey(a.name) === nameKey);

  const authorPayload = {
    name,
    nameKey,
    ...(t.photoUrl ? { photoUrl: t.photoUrl } : {}),
    ...(t.bio ? { bio: t.bio } : {}),
    ...(t.socialUrl ? { socialUrl: t.socialUrl } : {}),
    verified: true,
    updatedAt: serverTimestamp()
  };

  try {
    if (existing) {
      await setDoc(doc(db, "authors", existing.id), authorPayload, { merge: true });
    } else {
      await addDoc(collection(db, "authors"), {
        photoUrl: "",
        bio: "",
        socialUrl: "",
        ...authorPayload,
        createdAt: serverTimestamp()
      });
    }

    const reply = $("tk-reply").value.trim() || `تم اعتماد وتحديث بيانات صفحة المؤلف «${name}» في تطبيق ص بنجاح.`;
    await updateDoc(doc(db, "supportTickets", t.id), {
      status: "resolved",
      adminReply: reply,
      updatedAt: serverTimestamp()
    });

    closeAllModals();
    await loadAllAdminData();
    showToast("تم التحديث والاعتماد ✓", `تحدّثت صفحة المؤلف «${name}» وأُغلقت التذكرة.`, "success");
  } catch (err) {
    showToast("تعذّر التطبيق", err.message, "error");
  }
}

async function saveTicketReplyForm(e) {
  e.preventDefault();
  const id = $("tk-id").value.trim();
  if (!id) return;

  try {
    await updateDoc(doc(db, "supportTickets", id), {
      status: $("tk-status").value || "resolved",
      adminReply: $("tk-reply").value.trim(),
      updatedAt: serverTimestamp()
    });
    closeAllModals();
    await loadAllAdminData();
    showToast("تم حفظ الرد", "سيظهر ردّك للمستخدم داخل مركز الدعم في التطبيق.", "success");
  } catch (err) {
    showToast("تعذّر الحفظ", err.message, "error");
  }
}

/* ==========================================================================
   14. الاشتراكات وأكواد التفعيل والمسابقات
   ========================================================================== */

function renderSubscriptionsAndCoupons() {
  const subsEl = $("subs-list");
  const now = Date.now();

  if (subsEl) {
    subsEl.innerHTML = state.subscriptions.length
      ? state.subscriptions.map((s) => {
          const pName = s.scope === "all" ? "اشتراك موحد (الكل · ص Pro)" : (getPartnerById(s.partnerId)?.name || s.partnerId || "شريك");
          const expired = !s.lifetime && toMs(s.expiresAt) > 0 && toMs(s.expiresAt) < now;
          const active = s.active !== false && !expired;
          return `
            <div class="item-row">
              <div class="item-row-info">
                <strong dir="ltr" style="text-align:right;" class="safe-text">${escapeHtml(s.email)}</strong>
                <span>${escapeHtml(pName)} · ${s.lifetime ? "مفتوح" : `حتى ${escapeHtml(formatDateAr(s.expiresAt))}`}${s.note ? ` · ${escapeHtml(s.note)}` : ""}</span>
              </div>
              <div class="inline-actions">
                <span class="pill-tag ${active ? "pill-ok" : "pill-danger"}">${active ? "نشط" : (expired ? "منتهٍ" : "موقوف")}</span>
                <button type="button" class="btn btn-ghost btn-xs" data-toggle-sub="${escapeHtml(s.id)}">${s.active !== false ? "إيقاف" : "تفعيل"}</button>
                <button type="button" class="btn btn-danger btn-xs" data-del-sub="${escapeHtml(s.id)}">حذف</button>
              </div>
            </div>`;
        }).join("")
      : `<div class="empty-state">لا توجد اشتراكات مسجّلة بعد.</div>`;
  }

  const cpEl = $("coupons-list");
  if (cpEl) {
    cpEl.innerHTML = state.coupons.length
      ? state.coupons.map((c) => {
          const pName = c.scope === "all" ? "جميع الشركاء" : (getPartnerById(c.partnerId)?.name || "شريك محدد");
          const used = Number(c.usedCount) || 0;
          const max = Number(c.maxUses) || 1;
          const active = c.active !== false && used < max;
          return `
            <div class="item-row">
              <div class="item-row-info">
                <strong dir="ltr" style="text-align:right;font-family:monospace;">${escapeHtml(c.id)}</strong>
                <span>${escapeHtml(pName)} · ${Number(c.days) || 30} يوماً · استُخدم ${used}/${max}</span>
              </div>
              <div class="inline-actions">
                <span class="pill-tag ${active ? "pill-ok" : "pill-neutral"}">${active ? "صالح" : "منتهٍ/موقوف"}</span>
                <button type="button" class="btn btn-soft btn-xs" data-copy-coupon="${escapeHtml(c.id)}">نسخ</button>
                <button type="button" class="btn btn-ghost btn-xs" data-toggle-coupon="${escapeHtml(c.id)}">${c.active !== false ? "إيقاف" : "تفعيل"}</button>
                <button type="button" class="btn btn-danger btn-xs" data-del-coupon="${escapeHtml(c.id)}">حذف</button>
              </div>
            </div>`;
        }).join("")
      : `<div class="empty-state">لا توجد أكواد تفعيل صادرة بعد.</div>`;
  }
}

async function handleGrantSubscription(e) {
  e.preventDefault();
  const email = normalizeEmail($("sub-email").value);
  const scope = $("sub-scope").value;
  const partnerId = scope === "partner" ? $("sub-partner-id").value : "";
  const lifetime = $("sub-lifetime").checked;
  const days = Math.max(1, Number($("sub-days").value) || 30);
  const note = $("sub-note").value.trim();
  const ownedRaw = $("sub-owned-books").value.trim();
  const ownedBookIds = ownedRaw ? ownedRaw.split(",").map((x) => x.trim()).filter(Boolean) : [];

  if (!email) return;
  if (scope === "partner" && !partnerId) {
    return showToast("اختر الشريك أولاً", "", "warning");
  }

  const subId = `${email}_${scope === "all" ? "all" : partnerId}`;
  const expiresAt = lifetime ? null : Timestamp.fromDate(new Date(Date.now() + days * 86400000));

  try {
    await setDoc(doc(db, "subscriptions", subId), {
      email,
      scope,
      partnerId,
      active: true,
      lifetime,
      expiresAt,
      ownedBookIds,
      note,
      updatedAt: serverTimestamp()
    }, { merge: true });

    $("form-grant-sub").reset();
    $("sub-partner-field")?.classList.remove("hidden");
    await loadAllAdminData();
    showToast("تم تفعيل الاشتراك", `أصبح الحساب ${email} نشطاً فوراً بشارة Pro في تطبيق ص.`, "success");
  } catch (err) {
    showToast("تعذّر حفظ الاشتراك", err.message, "error");
  }
}

async function handleCreateCoupon(e) {
  e.preventDefault();
  const code = ($("cp-code").value.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "")) || generateCouponCode();
  const scope = $("cp-scope").value;
  const partnerId = scope === "partner" ? $("cp-partner-id").value : "";
  const days = Math.max(1, Math.min(365, Number($("cp-days").value) || 30));
  const maxUses = Math.max(1, Number($("cp-max-uses").value) || 1);

  if (scope === "partner" && !partnerId) {
    return showToast("اختر الشريك أولاً", "", "warning");
  }

  try {
    await setDoc(doc(db, "coupons", code), {
      code,
      scope,
      partnerId,
      days,
      maxUses,
      usedCount: 0,
      usedBy: [],
      active: true,
      createdAt: serverTimestamp()
    });
    $("form-create-coupon").reset();
    $("cp-partner-field")?.classList.add("hidden");
    await loadAllAdminData();
    copyToClipboard(code, `تم إصدار ونسخ الكود: ${code}`);
  } catch (err) {
    showToast("تعذّر إصدار الكود", err.message, "error");
  }
}

/* ==========================================================================
   15. هوية التطبيق، التوزيع، قفل المتصفح، سياسة الشركاء، والحسابات الاحتياطية
   ========================================================================== */

function populateBrandingForm() {
  const s = state.appSettings || {};
  const t = { ...DEFAULT_THEME, ...(s.theme || {}) };
  const soc = s.socialLinks || {};

  $("set-app-name").value = s.appName || "ص";
  $("set-default-devices").value = Number(s.defaultMaxDevices) || 5;
  if ($("set-default-preview-pct")) $("set-default-preview-pct").value = s.defaultPreviewPercent ?? 10;
  if ($("set-saad-bridge-url")) $("set-saad-bridge-url").value = s.saadBridgeUrl || DEFAULT_SAAD_BRIDGE_URL;
  $("set-logo-url").value = s.logoUrl || "";
  $("set-icon-url").value = s.iconUrl || "";

  if ($("set-app-only-mode")) $("set-app-only-mode").checked = s.appOnlyMode === true;
  if ($("set-app-download-url")) $("set-app-download-url").value = s.appDownloadUrl || "";
  if ($("set-telegram-url")) $("set-telegram-url").value = s.telegramUrl || soc.telegram || "";
  if ($("set-support-whatsapp")) $("set-support-whatsapp").value = s.supportWhatsapp || "";
  if ($("set-support-email")) $("set-support-email").value = s.supportEmail || "";
  if ($("set-web-app-url")) $("set-web-app-url").value = s.webAppUrl || "";
  if ($("set-android-pkg")) $("set-android-pkg").value = s.androidPackageName || DEFAULT_ANDROID_PACKAGE;
  if ($("set-android-sha256")) $("set-android-sha256").value = s.androidSha256 || "";

  $("col-brand").value = t.brand;
  $("col-accent").value = t.accent;
  $("col-ink").value = t.ink;
  $("col-inkSec").value = t.inkSec;
  $("col-bg").value = t.bg;
  $("col-bgAlt").value = t.bgAlt;
  $("col-orb1").value = t.orb1;
  $("col-orb2").value = t.orb2;
  $("col-orb3").value = t.orb3;
  $("col-glass-alpha").value = Number(t.glassAlpha) || 72;
  $("val-glass-alpha").textContent = `${Number(t.glassAlpha) || 72}%`;
  $("col-animated-bg").checked = t.animatedBg !== false;

  $("soc-x").value = soc.x || "";
  $("soc-instagram").value = soc.instagram || "";
  $("soc-facebook").value = soc.facebook || "";
  $("soc-tiktok").value = soc.tiktok || "";
  $("soc-telegram").value = soc.telegram || s.telegramUrl || "";
  $("soc-youtube").value = soc.youtube || "";

  if ($("set-partners-policy")) {
    $("set-partners-policy").value = String(s.partnersPolicy || "").trim() || DEFAULT_PARTNERS_POLICY;
  }
  const policyLink = `${getSaadBridgeUrl()}/go/partners-policy`;
  if ($("btn-preview-policy-link")) $("btn-preview-policy-link").href = policyLink;
}

async function saveBrandingForm(e) {
  e.preventDefault();
  const bridgeUrl = ($("set-saad-bridge-url")?.value || "").trim().replace(/\/+$/, "") || DEFAULT_SAAD_BRIDGE_URL;
  const telegramUrl = ($("set-telegram-url")?.value || "").trim();

  const payload = {
    appName: $("set-app-name").value.trim() || "ص",
    defaultMaxDevices: Math.max(1, Number($("set-default-devices").value) || 5),
    defaultPreviewPercent: Math.min(35, Math.max(0, Number($("set-default-preview-pct")?.value ?? 10) || 0)),
    saadBridgeUrl: bridgeUrl,
    logoUrl: $("set-logo-url").value.trim(),
    iconUrl: $("set-icon-url").value.trim(),
    appOnlyMode: Boolean($("set-app-only-mode")?.checked),
    appDownloadUrl: ($("set-app-download-url")?.value || "").trim(),
    telegramUrl,
    supportWhatsapp: ($("set-support-whatsapp")?.value || "").trim(),
    supportEmail: ($("set-support-email")?.value || "").trim(),
    webAppUrl: ($("set-web-app-url")?.value || "").trim().replace(/\/+$/, ""),
    androidPackageName: ($("set-android-pkg")?.value || "").trim() || DEFAULT_ANDROID_PACKAGE,
    androidSha256: ($("set-android-sha256")?.value || "").trim(),
    theme: {
      brand: $("col-brand").value,
      accent: $("col-accent").value,
      ink: $("col-ink").value,
      inkSec: $("col-inkSec").value,
      bg: $("col-bg").value,
      bgAlt: $("col-bgAlt").value,
      orb1: $("col-orb1").value,
      orb2: $("col-orb2").value,
      orb3: $("col-orb3").value,
      glassAlpha: Number($("col-glass-alpha").value) || 72,
      animatedBg: $("col-animated-bg").checked
    },
    socialLinks: {
      x: $("soc-x").value.trim(),
      instagram: $("soc-instagram").value.trim(),
      facebook: $("soc-facebook").value.trim(),
      tiktok: $("soc-tiktok").value.trim(),
      telegram: $("soc-telegram").value.trim() || telegramUrl,
      youtube: $("soc-youtube").value.trim()
    },
    updatedAt: serverTimestamp()
  };

  try {
    await setDoc(doc(db, "settings", "app"), payload, { merge: true });
    state.appSettings = { ...state.appSettings, ...payload };

    const internalPartners = state.partners.filter(
      (p) => (p.isSaadOwned || p.type === "curriculum") && p.bridgeUrl !== bridgeUrl
    );
    await Promise.all(internalPartners.map((p) =>
      setDoc(doc(db, "partners", p.id), { bridgeUrl, updatedAt: serverTimestamp() }, { merge: true }).catch(() => {})
    ));

    renderOverview();
    populateGuideTemplates();
    if ($("btn-preview-policy-link")) $("btn-preview-policy-link").href = `${getSaadBridgeUrl()}/go/partners-policy`;
    showToast("تم حفظ إعدادات التطبيق والجسر", "تُطبّق الإعدادات فوراً في تطبيق ص والجسر السحابي.", "success");
  } catch (err) {
    showToast("تعذّر الحفظ", err.message, "error");
  }
}

async function savePartnersPolicyForm(e) {
  e.preventDefault();
  const text = ($("set-partners-policy")?.value || "").trim();
  if (!text) return showToast("النص فارغ", "أدخل نص سياسة الشركاء أولاً.", "warning");
  try {
    await setDoc(doc(db, "settings", "app"), {
      partnersPolicy: text,
      updatedAt: serverTimestamp()
    }, { merge: true });
    state.appSettings.partnersPolicy = text;
    showToast("تم حفظ سياسة الشركاء", "تحدّثت فوراً في التطبيق وعلى صفحة الرابط العام.", "success");
  } catch (err) {
    showToast("تعذّر الحفظ", err.message, "error");
  }
}

function renderBackupAdmins() {
  const listEl = $("backup-admins-list");
  if (!listEl) return;

  const founderRow = `
    <div class="item-row">
      <div class="item-row-info">
        <strong dir="ltr" style="text-align:right;">${PRIMARY_FOUNDER}</strong>
        <span>المالك والمؤسس الأساسي المثبّت برمجياً (غير قابل للحذف)</span>
      </div>
      <span class="pill-tag pill-accent">مالك أساسي</span>
    </div>`;

  const backups = state.backupAdmins.map((email) => `
    <div class="item-row">
      <div class="item-row-info">
        <strong dir="ltr" style="text-align:right;">${escapeHtml(email)}</strong>
        <span>حساب إداري احتياطي بكامل الصلاحيات</span>
      </div>
      <button type="button" class="btn btn-danger btn-xs" data-del-backup-admin="${escapeHtml(email)}">إزالة</button>
    </div>`).join("");

  listEl.innerHTML = founderRow + (backups || `<div class="empty-state">لم تُضف بريدات احتياطية بعد.</div>`);
}

async function handleAddBackupAdmin(e) {
  e.preventDefault();
  const email = normalizeEmail($("input-backup-email").value);
  if (!email || !email.includes("@")) return;
  if (email === PRIMARY_FOUNDER) return showToast("موجود بالفعل", "هذا هو بريدك الأساسي المثبّت دائماً.", "info");
  if (state.backupAdmins.includes(email)) return showToast("البريد مضاف مسبقاً", "", "info");

  const next = [...state.backupAdmins, email];
  try {
    await setDoc(doc(db, "settings", "access"), {
      primaryFounder: PRIMARY_FOUNDER,
      backupAdmins: next,
      updatedAt: serverTimestamp()
    }, { merge: true });
    state.backupAdmins = next;
    $("input-backup-email").value = "";
    renderBackupAdmins();
    showToast("تمت إضافة البريد الاحتياطي", `يمكنك الآن الدخول إلى اللوحة بحساب ${email}.`, "success");
  } catch (err) {
    showToast("تعذّر الإضافة", err.message, "error");
  }
}

function populateGuideTemplates() {
  const appName = state.appSettings.appName || "ص";
  const policyLink = `${getSaadBridgeUrl()}/go/partners-policy`;
  const invite = [
    `السلام عليكم ورحمة الله،`,
    `يسعدنا دعوتكم للانضمام إلى منصة القراءة الرقمية المستقلة «${appName}»؛ لنوفّر لقرّائكم تجربة قراءة آمنة ومحمية لملفات EPUB و PDF مع دعم القراءة بدون إنترنت والتقييمات وصفحات المؤلفين والمتابعة الفورية لإصداراتكم.`,
    ``,
    `آلية الربط الأوتوماتيكي معنا بسيطة بالكامل:`,
    `1) تزودوننا باسم دار النشر/المكتبة وشعار مربع (1:1) ونبذة قصيرة ورابط موقعكم.`,
    `2) نُرسل لكم فوراً مفتاح API خاصاً بكم مع كود الربط الجاهز؛ وبمجرد وضعه في موقعكم تظهر رواياتكم وتتحدث وتُحذف في تطبيق «${appName}» لحظياً دون أي تدخل يدوي.`,
    ``,
    `📄 للاطلاع على سياسة الشركاء والاستضافة الكاملة:`,
    policyLink
  ].join("\n");

  if ($("guide-invite-template")) $("guide-invite-template").textContent = invite;
  if ($("guide-tech-template")) $("guide-tech-template").textContent = buildPartnerPushSnippet();
}

function renderAll() {
  populatePartnerSelects();
  renderOverview();
  renderPartners();
  renderCurricula();
  renderBooksAdmin();
  renderAuthorsAdmin();
  renderSupportTickets();
  renderSubscriptionsAndCoupons();
  renderBackupAdmins();
}

/* ==========================================================================
   16. ربط كافة الأحداث والتفاعلات
   ========================================================================== */

function bindEvents() {
  // المصادقة
  $("btn-admin-google-login")?.addEventListener("click", triggerAdminLogin);
  $("btn-auth-switch")?.addEventListener("click", triggerAdminLogin);
  $("btn-admin-logout")?.addEventListener("click", async () => {
    await signOut(auth);
    showToast("تم تسجيل الخروج", "", "info");
  });

  // القائمة الجانبية والمظهر الداكن
  $("btn-open-sidebar")?.addEventListener("click", () => {
    $("admin-sidebar")?.classList.add("open");
    $("sidebar-scrim")?.classList.remove("hidden");
  });
  $("btn-close-sidebar")?.addEventListener("click", closeMobileSidebar);
  $("sidebar-scrim")?.addEventListener("click", closeMobileSidebar);

  const savedDark = localStorage.getItem("saad_admin_dark_v1") === "1";
  document.body.classList.toggle("app-dark", savedDark);
  $("btn-toggle-dark")?.addEventListener("click", () => {
    const next = !document.body.classList.contains("app-dark");
    document.body.classList.toggle("app-dark", next);
    localStorage.setItem("saad_admin_dark_v1", next ? "1" : "0");
  });

  // التبويبات والتحديث
  $$(".nav-item[data-tab]").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });
  $("btn-refresh-all")?.addEventListener("click", async () => {
    await loadAllAdminData();
    showToast("تم تحديث البيانات", "", "success", 1800);
  });

  // مفاتيح التحكم السريع في نظرة عامة
  $("quick-toggle-app-only")?.addEventListener("change", async (e) => {
    const enabled = e.target.checked;
    await setDoc(doc(db, "settings", "app"), { appOnlyMode: enabled, updatedAt: serverTimestamp() }, { merge: true });
    state.appSettings.appOnlyMode = enabled;
    if ($("set-app-only-mode")) $("set-app-only-mode").checked = enabled;
    showToast(
      enabled ? "تم قفل المتصفح (تطبيق الأندرويد فقط)" : "تم فتح وضع التجربة على المتصفح",
      enabled ? "لن يظهر للزوار على المتصفح إلا صفحة تحميل التطبيق." : "يمكنك الآن اختبار التطبيق مباشرة على رابط الويب.",
      "info",
      3200
    );
  });

  $("quick-toggle-curricula")?.addEventListener("change", async (e) => {
    const enabled = e.target.checked;
    await setDoc(doc(db, "settings", "app"), { curriculaEnabled: enabled, updatedAt: serverTimestamp() }, { merge: true });
    state.appSettings.curriculaEnabled = enabled;
    showToast(enabled ? "تم إظهار قسم المناهج الدراسية" : "تم إخفاء قسم المناهج الدراسية", "", "info", 2200);
  });

  $("quick-toggle-unified")?.addEventListener("change", async (e) => {
    const enabled = e.target.checked;
    await setDoc(doc(db, "settings", "app"), { unifiedEnabled: enabled, updatedAt: serverTimestamp() }, { merge: true });
    state.appSettings.unifiedEnabled = enabled;
    showToast(enabled ? "تم تفعيل الاشتراك الموحد" : "تم إيقاف الاشتراك الموحد", "", "info", 2200);
  });

  $("quick-toggle-partners-portal")?.addEventListener("change", async (e) => {
    const enabled = e.target.checked;
    await setDoc(doc(db, "settings", "app"), { partnersPortalEnabled: enabled, updatedAt: serverTimestamp() }, { merge: true });
    state.appSettings.partnersPortalEnabled = enabled;
    showToast(enabled ? "تم إظهار بوابة الشركاء في التطبيق" : "تم إخفاء بوابة الشركاء من التطبيق", "", "info", 2200);
  });

  // الشركاء والمكتبات والمناهج
  $("btn-quick-add-partner")?.addEventListener("click", () => openPartnerModal(null, { type: "publisher", isSaadOwned: false }));
  $("btn-add-saad-lib")?.addEventListener("click", () => openPartnerModal(null, { type: "library", isSaadOwned: true }));
  $("btn-add-ext-partner")?.addEventListener("click", () => openPartnerModal(null, { type: "publisher", isSaadOwned: false }));
  $("btn-add-curriculum")?.addEventListener("click", () => openPartnerModal(null, { type: "curriculum", isSaadOwned: true }));

  $$("[data-pfilter]").forEach((btn) => {
    btn.addEventListener("click", () => { state.partnerFilter = btn.dataset.pfilter; renderPartners(); });
  });

  $("p-type")?.addEventListener("change", togglePartnerModalFields);
  $("p-is-saad")?.addEventListener("change", togglePartnerModalFields);
  $("btn-regen-api-key")?.addEventListener("click", () => {
    $("p-api-key").value = generateApiKey();
    showToast("تم توليد مفتاح API جديد", "تذكّر الضغط على حفظ بيانات الشريك لاعتماده.", "info", 2600);
  });
  $("form-partner")?.addEventListener("submit", savePartnerForm);

  // الكتب والرفع المباشر للجسر السحابي
  $("btn-open-add-book")?.addEventListener("click", () => openBookModal(null));
  $("books-search-input")?.addEventListener("input", renderBooksAdmin);
  $("books-partner-filter")?.addEventListener("change", renderBooksAdmin);
  $("b-partner")?.addEventListener("change", syncBookModalTermOptions);
  $("form-book")?.addEventListener("submit", saveBookForm);

  $("btn-upload-book-file")?.addEventListener("click", () => $("input-book-file-upload")?.click());
  $("input-book-file-upload")?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (file) await uploadBookFileToBridge(file);
    e.target.value = "";
  });

  // المؤلفون
  $("authors-search-input")?.addEventListener("input", renderAuthorsAdmin);
  $("btn-sync-authors-from-books")?.addEventListener("click", importAuthorsFromBooks);
  $("btn-add-author")?.addEventListener("click", () => openAuthorModal("", ""));
  $("btn-clear-author-photo")?.addEventListener("click", () => { $("a-photo").value = ""; });
  $("form-author")?.addEventListener("submit", saveAuthorForm);

  // الدعم وطلبات الكتّاب
  $$("[data-tkfilter]").forEach((btn) => {
    btn.addEventListener("click", () => { state.ticketFilter = btn.dataset.tkfilter; renderSupportTickets(); });
  });
  $("btn-tk-apply-author")?.addEventListener("click", applyAuthorUpdateFromTicket);
  $("form-ticket-reply")?.addEventListener("submit", saveTicketReplyForm);
  $("btn-del-ticket")?.addEventListener("click", () => {
    const id = $("tk-id").value.trim();
    if (!id) return;
    askConfirm("حذف التذكرة", "هل تريد حذف هذه التذكرة نهائياً؟", async () => {
      await deleteDoc(doc(db, "supportTickets", id));
      closeAllModals();
      await loadAllAdminData();
      showToast("تم حذف التذكرة", "", "info");
    });
  });

  // الاشتراكات والأكواد
  $("sub-scope")?.addEventListener("change", (e) => {
    $("sub-partner-field")?.classList.toggle("hidden", e.target.value === "all");
  });
  $("cp-scope")?.addEventListener("change", (e) => {
    $("cp-partner-field")?.classList.toggle("hidden", e.target.value === "all");
  });
  $("form-grant-sub")?.addEventListener("submit", handleGrantSubscription);
  $("form-create-coupon")?.addEventListener("submit", handleCreateCoupon);

  // الهوية والجسر السحابي وسياسة الشركاء والألوان
  $("btn-test-bridge")?.addEventListener("click", testBridgeConnection);
  $("btn-copy-app-smart-link")?.addEventListener("click", () => {
    copyToClipboard(`${getSaadBridgeUrl()}/go/app`, "تم نسخ رابط مشاركة تطبيق ص الذكي");
  });
  $("col-glass-alpha")?.addEventListener("input", (e) => {
    $("val-glass-alpha").textContent = `${e.target.value}%`;
  });
  $("btn-reset-theme")?.addEventListener("click", () => {
    state.appSettings.theme = { ...DEFAULT_THEME };
    populateBrandingForm();
    showToast("تمت استعادة ألوان ص الافتراضية", "اضغط «حفظ كافة الإعدادات» لتطبيقها.", "info");
  });
  $("form-branding")?.addEventListener("submit", saveBrandingForm);

  $("form-partners-policy")?.addEventListener("submit", savePartnersPolicyForm);
  $("btn-reset-policy")?.addEventListener("click", () => {
    if ($("set-partners-policy")) $("set-partners-policy").value = DEFAULT_PARTNERS_POLICY;
    showToast("تمت استعادة الصياغة الافتراضية", "اضغط «حفظ سياسة الشركاء» لاعتمادها.", "info");
  });
  $("btn-copy-policy-link")?.addEventListener("click", () => {
    copyToClipboard(`${getSaadBridgeUrl()}/go/partners-policy`, "تم نسخ رابط سياسة الشركاء");
  });

  // رفع وضغط الصور
  const bindImageUpload = (btnId, inputId, targetInputId, w, h, square) => {
    $(btnId)?.addEventListener("click", () => $(inputId)?.click());
    $(inputId)?.addEventListener("change", async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        const dataUrl = await compressImageFile(f, w, h, square, 0.80);
        $(targetInputId).value = dataUrl;
        showToast("تم ضغط الصورة بنجاح", "جاهزة للحفظ.", "success", 2000);
      } catch (err) {
        showToast("تعذّر معالجة الصورة", err.message, "error");
      }
      e.target.value = "";
    });
  };
  bindImageUpload("btn-upload-app-logo", "input-logo-upload", "set-logo-url", 280, 120, false);
  bindImageUpload("btn-upload-app-icon", "input-icon-upload", "set-icon-url", 256, 256, true);
  bindImageUpload("btn-upload-partner-logo", "input-partner-logo-upload", "p-logo", 200, 200, true);
  bindImageUpload("btn-upload-book-cover", "input-book-cover-upload", "b-cover-url", 320, 460, false);
  bindImageUpload("btn-upload-author-photo", "input-author-photo-upload", "a-photo", 240, 240, true);

  // الحسابات الاحتياطية ودليل الربط
  $("form-add-backup-admin")?.addEventListener("submit", handleAddBackupAdmin);
  $("btn-copy-invite-text")?.addEventListener("click", () => copyToClipboard($("guide-invite-template")?.textContent || "", "تم نسخ رسالة الدعوة"));
  $("btn-copy-tech-spec")?.addEventListener("click", () => copyToClipboard($("guide-tech-template")?.textContent || "", "تم نسخ الكود القياسي"));

  // النوافذ والتأكيد
  $("btn-confirm-yes")?.addEventListener("click", async () => {
    const cb = state.confirmCallback;
    closeAllModals();
    if (cb) await cb();
  });
  $$(".modal-close").forEach((b) => b.addEventListener("click", closeAllModals));
  $("modal-backdrop")?.addEventListener("click", (e) => { if (e.target === $("modal-backdrop")) closeAllModals(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeAllModals(); });

  // تفويض النقرات الموحّد
  document.addEventListener("click", async (e) => {
    const el = e.target.closest(
      "[data-copy-partner-key],[data-copy-partner-guide],[data-quick-add-book-for],[data-edit-partner],[data-del-partner],[data-edit-book],[data-del-book],[data-edit-author-name],[data-copy-author-link],[data-del-author],[data-open-ticket],[data-toggle-sub],[data-del-sub],[data-copy-coupon],[data-toggle-coupon],[data-del-coupon],[data-del-backup-admin]"
    );
    if (!el) return;

    if (el.dataset.copyPartnerKey) {
      const p = getPartnerById(el.dataset.copyPartnerKey);
      if (p?.apiKey) copyToClipboard(p.apiKey, "تم نسخ مفتاح API");
      return;
    }

    if (el.dataset.copyPartnerGuide) {
      const p = getPartnerById(el.dataset.copyPartnerGuide);
      if (p) copyToClipboard(buildPartnerOnboardingMessage(p), `تم نسخ حزمة الربط الخاصة بـ «${p.name}»`);
      return;
    }

    if (el.dataset.quickAddBookFor) {
      return openBookModal(null, el.dataset.quickAddBookFor);
    }

    if (el.dataset.editPartner) return openPartnerModal(el.dataset.editPartner);

    if (el.dataset.delPartner) {
      const p = getPartnerById(el.dataset.delPartner);
      if (!p) return;
      return askConfirm("حذف الشريك / المكتبة", `هل أنت متأكد من حذف «${p.name}»؟ يفضّل استخدام «فك ارتباط تدريجي عادل» إن كان لديهم مشتركون حاليون.`, async () => {
        await deleteDoc(doc(db, "partners", p.id, "private", "config")).catch(() => {});
        await deleteDoc(doc(db, "partners", p.id));
        await loadAllAdminData();
        showToast("تم الحذف", "", "info");
      });
    }

    if (el.dataset.editBook) return openBookModal(el.dataset.editBook);

    if (el.dataset.delBook) {
      const b = state.books.find((x) => x.id === el.dataset.delBook);
      if (!b) return;
      return askConfirm("حذف كتاب", `سيتم حذف «${b.title}» من كتالوج ص (وملفه المحمي من خزنة R2 إن وجد).`, async () => {
        const partner = getPartnerById(b.partnerId);
        const isInternal = Boolean(partner?.isSaadOwned || partner?.type === "curriculum" || b.isCurriculum);
        if (isInternal && b.externalId) {
          await deleteBookFileFromBridge(b.externalId);
        }
        await deleteDoc(doc(db, "books", b.id));
        await loadAllAdminData();
        showToast("تم حذف الكتاب", "", "info");
      });
    }

    if (el.dataset.editAuthorName) {
      return openAuthorModal(el.dataset.editAuthorId || "", el.dataset.editAuthorName);
    }

    if (el.dataset.copyAuthorLink) {
      const link = `${getSaadBridgeUrl()}/go/author/${encodeURIComponent(el.dataset.copyAuthorLink)}`;
      return copyToClipboard(link, `تم نسخ رابط صفحة «${el.dataset.copyAuthorLink}»`);
    }

    if (el.dataset.delAuthor) {
      const a = state.authors.find((x) => x.id === el.dataset.delAuthor);
      if (!a) return;
      return askConfirm("حذف بيانات المؤلف المخصصة", `سيعود المؤلف «${a.name}» إلى الأيقونة الافتراضية تلقائياً ما دامت له كتب.`, async () => {
        await deleteDoc(doc(db, "authors", a.id));
        await loadAllAdminData();
        showToast("تم الحذف", "", "info");
      });
    }

    if (el.dataset.openTicket) return openTicketModal(el.dataset.openTicket);

    if (el.dataset.toggleSub) {
      const s = state.subscriptions.find((x) => x.id === el.dataset.toggleSub);
      if (!s) return;
      await updateDoc(doc(db, "subscriptions", s.id), { active: s.active === false, updatedAt: serverTimestamp() });
      await loadAllAdminData();
      return showToast(s.active === false ? "تم تفعيل الاشتراك" : "تم إيقاف الاشتراك", "", "info", 2000);
    }

    if (el.dataset.delSub) {
      return askConfirm("حذف الاشتراك", "سيتم إلغاء سجل الاشتراك لهذا البريد.", async () => {
        await deleteDoc(doc(db, "subscriptions", el.dataset.delSub));
        await loadAllAdminData();
        showToast("تم حذف الاشتراك", "", "info");
      });
    }

    if (el.dataset.copyCoupon) return copyToClipboard(el.dataset.copyCoupon, "تم نسخ الكود");

    if (el.dataset.toggleCoupon) {
      const c = state.coupons.find((x) => x.id === el.dataset.toggleCoupon);
      if (!c) return;
      await updateDoc(doc(db, "coupons", c.id), { active: c.active === false });
      await loadAllAdminData();
      return showToast(c.active === false ? "تم تفعيل الكود" : "تم إيقاف الكود", "", "info", 2000);
    }

    if (el.dataset.delCoupon) {
      return askConfirm("حذف كود التفعيل", `حذف الرمز ${el.dataset.delCoupon} نهائياً؟`, async () => {
        await deleteDoc(doc(db, "coupons", el.dataset.delCoupon));
        await loadAllAdminData();
        showToast("تم حذف الكود", "", "info");
      });
    }

    if (el.dataset.delBackupAdmin) {
      const target = el.dataset.delBackupAdmin;
      return askConfirm("إزالة بريد احتياطي", `سيُفقد الحساب (${target}) صلاحية الدخول للوحة التحكم.`, async () => {
        const next = state.backupAdmins.filter((em) => em !== target);
        await setDoc(doc(db, "settings", "access"), {
          primaryFounder: PRIMARY_FOUNDER,
          backupAdmins: next,
          updatedAt: serverTimestamp()
        }, { merge: true });
        state.backupAdmins = next;
        renderBackupAdmins();
        showToast("تمت إزالة البريد الاحتياطي", "", "info");
      });
    }
  });
}

/* ==========================================================================
   17. التشغيل (Bootstrap)
   ========================================================================== */

bindEvents();
getRedirectResult(auth).catch(() => {});
onAuthStateChanged(auth, verifyAdminAccess);
