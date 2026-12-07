/**
 * لوحة تحكم منصة «ص» — وحدة الهوية والتطبيقات والإدارة والسياسة (js/settings-apps.js)
 * - إدارة قسم «تطبيقات منصة ص» المستقلة (صاد بودكاست، صاد بلاير، قارئ صاد...)
 * - حفظ الهوية والنظام الزجاجي والتحديث الذاتي ومصدر التحميل في مصدر موحّد (settings/app + مزامنة settings/platform_v4)
 * - رفع الشعار الموحد مباشرة إلى R2 عبر saad-bridge
 * - إدارة الحسابات الاحتياطية، محرر سياسة الشركاء، وكود API القياسي
 */

import {
  state,
  db,
  doc,
  setDoc,
  serverTimestamp,
  PRIMARY_FOUNDER,
  DEFAULT_SAAD_BRIDGE_URL,
  DEFAULT_PUBLIC_DOMAIN,
  DEFAULT_ANDROID_PACKAGE,
  DEFAULT_THEME,
  DEFAULT_PARTNERS_POLICY,
  $,
  escapeHtml,
  normalizeEmail,
  getSaadBridgeUrl,
  getPublicDomain,
  buildPartnerPushSnippet,
  compressImageFile,
  showToast,
  copyToClipboard,
  openModal,
  closeAllModals,
  askConfirm,
  withLock,
  writeAuditLog
} from "./firebase-core.js";

export function createSettingsAppsModule({ reloadAll }) {
  function getSaadAppsList() {
    return Array.isArray(state.appSettings?.saadApps) ? state.appSettings.saadApps : [];
  }

  function renderSaadApps() {
    const listEl = $("saad-apps-list");
    if (!listEl) return;
    const apps = getSaadAppsList();

    if (!apps.length) {
      listEl.innerHTML = `<div class="empty-state">لم تُضف تطبيقات مستقلة بعد. اضغط «إضافة تطبيق» لإدراج تطبيقاتك المستقبلية في إعدادات المستخدمين.</div>`;
      return;
    }

    listEl.innerHTML = apps.map((a) => {
      const isImg = String(a.icon || "").startsWith("http") || String(a.icon || "").startsWith("data:");
      return `
        <article class="partner-card glass-panel">
          <div class="partner-card-head">
            <div class="author-default-avatar">
              ${isImg ? `<img src="${escapeHtml(a.icon)}" alt="${escapeHtml(a.name)}">` : `<span class="ms-icon">${escapeHtml(a.icon || "apps")}</span>`}
            </div>
            <div class="partner-head-meta">
              <h4 class="safe-text">${escapeHtml(a.name)}</h4>
              <span class="pill-tag ${a.status === "coming_soon" ? "pill-warn" : "pill-ok"}">${a.status === "coming_soon" ? "قريباً" : "متاح للتحميل"}</span>
            </div>
          </div>
          <p class="field-hint safe-text">${escapeHtml(a.desc || "")}</p>
          ${a.url ? `<span class="field-hint safe-text" dir="ltr" style="text-align:right;">${escapeHtml(a.url)}</span>` : ""}
          <div class="partner-card-actions">
            <button type="button" class="btn btn-soft btn-xs" data-edit-saad-app="${escapeHtml(a.id)}">تعديل</button>
            <button type="button" class="btn btn-danger btn-xs" data-del-saad-app="${escapeHtml(a.id)}">حذف</button>
          </div>
        </article>`;
    }).join("");
  }

  function populateBrandingForm() {
    const s = state.appSettings || {};
    const t = { ...DEFAULT_THEME, ...(s.theme || {}) };
    const soc = s.socialLinks || {};

    if ($("set-app-name")) $("set-app-name").value = s.appName || "ص";
    if ($("set-default-devices")) $("set-default-devices").value = Number(s.defaultMaxDevices) || 5;
    if ($("set-default-preview-pct")) $("set-default-preview-pct").value = s.defaultPreviewPercent ?? 10;
    if ($("set-tagline")) $("set-tagline").value = s.tagline || "";
    if ($("set-saad-bridge-url")) $("set-saad-bridge-url").value = s.saadBridgeUrl || s.bridgeUrl || DEFAULT_SAAD_BRIDGE_URL;
    if ($("set-logo-url")) $("set-logo-url").value = s.logoUrl || "";
    if ($("set-icon-url")) $("set-icon-url").value = s.iconUrl || "";

    if ($("set-public-domain")) $("set-public-domain").value = s.publicDomain || s.webAppUrl || DEFAULT_PUBLIC_DOMAIN;
    if ($("set-download-source")) $("set-download-source").value = s.downloadSource || "direct_apk";
    if ($("set-app-download-url")) $("set-app-download-url").value = s.appDownloadUrl || s.apkUrl || "";
    if ($("set-latest-ver-name")) $("set-latest-ver-name").value = s.latestVersionName || s.latestVersion || "5.0.0";
    if ($("set-latest-ver-code")) $("set-latest-ver-code").value = Number(s.latestVersionCode) || 5;
    if ($("set-release-notes")) $("set-release-notes").value = s.releaseNotes || "";
    if ($("set-force-update")) $("set-force-update").checked = Boolean(s.forceUpdate);
    if ($("set-support-whatsapp")) $("set-support-whatsapp").value = s.supportWhatsapp || "";
    if ($("set-support-email")) $("set-support-email").value = s.supportEmail || "";
    if ($("set-google-cid")) $("set-google-cid").value = s.googleWebClientId || "";
    if ($("set-android-pkg")) $("set-android-pkg").value = s.androidPackageName || DEFAULT_ANDROID_PACKAGE;
    if ($("set-android-sha256")) $("set-android-sha256").value = s.androidSha256 || "";

    if ($("col-brand")) $("col-brand").value = t.brand;
    if ($("col-accent")) $("col-accent").value = t.accent;
    if ($("col-ink")) $("col-ink").value = t.ink;
    if ($("col-inkSec")) $("col-inkSec").value = t.inkSec;
    if ($("col-bg")) $("col-bg").value = t.bg;
    if ($("col-bgAlt")) $("col-bgAlt").value = t.bgAlt;
    if ($("col-orb1")) $("col-orb1").value = t.orb1;
    if ($("col-orb2")) $("col-orb2").value = t.orb2;
    if ($("col-orb3")) $("col-orb3").value = t.orb3;
    if ($("col-glass-alpha")) $("col-glass-alpha").value = Number(t.glassAlpha) || 72;
    if ($("val-glass-alpha")) $("val-glass-alpha").textContent = `${Number(t.glassAlpha) || 72}%`;
    if ($("col-animated-bg")) $("col-animated-bg").checked = t.animatedBg !== false;

    if ($("soc-x")) $("soc-x").value = soc.x || "";
    if ($("soc-instagram")) $("soc-instagram").value = soc.instagram || "";
    if ($("soc-facebook")) $("soc-facebook").value = soc.facebook || "";
    if ($("soc-tiktok")) $("soc-tiktok").value = soc.tiktok || "";
    if ($("soc-telegram")) $("soc-telegram").value = soc.telegram || s.telegramUrl || "";
    if ($("soc-youtube")) $("soc-youtube").value = soc.youtube || "";

    if ($("set-partners-policy")) {
      $("set-partners-policy").value = String(s.partnersPolicy || "").trim() || DEFAULT_PARTNERS_POLICY;
    }
    if ($("guide-tech-template")) {
      $("guide-tech-template").textContent = buildPartnerPushSnippet();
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

  function render() {
    renderSaadApps();
    populateBrandingForm();
    renderBackupAdmins();
  }

  async function testBridgeConnection() {
    const url = ($("set-saad-bridge-url")?.value || "").trim().replace(/\/+$/, "") || DEFAULT_SAAD_BRIDGE_URL;
    const btn = $("btn-test-bridge");
    const statusEl = $("bridge-health-status");
    await withLock("test_bridge", btn, async () => {
      if (statusEl) statusEl.textContent = "جاري فحص الاتصال بالجسر السحابي...";
      try {
        const res = await fetch(`${url}/health`);
        const d = await res.json().catch(() => ({}));
        if (!res.ok || !d.ok) throw new Error(d.error || `رمز ${res.status}`);
        const msg = `متصل بنجاح (v${d.version || "5"}) · R2: ${d.r2Bound ? "مربوط" : "غير مربوط"} · FCM: ${d.privateKeyValidFormat ? "صالح" : "غير مضبوط"}.`;
        if (statusEl) statusEl.textContent = msg;
        showToast("الجسر السحابي متصل", msg, "success", 3600);
      } catch (err) {
        if (statusEl) statusEl.textContent = `تعذّر الوصول: ${err.message}`;
        showToast("فشل فحص الجسر", err.message, "error");
      }
    });
  }

  async function uploadLogoToR2OrDataUrl(file, targetInputId, maxW, maxH, square) {
    if (!file) return;
    // نرفع الشعار الموحد والأيقونة مباشرة لـ R2 إن أمكن ليسحبها Android Actions تلقائياً كرابط HTTPS
    if ((targetInputId === "set-logo-url" || targetInputId === "set-icon-url") && state.user) {
      try {
        const token = await state.user.getIdToken();
        const fd = new FormData();
        fd.append("file", file);
        fd.append("folder", "branding");
        const res = await fetch(`${getSaadBridgeUrl()}/upload`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: fd
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.url) {
          $(targetInputId).value = data.url;
          showToast("تم رفع الشعار إلى R2", "اضغط «حفظ كافة الإعدادات» لتعميمه فوراً.", "success");
          return;
        }
      } catch { /* fallback to compressed DataURL */ }
    }

    try {
      const dataUrl = await compressImageFile(file, maxW, maxH, square, 0.80);
      $(targetInputId).value = dataUrl;
      showToast("تمت معالجة الصورة بنجاح", "جاهزة للحفظ.", "success", 2000);
    } catch (err) {
      showToast("تعذّر معالجة الصورة", err.message, "error");
    }
  }

  async function saveBrandingForm(e) {
    e.preventDefault();
    const btn = e.submitter || $("form-branding")?.querySelector('[type="submit"]');
    await withLock("save_branding", btn, async () => {
      const bridgeUrl = ($("set-saad-bridge-url")?.value || "").trim().replace(/\/+$/, "") || DEFAULT_SAAD_BRIDGE_URL;
      const publicDomain = ($("set-public-domain")?.value || "").trim().replace(/\/+$/, "") || DEFAULT_PUBLIC_DOMAIN;
      const apkUrl = ($("set-app-download-url")?.value || "").trim();
      const logoUrl = ($("set-logo-url")?.value || "").trim();
      const latestVersionName = ($("set-latest-ver-name")?.value || "5.0.0").trim();
      const latestVersionCode = Math.max(1, Number($("set-latest-ver-code")?.value) || 5);
      const releaseNotes = ($("set-release-notes")?.value || "").trim();
      const forceUpdate = Boolean($("set-force-update")?.checked);
      const downloadSource = $("set-download-source")?.value || "direct_apk";
      const tagline = ($("set-tagline")?.value || "").trim();

      const payload = {
        appName: $("set-app-name").value.trim() || "ص",
        defaultMaxDevices: Math.max(1, Number($("set-default-devices").value) || 5),
        defaultPreviewPercent: Math.min(35, Math.max(0, Number($("set-default-preview-pct")?.value ?? 10) || 0)),
        tagline,
        saadBridgeUrl: bridgeUrl,
        bridgeUrl,
        publicDomain,
        webAppUrl: publicDomain,
        downloadSource,
        logoUrl,
        iconUrl: $("set-icon-url").value.trim(),
        appDownloadUrl: apkUrl,
        apkUrl,
        latestVersionName,
        latestVersion: latestVersionName,
        latestVersionCode,
        releaseNotes,
        forceUpdate,
        supportWhatsapp: ($("set-support-whatsapp")?.value || "").trim(),
        supportEmail: ($("set-support-email")?.value || "").trim(),
        googleWebClientId: ($("set-google-cid")?.value || "").trim(),
        androidPackageName: ($("set-android-pkg")?.value || "").trim() || DEFAULT_ANDROID_PACKAGE,
        androidSha256: ($("set-android-sha256")?.value || "").trim(),
        telegramUrl: $("soc-telegram").value.trim(),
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

      if (logoUrl !== state.appSettings?.logoUrl) payload.logoUpdatedAt = Date.now();

      try {
        await setDoc(doc(db, "settings", "app"), payload, { merge: true });
        // مزامنة تلقائية مع settings/platform_v4 لتوافق سحب الشعار في GitHub Actions للأندرويد
        await setDoc(doc(db, "settings", "platform_v4"), {
          bridgeUrl,
          publicDomain,
          downloadSource,
          apkUrl,
          latestVersion: latestVersionName,
          latestVersionCode,
          releaseNotes,
          forceUpdate,
          logoUrl,
          tagline,
          updatedAt: serverTimestamp()
        }, { merge: true });

        state.appSettings = { ...state.appSettings, ...payload };
        await writeAuditLog("حفظ إعدادات الهوية والتحديث", payload.appName, `v${latestVersionName}`);
        showToast("تم حفظ وتعميم الإعدادات", "تنعكس الهوية والتحديثات فوراً في الموقع والتطبيق.", "success");
      } catch (err) {
        showToast("تعذّر الحفظ", err.message, "error");
      }
    });
  }

  function openSaadAppModal(appId = "") {
    const existing = appId ? getSaadAppsList().find((a) => a.id === appId) : null;
    $("modal-app-item-title").textContent = existing ? `تعديل: ${existing.name}` : "إضافة تطبيق مستقل";
    $("sa-id").value = existing?.id || "";
    $("sa-name").value = existing?.name || "";
    $("sa-status").value = existing?.status || "active";
    $("sa-desc").value = existing?.desc || "";
    $("sa-icon").value = existing?.icon || "podcasts";
    $("sa-url").value = existing?.url || "";
    openModal("modal-app-item");
  }

  async function saveSaadAppItem(e) {
    e.preventDefault();
    const btn = e.submitter || $("form-app-item")?.querySelector('[type="submit"]');
    await withLock("save_saad_app", btn, async () => {
      const id = $("sa-id").value.trim() || `app_${Date.now().toString(36)}`;
      const item = {
        id,
        name: $("sa-name").value.trim(),
        status: $("sa-status").value || "active",
        desc: $("sa-desc").value.trim(),
        icon: $("sa-icon").value.trim() || "apps",
        url: $("sa-url").value.trim()
      };
      if (!item.name) return;

      const list = [...getSaadAppsList()];
      const idx = list.findIndex((x) => x.id === id);
      if (idx >= 0) list[idx] = item;
      else list.push(item);

      await setDoc(doc(db, "settings", "app"), { saadApps: list, updatedAt: serverTimestamp() }, { merge: true });
      state.appSettings.saadApps = list;
      await writeAuditLog("تحديث تطبيقات منصة ص", item.name);
      closeAllModals();
      renderSaadApps();
      showToast("تم حفظ التطبيق", "يظهر الآن تلقائياً في قسم «تطبيقات منصة ص».", "success");
    });
  }

  async function handleAddBackupAdmin(e) {
    e.preventDefault();
    const email = normalizeEmail($("input-backup-email").value);
    if (!email || !email.includes("@")) return;
    if (email === PRIMARY_FOUNDER) return showToast("موجود بالفعل", "هذا هو بريدك الأساسي المثبّت دائماً.", "info");
    if (state.backupAdmins.includes(email)) return showToast("البريد مضاف مسبقاً", "", "info");

    const next = [...state.backupAdmins, email];
    await setDoc(doc(db, "settings", "access"), {
      primaryFounder: PRIMARY_FOUNDER,
      backupAdmins: next,
      updatedAt: serverTimestamp()
    }, { merge: true });
    state.backupAdmins = next;
    $("input-backup-email").value = "";
    await writeAuditLog("إضافة بريد إداري احتياطي", email);
    renderBackupAdmins();
    showToast("تمت إضافة البريد الاحتياطي", "", "success");
  }

  function bind() {
    $("btn-add-saad-app")?.addEventListener("click", () => openSaadAppModal(""));
    $("form-app-item")?.addEventListener("submit", saveSaadAppItem);

    $("btn-test-bridge")?.addEventListener("click", testBridgeConnection);
    $("btn-copy-app-smart-link")?.addEventListener("click", () => {
      copyToClipboard(getPublicDomain(), "تم نسخ رابط منصة ص الرسمي");
    });

    $("col-glass-alpha")?.addEventListener("input", (e) => {
      $("val-glass-alpha").textContent = `${e.target.value}%`;
    });
    $("btn-reset-theme")?.addEventListener("click", () => {
      state.appSettings.theme = { ...DEFAULT_THEME };
      populateBrandingForm();
      showToast("تمت استعادة ألوان ص الافتراضية", "اضغط «حفظ كافة الإعدادات» لاعتمادها.", "info");
    });
    $("form-branding")?.addEventListener("submit", saveBrandingForm);

    // ربط أزرار رفع الصور في كافة النوافذ
    const bindUpload = (btnId, inputId, targetId, w, h, sq) => {
      $(btnId)?.addEventListener("click", () => $(inputId)?.click());
      $(inputId)?.addEventListener("change", async (e) => {
        const f = e.target.files?.[0];
        if (f) await uploadLogoToR2OrDataUrl(f, targetId, w, h, sq);
        e.target.value = "";
      });
    };
    bindUpload("btn-upload-app-logo", "input-logo-upload", "set-logo-url", 280, 120, false);
    bindUpload("btn-upload-app-icon", "input-icon-upload", "set-icon-url", 256, 256, true);
    bindUpload("btn-upload-partner-logo", "input-partner-logo-upload", "p-logo", 200, 200, true);
    bindUpload("btn-upload-book-cover", "input-book-cover-upload", "b-cover-url", 320, 460, false);
    bindUpload("btn-upload-author-photo", "input-author-photo-upload", "a-photo", 240, 240, true);

    // الإدارة الاحتياطية وسياسة الشركاء وكود API
    $("form-add-backup-admin")?.addEventListener("submit", handleAddBackupAdmin);
    $("form-partners-policy")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const text = ($("set-partners-policy")?.value || "").trim();
      if (!text) return;
      await setDoc(doc(db, "settings", "app"), { partnersPolicy: text, updatedAt: serverTimestamp() }, { merge: true });
      state.appSettings.partnersPolicy = text;
      showToast("تم حفظ سياسة الشركاء", "", "success");
    });
    $("btn-reset-policy")?.addEventListener("click", () => {
      if ($("set-partners-policy")) $("set-partners-policy").value = DEFAULT_PARTNERS_POLICY;
      showToast("تمت استعادة الصياغة الافتراضية", "اضغط «حفظ سياسة الشركاء» لاعتمادها.", "info");
    });
    $("btn-copy-policy-link")?.addEventListener("click", () => {
      copyToClipboard(`${getSaadBridgeUrl()}/go/partners-policy`, "تم نسخ رابط سياسة الشركاء");
    });
    $("btn-copy-tech-spec")?.addEventListener("click", () => {
      copyToClipboard($("guide-tech-template")?.textContent || "", "تم نسخ كود الربط القياسي");
    });
  }

  async function handleDelegatedClick(el) {
    if (el.dataset.editSaadApp) {
      openSaadAppModal(el.dataset.editSaadApp);
      return true;
    }
    if (el.dataset.delSaadApp) {
      const id = el.dataset.delSaadApp;
      askConfirm("حذف التطبيق من القائمة", "سيُزال هذا التطبيق من قسم «تطبيقات منصة ص».", async () => {
        const next = getSaadAppsList().filter((a) => a.id !== id);
        await setDoc(doc(db, "settings", "app"), { saadApps: next, updatedAt: serverTimestamp() }, { merge: true });
        state.appSettings.saadApps = next;
        renderSaadApps();
        showToast("تم حذف التطبيق", "", "info");
      });
      return true;
    }
    if (el.dataset.delBackupAdmin) {
      const target = el.dataset.delBackupAdmin;
      askConfirm("إزالة بريد احتياطي", `سيُفقد الحساب (${target}) صلاحية الدخول للوحة التحكم.`, async () => {
        const next = state.backupAdmins.filter((em) => em !== target);
        await setDoc(doc(db, "settings", "access"), {
          primaryFounder: PRIMARY_FOUNDER,
          backupAdmins: next,
          updatedAt: serverTimestamp()
        }, { merge: true });
        state.backupAdmins = next;
        await writeAuditLog("إزالة بريد احتياطي", target);
        renderBackupAdmins();
        showToast("تمت إزالة البريد الاحتياطي", "", "info");
      });
      return true;
    }
    return false;
  }

  return { render, bind, handleDelegatedClick };
}
