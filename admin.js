/* ==========================================================================
   لوحة تحكم منصة «ص» (saad-admin) — المحرك البرمجي (الجزء 1 من 2)
   - مشروع Firebase: saad-app01
   - المالك الأساسي المثبت برمجياً: rawialshamal@gmail.com + حسابات احتياطية
   - إدارة الشركاء، مكتبات تابعة لـ «ص»، المناهج الدراسية المعزولة، مفاتيح API
   - تنبيهات تجديد استضافة الشركاء (< 30 يوماً) + حساب موعد فك الارتباط العادل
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

const TAB_META = {
  overview:      { title: "نظرة عامة والتنبيهات", sub: "متابعة حالة المنصة، تنبيهات الشركاء، وفك الارتباط العادل" },
  partners:      { title: "الشركاء ومكتبات «ص»", sub: "إدارة دور النشر والمكتبات الرقمية ومكتبات ص ومفاتيح API" },
  curricula:     { title: "المناهج الدراسية", sub: "إدارة المناهج الدراسية المعزولة عن البحث العام" },
  books:         { title: "كتالوج الكتب", sub: "إضافة وتعديل الكتب الرقمية وربطها بالشركاء والمناهج" },
  subscriptions: { title: "الاشتراكات وأكواد الهدايا", sub: "منح الاشتراكات اليدوية وإصدار أكواد التجربة والمسابقات" },
  branding:      { title: "هوية التطبيق والألوان", sub: "تخصيص الشعار والأيقونة والزجاجية وروابط منصات ص" },
  access:        { title: "حسابات الإدارة الاحتياطية", sub: "حماية الوصول للوحة التحكم عبر بريدات Google إضافية" },
  guide:         { title: "دليل الربط والتوجيهات", sub: "مرجعك الدائم لإضافة الشركاء ورسائل الدعوة والمواصفات التقنية" }
};

const PARTNER_STATUS_LABELS = {
  active:            { text: "نشط", cls: "pill-ok" },
  disconnecting:     { text: "فك ارتباط عادل", cls: "pill-warn" },
  interrupted_tech:  { text: "توقف تقني مؤقت", cls: "pill-warn" },
  interrupted_legal: { text: "انقطاع تنظيمي", cls: "pill-danger" },
  suspended:         { text: "مخفي تماماً", cls: "pill-neutral" }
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
  partners: [],        // يتضمن حقل apiKey المجلوب من private/config
  books: [],
  subscriptions: [],
  coupons: [],
  activeTab: "overview",
  partnerFilter: "all",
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

// ضغط الصور قبل حفظها لتبقى قاعدة البيانات خفيفة وسريعة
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
  } catch (err) {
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
    const [appSnap, accessSnap, partnersSnap, booksSnap, subsSnap, couponsSnap] = await Promise.all([
      getDoc(doc(db, "settings", "app")).catch(() => null),
      getDoc(doc(db, "settings", "access")).catch(() => null),
      getDocs(collection(db, "partners")).catch(() => null),
      getDocs(collection(db, "books")).catch(() => null),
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

    // جلب مفاتيح API السرية لكل شريك من partners/{id}/private/config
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

// حساب آخر تاريخ اشتراك نشط لمشتركي الشريك (لضمان فك ارتباط عادل يحمي كل المشتركين)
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

  $("stat-partners").textContent = generalPartners.length;
  $("stat-saad-libs").textContent = saadLibs.length;
  $("stat-books").textContent = state.books.length;
  $("stat-curricula").textContent = curricula.length;
  $("stat-subs").textContent = activeSubs.length;
  $("stat-coupons").textContent = activeCoupons.length;

  if ($("quick-toggle-curricula")) $("quick-toggle-curricula").checked = state.appSettings.curriculaEnabled !== false;
  if ($("quick-toggle-unified")) $("quick-toggle-unified").checked = state.appSettings.unifiedEnabled !== false;

  // بناء قائمة تنبيهات الشركاء (< 30 يوماً للتجديد أو في وضع فك الارتباط العادل)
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
   8. عرض بطاقات الشركاء و«مكتبات تابعة لـ ص» والمناهج الدراسية
   ========================================================================== */

function buildPartnerOnboardingMessage(partner) {
  const appName = state.appSettings.appName || "ص";
  const maxDev = partner.maxDevices || state.appSettings.defaultMaxDevices || 5;
  return [
    `مرحباً بكم شركاءنا في «${partner.name}» ✨`,
    `تم اعتماد حسابكم رسمياً للربط مع تطبيق القراءة الرقمية «${appName}».`,
    ``,
    `📌 بيانات الربط الخاصة بكم:`,
    `• معرّف الشريك (Partner ID): ${partner.id}`,
    `• مفتاح الربط السري (API Key): ${partner.apiKey || "(يُحدّث من لوحة ص)"}`,
    `• الحد المعتمد للأجهزة لكل مشترك: ${maxDev} أجهزة`,
    ``,
    `📋 المطلوب من فريقكم التقني (أو الذكاء الاصطناعي لديكم):`,
    `1) إرسال رابط التحقق من الاشتراكات (Verify URL) يقبل ?email=... ويعيد JSON بصيغة:`,
    `   { "active": true, "expiresAt": "2027-01-01T00:00:00Z", "ownedBookIds": [] }`,
    `2) إرسال رابط الجسر السحابي للملفات (Bridge URL) أو روابط كتبكم الرقمية (PDF / EPUB).`,
    ``,
    `بمجرد استلام الرابطين يتم التفعيل الفوري وظهور إصداراتكم في تطبيق «${appName}».`
  ].join("\n");
}

function buildPartnerCardHtml(p) {
  const st = PARTNER_STATUS_LABELS[p.status] || PARTNER_STATUS_LABELS.active;
  const booksCount = state.books.filter((b) => b.partnerId === p.id).length;
  const rem = daysUntil(p.hostingExpiresAt);
  const expText = p.hostingExpiresAt
    ? `${formatDateAr(p.hostingExpiresAt)}${rem !== null && rem <= 30 ? ` (${rem <= 0 ? "منتهٍ" : `باقي ${rem} يوم`})` : ""}`
    : "غير محدد";

  const fairInfo = p.status === "disconnecting" ? getFairDisconnectEndDate(p.id) : null;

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
            ${p.isSaadOwned ? `<span class="pill-tag pill-accent">كتب ص</span>` : ""}
            ${p.type === "curriculum" ? `<span class="pill-tag pill-info">${escapeHtml(p.country || "منهج دراسي")}</span>` : ""}
          </div>
        </div>
      </div>

      ${p.bio ? `<p class="field-hint safe-text">${escapeHtml(p.bio)}</p>` : ""}

      <div class="partner-meta-grid">
        <div><span>عدد الكتب</span><strong>${booksCount} كتاب</strong></div>
        <div><span>حد الأجهزة</span><strong>${Number(p.maxDevices) || 5} أجهزة</strong></div>
        <div><span>المتابعون</span><strong>${Number(p.followersCount) || 0}</strong></div>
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

      <div class="partner-key-box">
        <code dir="ltr" title="${escapeHtml(p.apiKey || "")}">${escapeHtml(p.apiKey || "بدون مفتاح")}</code>
        <button type="button" class="btn btn-ghost btn-xs" data-copy-partner-key="${escapeHtml(p.id)}">نسخ المفتاح</button>
      </div>

      <div class="partner-card-actions">
        <button type="button" class="btn btn-soft btn-xs" data-copy-partner-guide="${escapeHtml(p.id)}">
          <span class="ms-icon">share</span><span>نسخ دليل الربط</span>
        </button>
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
    : `<div class="empty-state">لم تُضف مناهج دراسية بعد. اضغط «إضافة منهج دراسي» لإنشاء أول منهج معزول.</div>`;
}

/* ==================== نهاية الجزء 1 من 2 (الصق الجزء 2 أسفل هذا السطر مباشرة) ==================== */
/* ==========================================================================
   لوحة تحكم منصة «ص» (saad-admin) — المحرك البرمجي (الجزء 2 من 2)
   ========================================================================== */

/* ==========================================================================
   9. إدارة الشركاء والمكتبات والمناهج (فتح النافذة والحفظ والحذف)
   ========================================================================== */

function togglePartnerCurriculumFields() {
  const isCurr = $("p-type")?.value === "curriculum";
  $("p-curriculum-fields")?.classList.toggle("hidden", !isCurr);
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
  $("p-bio").value = p?.bio || "";
  $("p-logo").value = p?.logoUrl || "";
  $("p-website").value = p?.websiteUrl || "";
  $("p-max-devices").value = Number(p?.maxDevices) || Number(state.appSettings.defaultMaxDevices) || 5;
  $("p-hosting-exp").value = toDateInputVal(p?.hostingExpiresAt);
  $("p-status").value = p?.status || "active";
  $("p-status-msg").value = p?.statusMessage || "";
  $("p-verify-url").value = p?.verifyUrl || "";
  $("p-bridge-url").value = p?.bridgeUrl || "";
  $("p-api-key").value = p?.apiKey || generateApiKey();

  togglePartnerCurriculumFields();
  openModal("modal-partner");
}

async function savePartnerForm(e) {
  e.preventDefault();
  const id = $("p-id").value.trim();
  const name = $("p-name").value.trim();
  if (!name) return;

  const type = $("p-type").value;
  const expStr = $("p-hosting-exp").value.trim();
  const hostingExpiresAt = expStr ? Timestamp.fromDate(new Date(`${expStr}T23:59:59`)) : null;
  const apiKey = $("p-api-key").value.trim() || generateApiKey();

  const publicData = {
    name,
    type,
    isSaadOwned: $("p-is-saad").checked,
    country: type === "curriculum" ? $("p-country").value.trim() : "",
    stage: type === "curriculum" ? $("p-stage").value.trim() : "",
    bio: $("p-bio").value.trim(),
    logoUrl: $("p-logo").value.trim(),
    websiteUrl: $("p-website").value.trim(),
    maxDevices: Math.max(1, Number($("p-max-devices").value) || 5),
    hostingExpiresAt,
    status: $("p-status").value || "active",
    statusMessage: $("p-status-msg").value.trim(),
    verifyUrl: $("p-verify-url").value.trim(),
    bridgeUrl: $("p-bridge-url").value.trim(),
    trashed: false,
    updatedAt: serverTimestamp()
  };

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

    // حفظ مفتاح API السري داخل المستند المحمي حصراً للإدارة
    await setDoc(doc(db, "partners", targetId, "private", "config"), {
      apiKey,
      updatedAt: serverTimestamp()
    }, { merge: true });

    closeAllModals();
    await loadAllAdminData();
    showToast("تم حفظ بيانات الشريك", `تم ${id ? "تحديث" : "إضافة"} «${name}» وإصدار مفتاح API.`, "success");
  } catch (err) {
    showToast("تعذّر الحفظ", err.message, "error");
  }
}

/* ==========================================================================
   10. إدارة كتالوج الكتب
   ========================================================================== */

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

function renderBooksAdmin() {
  const listEl = $("books-admin-list");
  if (!listEl) return;

  const q = String($("books-search-input")?.value || "").trim().toLowerCase();
  const partnerFilter = $("books-partner-filter")?.value || "all";

  const filtered = state.books.filter((b) => {
    if (partnerFilter !== "all" && b.partnerId !== partnerFilter) return false;
    if (q) {
      const hay = `${b.title || ""} ${b.authorName || ""} ${b.category || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (!filtered.length) {
    listEl.innerHTML = `<div class="empty-state">لا توجد كتب مطابقة. اضغط «إضافة كتاب» لإدراج أول إصدار.</div>`;
    return;
  }

  listEl.innerHTML = filtered.map((b) => {
    const partner = getPartnerById(b.partnerId);
    const isCurr = Boolean(b.isCurriculum || partner?.type === "curriculum");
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
            ${isCurr ? `<span class="pill-tag pill-info">منهج دراسي</span>` : ""}
            ${b.freeRead ? `<span class="pill-tag pill-ok">مجاني</span>` : ""}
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

function openBookModal(bookId = null) {
  if (!state.partners.length) {
    return showToast("أضف مكتبة أو شريكاً أولاً", "يجب وجود شريك أو مكتبة تابعة لـ ص أو منهج دراسي لربط الكتاب به.", "warning");
  }
  const b = bookId ? state.books.find((x) => x.id === bookId) : null;
  $("modal-book-title").textContent = b ? `تعديل كتاب: ${b.title}` : "إضافة كتاب جديد";
  $("b-id").value = b?.id || "";
  $("b-title").value = b?.title || "";
  $("b-author").value = b?.authorName || "";
  $("b-partner").value = b?.partnerId || state.partners[0].id;
  $("b-category").value = b?.category || "";
  $("b-format").value = b?.format || "pdf";
  $("b-file-url").value = b?.fileUrl || "";
  $("b-external-id").value = b?.externalId || "";
  $("b-cover-url").value = b?.coverUrl || "";
  $("b-summary").value = b?.summary || "";
  $("b-free").checked = Boolean(b?.freeRead);
  $("b-kids").checked = Boolean(b?.kidsFriendly);
  $("b-published").checked = b ? b.published !== false : true;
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

  const payload = {
    title,
    authorName: $("b-author").value.trim(),
    partnerId,
    isCurriculum,
    category: $("b-category").value.trim(),
    format: $("b-format").value || "pdf",
    fileUrl: $("b-file-url").value.trim(),
    externalId: $("b-external-id").value.trim(),
    coverUrl: $("b-cover-url").value.trim(),
    summary: $("b-summary").value.trim(),
    freeRead: isCurriculum ? true : $("b-free").checked,
    kidsFriendly: $("b-kids").checked,
    published: $("b-published").checked,
    trashed: false,
    updatedAt: serverTimestamp()
  };

  try {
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
   11. الاشتراكات وأكواد التفعيل والمسابقات
   ========================================================================== */

function renderSubscriptionsAndCoupons() {
  const subsEl = $("subs-list");
  const now = Date.now();

  if (subsEl) {
    subsEl.innerHTML = state.subscriptions.length
      ? state.subscriptions.map((s) => {
          const pName = s.scope === "all" ? "اشتراك موحد (الكل)" : (getPartnerById(s.partnerId)?.name || s.partnerId || "شريك");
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
    showToast("تم تفعيل الاشتراك", `أصبح الحساب ${email} نشطاً فوراً في تطبيق ص.`, "success");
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
   12. هوية التطبيق والألوان + حسابات الإدارة الاحتياطية + دليل الربط
   ========================================================================== */

function populateBrandingForm() {
  const s = state.appSettings || {};
  const t = { ...DEFAULT_THEME, ...(s.theme || {}) };
  const soc = s.socialLinks || {};

  $("set-app-name").value = s.appName || "ص";
  $("set-default-devices").value = Number(s.defaultMaxDevices) || 5;
  $("set-logo-url").value = s.logoUrl || "";
  $("set-icon-url").value = s.iconUrl || "";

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
  $("soc-telegram").value = soc.telegram || "";
  $("soc-youtube").value = soc.youtube || "";
}

async function saveBrandingForm(e) {
  e.preventDefault();
  const payload = {
    appName: $("set-app-name").value.trim() || "ص",
    defaultMaxDevices: Math.max(1, Number($("set-default-devices").value) || 5),
    logoUrl: $("set-logo-url").value.trim(),
    iconUrl: $("set-icon-url").value.trim(),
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
      telegram: $("soc-telegram").value.trim(),
      youtube: $("soc-youtube").value.trim()
    },
    updatedAt: serverTimestamp()
  };

  try {
    await setDoc(doc(db, "settings", "app"), payload, { merge: true });
    state.appSettings = { ...state.appSettings, ...payload };
    populateGuideTemplates();
    showToast("تم حفظ هوية التطبيق", "ستظهر التغييرات فوراً عند فتح تطبيق ص.", "success");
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
  const invite = [
    `السلام عليكم ورحمة الله،`,
    `يسعدنا دعوتكم للانضمام إلى منصة القراءة الرقمية المستقلة «${appName}»؛ لنوفّر لقرّائكم تجربة قراءة فائقة النظافة لملفات EPUB و PDF مع دعم القراءة بدون إنترنت والتقييمات والمتابعة الفورية لإصداراتكم.`,
    ``,
    `للبدء السريع نحتاج منكم:`,
    `1) شعار دار النشر/المكتبة بمقاس مربع (1:1) ونبذة تعريفية ورابط موقعكم.`,
    `2) عدد الأجهزة المسموح بها لكل مشترك لديكم (الافتراضي 5 أجهزة).`,
    `3) رابط التحقق من الاشتراكات (Verify URL) ورابط جسر الملفات (إن وجد).`,
    ``,
    `ملاحظة: يلتزم تطبيق «${appName}» بسياسة فك ارتباط عادلة تحفظ وصول المشتركين الحاليين حتى نهاية مدة اشتراكهم.`
  ].join("\n");

  const tech = [
    `=== SAAD PLATFORM PARTNER API SPEC ===`,
    ``,
    `1) Subscription Verification Endpoint (Verify URL):`,
    `   Method : GET`,
    `   URL    : https://YOUR-DOMAIN/verify?email={reader_email}`,
    `   CORS   : Access-Control-Allow-Origin: *`,
    `   JSON Response:`,
    `   {`,
    `     "active": true,`,
    `     "expiresAt": "2027-12-31T23:59:59Z",`,
    `     "ownedBookIds": ["book_id_1", "book_id_2"]`,
    `   }`,
    ``,
    `2) Protected Book Stream Endpoint (Bridge URL — Optional):`,
    `   Method : GET`,
    `   URL    : https://YOUR-BRIDGE/read?bookId={externalId}`,
    `   Header : Authorization: Bearer <Firebase_ID_Token>`,
    `   Response Headers:`,
    `     Content-Type: application/pdf  (or application/epub+zip)`,
    `     X-Book-Format: pdf             (or epub)`,
    `     Access-Control-Allow-Origin: *`,
    `     Access-Control-Expose-Headers: X-Book-Format`
  ].join("\n");

  if ($("guide-invite-template")) $("guide-invite-template").textContent = invite;
  if ($("guide-tech-template")) $("guide-tech-template").textContent = tech;
}

function renderAll() {
  populatePartnerSelects();
  renderOverview();
  renderPartners();
  renderCurricula();
  renderBooksAdmin();
  renderSubscriptionsAndCoupons();
  renderBackupAdmins();
}

/* ==========================================================================
   13. ربط كافة الأحداث والتفاعلات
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

  // الشركاء والمكتبات والمناهج
  $("btn-quick-add-partner")?.addEventListener("click", () => openPartnerModal(null, { type: "publisher", isSaadOwned: false }));
  $("btn-add-saad-lib")?.addEventListener("click", () => openPartnerModal(null, { type: "library", isSaadOwned: true }));
  $("btn-add-ext-partner")?.addEventListener("click", () => openPartnerModal(null, { type: "publisher", isSaadOwned: false }));
  $("btn-add-curriculum")?.addEventListener("click", () => openPartnerModal(null, { type: "curriculum", isSaadOwned: true }));

  $$("[data-pfilter]").forEach((btn) => {
    btn.addEventListener("click", () => { state.partnerFilter = btn.dataset.pfilter; renderPartners(); });
  });

  $("p-type")?.addEventListener("change", togglePartnerCurriculumFields);
  $("btn-regen-api-key")?.addEventListener("click", () => {
    $("p-api-key").value = generateApiKey();
    showToast("تم توليد مفتاح API جديد", "تذكّر الضغط على حفظ بيانات الشريك لاعتماده.", "info", 2600);
  });
  $("form-partner")?.addEventListener("submit", savePartnerForm);

  // الكتب
  $("btn-open-add-book")?.addEventListener("click", () => openBookModal(null));
  $("books-search-input")?.addEventListener("input", renderBooksAdmin);
  $("books-partner-filter")?.addEventListener("change", renderBooksAdmin);
  $("form-book")?.addEventListener("submit", saveBookForm);

  // الاشتراكات والأكواد
  $("sub-scope")?.addEventListener("change", (e) => {
    $("sub-partner-field")?.classList.toggle("hidden", e.target.value === "all");
  });
  $("cp-scope")?.addEventListener("change", (e) => {
    $("cp-partner-field")?.classList.toggle("hidden", e.target.value === "all");
  });
  $("form-grant-sub")?.addEventListener("submit", handleGrantSubscription);
  $("form-create-coupon")?.addEventListener("submit", handleCreateCoupon);

  // الهوية والألوان
  $("col-glass-alpha")?.addEventListener("input", (e) => {
    $("val-glass-alpha").textContent = `${e.target.value}%`;
  });
  $("btn-reset-theme")?.addEventListener("click", () => {
    state.appSettings.theme = { ...DEFAULT_THEME };
    populateBrandingForm();
    showToast("تمت استعادة ألوان ص الافتراضية", "اضغط «حفظ كافة الإعدادات» لتطبيقها.", "info");
  });
  $("form-branding")?.addEventListener("submit", saveBrandingForm);

  // رفع وضغط الصور (شعار التطبيق، الأيقونة المربعة، شعار الشريك، غلاف الكتاب)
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

  // الحسابات الاحتياطية ودليل الربط
  $("form-add-backup-admin")?.addEventListener("submit", handleAddBackupAdmin);
  $("btn-copy-invite-text")?.addEventListener("click", () => copyToClipboard($("guide-invite-template")?.textContent || "", "تم نسخ رسالة الدعوة"));
  $("btn-copy-tech-spec")?.addEventListener("click", () => copyToClipboard($("guide-tech-template")?.textContent || "", "تم نسخ المواصفات التقنية"));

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
      "[data-copy-partner-key],[data-copy-partner-guide],[data-edit-partner],[data-del-partner],[data-edit-book],[data-del-book],[data-toggle-sub],[data-del-sub],[data-copy-coupon],[data-toggle-coupon],[data-del-coupon],[data-del-backup-admin]"
    );
    if (!el) return;

    if (el.dataset.copyPartnerKey) {
      const p = getPartnerById(el.dataset.copyPartnerKey);
      if (p?.apiKey) copyToClipboard(p.apiKey, "تم نسخ مفتاح API");
      return;
    }

    if (el.dataset.copyPartnerGuide) {
      const p = getPartnerById(el.dataset.copyPartnerGuide);
      if (p) copyToClipboard(buildPartnerOnboardingMessage(p), `تم نسخ دليل الربط الخاص بـ «${p.name}»`);
      return;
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
      return askConfirm("حذف كتاب", `سيتم حذف «${b.title}» نهائياً من كتالوج ص.`, async () => {
        await deleteDoc(doc(db, "books", b.id));
        await loadAllAdminData();
        showToast("تم حذف الكتاب", "", "info");
      });
    }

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
   14. التشغيل (Bootstrap)
   ========================================================================== */

bindEvents();
getRedirectResult(auth).catch(() => {});
onAuthStateChanged(auth, verifyAdminAccess);
