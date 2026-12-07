/**
 * لوحة تحكم منصة «ص» — وحدة الشركاء والمحاسبة الآلية والمناهج (js/partners-billing.js)
 * تدير:
 * - دور النشر المستضافة والمُدارة على سحابة ص (بدون لوحة تحكم لها)
 * - المكتبات التابعة لـ ص، وشركاء API الخارجيين، والمناهج الدراسية المعزولة
 * - ربط بريد الجهة بشارتها وصلاحية التغريد واشتراك مراجعة كتبها فقط
 * - دفتر الأستاذ المالي (لها وعليها: المبيعات، عمولة جوجل، عمولة ص، رسوم الاستضافة، الحوالات، الصافي)
 */

import {
  state,
  db,
  collection,
  doc,
  getDocs,
  setDoc,
  addDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  serverTimestamp,
  Timestamp,
  $,
  $$,
  escapeHtml,
  normalizeEmail,
  getSaadBridgeUrl,
  toMs,
  formatDateAr,
  formatDateTimeAr,
  formatMoney,
  toDateInputVal,
  daysUntil,
  generateApiKey,
  renderSealBadge,
  getHostedTiers,
  getPartnerById,
  getFairDisconnectEndDate,
  buildPartnerOnboardingMessage,
  PARTNER_STATUS_LABELS,
  showToast,
  copyToClipboard,
  openModal,
  closeAllModals,
  askConfirm,
  withLock,
  writeAuditLog
} from "./firebase-core.js";

export function createPartnersBillingModule({ reloadAll, onOpenBookModalForPartner }) {
  let activeLedgerEntries = [];
  let activeLedgerPartner = null;

  function populatePlayTierSelect(selectedSku = "") {
    const sel = $("p-play-tier");
    if (!sel) return;
    const tiers = getHostedTiers();
    sel.innerHTML = `<option value="">بدون ربط بشريحة Play حالياً</option>` +
      tiers.map((t) => `<option value="${escapeHtml(t.sku)}" data-price="${t.price}">${escapeHtml(t.label)} (${formatMoney(t.price)})</option>`).join("");
    sel.value = tiers.some((t) => t.sku === selectedSku) ? selectedSku : "";
  }

  function togglePartnerModalFields() {
    const type = $("p-type")?.value || "publisher";
    const isCurr = type === "curriculum";
    const modeSel = $("p-mode");
    const mode = isCurr ? "saad_owned" : (modeSel?.value || "managed_hosted");

    if (modeSel) modeSel.disabled = isCurr;
    $("p-curriculum-fields")?.classList.toggle("hidden", !isCurr);
    $("p-hosted-billing-box")?.classList.toggle("hidden", isCurr || mode !== "managed_hosted");
    $("p-api-section")?.classList.toggle("hidden", isCurr || mode !== "external_api");
  }

  function buildPartnerCardHtml(p) {
    const st = PARTNER_STATUS_LABELS[p.status] || PARTNER_STATUS_LABELS.active;
    const booksCount = state.books.filter((b) => b.partnerId === p.id).length;
    const rem = daysUntil(p.hostingExpiresAt);
    const expText = p.hostingExpiresAt
      ? `${formatDateAr(p.hostingExpiresAt)}${rem !== null && rem <= 30 ? ` (${rem <= 0 ? "منتهٍ" : `باقي ${rem} يوم`})` : ""}`
      : "مفتوح";

    const isCurr = p.type === "curriculum";
    const mode = p.hostingMode || (p.isSaadOwned ? "saad_owned" : "external_api");
    const isHosted = !isCurr && mode === "managed_hosted";
    const isExternal = !isCurr && mode === "external_api";
    const fairInfo = p.status === "disconnecting" ? getFairDisconnectEndDate(p.id) : null;
    const terms = Array.isArray(p.terms) ? p.terms.filter(Boolean) : [];

    const modeBadge = isCurr
      ? `<span class="pill-tag pill-info">${escapeHtml(p.country || "منهج دراسي")}</span>`
      : (isHosted
          ? `<span class="pill-tag pill-accent">مستضافة ومُدارة</span>`
          : (mode === "saad_owned"
              ? `<span class="pill-tag pill-info">تابعة لـ ص</span>`
              : `<span class="pill-tag ${p.connectionStatus === "connected" ? "pill-ok" : "pill-warn"}">${p.connectionStatus === "connected" ? "API متصل" : "بانتظار الربط"}</span>`));

    return `
      <article class="partner-card glass-panel">
        <div class="partner-card-head">
          <div class="partner-logo-circle">
            ${p.logoUrl ? `<img src="${escapeHtml(p.logoUrl)}" alt="${escapeHtml(p.name)}">` : `<span>${escapeHtml((p.name || "ص").slice(0, 1))}</span>`}
          </div>
          <div class="partner-head-meta">
            <h4 class="safe-text">${escapeHtml(p.name)}</h4>
            <div class="inline-actions" style="gap:5px;">
              ${renderSealBadge(p.badgeType || (isCurr ? "gold" : "none"))}
              <span class="pill-tag ${st.cls}">${st.text}</span>
              ${modeBadge}
            </div>
          </div>
        </div>

        ${p.bio ? `<p class="field-hint safe-text">${escapeHtml(p.bio)}</p>` : ""}
        ${p.ownerEmail ? `<span class="field-hint" dir="ltr" style="text-align:right;">حساب الجهة: ${escapeHtml(p.ownerEmail)}</span>` : ""}
        ${isCurr && terms.length ? `<div class="inline-actions" style="gap:5px;">${terms.map((t) => `<span class="pill-tag pill-neutral">${escapeHtml(t)}</span>`).join("")}</div>` : ""}

        <div class="partner-meta-grid">
          <div><span>الإصدارات</span><strong>${booksCount} كتاب</strong></div>
          <div><span>حد الأجهزة</span><strong>${Number(p.maxDevices) || 5} أجهزة</strong></div>
          ${isHosted
            ? `<div><span>باقة الاشتراك</span><strong>${formatMoney(p.subPrice || 0)}</strong></div>
               <div><span>العمولات</span><strong>Google ${p.googleFeePct ?? 15}% · ص ${p.saadFeePct ?? 10}%</strong></div>`
            : `<div><span>${isExternal ? "آخر مزامنة" : "المتابعون"}</span><strong>${isExternal ? escapeHtml(formatDateTimeAr(p.lastSyncedAt)) : (Number(p.followersCount) || 0)}</strong></div>
               <div><span>تجديد الاستضافة</span><strong>${escapeHtml(expText)}</strong></div>`
          }
        </div>

        ${fairInfo ? `
          <div class="alert-box alert-warn" style="padding:8px 10px;">
            <span class="ms-icon" style="font-size:18px;">hourglass_bottom</span>
            <div>
              <strong>فك ارتباط عادل نشط</strong>
              <p>${fairInfo.activeCount > 0 ? `مشتركون متبقون: ${fairInfo.activeCount} — ينتهي آخرهم في ${formatDateAr(fairInfo.latestMs)}` : "لا يوجد مشتركون متبقون."}</p>
            </div>
          </div>` : ""}

        ${isExternal ? `
          <div class="partner-key-box">
            <code dir="ltr" title="${escapeHtml(p.apiKey || "")}">${escapeHtml(p.apiKey || "بدون مفتاح")}</code>
            <button type="button" class="btn btn-ghost btn-xs" data-copy-partner-key="${escapeHtml(p.id)}">نسخ المفتاح</button>
          </div>` : ""}

        <div class="partner-card-actions">
          ${isHosted
            ? `<button type="button" class="btn btn-primary btn-xs" data-open-ledger="${escapeHtml(p.id)}">
                 <span class="ms-icon">receipt_long</span><span>كشف الحساب</span>
               </button>
               <button type="button" class="btn btn-soft btn-xs" data-quick-add-book-for="${escapeHtml(p.id)}">
                 <span class="ms-icon">cloud_upload</span><span>رفع كتاب</span>
               </button>`
            : (isExternal
                ? `<button type="button" class="btn btn-soft btn-xs" data-copy-partner-guide="${escapeHtml(p.id)}">
                     <span class="ms-icon">share</span><span>حزمة الربط</span>
                   </button>`
                : `<button type="button" class="btn btn-soft btn-xs" data-quick-add-book-for="${escapeHtml(p.id)}">
                     <span class="ms-icon">cloud_upload</span><span>رفع كتاب</span>
                   </button>`)
          }
          <button type="button" class="btn btn-ghost btn-xs" data-edit-partner="${escapeHtml(p.id)}">
            <span class="ms-icon">edit</span><span>تعديل</span>
          </button>
          <button type="button" class="btn btn-danger btn-xs" data-del-partner="${escapeHtml(p.id)}">حذف</button>
        </div>
      </article>`;
  }

  function render() {
    $$("[data-pfilter]").forEach((b) => b.classList.toggle("active", b.dataset.pfilter === state.partnerFilter));

    let list = state.partners.filter((p) => p.type !== "curriculum");
    if (state.partnerFilter === "managed_hosted") list = list.filter((p) => p.hostingMode === "managed_hosted");
    else if (state.partnerFilter === "saad_owned") list = list.filter((p) => p.hostingMode === "saad_owned" || (p.isSaadOwned && p.hostingMode !== "managed_hosted"));
    else if (state.partnerFilter === "external_api") list = list.filter((p) => p.hostingMode === "external_api" || (!p.isSaadOwned && p.hostingMode !== "managed_hosted"));
    else if (state.partnerFilter === "disconnecting") list = list.filter((p) => p.status === "disconnecting");

    const listEl = $("partners-list");
    if (listEl) {
      listEl.innerHTML = list.length
        ? list.map(buildPartnerCardHtml).join("")
        : `<div class="empty-state">لا توجد كيانات في هذا التصنيف حالياً.</div>`;
    }

    const currEl = $("curricula-admin-list");
    if (currEl) {
      const curricula = state.partners.filter((p) => p.type === "curriculum");
      currEl.innerHTML = curricula.length
        ? curricula.map(buildPartnerCardHtml).join("")
        : `<div class="empty-state">لم تُضف مناهج دراسية بعد.</div>`;
    }
  }

  function openPartnerModal(partnerId = null, defaults = {}) {
    const p = partnerId ? getPartnerById(partnerId) : null;
    const type = p?.type || defaults.type || "publisher";
    const mode = p?.hostingMode || (type === "curriculum" ? "saad_owned" : (defaults.mode || (p?.isSaadOwned ? "saad_owned" : "managed_hosted")));

    $("modal-partner-title").textContent = p
      ? `تعديل: ${p.name}`
      : (type === "curriculum"
          ? "إضافة منهج دراسي جديد"
          : (mode === "managed_hosted" ? "إضافة دار نشر مستضافة ومُدارة" : (mode === "saad_owned" ? "إضافة مكتبة تابعة لـ ص" : "إضافة شريك API خارجي")));

    $("p-id").value = p?.id || "";
    $("p-name").value = p?.name || "";
    $("p-type").value = type;
    $("p-mode").value = mode;
    $("p-badge").value = p?.badgeType || (type === "library" ? "emerald" : "gold");
    $("p-owner-email").value = p?.ownerEmail || "";

    populatePlayTierSelect(p?.playTierSku || "");
    $("p-sub-price").value = p?.subPrice ?? 2.99;
    $("p-google-fee").value = p?.googleFeePct ?? 15;
    $("p-saad-fee").value = p?.saadFeePct ?? 10;
    $("p-fixed-fee").value = p?.fixedHostingFee ?? 0;
    $("p-min-payout").value = p?.minPayout ?? 50;
    $("p-free-hosting").checked = Boolean(p?.freeHosting);

    $("p-country").value = p?.country || "";
    $("p-stage").value = p?.stage || "";
    const termsArr = Array.isArray(p?.terms) ? p.terms : [];
    $("p-terms").value = termsArr.length ? termsArr.join("، ") : (type === "curriculum" ? "الفصل الدراسي الأول، الفصل الدراسي الثاني" : "");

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

  async function linkOwnerAccountToPartner(ownerEmail, partnerId, partnerName, badgeType) {
    if (!ownerEmail) return;
    // 1) منح اشتراك مراجعة محصور بكتب هذه الجهة فقط (لا يفتح كتب الجهات المنافسة)
    const subId = `${ownerEmail}_${partnerId}`;
    await setDoc(doc(db, "subscriptions", subId), {
      email: ownerEmail,
      scope: "partner",
      partnerId,
      active: true,
      lifetime: true,
      source: "partner_owner",
      note: `حساب رسمي لجهة: ${partnerName} (مقصور على إصداراتها فقط)`,
      updatedAt: serverTimestamp()
    }, { merge: true });

    // 2) تفعيل صلاحية التغريد والشارة إذا كان الحساب قد سجّل الدخول مسبقاً في المنصة
    try {
      const uSnap = await getDocs(query(collection(db, "users"), where("email", "==", ownerEmail)));
      await Promise.all(uSnap.docs.map((d) =>
        setDoc(doc(db, "users", d.id), {
          canPost: true,
          verified: badgeType !== "none",
          badgeType,
          linkedPartnerId: partnerId,
          linkedPartnerName: partnerName,
          updatedAt: serverTimestamp()
        }, { merge: true })
      ));
    } catch { /* user may register later */ }
  }

  async function savePartnerForm(e) {
    e.preventDefault();
    const submitBtn = e.submitter || $("form-partner")?.querySelector('[type="submit"]');
    await withLock("save_partner", submitBtn, async () => {
      const id = $("p-id").value.trim();
      const name = $("p-name").value.trim();
      if (!name) return;

      const type = $("p-type").value;
      const isCurr = type === "curriculum";
      const hostingMode = isCurr ? "saad_owned" : ($("p-mode").value || "managed_hosted");
      const isSaadOwned = isCurr || hostingMode === "saad_owned";
      const isInternalCloud = isCurr || hostingMode === "saad_owned" || hostingMode === "managed_hosted";
      const badgeType = $("p-badge").value || "gold";
      const ownerEmail = normalizeEmail($("p-owner-email").value);
      const freeHosting = Boolean($("p-free-hosting").checked);
      const expStr = $("p-hosting-exp").value.trim();
      const hostingExpiresAt = expStr ? Timestamp.fromDate(new Date(`${expStr}T23:59:59`)) : null;
      const apiKey = $("p-api-key").value.trim() || generateApiKey();
      const rawTerms = ($("p-terms")?.value || "").split(/[،,]/).map((s) => s.trim()).filter(Boolean);

      const publicData = {
        name,
        type,
        hostingMode,
        isSaadOwned,
        badgeType,
        verified: badgeType !== "none",
        ownerEmail,
        playTierSku: hostingMode === "managed_hosted" ? ($("p-play-tier").value || "") : "",
        subPrice: hostingMode === "managed_hosted" ? Math.max(0, Number($("p-sub-price").value) || 0) : 0,
        googleFeePct: hostingMode === "managed_hosted" ? Math.min(50, Math.max(0, Number($("p-google-fee").value) || 15)) : 15,
        saadFeePct: hostingMode === "managed_hosted" ? Math.min(50, Math.max(0, Number($("p-saad-fee").value) || 10)) : 10,
        fixedHostingFee: hostingMode === "managed_hosted" && !freeHosting ? Math.max(0, Number($("p-fixed-fee").value) || 0) : 0,
        minPayout: hostingMode === "managed_hosted" ? Math.max(0, Number($("p-min-payout").value) || 50) : 50,
        freeHosting,
        country: isCurr ? $("p-country").value.trim() : "",
        stage: isCurr ? $("p-stage").value.trim() : "",
        terms: isCurr ? rawTerms : [],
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

      if (isInternalCloud) {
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

        if (hostingMode === "external_api") {
          await setDoc(doc(db, "partners", targetId, "private", "config"), {
            apiKey,
            updatedAt: serverTimestamp()
          }, { merge: true });
        }

        if (ownerEmail) {
          await linkOwnerAccountToPartner(ownerEmail, targetId, name, badgeType);
        }

        await writeAuditLog(id ? "تحديث كيان" : "إضافة كيان جديد", name, `${hostingMode} · ${badgeType}`);
        closeAllModals();
        await reloadAll();
        showToast("تم حفظ بيانات الكيان بنجاح", ownerEmail ? `تم ربط ${ownerEmail} بكتب «${name}» فقط.` : "", "success");
      } catch (err) {
        showToast("تعذّر الحفظ", err.message, "error");
      }
    });
  }

  /* ==========================================================================
     دفتر الأستاذ المالي للدار المستضافة (لها وعليها)
     ========================================================================== */

  function computeLedgerTotals(partner, entries) {
    const gPct = Number(partner?.googleFeePct ?? 15);
    const sPct = Number(partner?.saadFeePct ?? 10);
    let grossSales = 0;
    let googleFees = 0;
    let saadFees = 0;
    let hostingFees = 0;
    let payouts = 0;
    let adjustments = 0;
    let salesQty = 0;

    entries.forEach((e) => {
      const amt = Number(e.grossAmount) || 0;
      if (e.type === "sale") {
        grossSales += amt;
        googleFees += Number(e.googleFee ?? (amt * gPct / 100));
        saadFees += Number(e.saadFee ?? (amt * sPct / 100));
        salesQty += Number(e.qty) || 1;
      } else if (e.type === "hosting_fee") {
        hostingFees += amt;
      } else if (e.type === "payout") {
        payouts += amt;
      } else if (e.type === "adjustment") {
        adjustments += amt;
      }
    });

    const netDue = grossSales - googleFees - saadFees - hostingFees + adjustments - payouts;
    const promoCount = state.subscriptions.filter((s) => s.partnerId === partner?.id && s.source === "partner_promo").length;
    return { grossSales, googleFees, saadFees, hostingFees, payouts, adjustments, netDue, salesQty, promoCount };
  }

  async function openLedgerModal(partnerId) {
    const partner = getPartnerById(partnerId);
    if (!partner) return;
    activeLedgerPartner = partner;
    $("ledger-partner-id").value = partner.id;
    $("ledger-modal-title").textContent = `كشف حساب: ${partner.name} (لها وعليها)`;
    $("ledger-summary-cards").innerHTML = `<p class="field-hint">جاري تحميل القيود المالية...</p>`;
    $("ledger-entries-list").innerHTML = "";
    openModal("modal-ledger");

    try {
      const snap = await getDocs(query(collection(db, "partners", partner.id, "ledger"), orderBy("createdAt", "desc")));
      activeLedgerEntries = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      renderLedgerView();
    } catch (err) {
      $("ledger-entries-list").innerHTML = `<div class="alert-box alert-danger">تعذّر تحميل القيود: ${escapeHtml(err.message)}</div>`;
    }
  }

  function renderLedgerView() {
    const p = activeLedgerPartner;
    if (!p) return;
    const t = computeLedgerTotals(p, activeLedgerEntries);
    const minPayout = Number(p.minPayout ?? 50);
    const eligible = t.netDue >= minPayout && t.netDue > 0;

    $("ledger-summary-cards").innerHTML = `
      <div class="ledger-stat"><span>إجمالي المبيعات (لها)</span><strong>${formatMoney(t.grossSales)}</strong></div>
      <div class="ledger-stat"><span>عمولة جوجل + ص (عليها)</span><strong>-${formatMoney(t.googleFees + t.saadFees)}</strong></div>
      <div class="ledger-stat"><span>رسوم الاستضافة (عليها)</span><strong>-${formatMoney(t.hostingFees)}</strong></div>
      <div class="ledger-stat"><span>حوالات مسدّدة سابقاً</span><strong>${formatMoney(t.payouts)}</strong></div>
      <div class="ledger-stat">
        <span>الصافي المستحق الآن</span>
        <strong style="color:${t.netDue >= 0 ? "var(--ok)" : "var(--danger)"};">${formatMoney(t.netDue)}</strong>
      </div>
      <div class="ledger-stat">
        <span>حالة التحويل (حد ${formatMoney(minPayout)})</span>
        <strong style="font-size:0.86rem;">${eligible ? "مؤهل للصرف الآن" : (t.netDue < 0 ? "رصيد مرحّل على الدار" : "دون الحد الأدنى")}</strong>
      </div>`;

    const typeLabels = {
      sale: { text: "مبيعات (لها)", cls: "pill-ok" },
      hosting_fee: { text: "رسوم استضافة (عليها)", cls: "pill-warn" },
      payout: { text: "حوالة مسددة", cls: "pill-info" },
      adjustment: { text: "تسوية", cls: "pill-neutral" }
    };

    const listEl = $("ledger-entries-list");
    if (!activeLedgerEntries.length) {
      listEl.innerHTML = `<div class="empty-state">لا توجد قيود مالية مسجّلة لهذه الدار بعد. (اشتراكات ترويجية مجانية مسجلة: ${t.promoCount})</div>`;
      return;
    }

    listEl.innerHTML = activeLedgerEntries.map((e) => {
      const m = typeLabels[e.type] || typeLabels.adjustment;
      const feeLine = e.type === "sale"
        ? ` · عمولة Google: ${formatMoney(e.googleFee)} · عمولة ص: ${formatMoney(e.saadFee)}`
        : "";
      return `
        <div class="item-row">
          <div class="item-row-info">
            <div class="inline-actions" style="gap:6px;">
              <span class="pill-tag ${m.cls}">${m.text}</span>
              <strong dir="ltr">${formatMoney(e.grossAmount)}</strong>
              ${e.qty > 1 ? `<span class="field-hint">(${e.qty} اشتراك)</span>` : ""}
            </div>
            <span class="safe-text">${escapeHtml(e.note || "—")}${feeLine} · ${escapeHtml(formatDateAr(e.createdAt))}</span>
          </div>
          <button type="button" class="btn btn-danger btn-xs" data-del-ledger-entry="${escapeHtml(e.id)}">حذف</button>
        </div>`;
    }).join("");
  }

  async function handleAddLedgerEntry(e) {
    e.preventDefault();
    const p = activeLedgerPartner;
    if (!p) return;
    const submitBtn = e.submitter || $("form-add-ledger-entry")?.querySelector('[type="submit"]');

    await withLock("add_ledger", submitBtn, async () => {
      const type = $("led-type").value;
      const grossAmount = Number($("led-gross").value) || 0;
      const qty = Math.max(1, Number($("led-qty").value) || 1);
      const note = $("led-note").value.trim();
      if (grossAmount <= 0) return;

      const googleFee = type === "sale" ? Number((grossAmount * (Number(p.googleFeePct ?? 15) / 100)).toFixed(2)) : 0;
      const saadFee = type === "sale" ? Number((grossAmount * (Number(p.saadFeePct ?? 10) / 100)).toFixed(2)) : 0;

      await addDoc(collection(db, "partners", p.id, "ledger"), {
        type,
        grossAmount,
        qty,
        googleFee,
        saadFee,
        note,
        createdAt: serverTimestamp()
      });

      await writeAuditLog("إدراج قيد مالي", p.name, `${type} — ${formatMoney(grossAmount)}`);
      $("form-add-ledger-entry").reset();
      $("led-qty").value = "1";
      await openLedgerModal(p.id);
      showToast("تم تسجيل القيد المالي", "", "success", 2200);
    });
  }

  function copyLedgerReportText() {
    const p = activeLedgerPartner;
    if (!p) return;
    const t = computeLedgerTotals(p, activeLedgerEntries);
    const lines = [
      `كشف حساب رسمي — منصة «ص»`,
      `الجهة: ${p.name}`,
      `التاريخ: ${formatDateAr(Date.now())}`,
      `----------------------------------------`,
      `• إجمالي المبيعات والاشتراكات المدفوعة (${t.salesQty}): ${formatMoney(t.grossSales)}`,
      `• عمولة متجر Google Play (${p.googleFeePct ?? 15}%): - ${formatMoney(t.googleFees)}`,
      `• عمولة منصة «ص» التشغيلية (${p.saadFeePct ?? 10}%): - ${formatMoney(t.saadFees)}`,
      `• رسوم الاستضافة الثابتة: - ${formatMoney(t.hostingFees)}`,
      ...(t.adjustments !== 0 ? [`• تسويات مالية: ${formatMoney(t.adjustments)}`] : []),
      `• حوالات مسدّدة سابقاً: - ${formatMoney(t.payouts)}`,
      `----------------------------------------`,
      `الصافي المستحق حالياً: ${formatMoney(t.netDue)}`,
      `الاشتراكات الترويجية المجانية الممنوحة (لا تدخل في المبيعات): ${t.promoCount} اشتراك`
    ].join("\n");
    copyToClipboard(lines, `تم نسخ كشف حساب «${p.name}»`);
  }

  /* ==========================================================================
     تقرير التقييمات التربوية للمناهج (حسب الدولة والمدينة والمدرسة)
     ========================================================================== */

  async function loadEduStats() {
    const box = $("edu-stats-container");
    if (!box) return;
    const currBooks = state.books.filter((b) => b.isCurriculum || getPartnerById(b.partnerId)?.type === "curriculum");
    if (!currBooks.length) {
      box.innerHTML = `<div class="empty-state">لا توجد كتب منهجية مسجّلة حالياً.</div>`;
      return;
    }

    box.innerHTML = `<p class="field-hint">جاري تجميع التقييمات التربوية من كتب المناهج...</p>`;
    const grouped = new Map();

    await Promise.all(currBooks.map(async (book) => {
      try {
        const snap = await getDocs(collection(db, "books", book.id, "eduEvaluations"));
        snap.docs.forEach((d) => {
          const ev = d.data();
          const key = `${ev.country || "غير محدد"} | ${ev.region || "—"} | ${ev.city || "—"} | ${ev.schoolName || "مدرسة غير محددة"}`;
          if (!grouped.has(key)) {
            grouped.set(key, {
              country: ev.country || "غير محدد",
              region: ev.region || "",
              city: ev.city || "",
              school: ev.schoolName || "مدرسة غير محددة",
              count: 0,
              claritySum: 0,
              exercisesSum: 0,
              levelSum: 0
            });
          }
          const g = grouped.get(key);
          g.count += 1;
          g.claritySum += Number(ev.clarity) || 0;
          g.exercisesSum += Number(ev.exercises) || 0;
          g.levelSum += Number(ev.level) || 0;
        });
      } catch { /* ignore */ }
    }));

    const rows = Array.from(grouped.values()).sort((a, b) => b.count - a.count);
    if (!rows.length) {
      box.innerHTML = `<div class="empty-state">لا توجد تقييمات تربوية مسجّلة من الطلاب بعد.</div>`;
      return;
    }

    box.innerHTML = rows.map((r) => `
      <div class="item-row">
        <div class="item-row-info">
          <strong class="safe-text">${escapeHtml(r.school)}</strong>
          <span>${escapeHtml(r.country)}${r.region ? ` · ${escapeHtml(r.region)}` : ""}${r.city ? ` · ${escapeHtml(r.city)}` : ""}</span>
        </div>
        <div class="inline-actions">
          <span class="pill-tag pill-info">${r.count} تقييم</span>
          <span class="pill-tag pill-neutral">الشرح ${(r.claritySum / r.count).toFixed(1)}/5</span>
          <span class="pill-tag pill-neutral">التمارين ${(r.exercisesSum / r.count).toFixed(1)}/5</span>
          <span class="pill-tag pill-neutral">الملاءمة ${(r.levelSum / r.count).toFixed(1)}/5</span>
        </div>
      </div>`).join("");
  }

  function bind() {
    $("btn-quick-add-partner")?.addEventListener("click", () => openPartnerModal(null, { type: "publisher", mode: "managed_hosted" }));
    $("btn-add-hosted-partner")?.addEventListener("click", () => openPartnerModal(null, { type: "publisher", mode: "managed_hosted" }));
    $("btn-add-saad-lib")?.addEventListener("click", () => openPartnerModal(null, { type: "library", mode: "saad_owned" }));
    $("btn-add-ext-partner")?.addEventListener("click", () => openPartnerModal(null, { type: "publisher", mode: "external_api" }));
    $("btn-add-curriculum")?.addEventListener("click", () => openPartnerModal(null, { type: "curriculum", mode: "saad_owned" }));
    $("btn-load-edu-stats")?.addEventListener("click", loadEduStats);

    $$("[data-pfilter]").forEach((btn) => {
      btn.addEventListener("click", () => { state.partnerFilter = btn.dataset.pfilter; render(); });
    });

    $("p-type")?.addEventListener("change", togglePartnerModalFields);
    $("p-mode")?.addEventListener("change", togglePartnerModalFields);
    $("p-play-tier")?.addEventListener("change", (e) => {
      const opt = e.target.selectedOptions?.[0];
      if (opt?.dataset?.price) $("p-sub-price").value = opt.dataset.price;
    });
    $("btn-regen-api-key")?.addEventListener("click", () => {
      $("p-api-key").value = generateApiKey();
      showToast("تم توليد مفتاح API جديد", "اضغط «حفظ الكيان» لاعتماده.", "info", 2400);
    });
    $("form-partner")?.addEventListener("submit", savePartnerForm);

    $("form-add-ledger-entry")?.addEventListener("submit", handleAddLedgerEntry);
    $("btn-copy-ledger-report")?.addEventListener("click", copyLedgerReportText);
  }

  async function handleDelegatedClick(el) {
    if (el.dataset.copyPartnerKey) {
      const p = getPartnerById(el.dataset.copyPartnerKey);
      if (p?.apiKey) copyToClipboard(p.apiKey, "تم نسخ مفتاح API");
      return true;
    }
    if (el.dataset.copyPartnerGuide) {
      const p = getPartnerById(el.dataset.copyPartnerGuide);
      if (p) copyToClipboard(buildPartnerOnboardingMessage(p), `تم نسخ حزمة الربط الخاصة بـ «${p.name}»`);
      return true;
    }
    if (el.dataset.quickAddBookFor) {
      onOpenBookModalForPartner?.(el.dataset.quickAddBookFor);
      return true;
    }
    if (el.dataset.editPartner) {
      openPartnerModal(el.dataset.editPartner);
      return true;
    }
    if (el.dataset.openLedger) {
      openLedgerModal(el.dataset.openLedger);
      return true;
    }
    if (el.dataset.delPartner) {
      const p = getPartnerById(el.dataset.delPartner);
      if (!p) return true;
      askConfirm("حذف الكيان", `هل أنت متأكد من حذف «${p.name}»؟ يفضّل تفعيل «فك الارتباط العادل» إن كان لديهم مشتركون حاليون.`, async () => {
        await deleteDoc(doc(db, "partners", p.id, "private", "config")).catch(() => {});
        await deleteDoc(doc(db, "partners", p.id));
        await writeAuditLog("حذف كيان", p.name);
        await reloadAll();
        showToast("تم الحذف", "", "info");
      });
      return true;
    }
    if (el.dataset.delLedgerEntry && activeLedgerPartner) {
      const entryId = el.dataset.delLedgerEntry;
      askConfirm("حذف قيد مالي", "سيُحذف هذا القيد من كشف حساب الدار نهائياً.", async () => {
        await deleteDoc(doc(db, "partners", activeLedgerPartner.id, "ledger", entryId));
        await openLedgerModal(activeLedgerPartner.id);
        showToast("تم حذف القيد المالي", "", "info", 2000);
      });
      return true;
    }
    return false;
  }

  return { render, bind, openPartnerModal, handleDelegatedClick };
}
