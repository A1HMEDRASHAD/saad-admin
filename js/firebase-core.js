/**
 * لوحة تحكم منصة «ص» — النواة المشتركة (js/firebase-core.js)
 * تضم إعدادات Firebase، الحالة المركزية، أدوات التوثيق والشارات الملوّنة،
 * قفل منع التكرار (Single-Flight Lock)، وسجل العمليات الإدارية (Audit Log).
 */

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
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  Timestamp,
  increment,
  arrayUnion,
  arrayRemove
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

export {
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
  onAuthStateChanged,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  Timestamp,
  increment,
  arrayUnion,
  arrayRemove
};

export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyDb6xRfUCCyU5fsV-_uKrZF6Xnxsaw7dSg",
  authDomain: "saad-app01.firebaseapp.com",
  projectId: "saad-app01",
  storageBucket: "saad-app01.firebasestorage.app",
  messagingSenderId: "645662863980",
  appId: "1:645662863980:web:ff7e2e4672eb726f3ede49",
  measurementId: "G-QGXBE05R19"
};

export const PRIMARY_FOUNDER = "rawialshamal@gmail.com";
export const DEFAULT_SAAD_BRIDGE_URL = "https://saad-bridge.a1hmedrashad.workers.dev";
export const DEFAULT_PUBLIC_DOMAIN = "https://a1hmedrashad.github.io/saad-app";
export const DEFAULT_ANDROID_PACKAGE = "com.saad.reader";

export const DEFAULT_THEME = {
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

export const DEFAULT_HOSTED_TIERS = [
  { sku: "saad_host_t1", label: "باقة رمزية 1", price: 1.99 },
  { sku: "saad_host_t2", label: "باقة رمزية 2", price: 2.99 },
  { sku: "saad_host_t3", label: "باقة قياسية", price: 4.99 },
  { sku: "saad_host_t4", label: "باقة موسّعة", price: 6.99 }
];

export const DEFAULT_PARTNERS_POLICY = `1. طبيعة الشراكة والاستضافة في منصة «ص»
توفّر منصة «ص» بيئة قراءة رقمية آمنة ومتكاملة لدور النشر والمكتبات الرقمية والمؤسسات التعليمية، بنموذجين مرنين: الربط التلقائي عبر API للدور الكبرى، أو الاستضافة المُدارة الكاملة على سحابة «ص» للدور التي لا تملك مواقع إلكترونية أو مطورين.

2. ما تقدّمه منصة «ص» للشريك
• صفحة مستقلة تحمل شعار الجهة ونبذتها وشارتها الرسمية وتغريداتها الأدبية وزر المتابعة بإشعارات فورية.
• حماية عرض الكتب داخل تطبيق الأندرويد مع تقييد عدد الأجهزة المسموح بها لكل مشترك.
• نظام محاسبة آلي شفاف للدور المستضافة يحسب إجمالي المبيعات والعمولات والصافي المستحق بدقة.
• إمكانية إصدار اشتراكات مجانية وأكواد ترويجية خاصة بإصدارات الدار وحدها.

3. حقوق الملكية والمسؤولية
• يقرّ الشريك بامتلاكه حقوق النشر الرقمية لجميع الأعمال المرفوعة عبر حسابه أو باسمه، ويتحمل المسؤولية القانونية الكاملة عنها.
• يُقيَّد اشتراك أي دار نشر أو مؤسسة بمراجعة وقراءة إصداراتها هي فقط دون الوصول لكتب الجهات الأخرى.

4. سياسة فك الارتباط العادل وحماية القراء
عند إنهاء الاستضافة لأي سبب، يُفعّل وضع «فك الارتباط التدريجي العادل»: تتوقف الاشتراكات الجديدة فوراً، وتبقى القراءة متاحة للمشتركين الحاليين حتى نهاية مدة اشتراكهم السارية حفاظاً على حقوق القراء.`;

export const TAB_META = {
  overview:      { title: "نظرة عامة والتنبيهات", sub: "حالة المنصة، تنبيهات الاستضافة، وسجل العمليات الإدارية" },
  partners:      { title: "الشركاء والمحاسبة", sub: "إدارة دور النشر المستضافة ومكتبات ص وشركاء API وكشوف الحساب" },
  curricula:     { title: "المناهج الدراسية", sub: "إدارة المناهج المعزولة وتقارير التقييمات التربوية حسب المدارس" },
  books:         { title: "كتالوج الكتب", sub: "الرفع المحمي إلى R2 وضبط البيع الفردي والنسخ الورقية والمعاينة" },
  authors:       { title: "المؤلفون والتوثيق", sub: "مراجعة طلبات التوثيق وربط المؤلفين بكتبهم ومنح صلاحية النشر" },
  moderation:    { title: "التغريدات والرقابة والدعم", sub: "مراجعة البلاغات، إدارة التغريدات، العقوبات المتدرجة، وتذاكر الدعم" },
  subscriptions: { title: "الاشتراكات والفوترة", sub: "إعدادات Google Play، المنح المباشر، وأكواد التفعيل والترويج" },
  notifications: { title: "الإشعارات الفورية", sub: "إرسال إشعارات FCM HTTP v1 الفورية وتتبع سجل الإرسال" },
  branding:      { title: "الهوية، التطبيقات، والتحديث", sub: "الشعار الموحد، قسم تطبيقات ص، التحديث الذاتي، والنظام الزجاجي" },
  access:        { title: "الإدارة والربط والسياسة", sub: "الحسابات الاحتياطية، محرر سياسة الشركاء، وكود API للمطورين" }
};

export const PARTNER_STATUS_LABELS = {
  active:            { text: "نشط", cls: "pill-ok" },
  disconnecting:     { text: "فك ارتباط عادل", cls: "pill-warn" },
  interrupted_tech:  { text: "توقف تقني مؤقت", cls: "pill-warn" },
  interrupted_legal: { text: "انقطاع تنظيمي", cls: "pill-danger" },
  suspended:         { text: "مخفي تماماً", cls: "pill-neutral" }
};

export const BADGE_META = {
  gold:    { label: "شارة ذهبية ملكية", cls: "seal-gold", icon: "verified" },
  blue:    { label: "شارة زرقاء", cls: "seal-blue", icon: "verified" },
  emerald: { label: "شارة زمردية", cls: "seal-emerald", icon: "verified" },
  purple:  { label: "شارة النخبة", cls: "seal-purple", icon: "verified" },
  none:    { label: "بدون شارة", cls: "pill-neutral", icon: "radio_button_unchecked" }
};

const fbApp = initializeApp(FIREBASE_CONFIG);
export const auth = getAuth(fbApp);
export const db = getFirestore(fbApp);

export const state = {
  user: null,
  isPrimaryFounder: false,
  backupAdmins: [],
  appSettings: {},
  partners: [],
  books: [],
  authors: [],
  verifyRequests: [],
  tweets: [],
  reports: [],
  tickets: [],
  subscriptions: [],
  coupons: [],
  notifications: [],
  auditLogs: [],
  eliteUsers: [],
  activeTab: "overview",
  partnerFilter: "all",
  verifyFilter: "pending",
  ticketFilter: "all",
  confirmCallback: null
};

export const $ = (id) => document.getElementById(id);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

export function escapeHtml(val) {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

export function normalizeNameKey(name) {
  return String(name || "")
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/\s+/g, " ");
}

export function getSaadBridgeUrl() {
  const raw = String(state.appSettings?.saadBridgeUrl || state.appSettings?.bridgeUrl || DEFAULT_SAAD_BRIDGE_URL).trim();
  return (raw || DEFAULT_SAAD_BRIDGE_URL).replace(/\/+$/, "");
}

export function getPublicDomain() {
  const raw = String(state.appSettings?.publicDomain || state.appSettings?.webAppUrl || DEFAULT_PUBLIC_DOMAIN).trim();
  return (raw || DEFAULT_PUBLIC_DOMAIN).replace(/\/+$/, "");
}

export function toMs(val) {
  if (!val) return 0;
  if (typeof val === "number") return val;
  if (val instanceof Date) return val.getTime();
  if (typeof val.toDate === "function") return val.toDate().getTime();
  if (typeof val.seconds === "number") return val.seconds * 1000;
  const parsed = Date.parse(val);
  return Number.isNaN(parsed) ? 0 : parsed;
}

export function formatDateAr(val) {
  const ms = toMs(val);
  if (!ms) return "غير محدد";
  try {
    return new Intl.DateTimeFormat("ar-SA", { year: "numeric", month: "short", day: "numeric" }).format(new Date(ms));
  } catch {
    return new Date(ms).toISOString().split("T")[0];
  }
}

export function formatDateTimeAr(val) {
  const ms = toMs(val);
  if (!ms) return "—";
  try {
    return new Intl.DateTimeFormat("ar-SA", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(ms));
  } catch {
    return new Date(ms).toLocaleString("ar-SA");
  }
}

export function formatBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1048576) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1048576).toFixed(2)} MB`;
}

export function formatMoney(amount) {
  const n = Number(amount) || 0;
  return `${n.toFixed(2)} $`;
}

export function toDateInputVal(val) {
  const ms = toMs(val);
  if (!ms) return "";
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function daysUntil(val) {
  const ms = toMs(val);
  if (!ms) return null;
  return Math.ceil((ms - Date.now()) / 86400000);
}

export function generateApiKey() {
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  return `saad_pk_${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

export function generateCouponCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let part = "";
  for (let i = 0; i < 6; i++) part += chars[Math.floor(Math.random() * chars.length)];
  return `SAAD-${part}`;
}

export function renderSealBadge(badgeType = "none", customLabel = "") {
  const meta = BADGE_META[badgeType] || BADGE_META.none;
  if (badgeType === "none" || !badgeType) return "";
  return `<span class="seal-badge ${meta.cls}"><span class="ms-icon">${meta.icon}</span><span>${escapeHtml(customLabel || meta.label)}</span></span>`;
}

export function parseHostedTiers(rawText = "") {
  const str = String(rawText || "").trim();
  if (!str) return [...DEFAULT_HOSTED_TIERS];
  const parsed = str.split(/\r?\n/).map((line) => {
    const [sku, label, price] = line.split("|").map((s) => String(s || "").trim());
    if (!sku) return null;
    return { sku, label: label || sku, price: Math.max(0, Number(price) || 0) };
  }).filter(Boolean);
  return parsed.length ? parsed : [...DEFAULT_HOSTED_TIERS];
}

export function getHostedTiers() {
  const saved = state.appSettings?.billing?.hostedTiers;
  if (Array.isArray(saved) && saved.length) return saved;
  return [...DEFAULT_HOSTED_TIERS];
}

export function showToast(title, msg = "", type = "info", duration = 3600) {
  const container = $("toast-container");
  if (!container) return;
  const el = document.createElement("div");
  el.className = `toast toast-${type}`;
  el.innerHTML = `
    <div>
      <div class="toast-title">${escapeHtml(title)}</div>
      ${msg ? `<div class="toast-msg">${escapeHtml(msg)}</div>` : ""}
    </div>
    <button type="button" class="toast-close" aria-label="إغلاق"><span class="ms-icon" style="font-size:17px;">close</span></button>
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

export async function copyToClipboard(text, successTitle = "تم النسخ بنجاح") {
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

export function compressImageFile(file, maxW = 240, maxH = 240, squareCrop = true, quality = 0.80) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");
        if (squareCrop) {
          const size = Math.min(img.width, img.height);
          canvas.width = maxW;
          canvas.height = maxH;
          ctx.drawImage(img, (img.width - size) / 2, (img.height - size) / 2, size, size, 0, 0, maxW, maxH);
        } else {
          const ratio = Math.min(maxW / img.width, maxH / img.height, 1);
          canvas.width = Math.round(img.width * ratio);
          canvas.height = Math.round(img.height * ratio);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        }
        URL.revokeObjectURL(url);
        let dataUrl = canvas.toDataURL("image/webp", quality);
        if (!dataUrl.startsWith("data:image/webp")) dataUrl = canvas.toDataURL("image/png", quality);
        resolve(dataUrl);
      } catch (err) {
        URL.revokeObjectURL(url);
        reject(err);
      }
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("تعذّر قراءة ملف الصورة.")); };
    img.src = url;
  });
}

export function openModal(id) {
  const backdrop = $("modal-backdrop");
  if (!backdrop) return;
  $$(".modal-dialog", backdrop).forEach((d) => d.classList.add("hidden"));
  const dialog = $(id);
  if (!dialog) return;
  backdrop.classList.remove("hidden");
  backdrop.setAttribute("aria-hidden", "false");
  dialog.classList.remove("hidden");
}

export function closeAllModals() {
  const backdrop = $("modal-backdrop");
  if (!backdrop) return;
  $$(".modal-dialog", backdrop).forEach((d) => d.classList.add("hidden"));
  backdrop.classList.add("hidden");
  backdrop.setAttribute("aria-hidden", "true");
  state.confirmCallback = null;
}

export function askConfirm(title, msg, onConfirm) {
  $("confirm-title").textContent = title;
  $("confirm-msg").textContent = msg;
  state.confirmCallback = onConfirm;
  openModal("modal-confirm");
}

/** قفل التنفيذ الفوري لمنع تكرار الضغط والإرسال عند بطء الشبكة */
const activeLocks = new Set();
export async function withLock(lockKey, btnEl, fn) {
  if (activeLocks.has(lockKey)) return;
  activeLocks.add(lockKey);
  if (btnEl) btnEl.disabled = true;
  try {
    return await fn();
  } finally {
    activeLocks.delete(lockKey);
    if (btnEl) btnEl.disabled = false;
  }
}

export async function writeAuditLog(action, target, details = "") {
  if (!state.user) return;
  try {
    await addDoc(collection(db, "auditLogs"), {
      actorEmail: normalizeEmail(state.user.email),
      actorName: state.user.displayName || "الإدارة",
      action,
      target,
      details,
      createdAt: serverTimestamp()
    });
  } catch { /* non-blocking */ }
}

export function getPartnerById(id) {
  return state.partners.find((p) => p.id === id) || null;
}

export function getFairDisconnectEndDate(partnerId) {
  const now = Date.now();
  let latestMs = 0;
  let activeCount = 0;
  state.subscriptions.forEach((s) => {
    if (s.active === false || s.partnerId !== partnerId) return;
    const expMs = toMs(s.expiresAt);
    if (s.lifetime || expMs > now) {
      activeCount += 1;
      if (expMs > latestMs) latestMs = expMs;
    }
  });
  return { activeCount, latestMs };
}

export function buildPartnerPushSnippet(partnerId = "PARTNER_ID", apiKey = "YOUR_SAAD_API_KEY") {
  return [
    `// كود الربط البرمجي القياسي مع منصة «ص» (Firestore REST Commit)`,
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
    `            paperbackUrl: { stringValue: String(book.paperbackUrl || "") },`,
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
    `}`
  ].join("\n");
}

export function buildPartnerOnboardingMessage(partner) {
  const appName = state.appSettings.appName || "ص";
  const maxDev = partner.maxDevices || state.appSettings.defaultMaxDevices || 5;
  const policyLink = `${getSaadBridgeUrl()}/go/partners-policy`;
  return [
    `مرحباً بكم شركاءنا في «${partner.name}».`,
    `تم تفعيل حسابكم للربط التلقائي مع منصة القراءة الرقمية «${appName}».`,
    ``,
    `بيانات الربط السرية الخاصة بكم:`,
    `- معرّف الشريك (Partner ID): ${partner.id}`,
    `- مفتاح الربط السري (API Key): ${partner.apiKey || "(أعد توليده من لوحة التحكم)"}`,
    `- الحد المعتمد للأجهزة لكل مشترك: ${maxDev} أجهزة`,
    `- سياسة الشركاء الرسمية: ${policyLink}`,
    ``,
    `كود الربط الجاهز للمبرمج:`,
    buildPartnerPushSnippet(partner.id, partner.apiKey || "YOUR_SAAD_API_KEY")
  ].join("\n");
}
