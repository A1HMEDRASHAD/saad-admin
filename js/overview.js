/**
 * لوحة تحكم منصة «ص» — وحدة نظرة عامة والتنبيهات وسجل العمليات (js/overview.js)
 */

import {
  state,
  db,
  doc,
  setDoc,
  serverTimestamp,
  $,
  escapeHtml,
  toMs,
  daysUntil,
  formatDateAr,
  formatDateTimeAr,
  getFairDisconnectEndDate,
  showToast,
  writeAuditLog
} from "./firebase-core.js";

export function createOverviewModule() {
  function render() {
    const generalPartners = state.partners.filter((p) => p.type !== "curriculum");
    const hostedPartners = generalPartners.filter((p) => p.hostingMode === "managed_hosted");
    const now = Date.now();
    const activeSubs = state.subscriptions.filter((s) => s.active !== false && (s.lifetime || toMs(s.expiresAt) > now));
    const pendingVerify = state.verifyRequests.filter((r) => !r.status || r.status === "pending");
    const openReports = state.reports.filter((r) => !r.status || r.status === "open");
    const openTickets = state.tickets.filter((t) => !t.status || t.status === "open");

    if ($("stat-partners")) $("stat-partners").textContent = generalPartners.length;
    if ($("stat-hosted")) $("stat-hosted").textContent = hostedPartners.length;
    if ($("stat-books")) $("stat-books").textContent = state.books.length;
    if ($("stat-verify-pending")) $("stat-verify-pending").textContent = pendingVerify.length;
    if ($("stat-tweets")) $("stat-tweets").textContent = state.tweets.length;
    if ($("stat-reports-open")) $("stat-reports-open").textContent = openReports.length;
    if ($("stat-subs")) $("stat-subs").textContent = activeSubs.length;
    if ($("stat-tickets")) $("stat-tickets").textContent = openTickets.length;

    const verifyBadge = $("nav-verify-badge");
    if (verifyBadge) {
      verifyBadge.textContent = pendingVerify.length;
      verifyBadge.classList.toggle("hidden", pendingVerify.length === 0);
    }

    const modCount = openReports.length + openTickets.length;
    const modBadge = $("nav-mod-badge");
    if (modBadge) {
      modBadge.textContent = modCount;
      modBadge.classList.toggle("hidden", modCount === 0);
    }

    const s = state.appSettings || {};
    if ($("quick-toggle-storefront")) $("quick-toggle-storefront").checked = s.webStorefrontEnabled !== false;
    if ($("quick-toggle-curricula")) $("quick-toggle-curricula").checked = s.curriculaEnabled === true;
    if ($("quick-toggle-id-verify")) $("quick-toggle-id-verify").checked = s.idVerificationEnabled !== false;
    if ($("quick-toggle-elite-post")) $("quick-toggle-elite-post").checked = s.elitePostingEnabled === true;

    renderPartnerAlerts();
    renderAuditLogs();
  }

  function renderPartnerAlerts() {
    const alerts = [];
    state.partners.forEach((p) => {
      if (p.status === "disconnecting") {
        const fair = getFairDisconnectEndDate(p.id);
        alerts.push({
          kind: "warn",
          icon: "hourglass_bottom",
          title: `فك ارتباط تدريجي عادل — ${p.name}`,
          msg: fair.activeCount > 0
            ? `توقفت الاشتراكات الجديدة. يتبقى ${fair.activeCount} مشترك نشط، وآخر اشتراك ينتهي في ${formatDateAr(fair.latestMs)}.`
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
            msg: `تاريخ التجديد المسجّل: ${formatDateAr(p.hostingExpiresAt)}.`,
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
            <strong>جميع الكيانات والشركاء في وضع مستقر</strong>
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
        <button type="button" class="btn btn-ghost btn-xs" data-edit-partner="${escapeHtml(a.partnerId)}">إدارة</button>
      </div>`).join("");
  }

  function renderAuditLogs() {
    const listEl = $("audit-logs-list");
    if (!listEl) return;
    const logs = state.auditLogs.slice(0, 8);
    if (!logs.length) {
      listEl.innerHTML = `<div class="empty-state">لا توجد عمليات مسجلة في السجل بعد.</div>`;
      return;
    }
    listEl.innerHTML = logs.map((l) => `
      <div class="item-row">
        <div class="item-row-info">
          <strong class="safe-text">${escapeHtml(l.action || "إجراء إداري")} — ${escapeHtml(l.target || "")}</strong>
          <span class="safe-text">${escapeHtml(l.details || "")} · ${escapeHtml(formatDateTimeAr(l.createdAt))}</span>
        </div>
        <span class="pill-tag pill-neutral">${escapeHtml(l.actorName || "الإدارة")}</span>
      </div>`).join("");
  }

  async function saveQuickSetting(key, val, toastTitle) {
    try {
      const patch = { [key]: val, updatedAt: serverTimestamp() };
      if (key === "curriculaEnabled") patch.enableCurriculum = val;
      await setDoc(doc(db, "settings", "app"), patch, { merge: true });
      state.appSettings[key] = val;
      await writeAuditLog("تبديل إعداد سريع", key, val ? "تفعيل" : "إيقاف");
      showToast(toastTitle, "", "info", 2400);
    } catch (err) {
      showToast("تعذّر حفظ الإعداد", err.message, "error");
    }
  }

  function bind() {
    $("quick-toggle-storefront")?.addEventListener("change", (e) => {
      saveQuickSetting("webStorefrontEnabled", e.target.checked, e.target.checked ? "تم فتح واجهة الويب العام للزوار" : "تم إغلاق واجهة الويب العام");
    });
    $("quick-toggle-curricula")?.addEventListener("change", (e) => {
      saveQuickSetting("curriculaEnabled", e.target.checked, e.target.checked ? "أُتيح خيار المنهج الدراسي في الإعدادات" : "أُخفي قسم المناهج الدراسية");
    });
    $("quick-toggle-id-verify")?.addEventListener("change", (e) => {
      saveQuickSetting("idVerificationEnabled", e.target.checked, e.target.checked ? "تم تفعيل التوثيق بالهوية الشخصية" : "تم قصر التوثيق على دور النشر فقط");
    });
    $("quick-toggle-elite-post")?.addEventListener("change", (e) => {
      saveQuickSetting("elitePostingEnabled", e.target.checked, e.target.checked ? "تم فتح النشر لنخبة النقاد المعتمدين" : "تم إغلاق النشر لغير المؤلفين والمؤسسات");
    });
  }

  return { render, bind };
}
