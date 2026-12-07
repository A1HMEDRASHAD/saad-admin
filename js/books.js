/**
 * لوحة تحكم منصة «ص» — وحدة كتالوج الكتب والخزنة المحمية (js/books.js)
 * - رفع ملفات PDF / EPUB مباشرة عبر saad-bridge إلى Cloudflare R2
 * - حفظ مسار الملف المحمي داخل وثيقة خاصة (books/{id}/private/file) لا يقرأها العامة
 * - ضبط الشراء الفردي (Google Play SKU)، رابط النسخة الورقية، العينة الصوتية، الفصول، والمعاينة
 */

import {
  state,
  db,
  collection,
  doc,
  getDoc,
  setDoc,
  addDoc,
  deleteDoc,
  serverTimestamp,
  $,
  escapeHtml,
  getSaadBridgeUrl,
  formatBytes,
  getPartnerById,
  showToast,
  openModal,
  closeAllModals,
  askConfirm,
  withLock,
  writeAuditLog
} from "./firebase-core.js";

export function createBooksModule({ reloadAll }) {
  function populatePartnerSelects() {
    const all = state.partners;
    const general = state.partners.filter((p) => p.type !== "curriculum");

    const filterSel = $("books-partner-filter");
    if (filterSel) {
      const prev = filterSel.value || "all";
      filterSel.innerHTML = `<option value="all">جميع الكيانات والمناهج (${all.length})</option>` +
        all.map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)}${p.type === "curriculum" ? " (منهج)" : ""}</option>`).join("");
      filterSel.value = all.some((p) => p.id === prev) ? prev : "all";
    }

    const bookPartnerSel = $("b-partner");
    if (bookPartnerSel) {
      bookPartnerSel.innerHTML = all.length
        ? all.map((p) => {
            const tag = p.type === "curriculum"
              ? " [منهج]"
              : (p.hostingMode === "managed_hosted" ? " [مستضافة]" : (p.isSaadOwned ? " [ص]" : " [API]"));
            return `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)}${tag}</option>`;
          }).join("")
        : `<option value="">أضف دار نشر أو مكتبة أولاً</option>`;
    }

    const optsGeneral = general.length
      ? general.map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)}</option>`).join("")
      : `<option value="">لا توجد دور نشر مضافة</option>`;

    if ($("sub-partner-id")) $("sub-partner-id").innerHTML = optsGeneral;
    if ($("cp-partner-id")) $("cp-partner-id").innerHTML = optsGeneral;
  }

  function syncBookModalTermOptions() {
    const partnerId = $("b-partner")?.value || "";
    const partner = getPartnerById(partnerId);
    const isCurr = partner?.type === "curriculum";
    $("b-term-wrap")?.classList.toggle("hidden", !isCurr);

    const dl = $("b-term-options");
    if (dl && isCurr) {
      const terms = Array.isArray(partner.terms) && partner.terms.length
        ? partner.terms
        : ["الفصل الدراسي الأول", "الفصل الدراسي الثاني", "الملازم والمراجعات"];
      dl.innerHTML = terms.map((t) => `<option value="${escapeHtml(t)}"></option>`).join("");
    }
  }

  function render() {
    populatePartnerSelects();
    const listEl = $("books-admin-list");
    if (!listEl) return;

    const q = String($("books-search-input")?.value || "").trim().toLowerCase();
    const partnerFilter = $("books-partner-filter")?.value || "all";

    const filtered = state.books.filter((b) => {
      if (partnerFilter !== "all" && b.partnerId !== partnerFilter) return false;
      if (q) {
        const hay = `${b.title || ""} ${b.authorName || ""} ${b.category || ""} ${b.term || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (!filtered.length) {
      listEl.innerHTML = `<div class="empty-state">لا توجد كتب مطابقة حالياً. اضغط «إضافة كتاب» لإدراج إصدار جديد.</div>`;
      return;
    }

    listEl.innerHTML = filtered.map((b) => {
      const partner = getPartnerById(b.partnerId);
      const isCurr = Boolean(b.isCurriculum || partner?.type === "curriculum");
      const isVault = Boolean(b.hasProtectedFile || (b.externalId && !b.fileUrl));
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
              ${isVault ? `<span class="pill-tag pill-accent">خزنة محمية</span>` : ""}
              ${isCurr ? `<span class="pill-tag pill-info">${escapeHtml(b.term || "منهج")}</span>` : ""}
              ${b.freeRead ? `<span class="pill-tag pill-ok">مجاني</span>` : `<span class="pill-tag pill-accent">مدفوع / Pro</span>`}
              ${b.singleBuyEnabled ? `<span class="pill-tag pill-info">شراء فردي</span>` : ""}
              ${b.paperbackUrl ? `<span class="pill-tag pill-neutral">نسخة ورقية</span>` : ""}
              ${b.audioSampleUrl ? `<span class="pill-tag pill-neutral">عينة صوتية</span>` : ""}
              ${b.published === false ? `<span class="pill-tag pill-warn">مسودة</span>` : ""}
            </div>
            <div class="book-admin-actions">
              <button type="button" class="btn btn-soft btn-xs" data-edit-book="${escapeHtml(b.id)}">تعديل</button>
              <button type="button" class="btn btn-danger btn-xs" data-del-book="${escapeHtml(b.id)}">حذف</button>
            </div>
          </div>
        </article>`;
    }).join("");
  }

  async function openBookModal(bookId = null, presetPartnerId = null) {
    if (!state.partners.length) {
      return showToast("أضف دار نشر أو مكتبة أولاً", "يجب وجود كيان أو منهج لربط الكتاب به.", "warning");
    }
    const b = bookId ? state.books.find((x) => x.id === bookId) : null;
    $("modal-book-title").textContent = b ? `تعديل كتاب: ${b.title}` : "إضافة كتاب جديد";
    $("b-id").value = b?.id || "";
    $("b-title").value = b?.title || "";
    $("b-author").value = b?.authorName || "";
    $("b-partner").value = b?.partnerId || presetPartnerId || state.partners[0].id;
    $("b-category").value = b?.category || "";
    $("b-format").value = b?.format || "pdf";
    $("b-term").value = b?.term || "";
    $("b-cover-url").value = b?.coverUrl || "";
    $("b-paperback-url").value = b?.paperbackUrl || "";
    $("b-audio-sample-url").value = b?.audioSampleUrl || "";
    $("b-summary").value = b?.summary || "";
    $("b-free").checked = Boolean(b?.freeRead);
    $("b-kids").checked = Boolean(b?.kidsFriendly);
    $("b-published").checked = b ? b.published !== false : true;
    $("b-single-buy").checked = Boolean(b?.singleBuyEnabled);
    $("b-play-product-id").value = b?.playProductId || "";
    $("b-preview-enabled").checked = b ? b.previewEnabled !== false : true;
    $("b-preview-pct").value = b?.previewPercent ?? "";

    // قراءة المسار المحمي من الوثيقة الخاصة books/{id}/private/file
    let r2Key = b?.externalId || "";
    let directUrl = b?.fileUrl || "";
    if (b?.id) {
      try {
        const privSnap = await getDoc(doc(db, "books", b.id, "private", "file"));
        if (privSnap.exists()) {
          r2Key = privSnap.data().r2Key || r2Key;
          directUrl = privSnap.data().fileUrl || directUrl;
        }
      } catch { /* fallback */ }
    }
    $("b-external-id").value = r2Key;
    $("b-file-url").value = directUrl;

    syncBookModalTermOptions();

    const statusEl = $("b-upload-status");
    if (statusEl) {
      statusEl.textContent = r2Key
        ? `الملف مرتبط بالخزنة المحمية (${r2Key}) — يمكنك رفع ملف جديد لاستبداله.`
        : "اختر ملف PDF أو EPUB ليُرفع محمياً في R2 ويُحفظ مساره في سجل خاص.";
    }
    openModal("modal-book");
  }

  async function uploadBookFileToBridge(file) {
    if (!file || !state.user) return;
    const lower = String(file.name || "").toLowerCase();
    const isEpub = lower.endsWith(".epub") || file.type.includes("epub");
    const isPdf = lower.endsWith(".pdf") || file.type.includes("pdf");
    if (!isEpub && !isPdf) {
      return showToast("صيغة غير مدعومة", "يُسمح فقط برفع ملفات PDF أو EPUB.", "warning");
    }

    const partnerId = $("b-partner")?.value || "saad";
    const btn = $("btn-upload-book-file");
    const statusEl = $("b-upload-status");

    await withLock("upload_book_file", btn, async () => {
      if (statusEl) statusEl.textContent = `جاري رفع «${file.name}» (${formatBytes(file.size)}) إلى الخزنة المحمية...`;
      try {
        const token = await state.user.getIdToken();
        const form = new FormData();
        form.append("file", file);
        form.append("partnerId", partnerId);

        const res = await fetch(`${getSaadBridgeUrl()}/upload?partnerId=${encodeURIComponent(partnerId)}`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: form
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok || !data.key) {
          throw new Error(data.error || `فشل الرفع (رمز ${res.status})`);
        }

        $("b-external-id").value = data.key;
        $("b-file-url").value = "";
        $("b-format").value = data.format || (isEpub ? "epub" : "pdf");
        if (!$("b-title").value.trim()) {
          $("b-title").value = file.name.replace(/\.(pdf|epub)$/i, "").replace(/[_-]+/g, " ").trim();
        }
        if (statusEl) statusEl.textContent = `تم الرفع بنجاح (${formatBytes(data.size || file.size)}) — المسار المحمي: ${data.key}`;
        showToast("تم رفع الكتاب للخزنة المحمية", "أصبح الملف جاهزاً للقراءة المحمية عبر الجسر السحابي.", "success");
      } catch (err) {
        if (statusEl) statusEl.textContent = `تعذّر الرفع: ${err.message}`;
        showToast("فشل رفع الملف", err.message, "error", 4800);
      }
    });
  }

  async function deleteBookFileFromBridge(r2Key) {
    if (!r2Key || !state.user || r2Key.startsWith("http")) return;
    try {
      const token = await state.user.getIdToken();
      await fetch(`${getSaadBridgeUrl()}/delete?key=${encodeURIComponent(r2Key)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` }
      });
    } catch { /* ignore */ }
  }

  async function saveBookForm(e) {
    e.preventDefault();
    const submitBtn = e.submitter || $("form-book")?.querySelector('[type="submit"]');
    await withLock("save_book", submitBtn, async () => {
      const id = $("b-id").value.trim();
      const title = $("b-title").value.trim();
      const partnerId = $("b-partner").value;
      if (!title || !partnerId) return;

      const partner = getPartnerById(partnerId);
      const isCurriculum = partner?.type === "curriculum";
      const isInternalCloud = Boolean(partner?.isSaadOwned || isCurriculum || partner?.hostingMode === "managed_hosted");
      const r2Key = $("b-external-id").value.trim();
      const directUrl = $("b-file-url").value.trim();
      const freeRead = isCurriculum ? true : $("b-free").checked;
      const rawPrevPct = $("b-preview-pct")?.value.trim();
      const previewPercent = rawPrevPct !== "" && rawPrevPct !== undefined ? Math.min(35, Math.max(0, Number(rawPrevPct) || 0)) : null;

      // لا نكشف روابط الملفات المدفوعة في الوثيقة العامة، بل تُحفظ في books/{id}/private/file
      const publicPayload = {
        title,
        authorName: $("b-author").value.trim(),
        partnerId,
        isCurriculum,
        term: isCurriculum ? ($("b-term")?.value.trim() || "") : "",
        category: $("b-category").value.trim(),
        format: $("b-format").value || "pdf",
        hasProtectedFile: Boolean(r2Key || directUrl),
        externalId: "",
        fileUrl: freeRead && directUrl && !r2Key ? directUrl : "",
        coverUrl: $("b-cover-url").value.trim(),
        paperbackUrl: $("b-paperback-url").value.trim(),
        audioSampleUrl: $("b-audio-sample-url").value.trim(),
        summary: $("b-summary").value.trim(),
        freeRead,
        kidsFriendly: $("b-kids").checked,
        published: $("b-published").checked,
        singleBuyEnabled: $("b-single-buy").checked,
        playProductId: $("b-single-buy").checked ? $("b-play-product-id").value.trim() : "",
        previewEnabled: $("b-preview-enabled").checked,
        previewPercent,
        trashed: false,
        updatedAt: serverTimestamp()
      };

      try {
        if (isInternalCloud && partner && !partner.bridgeUrl) {
          await setDoc(doc(db, "partners", partner.id), {
            bridgeUrl: getSaadBridgeUrl(),
            connectionStatus: "connected",
            updatedAt: serverTimestamp()
          }, { merge: true });
        }

        let targetId = id;
        if (id) {
          await setDoc(doc(db, "books", id), publicPayload, { merge: true });
        } else {
          const ref = await addDoc(collection(db, "books"), {
            ...publicPayload,
            avgRating: 0,
            ratingCount: 0,
            reviewsCount: 0,
            likesCount: 0,
            readsCount: 0,
            createdAt: serverTimestamp()
          });
          targetId = ref.id;
        }

        await setDoc(doc(db, "books", targetId, "private", "file"), {
          r2Key,
          fileUrl: directUrl,
          updatedAt: serverTimestamp()
        }, { merge: true });

        await writeAuditLog(id ? "تعديل كتاب" : "إضافة كتاب", title, partner?.name || "");
        closeAllModals();
        await reloadAll();
        showToast("تم حفظ الكتاب وتأمين ملفه", `«${title}» جاهز في المنصة.`, "success");
      } catch (err) {
        showToast("تعذّر حفظ الكتاب", err.message, "error");
      }
    });
  }

  function bind() {
    $("btn-open-add-book")?.addEventListener("click", () => openBookModal(null));
    $("books-search-input")?.addEventListener("input", render);
    $("books-partner-filter")?.addEventListener("change", render);
    $("b-partner")?.addEventListener("change", syncBookModalTermOptions);
    $("form-book")?.addEventListener("submit", saveBookForm);

    $("btn-upload-book-file")?.addEventListener("click", () => $("input-book-file-upload")?.click());
    $("input-book-file-upload")?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (file) await uploadBookFileToBridge(file);
      e.target.value = "";
    });
  }

  async function handleDelegatedClick(el) {
    if (el.dataset.editBook) {
      await openBookModal(el.dataset.editBook);
      return true;
    }
    if (el.dataset.delBook) {
      const b = state.books.find((x) => x.id === el.dataset.delBook);
      if (!b) return true;
      askConfirm("حذف كتاب", `سيتم حذف «${b.title}» من المنصة وحذف ملفه المحمي من خزنة R2 إن وجد.`, async () => {
        try {
          const privSnap = await getDoc(doc(db, "books", b.id, "private", "file")).catch(() => null);
          const key = privSnap?.exists() ? privSnap.data().r2Key : b.externalId;
          if (key) await deleteBookFileFromBridge(key);
          await deleteDoc(doc(db, "books", b.id, "private", "file")).catch(() => {});
          await deleteDoc(doc(db, "books", b.id));
          await writeAuditLog("حذف كتاب", b.title);
          await reloadAll();
          showToast("تم حذف الكتاب", "", "info");
        } catch (err) {
          showToast("تعذّر الحذف", err.message, "error");
        }
      });
      return true;
    }
    return false;
  }

  return { render, bind, openBookModal, populatePartnerSelects, handleDelegatedClick };
}
