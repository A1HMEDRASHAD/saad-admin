/**
 * لوحة تحكم منصة «ص» — وحدة المؤلفين والتوثيق ونخبة النقاد (js/authors-verify.js)
 * - مراجعة طلبات التوثيق بفرز أولوية (طلبات دور النشر السريعة مقابل طلبات الهوية الشخصية)
 * - حذف صور الهوية والسيلفي تلقائياً فور القبول أو الرفض حماية للخصوصية
 * - ربط حساب المؤلف تلقائياً بصفحته وبجميع كتبه وبشارته الزرقاء وصلاحية التغريد
 * - إدارة نخبة النقاد والمصرّح لهم بالنشر بشارات ملوّنة
 */

import {
  state,
  db,
  collection,
  doc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  serverTimestamp,
  $,
  $$,
  escapeHtml,
  normalizeEmail,
  normalizeNameKey,
  getSaadBridgeUrl,
  formatDateTimeAr,
  renderSealBadge,
  showToast,
  copyToClipboard,
  openModal,
  closeAllModals,
  askConfirm,
  withLock,
  writeAuditLog
} from "./firebase-core.js";

export function createAuthorsVerifyModule({ reloadAll }) {
  function getMergedAuthorsList() {
    const map = new Map();
    state.authors.forEach((a) => {
      const k = normalizeNameKey(a.name);
      if (k) map.set(k, { ...a, booksCount: 0, saved: true });
    });
    state.books.forEach((b) => {
      const rawName = String(b.authorName || "").trim();
      const k = normalizeNameKey(rawName);
      if (!k) return;
      if (map.has(k)) map.get(k).booksCount += 1;
      else map.set(k, { id: "", name: rawName, photoUrl: "", bio: "", socialUrl: "", badgeType: "none", linkedEmail: "", canPost: false, booksCount: 1, saved: false });
    });
    return Array.from(map.values()).sort((a, b) => (b.booksCount - a.booksCount) || String(a.name).localeCompare(String(b.name), "ar"));
  }

  function renderVerifyRequests() {
    const listEl = $("verify-requests-list");
    if (!listEl) return;

    $$("[data-vfilter]").forEach((b) => b.classList.toggle("active", b.dataset.vfilter === state.verifyFilter));

    const filtered = state.verifyRequests.filter((r) => {
      const st = r.status || "pending";
      if (state.verifyFilter === "pending") return st === "pending";
      if (state.verifyFilter === "publisher_fast") return r.channel === "publisher_fast";
      if (state.verifyFilter === "id_card") return r.channel !== "publisher_fast";
      return true;
    }).sort((a, b) => {
      // أولوية قصوى لطلبات دور النشر المعلّقة
      const pA = (a.channel === "publisher_fast" ? 2 : 1) + ((a.status || "pending") === "pending" ? 4 : 0);
      const pB = (b.channel === "publisher_fast" ? 2 : 1) + ((b.status || "pending") === "pending" ? 4 : 0);
      return pB - pA;
    });

    if (!filtered.length) {
      listEl.innerHTML = `<div class="empty-state">لا توجد طلبات توثيق في هذا التصنيف حالياً.</div>`;
      return;
    }

    const stMap = {
      pending: { text: "بانتظار المراجعة", cls: "pill-warn" },
      approved: { text: "تم التوثيق", cls: "pill-ok" },
      rejected: { text: "مرفوض", cls: "pill-danger" }
    };

    listEl.innerHTML = filtered.map((r) => {
      const sm = stMap[r.status || "pending"] || stMap.pending;
      const isPubFast = r.channel === "publisher_fast";
      return `
        <article class="ticket-row glass-panel">
          <div class="ticket-row-main">
            <div class="ticket-row-head">
              <strong class="safe-text">${escapeHtml(r.authorName || r.fullName || "متقدم للتوثيق")}</strong>
              <span class="pill-tag ${isPubFast ? "pill-ok" : "pill-info"}">${isPubFast ? "وارد عبر دار نشر (أولوية)" : "توثيق بالهوية الشخصية"}</span>
              <span class="pill-tag ${sm.cls}">${sm.text}</span>
            </div>
            <span class="field-hint safe-text">
              البريد: <span dir="ltr">${escapeHtml(r.email || "—")}</span>
              ${r.publisherName ? ` · الدار: ${escapeHtml(r.publisherName)}` : ""}
              ${r.docType ? ` · الوثيقة: ${escapeHtml(r.docType)}` : ""}
              · ${escapeHtml(formatDateTimeAr(r.createdAt))}
            </span>
          </div>
          <div class="inline-actions">
            <button type="button" class="btn btn-primary btn-xs" data-open-verify="${escapeHtml(r.id)}">مراجعة واتخاذ قرار</button>
          </div>
        </article>`;
    }).join("");
  }

  function renderAuthorsCatalog() {
    const listEl = $("authors-admin-list");
    if (!listEl) return;

    const q = normalizeNameKey($("authors-search-input")?.value || "");
    const list = getMergedAuthorsList().filter((a) => !q || normalizeNameKey(`${a.name} ${a.linkedEmail || ""} ${a.bio || ""}`).includes(q));

    if (!list.length) {
      listEl.innerHTML = `<div class="empty-state">لا يوجد مؤلفون مطابقون. اضغط «استيراد من الكتب» لسحب أسماء المؤلفين تلقائياً.</div>`;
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
              ${renderSealBadge(a.badgeType || (a.verified ? "blue" : "none"))}
              <span class="pill-tag pill-info">${a.booksCount} أعمال</span>
              ${a.canPost ? `<span class="pill-tag pill-ok">مصرّح بالتغريد</span>` : ""}
            </div>
          </div>
        </div>
        ${a.linkedEmail ? `<span class="field-hint" dir="ltr" style="text-align:right;">الحساب المرتبط: ${escapeHtml(a.linkedEmail)}</span>` : ""}
        <p class="field-hint safe-text">${escapeHtml(a.bio || "بدون نبذة بعد.")}</p>
        <div class="partner-card-actions">
          <button type="button" class="btn btn-soft btn-xs" data-edit-author-name="${escapeHtml(a.name)}" data-edit-author-id="${escapeHtml(a.id || "")}">
            <span class="ms-icon">edit</span><span>تعديل وربط</span>
          </button>
          <button type="button" class="btn btn-ghost btn-xs" data-copy-author-link="${escapeHtml(a.name)}">
            <span class="ms-icon">share</span><span>الرابط</span>
          </button>
          ${a.saved ? `<button type="button" class="btn btn-danger btn-xs" data-del-author="${escapeHtml(a.id)}">حذف</button>` : ""}
        </div>
      </article>`).join("");
  }

  function renderEliteUsers() {
    const listEl = $("elite-users-list");
    if (!listEl) return;

    if (!state.eliteUsers.length) {
      listEl.innerHTML = `<div class="empty-state">لا توجد حسابات مفعّلة بصلاحية النشر والتغريد بعد.</div>`;
      return;
    }

    listEl.innerHTML = state.eliteUsers.map((u) => `
      <div class="item-row">
        <div class="item-row-info">
          <div class="inline-actions" style="gap:6px;">
            <strong class="safe-text">${escapeHtml(u.name || u.email)}</strong>
            ${renderSealBadge(u.badgeType || "purple")}
            ${u.linkedAuthorName ? `<span class="pill-tag pill-neutral">مؤلف: ${escapeHtml(u.linkedAuthorName)}</span>` : ""}
            ${u.linkedPartnerName ? `<span class="pill-tag pill-neutral">جهة: ${escapeHtml(u.linkedPartnerName)}</span>` : ""}
          </div>
          <span dir="ltr" style="text-align:right;">${escapeHtml(u.email || u.id)}</span>
        </div>
        <div class="inline-actions">
          <button type="button" class="btn btn-ghost btn-xs" data-open-sanction="${escapeHtml(u.id)}" data-sanction-name="${escapeHtml(u.name || u.email)}">قيود</button>
          <button type="button" class="btn btn-danger btn-xs" data-revoke-post-uid="${escapeHtml(u.id)}">سحب الصلاحية</button>
        </div>
      </div>`).join("");
  }

  function render() {
    renderVerifyRequests();
    renderAuthorsCatalog();
    renderEliteUsers();
  }

  async function syncAuthorRoleToUserAccount(email, { authorId, authorName, badgeType, canPost }) {
    const cleanEmail = normalizeEmail(email);
    if (!cleanEmail) return null;
    try {
      const snap = await getDocs(query(collection(db, "users"), where("email", "==", cleanEmail)));
      let linkedUid = "";
      await Promise.all(snap.docs.map((d) => {
        linkedUid = d.id;
        return setDoc(doc(db, "users", d.id), {
          canPost: Boolean(canPost),
          verified: badgeType !== "none",
          badgeType,
          linkedAuthorId: authorId || "",
          linkedAuthorName: authorName || "",
          verifiedAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        }, { merge: true });
      }));
      return linkedUid;
    } catch {
      return null;
    }
  }

  function openAuthorModal(authorId = "", presetName = "") {
    const existing = authorId
      ? state.authors.find((a) => a.id === authorId)
      : (presetName ? state.authors.find((a) => normalizeNameKey(a.name) === normalizeNameKey(presetName)) : null);

    $("modal-author-title").textContent = existing ? `إدارة المؤلف: ${existing.name}` : (presetName ? `توثيق وربط: ${presetName}` : "إضافة مؤلف جديد");
    $("a-id").value = existing?.id || "";
    $("a-name").value = existing?.name || presetName || "";
    $("a-linked-email").value = existing?.linkedEmail || "";
    $("a-badge").value = existing?.badgeType || (existing?.verified ? "blue" : "blue");
    $("a-photo").value = existing?.photoUrl || "";
    $("a-bio").value = existing?.bio || "";
    $("a-social").value = existing?.socialUrl || "";
    $("a-can-post").checked = existing ? existing.canPost !== false : true;
    openModal("modal-author");
  }

  async function saveAuthorForm(e) {
    e.preventDefault();
    const submitBtn = e.submitter || $("form-author")?.querySelector('[type="submit"]');
    await withLock("save_author", submitBtn, async () => {
      const id = $("a-id").value.trim();
      const name = $("a-name").value.trim();
      if (!name) return;

      const linkedEmail = normalizeEmail($("a-linked-email").value);
      const badgeType = $("a-badge").value || "blue";
      const canPost = $("a-can-post").checked;
      const nameKey = normalizeNameKey(name);

      const payload = {
        name,
        nameKey,
        linkedEmail,
        badgeType,
        verified: badgeType !== "none",
        canPost,
        photoUrl: $("a-photo").value.trim(),
        bio: $("a-bio").value.trim(),
        socialUrl: $("a-social").value.trim(),
        updatedAt: serverTimestamp()
      };

      try {
        let targetId = id;
        if (id) {
          await setDoc(doc(db, "authors", id), payload, { merge: true });
        } else {
          const dup = state.authors.find((a) => normalizeNameKey(a.name) === nameKey);
          if (dup) {
            targetId = dup.id;
            await setDoc(doc(db, "authors", dup.id), payload, { merge: true });
          } else {
            const ref = await addDoc(collection(db, "authors"), { ...payload, createdAt: serverTimestamp() });
            targetId = ref.id;
          }
        }

        if (linkedEmail) {
          const linkedUid = await syncAuthorRoleToUserAccount(linkedEmail, {
            authorId: targetId,
            authorName: name,
            badgeType,
            canPost
          });
          if (linkedUid) {
            await updateDoc(doc(db, "authors", targetId), { linkedUid }).catch(() => {});
          }
        }

        await writeAuditLog("توثيق / ربط مؤلف", name, linkedEmail || "بدون بريد");
        closeAllModals();
        await reloadAll();
        showToast("تم حفظ وربط المؤلف", `«${name}» محدّث الآن مع شارته وصلاحية النشر.`, "success");
      } catch (err) {
        showToast("تعذّر الحفظ", err.message, "error");
      }
    });
  }

  async function importAuthorsFromBooks() {
    const unsaved = getMergedAuthorsList().filter((a) => !a.saved && a.name);
    if (!unsaved.length) {
      return showToast("كل المؤلفين مسجلون بالفعل", "لا توجد أسماء جديدة في كتالوج الكتب.", "info");
    }
    try {
      await Promise.all(unsaved.map((a) =>
        addDoc(collection(db, "authors"), {
          name: a.name,
          nameKey: normalizeNameKey(a.name),
          linkedEmail: "",
          badgeType: "none",
          verified: false,
          canPost: false,
          photoUrl: "",
          bio: "",
          socialUrl: "",
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        })
      ));
      await reloadAll();
      showToast("تم الاستيراد بنجاح", `أُضيف ${unsaved.length} مؤلف من الكتب.`, "success");
    } catch (err) {
      showToast("تعذّر الاستيراد", err.message, "error");
    }
  }

  function openVerifyReviewModal(reqId) {
    const r = state.verifyRequests.find((x) => x.id === reqId);
    if (!r) return;

    $("vr-id").value = r.id;
    $("vr-author-name").value = r.authorName || r.fullName || "";
    $("vr-badge-pick").value = r.requestedBadge || "blue";
    $("vr-note").value = r.adminNote || "";
    $("vr-wipe-docs").checked = true;

    const isPubFast = r.channel === "publisher_fast";
    $("vr-details-box").innerHTML = `
      <div class="inline-actions" style="margin-bottom:8px;">
        <span class="pill-tag ${isPubFast ? "pill-ok" : "pill-info"}">${isPubFast ? "مسار سريع عبر دار نشر" : "مسار الهوية الشخصية"}</span>
        <span class="field-hint">${escapeHtml(formatDateTimeAr(r.createdAt))}</span>
      </div>
      <strong>الاسم الأدبي / المطلوب:</strong> ${escapeHtml(r.authorName || "—")}<br>
      <strong>الاسم الكامل في الهوية:</strong> ${escapeHtml(r.fullName || "—")}<br>
      <strong>البريد المسجّل في ص:</strong> <span dir="ltr">${escapeHtml(r.email || "—")}</span><br>
      ${r.publisherName ? `<strong>دار النشر الموثِّقة:</strong> ${escapeHtml(r.publisherName)}<br>` : ""}
      ${r.docType ? `<strong>نوع الوثيقة:</strong> ${escapeHtml(r.docType)} · رقم: <span dir="ltr">${escapeHtml(r.docNumber || "—")}</span><br>` : ""}
      ${r.booksList ? `<strong>الأعمال المنشورة:</strong> ${escapeHtml(r.booksList)}<br>` : ""}
      ${r.notes ? `<strong>ملاحظات المتقدم:</strong> ${escapeHtml(r.notes)}` : ""}
    `;

    const docsBox = $("vr-docs-box");
    const imgs = [];
    if (r.idPhotoDataUrl) imgs.push({ label: "صورة الوثيقة الرسمية", src: r.idPhotoDataUrl });
    if (r.selfiePhotoDataUrl) imgs.push({ label: "صورة السيلفي مع الوثيقة", src: r.selfiePhotoDataUrl });
    if (imgs.length) {
      docsBox.innerHTML = imgs.map((im) => `
        <div class="vr-doc-card">
          <img src="${escapeHtml(im.src)}" alt="${escapeHtml(im.label)}">
          <span class="field-hint">${escapeHtml(im.label)}</span>
        </div>`).join("");
      docsBox.classList.remove("hidden");
    } else {
      docsBox.innerHTML = "";
      docsBox.classList.add("hidden");
    }

    openModal("modal-verify-review");
  }

  async function processVerifyDecision(approved) {
    const reqId = $("vr-id").value.trim();
    const r = state.verifyRequests.find((x) => x.id === reqId);
    if (!r) return;

    const authorName = $("vr-author-name").value.trim() || r.authorName || r.fullName || "";
    const badgeType = $("vr-badge-pick").value || "blue";
    const note = $("vr-note").value.trim();
    const wipeDocs = $("vr-wipe-docs").checked;

    const reqPatch = {
      status: approved ? "approved" : "rejected",
      adminNote: note || (approved ? "تم التحقق وتوثيق الحساب وربط الأعمال بنجاح." : "تعذّر اعتماد الطلب، يرجى مراجعة البيانات أو التوثيق عبر دار النشر."),
      reviewedAt: serverTimestamp(),
      ...(wipeDocs ? { idPhotoDataUrl: "", selfiePhotoDataUrl: "", docNumber: "", docsWiped: true } : {})
    };

    await updateDoc(doc(db, "verificationRequests", r.id), reqPatch);

    if (approved) {
      const nameKey = normalizeNameKey(authorName);
      const existing = state.authors.find((a) => normalizeNameKey(a.name) === nameKey);
      let authorId = existing?.id || "";
      const authorData = {
        name: authorName,
        nameKey,
        linkedEmail: normalizeEmail(r.email),
        linkedUid: r.uid || "",
        badgeType,
        verified: true,
        canPost: true,
        verifiedAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      if (existing) {
        await setDoc(doc(db, "authors", existing.id), authorData, { merge: true });
      } else {
        const ref = await addDoc(collection(db, "authors"), { photoUrl: "", bio: "", socialUrl: "", ...authorData, createdAt: serverTimestamp() });
        authorId = ref.id;
      }

      if (r.uid) {
        await setDoc(doc(db, "users", r.uid), {
          canPost: true,
          verified: true,
          badgeType,
          linkedAuthorId: authorId,
          linkedAuthorName: authorName,
          verifiedAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        }, { merge: true });
      } else if (r.email) {
        await syncAuthorRoleToUserAccount(r.email, { authorId, authorName, badgeType, canPost: true });
      }
    }

    await writeAuditLog(approved ? "اعتماد توثيق" : "رفض توثيق", authorName || r.email, wipeDocs ? "تم مسح الوثائق تلقائياً" : "");
    closeAllModals();
    await reloadAll();
    showToast(approved ? "تم التوثيق والربط بنجاح" : "تم رفض الطلب", wipeDocs ? "أُزيلت صور الهوية من السجل تلقائياً." : "", approved ? "success" : "info");
  }

  async function handleGrantPublisherRole(e) {
    e.preventDefault();
    const btn = e.submitter || $("form-grant-publisher-role")?.querySelector('[type="submit"]');
    await withLock("grant_role", btn, async () => {
      const email = normalizeEmail($("role-email").value);
      const badgeType = $("role-badge").value || "purple";
      if (!email) return;

      const snap = await getDocs(query(collection(db, "users"), where("email", "==", email)));
      if (snap.empty) {
        return showToast("الحساب غير مسجّل بعد", "يجب أن يسجّل المستخدم الدخول في منصة ص مرة واحدة على الأقل أولاً.", "warning", 4200);
      }
      await Promise.all(snap.docs.map((d) =>
        setDoc(doc(db, "users", d.id), {
          canPost: true,
          verified: true,
          badgeType,
          verifiedAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        }, { merge: true })
      ));
      await writeAuditLog("منح صلاحية نشر وشارة", email, badgeType);
      $("form-grant-publisher-role").reset();
      await reloadAll();
      showToast("تم تفعيل النشر والشارة", `أصبح للحساب ${email} صلاحية التغريد بالشارة المختارة.`, "success");
    });
  }

  function bind() {
    $$("#authors-subtabs [data-asub]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const sub = btn.dataset.asub;
        $$("#authors-subtabs [data-asub]").forEach((b) => b.classList.toggle("active", b === btn));
        ["requests", "catalog", "elite"].forEach((k) => $(`asub-panel-${k}`)?.classList.toggle("active", k === sub));
      });
    });

    $$("[data-vfilter]").forEach((btn) => {
      btn.addEventListener("click", () => { state.verifyFilter = btn.dataset.vfilter; renderVerifyRequests(); });
    });

    $("authors-search-input")?.addEventListener("input", renderAuthorsCatalog);
    $("btn-sync-authors-from-books")?.addEventListener("click", importAuthorsFromBooks);
    $("btn-add-author")?.addEventListener("click", () => openAuthorModal("", ""));
    $("btn-clear-author-photo")?.addEventListener("click", () => { $("a-photo").value = ""; });
    $("form-author")?.addEventListener("submit", saveAuthorForm);

    $("form-verify-review")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = e.submitter || $("form-verify-review")?.querySelector('[type="submit"]');
      await withLock("verify_approve", btn, () => processVerifyDecision(true));
    });
    $("btn-vr-reject")?.addEventListener("click", (e) => {
      withLock("verify_reject", e.currentTarget, () => processVerifyDecision(false));
    });

    $("form-grant-publisher-role")?.addEventListener("submit", handleGrantPublisherRole);
  }

  async function handleDelegatedClick(el) {
    if (el.dataset.openVerify) {
      openVerifyReviewModal(el.dataset.openVerify);
      return true;
    }
    if (el.dataset.editAuthorName) {
      openAuthorModal(el.dataset.editAuthorId || "", el.dataset.editAuthorName);
      return true;
    }
    if (el.dataset.copyAuthorLink) {
      copyToClipboard(`${getSaadBridgeUrl()}/go/author/${encodeURIComponent(el.dataset.copyAuthorLink)}`, `تم نسخ رابط «${el.dataset.copyAuthorLink}»`);
      return true;
    }
    if (el.dataset.delAuthor) {
      const a = state.authors.find((x) => x.id === el.dataset.delAuthor);
      if (!a) return true;
      askConfirm("حذف سجل المؤلف", `سيعود «${a.name}» لحالته الافتراضية دون توثيق.`, async () => {
        await deleteDoc(doc(db, "authors", a.id));
        await writeAuditLog("حذف مؤلف", a.name);
        await reloadAll();
        showToast("تم الحذف", "", "info");
      });
      return true;
    }
    if (el.dataset.revokePostUid) {
      const uid = el.dataset.revokePostUid;
      askConfirm("سحب صلاحية التغريد والشارة", "سيُمنع هذا الحساب من نشر التغريدات وتُزال شارته فوراً.", async () => {
        await setDoc(doc(db, "users", uid), { canPost: false, verified: false, badgeType: "none", updatedAt: serverTimestamp() }, { merge: true });
        await writeAuditLog("سحب صلاحية نشر", uid);
        await reloadAll();
        showToast("تم سحب الصلاحية", "", "info");
      });
      return true;
    }
    return false;
  }

  return { render, bind, handleDelegatedClick };
}
