/**
 * لوحة تحكم منصة «ص» — وحدة الإشعارات الفورية FCM HTTP v1 (js/notifications.js)
 * - إرسال إشعارات فورية محمية بتوكن الإدارة عبر saad-bridge (/notify)
 * - بحث ذكي بالاسم عن الكتاب أو دار النشر لربط الإشعار بالهدف مباشرة
 * - إرسال إشعار سريع لإصدار جديد إلى متابعي الدار والمؤلف
 * - تنظيف تلقائي لرموز الأجهزة المنتهية (invalidTokens) وحفظ السجل في Firestore
 */

import {
  state,
  db,
  collection,
  doc,
  getDocs,
  addDoc,
  deleteDoc,
  serverTimestamp,
  $,
  escapeHtml,
  getSaadBridgeUrl,
  formatDateTimeAr,
  getPartnerById,
  showToast,
  withLock,
  writeAuditLog
} from "./firebase-core.js";

function safeTopicSlug(prefix, raw) {
  let hash = 0;
  const str = String(raw || "").trim().toLowerCase();
  for (let i = 0; i < str.length; i++) hash = ((hash << 5) - hash + str.charCodeAt(i)) | 0;
  return `${prefix}_${Math.abs(hash).toString(36)}`;
}

export function createNotificationsModule({ reloadAll }) {
  let selectedTarget = null;

  function populateTopicOptions() {
    const sel = $("push-topic");
    if (!sel) return;
    const prev = sel.value || "saad_all";
    const opts = [
      `<option value="saad_all">جميع مستخدمي المنصة</option>`,
      `<option value="saad_pro">مشتركو Pro فقط</option>`,
      ...state.partners.map((p) => {
        const val = p.type === "curriculum" ? `curr_${p.id}` : `partner_${p.id}`;
        const lbl = p.type === "curriculum" ? `طلاب منهج: ${p.name}` : `متابعو: ${p.name}`;
        return `<option value="${escapeHtml(val)}">${escapeHtml(lbl)}</option>`;
      })
    ];
    sel.innerHTML = opts.join("");
    sel.value = opts.some((o) => o.includes(`value="${escapeHtml(prev)}"`)) ? prev : "saad_all";
  }

  function renderQuickBooks() {
    const listEl = $("quick-book-notify-list");
    if (!listEl) return;
    const latest = state.books.filter((b) => b.published !== false).slice(0, 8);
    if (!latest.length) {
      listEl.innerHTML = `<div class="empty-state">لا توجد كتب منشورة حالياً.</div>`;
      return;
    }
    listEl.innerHTML = latest.map((b) => {
      const pName = getPartnerById(b.partnerId)?.name || "منصة ص";
      return `
        <div class="item-row">
          <div class="item-row-info">
            <strong class="safe-text">${escapeHtml(b.title)}</strong>
            <span>${escapeHtml(b.authorName || "—")} · ${escapeHtml(pName)}</span>
          </div>
          <button type="button" class="btn btn-soft btn-xs" data-quick-notify-book="${escapeHtml(b.id)}">
            <span class="ms-icon">notifications_active</span><span>إشعار المتابعين</span>
          </button>
        </div>`;
    }).join("");
  }

  function renderHistory() {
    const listEl = $("notifs-history-list");
    if (!listEl) return;
    if (!state.notifications.length) {
      listEl.innerHTML = `<div class="empty-state">لم تُرسل إشعارات بعد.</div>`;
      return;
    }
    listEl.innerHTML = state.notifications.slice(0, 15).map((n) => `
      <div class="item-row">
        <div class="item-row-info">
          <strong class="safe-text">${escapeHtml(n.title || "إشعار")}</strong>
          <span class="safe-text">${escapeHtml(n.body || "")} · القناة: ${escapeHtml(n.topic || "saad_all")} · ${escapeHtml(formatDateTimeAr(n.createdAt))}</span>
        </div>
        <button type="button" class="btn btn-danger btn-xs" data-del-notif="${escapeHtml(n.id)}">حذف</button>
      </div>`).join("");
  }

  function render() {
    populateTopicOptions();
    renderQuickBooks();
    renderHistory();
  }

  function renderTargetSearchDropdown(qText = "") {
    const type = $("push-target-type")?.value;
    const box = $("push-search-results");
    if (!box) return;

    const q = String(qText || "").trim().toLowerCase();
    const sourceList = type === "book"
      ? state.books.map((b) => ({ id: b.id, title: b.title, sub: b.authorName || "", image: b.coverUrl || "" }))
      : state.partners.map((p) => ({ id: p.id, title: p.name, sub: p.type === "curriculum" ? "منهج" : "دار / مكتبة", image: p.logoUrl || "" }));

    const filtered = sourceList
      .filter((x) => !q || `${x.title} ${x.sub}`.toLowerCase().includes(q))
      .slice(0, 12);

    if (!filtered.length) {
      box.innerHTML = `<p class="field-hint" style="padding:10px;text-align:center;">لا توجد نتائج مطابقة</p>`;
      box.classList.remove("hidden");
      return;
    }

    box.innerHTML = filtered.map((x) => `
      <button type="button" class="search-drop-item" data-pick-push-id="${escapeHtml(x.id)}" data-pick-push-title="${escapeHtml(x.title)}" data-pick-push-img="${escapeHtml(x.image)}">
        <span class="ms-icon" style="color:var(--brand);">${type === "book" ? "menu_book" : "storefront"}</span>
        <div style="flex:1;min-width:0;">
          <strong class="safe-text" style="display:block;font-size:0.84rem;">${escapeHtml(x.title)}</strong>
          <span class="field-hint">${escapeHtml(x.sub)}</span>
        </div>
      </button>`).join("");
    box.classList.remove("hidden");
  }

  async function dispatchFcm({ title, body, topic, openType, openId, image = "", includeTokens = false }) {
    if (!state.user) throw new Error("يجب تسجيل الدخول بحساب الإدارة أولاً.");

    // 1. حفظ الإشعار في قاعدة البيانات ليظهر في جرس الإشعارات داخل الموقع والتطبيق
    await addDoc(collection(db, "notifications"), {
      title,
      body,
      topic: topic || "saad_all",
      openType: openType || "app",
      openId: openId || "",
      createdAt: serverTimestamp()
    });

    // 2. جمع رموز الأجهزة إن كان الإرسال عاماً لتعزيز الوصول وتنظيف الرموز المنتهية
    const tokenDocMap = new Map();
    if (includeTokens) {
      try {
        const snap = await getDocs(collection(db, "fcm_tokens"));
        snap.docs.forEach((d) => {
          const tok = d.data()?.token || d.id;
          if (tok && tok.length > 20) tokenDocMap.set(tok, d.id);
        });
      } catch { /* ignore */ }
    }

    const idToken = await state.user.getIdToken();
    const res = await fetch(`${getSaadBridgeUrl()}/notify`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${idToken}`
      },
      body: JSON.stringify({
        title,
        body,
        image: image || state.appSettings?.logoUrl || "",
        topic: topic || "saad_all",
        sendTopic: true,
        tokens: Array.from(tokenDocMap.keys()),
        openType: openType || "app",
        openId: openId || "",
        data: { openType: openType || "app", openId: openId || "" }
      })
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      throw new Error(data.error || (data.errors || []).join(" | ") || `تعذّر إرسال FCM (${res.status})`);
    }

    let cleaned = 0;
    if (Array.isArray(data.invalidTokens) && data.invalidTokens.length) {
      for (const badTok of data.invalidTokens) {
        const docId = tokenDocMap.get(badTok);
        if (docId) {
          await deleteDoc(doc(db, "fcm_tokens", docId)).catch(() => {});
          cleaned++;
        }
      }
    }
    return { ...data, cleaned };
  }

  async function checkFcmHealth() {
    const btn = $("btn-fcm-health");
    const statusEl = $("push-result-status");
    await withLock("fcm_health", btn, async () => {
      if (statusEl) statusEl.textContent = "جاري فحص الجسر ومفاتيح FCM...";
      try {
        const res = await fetch(`${getSaadBridgeUrl()}/health`);
        const d = await res.json();
        if (d.ok && d.hasEmail && d.privateKeyValidFormat) {
          const msg = `الجسر جاهز (v${d.version}) · المشروع: ${d.projectId} · مفاتيح FCM صالحة · R2: ${d.r2Bound ? "مربوط" : "غير مربوط"}.`;
          if (statusEl) statusEl.textContent = msg;
          showToast("نظام الإشعارات جاهز", msg, "success", 3600);
        } else {
          const warn = `نقص في إعدادات الجسر: Email=${d.hasEmail} | KeyValid=${d.privateKeyValidFormat} | R2=${d.r2Bound}`;
          if (statusEl) statusEl.textContent = warn;
          showToast("تنبيه في إعدادات FCM", warn, "warning", 4500);
        }
      } catch (err) {
        if (statusEl) statusEl.textContent = `تعذّر الاتصال بالجسر: ${err.message}`;
        showToast("فشل الفحص", err.message, "error");
      }
    });
  }

  async function handleSendPushForm(e) {
    e.preventDefault();
    const btn = $("btn-send-push-submit");
    const statusEl = $("push-result-status");
    await withLock("send_push", btn, async () => {
      const title = $("push-title").value.trim();
      const body = $("push-body").value.trim();
      const topic = $("push-topic").value || "saad_all";
      const openType = $("push-target-type").value || "app";
      const openId = selectedTarget?.id || "";
      if (!title || !body) return;

      if (statusEl) statusEl.textContent = "جاري إرسال الإشعار الفوري...";
      try {
        const res = await dispatchFcm({
          title,
          body,
          topic,
          openType,
          openId,
          image: selectedTarget?.image || "",
          includeTokens: topic === "saad_all"
        });
        await writeAuditLog("إرسال إشعار فوري", title, `قناة: ${topic} · ناجح: ${res.sent}`);
        $("form-send-push").reset();
        selectedTarget = null;
        $("push-search-wrap")?.classList.add("hidden");
        $("push-selected-chip")?.classList.add("hidden");
        if (statusEl) {
          statusEl.textContent = `تم الإرسال بنجاح (القناة: ${res.topicResult} · الناجح: ${res.sent} · رموز منتهية نُظّفت: ${res.cleaned}).`;
        }
        await reloadAll();
        showToast("تم إرسال الإشعار الفوري", "", "success");
      } catch (err) {
        if (statusEl) statusEl.textContent = `فشل الإرسال: ${err.message}`;
        showToast("فشل إرسال الإشعار", err.message, "error", 4800);
      }
    });
  }

  function bind() {
    $("btn-fcm-health")?.addEventListener("click", checkFcmHealth);
    $("form-send-push")?.addEventListener("submit", handleSendPushForm);

    $("push-target-type")?.addEventListener("change", (e) => {
      const val = e.target.value;
      selectedTarget = null;
      $("push-selected-chip")?.classList.add("hidden");
      $("push-search-results")?.classList.add("hidden");
      if ($("push-target-search")) $("push-target-search").value = "";
      const needsSearch = val === "book" || val === "partner";
      $("push-search-wrap")?.classList.toggle("hidden", !needsSearch);
      if (needsSearch) renderTargetSearchDropdown("");
    });

    $("push-target-search")?.addEventListener("input", (e) => renderTargetSearchDropdown(e.target.value));
    $("push-target-search")?.addEventListener("focus", (e) => renderTargetSearchDropdown(e.target.value));
    $("btn-push-clear-target")?.addEventListener("click", () => {
      selectedTarget = null;
      $("push-selected-chip")?.classList.add("hidden");
    });

    $("push-search-results")?.addEventListener("click", (e) => {
      const item = e.target.closest("[data-pick-push-id]");
      if (!item) return;
      selectedTarget = {
        id: item.dataset.pickPushId,
        title: item.dataset.pickPushTitle,
        image: item.dataset.pickPushImg || ""
      };
      $("push-selected-label").textContent = selectedTarget.title;
      $("push-selected-chip")?.classList.remove("hidden");
      $("push-search-results")?.classList.add("hidden");
    });
  }

  async function handleDelegatedClick(el) {
    if (el.dataset.quickNotifyBook) {
      const b = state.books.find((x) => x.id === el.dataset.quickNotifyBook);
      if (!b) return true;
      await withLock(`quick_push_${b.id}`, el, async () => {
        const pName = getPartnerById(b.partnerId)?.name || "منصة ص";
        const title = `إصدار جديد: ${b.title}`;
        const body = `صدر الآن «${b.title}»${b.authorName ? ` للكاتب ${b.authorName}` : ""} عبر ${pName}.`;
        try {
          const jobs = [];
          if (b.partnerId) jobs.push(dispatchFcm({ title, body, topic: `partner_${b.partnerId}`, openType: "book", openId: b.id, image: b.coverUrl }));
          if (b.authorName) jobs.push(dispatchFcm({ title, body, topic: safeTopicSlug("author", b.authorName), openType: "book", openId: b.id, image: b.coverUrl }));
          if (!jobs.length) jobs.push(dispatchFcm({ title, body, topic: "saad_all", openType: "book", openId: b.id, image: b.coverUrl }));
          await Promise.all(jobs);
          await reloadAll();
          showToast("تم إشعار المتابعين بنجاح", `أُرسل إشعار «${b.title}» لمتابعي الدار والمؤلف.`, "success");
        } catch (err) {
          showToast("تعذّر الإرسال", err.message, "error", 4500);
        }
      });
      return true;
    }

    if (el.dataset.delNotif) {
      await deleteDoc(doc(db, "notifications", el.dataset.delNotif));
      await reloadAll();
      showToast("تم حذف السجل", "", "info", 1800);
      return true;
    }
    return false;
  }

  return { render, bind, handleDelegatedClick };
}
