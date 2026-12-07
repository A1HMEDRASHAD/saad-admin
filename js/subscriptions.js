/**
 * لوحة تحكم منصة «ص» — وحدة الاشتراكات وفوترة Google Play وأكواد الهدايا (js/subscriptions.js)
 * - ضبط باقة مكتبة ص على Google Play وشرائح أسعار الدور المستضافة
 * - منح اشتراكات مباشرة (لدار محددة / لمكتبة ص / الباقة الشاملة الحصرية للإدارة)
 * - إصدار أكواد تفعيل وترويج خاصة بكل دار مستضافة أو بمكتبة ص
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
  escapeHtml,
  normalizeEmail,
  toMs,
  formatDateAr,
  formatMoney,
  generateCouponCode,
  parseHostedTiers,
  getHostedTiers,
  getPartnerById,
  showToast,
  copyToClipboard,
  askConfirm,
  withLock,
  writeAuditLog
} from "./firebase-core.js";

const SOURCE_LABELS = {
  admin_grant: { text: "منحة إدارية", cls: "pill-accent" },
  partner_promo: { text: "ترويجي مجاني للدار", cls: "pill-info" },
  partner_owner: { text: "حساب الدار (كتبها فقط)", cls: "pill-ok" },
  manual_paid: { text: "مدفوع يدوياً", cls: "pill-ok" },
  google_play: { text: "Google Play", cls: "pill-ok" },
  coupon: { text: "كود تفعيل", cls: "pill-neutral" }
};

export function createSubscriptionsModule({ reloadAll }) {
  function populateBillingForm() {
    const b = state.appSettings?.billing || {};
    if ($("bill-saad-play-enabled")) $("bill-saad-play-enabled").checked = Boolean(b.saadPlayEnabled);
    if ($("bill-saad-sku-monthly")) $("bill-saad-sku-monthly").value = b.saadSkuMonthly || "saad_library_monthly";
    if ($("bill-saad-sku-yearly")) $("bill-saad-sku-yearly").value = b.saadSkuYearly || "saad_library_yearly";
    if ($("bill-hosted-tiers")) {
      const tiers = getHostedTiers();
      $("bill-hosted-tiers").value = tiers.map((t) => `${t.sku}|${t.label}|${t.price}`).join("\n");
    }
  }

  function render() {
    populateBillingForm();
    const now = Date.now();

    const subsEl = $("subs-list");
    if (subsEl) {
      subsEl.innerHTML = state.subscriptions.length
        ? state.subscriptions.map((s) => {
            const pName = s.scope === "all"
              ? "الباقة الشاملة (كل المزوّدين)"
              : (s.scope === "saad"
                  ? "مكتبة «ص» فقط"
                  : (getPartnerById(s.partnerId)?.name || s.partnerId || "دار نشر"));
            const expired = !s.lifetime && toMs(s.expiresAt) > 0 && toMs(s.expiresAt) < now;
            const active = s.active !== false && !expired;
            const srcMeta = SOURCE_LABELS[s.source] || SOURCE_LABELS.admin_grant;
            return `
              <div class="item-row">
                <div class="item-row-info">
                  <div class="inline-actions" style="gap:6px;">
                    <strong dir="ltr" style="text-align:right;" class="safe-text">${escapeHtml(s.email)}</strong>
                    <span class="pill-tag ${srcMeta.cls}">${srcMeta.text}</span>
                  </div>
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
            const pName = c.scope === "all"
              ? "الباقة الشاملة"
              : (c.scope === "saad" ? "مكتبة «ص» فقط" : (getPartnerById(c.partnerId)?.name || "دار محددة"));
            const used = Number(c.usedCount) || 0;
            const max = Number(c.maxUses) || 1;
            const active = c.active !== false && used < max;
            return `
              <div class="item-row">
                <div class="item-row-info">
                  <div class="inline-actions" style="gap:6px;">
                    <strong dir="ltr" style="text-align:right;font-family:monospace;">${escapeHtml(c.id)}</strong>
                    ${c.isPromoForPartner ? `<span class="pill-tag pill-info">ترويجي للدار</span>` : ""}
                  </div>
                  <span>${escapeHtml(pName)} · ${Number(c.days) || 30} يوماً · استُخدم ${used}/${max}</span>
                </div>
                <div class="inline-actions">
                  <span class="pill-tag ${active ? "pill-ok" : "pill-neutral"}">${active ? "صالح" : "منتهٍ / موقوف"}</span>
                  <button type="button" class="btn btn-soft btn-xs" data-copy-coupon="${escapeHtml(c.id)}">نسخ</button>
                  <button type="button" class="btn btn-ghost btn-xs" data-toggle-coupon="${escapeHtml(c.id)}">${c.active !== false ? "إيقاف" : "تفعيل"}</button>
                  <button type="button" class="btn btn-danger btn-xs" data-del-coupon="${escapeHtml(c.id)}">حذف</button>
                </div>
              </div>`;
          }).join("")
        : `<div class="empty-state">لا توجد أكواد تفعيل صادرة بعد.</div>`;
    }
  }

  async function saveBillingConfig() {
    const btn = $("btn-save-billing-cfg");
    await withLock("save_billing_cfg", btn, async () => {
      const hostedTiers = parseHostedTiers($("bill-hosted-tiers")?.value || "");
      const billing = {
        saadPlayEnabled: Boolean($("bill-saad-play-enabled")?.checked),
        saadSkuMonthly: ($("bill-saad-sku-monthly")?.value || "").trim(),
        saadSkuYearly: ($("bill-saad-sku-yearly")?.value || "").trim(),
        hostedTiers
      };
      await setDoc(doc(db, "settings", "app"), { billing, updatedAt: serverTimestamp() }, { merge: true });
      state.appSettings.billing = billing;
      await writeAuditLog("تحديث إعدادات الفوترة", "Google Play", `${hostedTiers.length} شرائح سعرية`);
      showToast("تم حفظ إعدادات Google Play والشرائح", "أصبحت الشرائح متاحة لربط الدور المستضافة.", "success");
    });
  }

  async function handleGrantSubscription(e) {
    e.preventDefault();
    const btn = e.submitter || $("form-grant-sub")?.querySelector('[type="submit"]');
    await withLock("grant_sub", btn, async () => {
      const email = normalizeEmail($("sub-email").value);
      const scope = $("sub-scope").value; // partner | saad | all
      const partnerId = scope === "partner" ? $("sub-partner-id").value : "";
      const source = $("sub-source").value || "admin_grant";
      const lifetime = $("sub-lifetime").checked;
      const days = Math.max(1, Number($("sub-days").value) || 30);
      const note = $("sub-note").value.trim();
      const ownedRaw = $("sub-owned-books").value.trim();
      const ownedBookIds = ownedRaw ? ownedRaw.split(",").map((x) => x.trim()).filter(Boolean) : [];

      if (!email) return;
      if (scope === "partner" && !partnerId) {
        return showToast("اختر الجهة / الدار أولاً", "", "warning");
      }

      const subKey = scope === "all" ? "all" : (scope === "saad" ? "saad" : partnerId);
      const subId = `${email}_${subKey}`;
      const expiresAt = lifetime ? null : Timestamp.fromDate(new Date(Date.now() + days * 86400000));

      try {
        await setDoc(doc(db, "subscriptions", subId), {
          email,
          scope,
          partnerId,
          source,
          active: true,
          lifetime,
          expiresAt,
          ownedBookIds,
          note,
          updatedAt: serverTimestamp()
        }, { merge: true });

        // إذا كان اشتراكاً مدفوعاً يدوياً لدار مستضافة، يُسجّل تلقائياً في كشف حساب الدار
        const partner = partnerId ? getPartnerById(partnerId) : null;
        if (source === "manual_paid" && partner?.hostingMode === "managed_hosted" && Number(partner.subPrice) > 0) {
          const gross = Number(partner.subPrice);
          const saadFee = Number((gross * (Number(partner.saadFeePct ?? 10) / 100)).toFixed(2));
          await addDoc(collection(db, "partners", partner.id, "ledger"), {
            type: "sale",
            grossAmount: gross,
            qty: 1,
            googleFee: 0,
            saadFee,
            note: `اشتراك يدوي مباشر (${email})`,
            createdAt: serverTimestamp()
          });
        }

        await writeAuditLog("منح اشتراك", email, `${scope} · ${source}`);
        $("form-grant-sub").reset();
        $("sub-partner-field")?.classList.remove("hidden");
        await reloadAll();
        showToast("تم تفعيل الاشتراك بنجاح", `أصبح الحساب ${email} مفعّلاً فوراً.`, "success");
      } catch (err) {
        showToast("تعذّر حفظ الاشتراك", err.message, "error");
      }
    });
  }

  async function handleCreateCoupon(e) {
    e.preventDefault();
    const btn = e.submitter || $("form-create-coupon")?.querySelector('[type="submit"]');
    await withLock("create_coupon", btn, async () => {
      const code = ($("cp-code").value.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "")) || generateCouponCode();
      const scope = $("cp-scope").value;
      const partnerId = scope === "partner" ? $("cp-partner-id").value : "";
      const days = Math.max(1, Math.min(365, Number($("cp-days").value) || 30));
      const maxUses = Math.max(1, Number($("cp-max-uses").value) || 1);
      const isPromoForPartner = scope === "partner" && Boolean($("cp-is-promo")?.checked);

      if (scope === "partner" && !partnerId) {
        return showToast("اختر الدار المستهدفة أولاً", "", "warning");
      }

      try {
        await setDoc(doc(db, "coupons", code), {
          code,
          scope,
          partnerId,
          days,
          maxUses,
          isPromoForPartner,
          usedCount: 0,
          usedBy: [],
          active: true,
          createdAt: serverTimestamp()
        });
        await writeAuditLog("إصدار كود تفعيل", code, `${scope} · ${days} يوم`);
        $("form-create-coupon").reset();
        $("cp-partner-field")?.classList.toggle("hidden", $("cp-scope")?.value !== "partner");
        await reloadAll();
        copyToClipboard(code, `تم إصدار ونسخ الكود: ${code}`);
      } catch (err) {
        showToast("تعذّر إصدار الكود", err.message, "error");
      }
    });
  }

  function bind() {
    $("btn-save-billing-cfg")?.addEventListener("click", saveBillingConfig);
    $("sub-scope")?.addEventListener("change", (e) => {
      $("sub-partner-field")?.classList.toggle("hidden", e.target.value !== "partner");
    });
    $("cp-scope")?.addEventListener("change", (e) => {
      $("cp-partner-field")?.classList.toggle("hidden", e.target.value !== "partner");
    });
    $("form-grant-sub")?.addEventListener("submit", handleGrantSubscription);
    $("form-create-coupon")?.addEventListener("submit", handleCreateCoupon);
  }

  async function handleDelegatedClick(el) {
    if (el.dataset.toggleSub) {
      const s = state.subscriptions.find((x) => x.id === el.dataset.toggleSub);
      if (!s) return true;
      await updateDoc(doc(db, "subscriptions", s.id), { active: s.active === false, updatedAt: serverTimestamp() });
      await reloadAll();
      showToast(s.active === false ? "تم تفعيل الاشتراك" : "تم إيقاف الاشتراك", "", "info", 2000);
      return true;
    }
    if (el.dataset.delSub) {
      askConfirm("حذف الاشتراك", "سيُزال سجل الاشتراك لهذا البريد نهائياً.", async () => {
        await deleteDoc(doc(db, "subscriptions", el.dataset.delSub));
        await writeAuditLog("حذف اشتراك", el.dataset.delSub);
        await reloadAll();
        showToast("تم حذف الاشتراك", "", "info");
      });
      return true;
    }
    if (el.dataset.copyCoupon) {
      copyToClipboard(el.dataset.copyCoupon, "تم نسخ الكود");
      return true;
    }
    if (el.dataset.toggleCoupon) {
      const c = state.coupons.find((x) => x.id === el.dataset.toggleCoupon);
      if (!c) return true;
      await updateDoc(doc(db, "coupons", c.id), { active: c.active === false });
      await reloadAll();
      showToast(c.active === false ? "تم تفعيل الكود" : "تم إيقاف الكود", "", "info", 2000);
      return true;
    }
    if (el.dataset.delCoupon) {
      const code = el.dataset.delCoupon;
      askConfirm("حذف كود التفعيل", `حذف الرمز ${code} نهائياً؟`, async () => {
        await deleteDoc(doc(db, "coupons", code));
        await writeAuditLog("حذف كود", code);
        await reloadAll();
        showToast("تم حذف الكود", "", "info");
      });
      return true;
    }
    return false;
  }

  return { render, bind, handleDelegatedClick };
}
