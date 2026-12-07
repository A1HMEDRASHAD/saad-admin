/**
 * لوحة تحكم منصة «ص» — وحدة التغريدات والرقابة والدعم (js/tweets-moderation.js)
 * - مراجعة بلاغات المستخدمين + ضبط حد الإخفاء التلقائي (Auto-Moderation)
 * - إدارة التغريدات: تثبيت عالمي أعلى الموجز، إخفاء / استعادة، أو حذف نهائي
 * - العقوبات المتدرجة: تنبيه رسمي، تقييد مؤقت (24 ساعة / 7 أيام / 30 يوماً)، سحب الشارة، أو رفع القيود
 * - تذاكر الدعم وطلبات تحديث المؤلفين وطلبات الشراكة
 */

import {
  state,
  db,
  collection,
  doc,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  Timestamp,
  $,
  $$,
  escapeHtml,
  normalizeNameKey,
  formatDateTimeAr,
  renderSealBadge,
  showToast,
  openModal,
  closeAllModals,
  askConfirm,
  withLock,
  writeAuditLog
} from "./firebase-core.js";

const TICKET_TYPE_LABELS = {
  support: { text: "دعم فني", cls: "pill-info" },
  author_update: { text: "تحديث بيانات كاتب", cls: "pill-accent" },
  partner_inquiry: { text: "طلب شراكة واستضافة", cls: "pill-ok" },
  bug: { text: "بلاغ خلل", cls: "pill-warn" }
};

const TICKET_STATUS_LABELS = {
  open: { text: "مفتوحة", cls: "pill-warn" },
  resolved: { text: "تمت المعالجة", cls: "pill-ok" },
  rejected: { text: "مرفوضة", cls: "pill-danger" }
};

export function createModerationModule({ reloadAll }) {
  function renderReports() {
    const listEl = $("reports-admin-list");
    if (!listEl) return;

    if ($("input-automod-threshold")) {
      $("input-automod-threshold").value = Number(state.appSettings?.autoModThreshold) || 5;
    }

    if (!state.reports.length) {
      listEl.innerHTML = `<div class="empty-state">لا توجد بلاغات رقابة حالياً.</div>`;
      return;
    }

    listEl.innerHTML = state.reports.map((r) => {
      const open = !r.status || r.status === "open";
      return `
        <article class="ticket-row glass-panel">
          <div class="ticket-row-main">
            <div class="ticket-row-head">
              <strong class="safe-text">بلاغ: ${escapeHtml(r.reason || "محتوى مخالف")}</strong>
              <span class="pill-tag pill-info">${escapeHtml(r.targetType || "tweet")}</span>
              <span class="pill-tag ${open ? "pill-danger" : "pill-ok"}">${open ? "مفتوح" : "مُعالج"}</span>
            </div>
            <span class="field-hint safe-text">المُبلّغ: ${escapeHtml(r.reporterEmail || "مستخدم")} · ${escapeHtml(formatDateTimeAr(r.createdAt))}</span>
            ${r.excerpt ? `<p class="field-hint safe-text" style="color:var(--ink-primary);">«${escapeHtml(String(r.excerpt).slice(0, 160))}»</p>` : ""}
          </div>
          <div class="inline-actions">
            ${r.targetUid ? `<button type="button" class="btn btn-danger btn-xs" data-open-sanction="${escapeHtml(r.targetUid)}" data-sanction-name="${escapeHtml(r.targetAuthor || r.targetUid)}">تقييد الناشر</button>` : ""}
            ${r.targetType === "tweet" && r.targetId ? `<button type="button" class="btn btn-soft btn-xs" data-hide-tweet="${escapeHtml(r.targetId)}">إخفاء التغريدة</button>` : ""}
            ${open ? `<button type="button" class="btn btn-primary btn-xs" data-resolve-report="${escapeHtml(r.id)}">إغلاق البلاغ</button>` : ""}
            <button type="button" class="btn btn-ghost btn-xs" data-del-report="${escapeHtml(r.id)}">حذف</button>
          </div>
        </article>`;
    }).join("");
  }

  function renderTweets() {
    const listEl = $("tweets-admin-list");
    if (!listEl) return;

    const q = String($("tweets-search-input")?.value || "").trim().toLowerCase();
    const list = state.tweets.filter((t) => !q || `${t.text || ""} ${t.authorName || ""}`.toLowerCase().includes(q));

    if (!list.length) {
      listEl.innerHTML = `<div class="empty-state">لا توجد تغريدات منشورة مطابقة حالياً.</div>`;
      return;
    }

    listEl.innerHTML = list.map((t) => `
      <article class="ticket-row glass-panel">
        <div class="ticket-row-main">
          <div class="ticket-row-head">
            <strong class="safe-text">${escapeHtml(t.authorName || "ناشر")}</strong>
            ${renderSealBadge(t.badgeType || "none")}
            ${t.pinnedGlobal ? `<span class="pill-tag pill-accent">مثبّت في أعلى الموجز</span>` : ""}
            ${t.hidden || t.hiddenByAutoMod ? `<span class="pill-tag pill-danger">مخفي</span>` : ""}
          </div>
          <p class="field-hint safe-text" style="color:var(--ink-primary);white-space:pre-wrap;">${escapeHtml(String(t.text || "").slice(0, 260))}</p>
          <span class="field-hint">إعجاب ${t.likesCount || 0} · ردود ${t.repliesCount || 0} · إعادة نشر ${t.repostsCount || 0} · ${escapeHtml(formatDateTimeAr(t.createdAt))}</span>
        </div>
        <div class="inline-actions">
          <button type="button" class="btn btn-soft btn-xs" data-pin-tweet="${escapeHtml(t.id)}">${t.pinnedGlobal ? "إلغاء التثبيت" : "تثبيت عالمي"}</button>
          <button type="button" class="btn btn-ghost btn-xs" data-toggle-hide-tweet="${escapeHtml(t.id)}">${t.hidden || t.hiddenByAutoMod ? "استعادة" : "إخفاء"}</button>
          ${t.uid ? `<button type="button" class="btn btn-ghost btn-xs" data-open-sanction="${escapeHtml(t.uid)}" data-sanction-name="${escapeHtml(t.authorName || t.uid)}">قيود</button>` : ""}
          <button type="button" class="btn btn-danger btn-xs" data-del-tweet="${escapeHtml(t.id)}">حذف</button>
        </div>
      </article>`).join("");
  }

  function renderTickets() {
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
      listEl.innerHTML = `<div class="empty-state">لا توجد تذاكر في هذا التصنيف حالياً.</div>`;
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
          <button type="button" class="btn btn-primary btn-xs" data-open-ticket="${escapeHtml(t.id)}">مراجعة والرد</button>
        </article>`;
    }).join("");
  }

  function render() {
    renderReports();
    renderTweets();
    renderTickets();
  }

  function openSanctionModal(uid, displayName) {
    $("sanc-uid").value = uid;
    $("sanc-target-info").textContent = `الحساب المستهدف: ${displayName || uid}`;
    $("sanc-action").value = "warn";
    $("sanc-reason").value = "";
    openModal("modal-sanction");
  }

  async function applySanctionForm(e) {
    e.preventDefault();
    const btn = e.submitter || $("form-sanction")?.querySelector('[type="submit"]');
    await withLock("apply_sanction", btn, async () => {
      const uid = $("sanc-uid").value.trim();
      const action = $("sanc-action").value;
      const reason = $("sanc-reason").value.trim();
      if (!uid || !reason) return;

      const patch = {
        adminNotice: { reason, action, createdAt: Date.now() },
        updatedAt: serverTimestamp()
      };

      if (action === "mute_1") patch.restrictedUntil = Timestamp.fromDate(new Date(Date.now() + 86400000));
      else if (action === "mute_7") patch.restrictedUntil = Timestamp.fromDate(new Date(Date.now() + 7 * 86400000));
      else if (action === "mute_30") patch.restrictedUntil = Timestamp.fromDate(new Date(Date.now() + 30 * 86400000));
      else if (action === "revoke_badge") {
        patch.canPost = false;
        patch.verified = false;
        patch.badgeType = "none";
      } else if (action === "unrestrict") {
        patch.restrictedUntil = null;
        patch.adminNotice = null;
      }

      await setDoc(doc(db, "users", uid), patch, { merge: true });
      await writeAuditLog("إجراء رقابي", uid, `${action}: ${reason}`);
      closeAllModals();
      await reloadAll();
      showToast("تم تطبيق الإجراء الرقابي", "تبقى حقوق قراءة الكتب المملوكة محفوظة كما تقضي السياسة.", "success");
    });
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
      <strong>${escapeHtml(t.subject || "تذكرة دعم")}</strong><br>
      المرسل: <strong>${escapeHtml(t.userName || "مستخدم")}</strong> (<span dir="ltr">${escapeHtml(t.userEmail || "—")}</span>)
      ${t.authorName ? `<br>اسم المؤلف: <strong>${escapeHtml(t.authorName)}</strong>` : ""}
      ${t.bio ? `<br>النبذة المقترحة: ${escapeHtml(t.bio)}` : ""}
      ${t.message ? `<div style="margin-top:8px;padding-top:8px;border-top:1px solid var(--border-subtle);white-space:pre-wrap;">${escapeHtml(t.message)}</div>` : ""}
    `;

    $("tk-author-apply-bar")?.classList.toggle("hidden", !(t.type === "author_update" && String(t.authorName || "").trim()));
    openModal("modal-ticket");
  }

  async function applyAuthorUpdateFromTicket() {
    const id = $("tk-id").value.trim();
    const t = state.tickets.find((x) => x.id === id);
    if (!t?.authorName) return;

    const name = String(t.authorName).trim();
    const nameKey = normalizeNameKey(name);
    const existing = state.authors.find((a) => normalizeNameKey(a.name) === nameKey);
    const payload = {
      name,
      nameKey,
      ...(t.photoUrl ? { photoUrl: t.photoUrl } : {}),
      ...(t.bio ? { bio: t.bio } : {}),
      ...(t.socialUrl ? { socialUrl: t.socialUrl } : {}),
      updatedAt: serverTimestamp()
    };

    if (existing) await setDoc(doc(db, "authors", existing.id), payload, { merge: true });
    else await addDoc(collection(db, "authors"), { photoUrl: "", bio: "", socialUrl: "", badgeType: "none", verified: false, ...payload, createdAt: serverTimestamp() });

    await updateDoc(doc(db, "supportTickets", t.id), {
      status: "resolved",
      adminReply: $("tk-reply").value.trim() || `تم تحديث بيانات المؤلف «${name}» بنجاح.`,
      updatedAt: serverTimestamp()
    });
    closeAllModals();
    await reloadAll();
    showToast("تم تطبيق البيانات وإغلاق التذكرة", "", "success");
  }

  function bind() {
    $$("#mod-subtabs [data-msub]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const sub = btn.dataset.msub;
        $$("#mod-subtabs [data-msub]").forEach((b) => b.classList.toggle("active", b === btn));
        ["reports", "tweets", "tickets"].forEach((k) => $(`msub-panel-${k}`)?.classList.toggle("active", k === sub));
      });
    });

    $("btn-save-automod")?.addEventListener("click", async () => {
      const val = Math.min(50, Math.max(2, Number($("input-automod-threshold")?.value) || 5));
      await setDoc(doc(db, "settings", "app"), { autoModThreshold: val, updatedAt: serverTimestamp() }, { merge: true });
      state.appSettings.autoModThreshold = val;
      showToast("تم حفظ حد الإخفاء التلقائي", `يُخفى المحتوى تلقائياً بعد ${val} بلاغات فريدة.`, "success");
    });

    $("tweets-search-input")?.addEventListener("input", renderTweets);
    $$("[data-tkfilter]").forEach((btn) => {
      btn.addEventListener("click", () => { state.ticketFilter = btn.dataset.tkfilter; renderTickets(); });
    });

    $("form-sanction")?.addEventListener("submit", applySanctionForm);
    $("btn-tk-apply-author")?.addEventListener("click", applyAuthorUpdateFromTicket);
    $("form-ticket-reply")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const id = $("tk-id").value.trim();
      if (!id) return;
      await updateDoc(doc(db, "supportTickets", id), {
        status: $("tk-status").value || "resolved",
        adminReply: $("tk-reply").value.trim(),
        updatedAt: serverTimestamp()
      });
      closeAllModals();
      await reloadAll();
      showToast("تم حفظ الرد", "", "success");
    });

    $("btn-del-ticket")?.addEventListener("click", () => {
      const id = $("tk-id").value.trim();
      if (!id) return;
      askConfirm("حذف التذكرة", "هل تريد حذف هذه التذكرة نهائياً؟", async () => {
        await deleteDoc(doc(db, "supportTickets", id));
        closeAllModals();
        await reloadAll();
        showToast("تم الحذف", "", "info");
      });
    });
  }

  async function handleDelegatedClick(el) {
    if (el.dataset.openSanction) {
      openSanctionModal(el.dataset.openSanction, el.dataset.sanctionName || el.dataset.openSanction);
      return true;
    }
    if (el.dataset.resolveReport) {
      await updateDoc(doc(db, "reports", el.dataset.resolveReport), { status: "resolved", resolvedAt: serverTimestamp() });
      await reloadAll();
      showToast("تم إغلاق البلاغ", "", "success", 2000);
      return true;
    }
    if (el.dataset.delReport) {
      await deleteDoc(doc(db, "reports", el.dataset.delReport));
      await reloadAll();
      return true;
    }
    if (el.dataset.hideTweet) {
      await updateDoc(doc(db, "tweets", el.dataset.hideTweet), { hidden: true, updatedAt: serverTimestamp() });
      await reloadAll();
      showToast("تم إخفاء التغريدة", "", "info", 2200);
      return true;
    }
    if (el.dataset.pinTweet) {
      const t = state.tweets.find((x) => x.id === el.dataset.pinTweet);
      if (!t) return true;
      await updateDoc(doc(db, "tweets", t.id), { pinnedGlobal: !t.pinnedGlobal, updatedAt: serverTimestamp() });
      await reloadAll();
      showToast(t.pinnedGlobal ? "أُلغي التثبيت" : "تم تثبيت التغريدة أعلى موجز المنصة", "", "success", 2200);
      return true;
    }
    if (el.dataset.toggleHideTweet) {
      const t = state.tweets.find((x) => x.id === el.dataset.toggleHideTweet);
      if (!t) return true;
      const isHidden = Boolean(t.hidden || t.hiddenByAutoMod);
      await updateDoc(doc(db, "tweets", t.id), { hidden: !isHidden, hiddenByAutoMod: false, updatedAt: serverTimestamp() });
      await reloadAll();
      showToast(isHidden ? "تمت استعادة التغريدة" : "تم إخفاء التغريدة", "", "info", 2200);
      return true;
    }
    if (el.dataset.delTweet) {
      const id = el.dataset.delTweet;
      askConfirm("حذف التغريدة نهائياً", "سيُزال هذا المنشور من المنصة بالكامل.", async () => {
        await deleteDoc(doc(db, "tweets", id));
        await writeAuditLog("حذف تغريدة", id);
        await reloadAll();
        showToast("تم حذف التغريدة", "", "info");
      });
      return true;
    }
    if (el.dataset.openTicket) {
      openTicketModal(el.dataset.openTicket);
      return true;
    }
    return false;
  }

  return { render, bind, openSanctionModal, handleDelegatedClick };
}
