/**
 * لوحة تحكم منصة «ص» (saad-admin) — المنسّق الرئيسي المعياري v5.0
 * يربط جميع الوحدات المستقلة داخل مجلد js/ ببيئة نظيفة وموحدة دون أي تداخل.
 */

import {
  auth,
  db,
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
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  PRIMARY_FOUNDER,
  TAB_META,
  state,
  $,
  $$,
  normalizeEmail,
  toMs,
  showToast,
  closeAllModals
} from "./js/firebase-core.js";

import { createOverviewModule } from "./js/overview.js";
import { createPartnersBillingModule } from "./js/partners-billing.js";
import { createBooksModule } from "./js/books.js";
import { createAuthorsVerifyModule } from "./js/authors-verify.js";
import { createModerationModule } from "./js/tweets-moderation.js";
import { createSubscriptionsModule } from "./js/subscriptions.js";
import { createNotificationsModule } from "./js/notifications.js";
import { createSettingsAppsModule } from "./js/settings-apps.js";

/* ==========================================================================
   1. تهيئة الوحدات المستقلة
   ========================================================================== */

let booksMod;
const overviewMod = createOverviewModule();
const partnersMod = createPartnersBillingModule({
  reloadAll: () => loadAllAdminData(),
  onOpenBookModalForPartner: (partnerId) => booksMod?.openBookModal(null, partnerId)
});
booksMod = createBooksModule({ reloadAll: () => loadAllAdminData() });
const authorsMod = createAuthorsVerifyModule({ reloadAll: () => loadAllAdminData() });
const modMod = createModerationModule({ reloadAll: () => loadAllAdminData() });
const subsMod = createSubscriptionsModule({ reloadAll: () => loadAllAdminData() });
const notifsMod = createNotificationsModule({ reloadAll: () => loadAllAdminData() });
const settingsMod = createSettingsAppsModule({ reloadAll: () => loadAllAdminData() });

const allModules = [overviewMod, partnersMod, booksMod, authorsMod, modMod, subsMod, notifsMod, settingsMod];

/* ==========================================================================
   2. التنقل والمصادقة الإدارية
   ========================================================================== */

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
    $("auth-denied-email").textContent = `الحساب (${email}) غير مضاف في قائمة الإدارة المعتمدة.`;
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
  $("sidebar-role-badge").textContent = isFounder ? "المالك الأساسي" : "إداري احتياطي";

  await loadAllAdminData();
}

/* ==========================================================================
   3. تحميل جميع بيانات المنصة بالتوازي
   ========================================================================== */

async function loadAllAdminData() {
  try {
    const [
      appSnap,
      accessSnap,
      partnersSnap,
      booksSnap,
      authorsSnap,
      verifySnap,
      tweetsSnap,
      reportsSnap,
      ticketsSnap,
      subsSnap,
      couponsSnap,
      notifsSnap,
      auditSnap,
      eliteSnap
    ] = await Promise.all([
      getDoc(doc(db, "settings", "app")).catch(() => null),
      getDoc(doc(db, "settings", "access")).catch(() => null),
      getDocs(collection(db, "partners")).catch(() => null),
      getDocs(collection(db, "books")).catch(() => null),
      getDocs(collection(db, "authors")).catch(() => null),
      getDocs(collection(db, "verificationRequests")).catch(() => null),
      getDocs(query(collection(db, "tweets"), orderBy("createdAt", "desc"), limit(80))).catch(() => null),
      getDocs(collection(db, "reports")).catch(() => null),
      getDocs(collection(db, "supportTickets")).catch(() => null),
      getDocs(collection(db, "subscriptions")).catch(() => null),
      getDocs(collection(db, "coupons")).catch(() => null),
      getDocs(query(collection(db, "notifications"), orderBy("createdAt", "desc"), limit(25))).catch(() => null),
      getDocs(query(collection(db, "auditLogs"), orderBy("createdAt", "desc"), limit(25))).catch(() => null),
      getDocs(query(collection(db, "users"), where("canPost", "==", true))).catch(() => null)
    ]);

    state.appSettings = appSnap?.exists() ? appSnap.data() : {};
    state.backupAdmins = accessSnap?.exists() && Array.isArray(accessSnap.data().backupAdmins)
      ? accessSnap.data().backupAdmins.map(normalizeEmail).filter(Boolean)
      : [];

    const rawPartners = partnersSnap
      ? partnersSnap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((p) => p.trashed !== true)
      : [];

    await Promise.all(rawPartners.map(async (p) => {
      if (p.hostingMode === "external_api" || (!p.isSaadOwned && p.hostingMode !== "managed_hosted")) {
        try {
          const privSnap = await getDoc(doc(db, "partners", p.id, "private", "config"));
          p.apiKey = privSnap.exists() ? (privSnap.data().apiKey || "") : "";
        } catch { p.apiKey = ""; }
      }
    }));

    state.partners = rawPartners.sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt));
    state.books = booksSnap
      ? booksSnap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((b) => b.trashed !== true).sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt))
      : [];
    state.authors = authorsSnap
      ? authorsSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => String(a.name || "").localeCompare(String(b.name), "ar"))
      : [];
    state.verifyRequests = verifySnap
      ? verifySnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt))
      : [];
    state.tweets = tweetsSnap
      ? tweetsSnap.docs.map((d) => ({ id: d.id, ...d.data() }))
      : [];
    state.reports = reportsSnap
      ? reportsSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt))
      : [];
    state.tickets = ticketsSnap
      ? ticketsSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt))
      : [];
    state.subscriptions = subsSnap
      ? subsSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => toMs(b.updatedAt) - toMs(a.updatedAt))
      : [];
    state.coupons = couponsSnap
      ? couponsSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt))
      : [];
    state.notifications = notifsSnap
      ? notifsSnap.docs.map((d) => ({ id: d.id, ...d.data() }))
      : [];
    state.auditLogs = auditSnap
      ? auditSnap.docs.map((d) => ({ id: d.id, ...d.data() }))
      : [];
    state.eliteUsers = eliteSnap
      ? eliteSnap.docs.map((d) => ({ id: d.id, ...d.data() }))
      : [];

    renderAll();
  } catch (err) {
    showToast("تعذّر تحميل بيانات اللوحة", err.message, "error", 4500);
  }
}

function renderAll() {
  allModules.forEach((m) => m.render?.());
}

/* ==========================================================================
   4. ربط الأحداث العامة والمفوّض الموحّد
   ========================================================================== */

function bindGlobalEvents() {
  $("btn-admin-google-login")?.addEventListener("click", triggerAdminLogin);
  $("btn-auth-switch")?.addEventListener("click", triggerAdminLogin);
  $("btn-admin-logout")?.addEventListener("click", async () => {
    await signOut(auth);
    showToast("تم تسجيل الخروج", "", "info");
  });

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

  $$(".nav-item[data-tab]").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  $("btn-refresh-all")?.addEventListener("click", async () => {
    await loadAllAdminData();
    showToast("تم تحديث جميع البيانات", "", "success", 1800);
  });

  $("btn-confirm-yes")?.addEventListener("click", async () => {
    const cb = state.confirmCallback;
    closeAllModals();
    if (cb) await cb();
  });
  $$(".modal-close").forEach((b) => b.addEventListener("click", closeAllModals));
  $("modal-backdrop")?.addEventListener("click", (e) => { if (e.target === $("modal-backdrop")) closeAllModals(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeAllModals(); });

  allModules.forEach((m) => m.bind?.());

  document.addEventListener("click", async (e) => {
    const el = e.target.closest(
      "[data-copy-partner-key],[data-copy-partner-guide],[data-quick-add-book-for],[data-edit-partner],[data-open-ledger],[data-del-partner],[data-del-ledger-entry],[data-edit-book],[data-del-book],[data-open-verify],[data-edit-author-name],[data-copy-author-link],[data-del-author],[data-revoke-post-uid],[data-open-sanction],[data-resolve-report],[data-del-report],[data-hide-tweet],[data-pin-tweet],[data-toggle-hide-tweet],[data-del-tweet],[data-open-ticket],[data-toggle-sub],[data-del-sub],[data-copy-coupon],[data-toggle-coupon],[data-del-coupon],[data-quick-notify-book],[data-del-notif],[data-edit-saad-app],[data-del-saad-app],[data-del-backup-admin]"
    );
    if (!el) return;

    for (const mod of allModules) {
      if (mod.handleDelegatedClick && (await mod.handleDelegatedClick(el))) return;
    }
  });
}

bindGlobalEvents();
getRedirectResult(auth).catch(() => {});
onAuthStateChanged(auth, verifyAdminAccess);
