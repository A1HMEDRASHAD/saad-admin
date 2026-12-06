/**
 * مركز إدارة منصة «ص» المتقدم — v4.0
 * يُضاف بسطر واحد في saad-admin/index.html دون تعديل البنية القديمة
 */
import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  getDocs,
  deleteDoc,
  collection,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

const DEFAULT_CONFIG = {
  bridgeUrl: localStorage.getItem("saad_v4_bridge_url") || "",
  publicDomain: "https://a1hmedrashad.github.io/saad-app",
  downloadSource: "direct_apk", // direct_apk | google_play | app_gallery | external
  apkUrl: "",
  latestVersion: "4.0.0",
  latestVersionCode: 4,
  releaseNotes: "تحديث شامل: Saad Player للفيديو والصوتيات، ملفات شخصية ووضع أطفال، وموقع عام مفهرس.",
  forceUpdate: false,
  logoUrl: "",
  tagline: "ص — عالمك المتكامل للقراءة، البودكاست، والوسائط",
  enableCurriculum: false,
  webStorefrontEnabled: true,
  allowWebLocalReader: true
};

let dbInstance = null;
let cachedBooks = [];
let cachedEpisodes = [];
let selectedTarget = null;
let currentSettings = { ...DEFAULT_CONFIG };

/* -------------------- اكتشاف اتصال Firestore تلقائياً -------------------- */
function extractConfigFromPageScripts() {
  if (window.firebaseConfig && window.firebaseConfig.apiKey) return window.firebaseConfig;
  const scripts = Array.from(document.querySelectorAll("script"));
  for (const s of scripts) {
    const txt = s.textContent || "";
    if (txt.includes("apiKey") && txt.includes("saad-app01")) {
      const apiKey = (txt.match(/apiKey\s*:\s*["']([^"']+)["']/) || [])[1];
      const authDomain = (txt.match(/authDomain\s*:\s*["']([^"']+)["']/) || [])[1] || "saad-app01.firebaseapp.com";
      const projectId = (txt.match(/projectId\s*:\s*["']([^"']+)["']/) || [])[1] || "saad-app01";
      const appId = (txt.match(/appId\s*:\s*["']([^"']+)["']/) || [])[1];
      if (apiKey) return { apiKey, authDomain, projectId, appId };
    }
  }
  return null;
}

function getDb() {
  if (dbInstance) return dbInstance;
  if (window.saadDb) {
    dbInstance = window.saadDb;
    return dbInstance;
  }
  const apps = getApps();
  if (apps.length > 0) {
    const named = apps.find(a => a.name === "saad-v4-admin") || apps[0];
    dbInstance = getFirestore(named);
    return dbInstance;
  }
  const cfg = extractConfigFromPageScripts();
  if (cfg) {
    const app = initializeApp(cfg, "saad-v4-admin");
    dbInstance = getFirestore(app);
    return dbInstance;
  }
  throw new Error("تعذر اكتشاف إعدادات Firebase تلقائياً من الصفحة. تأكد من فتح لوحة التحكم الرسمية.");
}

/* -------------------- التصميم العصري للوحة التحكم v4 -------------------- */
function injectStyles() {
  if (document.getElementById("saad-v4-style")) return;
  const style = document.createElement("style");
  style.id = "saad-v4-style";
  style.textContent = `
    #saad-v4-fab {
      position: fixed;
      bottom: 18px;
      left: 18px;
      z-index: 99998;
      background: linear-gradient(135deg, #0f172a, #1e3a8a);
      color: #fff;
      border: 1px solid rgba(255,255,255,0.18);
      border-radius: 999px;
      padding: 12px 18px;
      font-family: inherit;
      font-size: 13.5px;
      font-weight: 700;
      box-shadow: 0 10px 30px rgba(15,23,42,0.35);
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 8px;
      transition: transform 0.18s ease, box-shadow 0.18s ease;
    }
    #saad-v4-fab:active { transform: scale(0.96); }
    #saad-v4-overlay {
      position: fixed;
      inset: 0;
      z-index: 99999;
      background: rgba(15, 23, 42, 0.58);
      backdrop-filter: blur(6px);
      display: none;
      align-items: center;
      justify-content: center;
      padding: 12px;
      direction: rtl;
      font-family: 'Tajawal', 'Readex Pro', system-ui, sans-serif;
    }
    #saad-v4-overlay.open { display: flex; }
    .sv4-modal {
      width: 100%;
      max-width: 640px;
      max-height: 90vh;
      background: #ffffff;
      color: #0f172a;
      border-radius: 22px;
      box-shadow: 0 24px 60px rgba(0,0,0,0.3);
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    .sv4-head {
      padding: 16px 20px;
      background: #0f172a;
      color: #fff;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .sv4-head h3 { margin: 0; font-size: 16px; font-weight: 800; }
    .sv4-close {
      background: rgba(255,255,255,0.14);
      color: #fff;
      border: none;
      width: 34px;
      height: 34px;
      border-radius: 50%;
      font-size: 18px;
      cursor: pointer;
    }
    .sv4-tabs {
      display: flex;
      gap: 6px;
      padding: 10px 14px;
      background: #f8fafc;
      border-bottom: 1px solid #e2e8f0;
      overflow-x: auto;
    }
    .sv4-tab {
      border: none;
      background: transparent;
      color: #475569;
      padding: 8px 12px;
      border-radius: 10px;
      font-size: 13px;
      font-weight: 700;
      white-space: nowrap;
      cursor: pointer;
    }
    .sv4-tab.active {
      background: #1e3a8a;
      color: #fff;
    }
    .sv4-body {
      padding: 16px 18px;
      overflow-y: auto;
      flex: 1;
    }
    .sv4-pane { display: none; }
    .sv4-pane.active { display: block; }
    .sv4-card {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      padding: 14px;
      margin-bottom: 12px;
    }
    .sv4-label {
      display: block;
      font-size: 12.5px;
      font-weight: 700;
      color: #334155;
      margin-bottom: 6px;
    }
    .sv4-input, .sv4-select, .sv4-textarea {
      width: 100%;
      box-sizing: border-box;
      padding: 10px 12px;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      font-size: 13.5px;
      background: #fff;
      color: #0f172a;
      margin-bottom: 10px;
      font-family: inherit;
    }
    .sv4-textarea { min-height: 76px; resize: vertical; }
    .sv4-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
    }
    .sv4-btn {
      background: #1e3a8a;
      color: #fff;
      border: none;
      border-radius: 11px;
      padding: 11px 16px;
      font-size: 13.5px;
      font-weight: 700;
      cursor: pointer;
      width: 100%;
      font-family: inherit;
    }
    .sv4-btn:disabled { opacity: 0.6; cursor: wait; }
    .sv4-btn-sec {
      background: #e2e8f0;
      color: #0f172a;
      width: auto;
      padding: 9px 14px;
    }
    .sv4-status {
      margin-top: 10px;
      padding: 10px 12px;
      border-radius: 10px;
      font-size: 12.5px;
      line-height: 1.6;
      display: none;
    }
    .sv4-status.ok { display: block; background: #dcfce7; color: #166534; }
    .sv4-status.err { display: block; background: #fee2e2; color: #991b1b; }
    .sv4-status.info { display: block; background: #e0f2fe; color: #075985; }
    .sv4-results {
      max-height: 190px;
      overflow-y: auto;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      background: #fff;
      margin-top: -4px;
      margin-bottom: 10px;
      display: none;
    }
    .sv4-item {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 10px;
      border-bottom: 1px solid #f1f5f9;
      cursor: pointer;
    }
    .sv4-item:hover { background: #eff6ff; }
    .sv4-item img {
      width: 36px;
      height: 48px;
      object-fit: cover;
      border-radius: 6px;
      background: #e2e8f0;
      flex-shrink: 0;
    }
    .sv4-chip {
      display: none;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      background: #eff6ff;
      border: 1px solid #93c5fd;
      border-radius: 12px;
      padding: 8px 12px;
      margin-bottom: 10px;
    }
    .sv4-chip.show { display: flex; }
    .sv4-toggle {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 10px 0;
      border-bottom: 1px solid #e2e8f0;
    }
    .sv4-toggle:last-child { border-bottom: none; }
    .sv4-toggle input[type="checkbox"] { width: 20px; height: 20px; accent-color: #1e3a8a; }
    .sv4-logo-preview {
      width: 68px;
      height: 68px;
      border-radius: 16px;
      object-fit: contain;
      background: #f1f5f9;
      border: 1px solid #cbd5e1;
      padding: 6px;
    }
  `;
  document.head.appendChild(style);
}

/* -------------------- إخفاء زر v3 القديم إن وُجد -------------------- */
function hideLegacyV3Button() {
  const legacySelectors = ["#saad-v3-fab", "#v3-fab", ".saad-v3-btn"];
  legacySelectors.forEach(sel => {
    const el = document.querySelector(sel);
    if (el) el.style.display = "none";
  });
  document.querySelectorAll("button").forEach(btn => {
    if (btn.id !== "saad-v4-fab" && /التحديث الذاتي\s*\(v3\)/i.test(btn.textContent || "")) {
      btn.style.display = "none";
    }
  });
}

/* -------------------- تحميل الإعدادات وقوائم البحث -------------------- */
async function loadAllData() {
  const db = getDb();
  try {
    const snap = await getDoc(doc(db, "settings", "platform_v4"));
    if (snap.exists()) {
      currentSettings = { ...DEFAULT_CONFIG, ...snap.data() };
    } else {
      const legacy = await getDoc(doc(db, "settings", "app_config"));
      if (legacy.exists()) currentSettings = { ...DEFAULT_CONFIG, ...legacy.data() };
    }
  } catch (e) {
    console.warn("Load settings warning:", e);
  }
  fillSettingsForm();

  // جلب الكتب والحلقات للبحث بالاسم
  try {
    const booksSnap = await getDocs(collection(db, "books"));
    cachedBooks = booksSnap.docs.map(d => {
      const v = d.data();
      return {
        id: d.id,
        type: "book",
        title: v.title || v.name || "كتاب بدون عنوان",
        sub: v.author || v.authorName || "",
        image: v.cover || v.coverUrl || v.image || ""
      };
    });
  } catch { cachedBooks = []; }

  try {
    const epCols = ["podcast_episodes", "episodes", "podcasts"];
    cachedEpisodes = [];
    for (const colName of epCols) {
      const epSnap = await getDocs(collection(db, colName));
      if (!epSnap.empty) {
        epSnap.docs.forEach(d => {
          const v = d.data();
          cachedEpisodes.push({
            id: d.id,
            type: "podcast",
            title: v.title || v.name || "حلقة بودكاست",
            sub: v.showTitle || v.host || v.podcastName || colName,
            image: v.cover || v.coverUrl || v.image || ""
          });
        });
      }
    }
  } catch { cachedEpisodes = []; }
}

function setStatus(id, type, text) {
  const el = document.getElementById(id);
  if (!el) return;
  el.className = `sv4-status ${type}`;
  el.textContent = text;
}

function fillSettingsForm() {
  const map = {
    "sv4-bridge": currentSettings.bridgeUrl,
    "sv4-domain": currentSettings.publicDomain,
    "sv4-source": currentSettings.downloadSource,
    "sv4-apk": currentSettings.apkUrl,
    "sv4-ver": currentSettings.latestVersion,
    "sv4-code": currentSettings.latestVersionCode,
    "sv4-notes": currentSettings.releaseNotes,
    "sv4-logo-url": currentSettings.logoUrl,
    "sv4-tagline": currentSettings.tagline
  };
  for (const [id, val] of Object.entries(map)) {
    const el = document.getElementById(id);
    if (el) el.value = val ?? "";
  }
  const checks = {
    "sv4-force": Boolean(currentSettings.forceUpdate),
    "sv4-curriculum": Boolean(currentSettings.enableCurriculum),
    "sv4-storefront": currentSettings.webStorefrontEnabled !== false,
    "sv4-weblocal": currentSettings.allowWebLocalReader !== false
  };
  for (const [id, val] of Object.entries(checks)) {
    const el = document.getElementById(id);
    if (el) el.checked = val;
  }
  updateLogoPreview();
}

function updateLogoPreview() {
  const url = (document.getElementById("sv4-logo-url")?.value || "").trim();
  const img = document.getElementById("sv4-logo-img");
  if (img) {
    img.src = url || "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect width='64' height='64' rx='14' fill='%231e3a8a'/><text x='50%' y='58%' text-anchor='middle' fill='white' font-size='34' font-family='serif'>ص</text></svg>";
  }
}

/* -------------------- حفظ الإعدادات الموحدة في Firestore -------------------- */
async function savePlatformSettings(statusId, logoChanged = false) {
  try {
    const db = getDb();
    const bridgeUrl = (document.getElementById("sv4-bridge")?.value || "").trim().replace(/\/+$/, "");
    if (bridgeUrl) localStorage.setItem("saad_v4_bridge_url", bridgeUrl);

    const payload = {
      bridgeUrl,
      publicDomain: (document.getElementById("sv4-domain")?.value || "").trim().replace(/\/+$/, ""),
      downloadSource: document.getElementById("sv4-source")?.value || "direct_apk",
      apkUrl: (document.getElementById("sv4-apk")?.value || "").trim(),
      latestVersion: (document.getElementById("sv4-ver")?.value || "4.0.0").trim(),
      latestVersionCode: Number(document.getElementById("sv4-code")?.value || 4),
      releaseNotes: (document.getElementById("sv4-notes")?.value || "").trim(),
      forceUpdate: Boolean(document.getElementById("sv4-force")?.checked),
      logoUrl: (document.getElementById("sv4-logo-url")?.value || "").trim(),
      tagline: (document.getElementById("sv4-tagline")?.value || "").trim(),
      enableCurriculum: Boolean(document.getElementById("sv4-curriculum")?.checked),
      webStorefrontEnabled: Boolean(document.getElementById("sv4-storefront")?.checked),
      allowWebLocalReader: Boolean(document.getElementById("sv4-weblocal")?.checked),
      updatedAt: serverTimestamp()
    };
    if (logoChanged || payload.logoUrl !== currentSettings.logoUrl) {
      payload.logoUpdatedAt = Date.now();
    }

    await setDoc(doc(db, "settings", "platform_v4"), payload, { merge: true });
    // مزامنة مع المسار السابق لضمان التوافق التام
    await setDoc(doc(db, "settings", "app_config"), payload, { merge: true });

    currentSettings = { ...currentSettings, ...payload };
    setStatus(statusId, "ok", "✓ تم حفظ الإعدادات وتعميمها فوراً على التطبيق والموقع.");
  } catch (err) {
    setStatus(statusId, "err", "خطأ في الحفظ: " + (err.message || err));
  }
}

/* -------------------- فحص الجسر السحابي -------------------- */
async function checkBridgeHealth() {
  const bridgeUrl = (document.getElementById("sv4-bridge")?.value || "").trim().replace(/\/+$/, "");
  if (!bridgeUrl) {
    setStatus("sv4-notify-status", "err", "أدخل رابط جسر Cloudflare (saad-bridge) أولاً.");
    return;
  }
  localStorage.setItem("saad_v4_bridge_url", bridgeUrl);
  setStatus("sv4-notify-status", "info", "جاري فحص الجسر السحابي...");
  try {
    const res = await fetch(`${bridgeUrl}/health`);
    const data = await res.json();
    if (data.ok && data.hasEmail && data.privateKeyValidFormat && data.hasR2Bucket) {
      setStatus("sv4-notify-status", "ok", `✓ الجسر يعمل بامتياز (v${data.version}) — المشروع: ${data.projectId} — الإشعارات والتخزين جاهزان.`);
    } else {
      setStatus(
        "sv4-notify-status",
        "err",
        `تنبيه في إعدادات الجسر: Email=${data.hasEmail} | KeyValid=${data.privateKeyValidFormat} | R2=${data.hasR2Bucket}`
      );
    }
  } catch (err) {
    setStatus("sv4-notify-status", "err", "تعذر الاتصال بالجسر: " + (err.message || err));
  }
}

/* -------------------- إرسال الإشعار الذكي + تنظيف الرموز الميتة -------------------- */
async function sendSmartNotification() {
  const btn = document.getElementById("sv4-send-btn");
  const bridgeUrl = (document.getElementById("sv4-bridge")?.value || "").trim().replace(/\/+$/, "");
  const title = (document.getElementById("sv4-n-title")?.value || "").trim();
  const body = (document.getElementById("sv4-n-body")?.value || "").trim();
  const targetType = document.getElementById("sv4-n-type")?.value || "general";
  const externalUrl = (document.getElementById("sv4-n-url")?.value || "").trim();

  if (!bridgeUrl) return setStatus("sv4-notify-status", "err", "ضع رابط جسر saad-bridge في الخانة العلوية أولاً.");
  if (!title || !body) return setStatus("sv4-notify-status", "err", "اكتب عنوان الإشعار ونصه أولاً.");

  btn.disabled = true;
  setStatus("sv4-notify-status", "info", "جاري جمع الأجهزة وإرسال الإشعار...");

  try {
    const db = getDb();
    // جمع رموز الأجهزة المسجلة إن وجدت
    const tokenDocsMap = new Map();
    try {
      const tSnap = await getDocs(collection(db, "fcm_tokens"));
      tSnap.docs.forEach(d => {
        const tok = d.data()?.token || d.id;
        if (tok && tok.length > 20) tokenDocsMap.set(tok, d.id);
      });
    } catch {}

    const payloadData = { targetType };
    let image = currentSettings.logoUrl || "";

    if ((targetType === "book" || targetType === "podcast") && selectedTarget) {
      payloadData.targetId = selectedTarget.id;
      payloadData.targetTitle = selectedTarget.title;
      if (targetType === "book") payloadData.bookId = selectedTarget.id;
      if (targetType === "podcast") payloadData.episodeId = selectedTarget.id;
      if (selectedTarget.image) image = selectedTarget.image;
    } else if (targetType === "url" && externalUrl) {
      payloadData.url = externalUrl;
    }

    const res = await fetch(`${bridgeUrl}/notify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        body,
        image,
        topic: "saad_all",
        sendTopic: true,
        tokens: Array.from(tokenDocsMap.keys()),
        data: payloadData
      })
    });

    const result = await res.json();
    if (!res.ok || !result.ok) {
      throw new Error(result.error || (result.errors || []).join(" | ") || `فشل الإرسال (${res.status})`);
    }

    // حذف الرموز المنتهية الصلاحية تلقائياً من قاعدة البيانات
    let cleaned = 0;
    if (Array.isArray(result.invalidTokens) && result.invalidTokens.length > 0) {
      for (const badTok of result.invalidTokens) {
        const docId = tokenDocsMap.get(badTok);
        if (docId) {
          try {
            await deleteDoc(doc(db, "fcm_tokens", docId));
            cleaned++;
          } catch {}
        }
      }
    }

    setStatus(
      "sv4-notify-status",
      "ok",
      `✓ تم الإرسال بنجاح! (قناة التطبيق: ${result.topicResult} | إجمالي الناجح: ${result.sent} | رموز منتهية تم تنظيفها: ${cleaned})`
    );
  } catch (err) {
    setStatus("sv4-notify-status", "err", "فشل الإرسال: " + (err.message || err));
  } finally {
    btn.disabled = false;
  }
}

/* -------------------- رفع الشعار مباشرة عبر saad-bridge إلى R2 -------------------- */
async function uploadLogoFile(file) {
  const bridgeUrl = (document.getElementById("sv4-bridge")?.value || "").trim().replace(/\/+$/, "");
  if (!bridgeUrl) {
    setStatus("sv4-brand-status", "err", "ضع رابط جسر saad-bridge في تبويب الإشعارات أولاً لتمكين الرفع.");
    return;
  }
  setStatus("sv4-brand-status", "info", "جاري رفع الشعار إلى Cloudflare R2...");
  try {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("folder", "branding");
    const res = await fetch(`${bridgeUrl}/upload`, { method: "POST", body: fd });
    const data = await res.json();
    if (!res.ok || !data.url) throw new Error(data.error || "فشل الرفع");
    document.getElementById("sv4-logo-url").value = data.url;
    updateLogoPreview();
    await savePlatformSettings("sv4-brand-status", true);
  } catch (err) {
    setStatus("sv4-brand-status", "err", "خطأ في رفع الشعار: " + (err.message || err));
  }
}

/* -------------------- البحث الذكي بالاسم عن كتاب أو حلقة -------------------- */
function renderSearchResults(queryText) {
  const type = document.getElementById("sv4-n-type")?.value;
  const list = type === "book" ? cachedBooks : cachedEpisodes;
  const box = document.getElementById("sv4-search-results");
  if (!box) return;

  const q = (queryText || "").trim().toLowerCase();
  const filtered = q
    ? list.filter(item => item.title.toLowerCase().includes(q) || item.sub.toLowerCase().includes(q)).slice(0, 15)
    : list.slice(0, 12);

  if (filtered.length === 0) {
    box.innerHTML = `<div style="padding:12px;font-size:12.5px;color:#64748b;text-align:center;">لا توجد نتائج مطابقة</div>`;
    box.style.display = "block";
    return;
  }

  box.innerHTML = filtered.map(item => `
    <div class="sv4-item" data-id="${item.id}" data-type="${item.type}">
      <img src="${item.image || ""}" onerror="this.style.visibility='hidden'" />
      <div>
        <div style="font-size:13px;font-weight:700;color:#0f172a;">${item.title}</div>
        <div style="font-size:11.5px;color:#64748b;">${item.sub || ""}</div>
      </div>
    </div>
  `).join("");
  box.style.display = "block";

  box.querySelectorAll(".sv4-item").forEach(row => {
    row.addEventListener("click", () => {
      const chosen = list.find(x => x.id === row.dataset.id);
      if (!chosen) return;
      selectedTarget = chosen;
      box.style.display = "none";
      const chip = document.getElementById("sv4-selected-chip");
      document.getElementById("sv4-chip-title").textContent = chosen.title;
      chip.classList.add("show");
    });
  });
}

/* -------------------- بناء واجهة لوحة التحكم العائمة -------------------- */
function mountUi() {
  injectStyles();
  hideLegacyV3Button();

  const fab = document.createElement("button");
  fab.id = "saad-v4-fab";
  fab.innerHTML = `<span>⚡</span><span>مركز إدارة ص v4</span>`;
  document.body.appendChild(fab);

  const overlay = document.createElement("div");
  overlay.id = "saad-v4-overlay";
  overlay.innerHTML = `
    <div class="sv4-modal">
      <div class="sv4-head">
        <h3>⚡ مركز إدارة منصة «ص» (v4)</h3>
        <button class="sv4-close" id="sv4-close">×</button>
      </div>

      <div class="sv4-tabs">
        <button class="sv4-tab active" data-pane="pane-notify">🔔 الإشعارات</button>
        <button class="sv4-tab" data-pane="pane-web">🌐 الموقع والتحميل</button>
        <button class="sv4-tab" data-pane="pane-brand">🎨 الشعار والهوية</button>
        <button class="sv4-tab" data-pane="pane-modules">🧩 الوحدات</button>
      </div>

      <div class="sv4-body">
        <!-- 1. تبويب الإشعارات -->
        <div class="sv4-pane active" id="pane-notify">
          <div class="sv4-card">
            <label class="sv4-label">رابط جسر Cloudflare (saad-bridge)</label>
            <div style="display:flex;gap:8px;align-items:center;">
              <input class="sv4-input" id="sv4-bridge" style="margin:0;direction:ltr;" placeholder="https://saad-bridge.xxxx.workers.dev" />
              <button class="sv4-btn sv4-btn-sec" id="sv4-check-bridge">فحص</button>
            </div>
          </div>

          <div class="sv4-card">
            <label class="sv4-label">عنوان الإشعار</label>
            <input class="sv4-input" id="sv4-n-title" placeholder="مثال: رواية جديدة أُضيفت للتو!" />

            <label class="sv4-label">نص الإشعار</label>
            <textarea class="sv4-textarea" id="sv4-n-body" placeholder="اكتب رسالة مختصرة وجذابة للقراء..."></textarea>

            <label class="sv4-label">ماذا يفتح الإشعار عند الضغط عليه؟</label>
            <select class="sv4-select" id="sv4-n-type">
              <option value="general">إشعار عام (يفتح التطبيق)</option>
              <option value="book">كتاب محدد (بحث بالاسم)</option>
              <option value="podcast">حلقة بودكاست (بحث بالاسم)</option>
              <option value="url">رابط خارجي</option>
            </select>

            <div id="sv4-search-wrap" style="display:none;">
              <label class="sv4-label">ابحث بالاسم واختر مباشرة:</label>
              <input class="sv4-input" id="sv4-search-input" placeholder="اكتب أول حرفين من اسم الكتاب أو الحلقة..." />
              <div class="sv4-results" id="sv4-search-results"></div>
              <div class="sv4-chip" id="sv4-selected-chip">
                <span id="sv4-chip-title" style="font-size:13px;font-weight:700;color:#1e3a8a;"></span>
                <button type="button" id="sv4-clear-chip" style="border:none;background:none;color:#dc2626;font-weight:800;cursor:pointer;">إزالة ✕</button>
              </div>
            </div>

            <div id="sv4-url-wrap" style="display:none;">
              <label class="sv4-label">الرابط الخارجي</label>
              <input class="sv4-input" id="sv4-n-url" style="direction:ltr;" placeholder="https://..." />
            </div>

            <button class="sv4-btn" id="sv4-send-btn">إرسال الإشعار الآن</button>
            <div class="sv4-status" id="sv4-notify-status"></div>
          </div>
        </div>

        <!-- 2. تبويب الموقع والدومين ورابط التحميل -->
        <div class="sv4-pane" id="pane-web">
          <div class="sv4-card">
            <label class="sv4-label">الدومين الرسمي للمنصة (تُنشأ منه روابط المشاركة تلقائياً)</label>
            <input class="sv4-input" id="sv4-domain" style="direction:ltr;" placeholder="https://a1hmedrashad.github.io/saad-app" />

            <label class="sv4-label">مصدر تحميل التطبيق (يحدد الأيقونة والشعار على الموقع)</label>
            <select class="sv4-select" id="sv4-source">
              <option value="direct_apk">تحميل مباشر (ملف APK — أيقونة أندرويد)</option>
              <option value="google_play">Google Play (شعار متجر جوجل بلاي)</option>
              <option value="app_gallery">Huawei AppGallery (شعار متجر هواوي)</option>
              <option value="external">متجر خارجي / رابط رسمي</option>
            </select>

            <label class="sv4-label">رابط تحميل التطبيق (APK أو رابط المتجر)</label>
            <input class="sv4-input" id="sv4-apk" style="direction:ltr;" placeholder="https://github.com/.../saad-release.apk" />

            <div class="sv4-row">
              <div>
                <label class="sv4-label">رقم الإصدار الأحدث</label>
                <input class="sv4-input" id="sv4-ver" style="direction:ltr;" placeholder="4.0.0" />
              </div>
              <div>
                <label class="sv4-label">الكود الرقمي (Version Code)</label>
                <input class="sv4-input" id="sv4-code" type="number" style="direction:ltr;" placeholder="4" />
              </div>
            </div>

            <label class="sv4-label">ملاحظات التحديث</label>
            <textarea class="sv4-textarea" id="sv4-notes"></textarea>

            <div class="sv4-toggle">
              <div>
                <div style="font-size:13px;font-weight:700;">تحديث إجباري</div>
                <div style="font-size:11.5px;color:#64748b;">إلزام النسخ الأقدم بالتحديث قبل الاستخدام</div>
              </div>
              <input type="checkbox" id="sv4-force" />
            </div>

            <button class="sv4-btn" style="margin-top:10px;" id="sv4-save-web">حفظ إعدادات الموقع والتحديث</button>
            <div class="sv4-status" id="sv4-web-status"></div>
          </div>
        </div>

        <!-- 3. تبويب الشعار الموحد والهوية -->
        <div class="sv4-pane" id="pane-brand">
          <div class="sv4-card">
            <div style="display:flex;align-items:center;gap:14px;margin-bottom:12px;">
              <img class="sv4-logo-preview" id="sv4-logo-img" />
              <div style="flex:1;">
                <div style="font-size:13.5px;font-weight:800;margin-bottom:4px;">الشعار الموحد للتطبيق والموقع</div>
                <div style="font-size:11.5px;color:#64748b;">يتغير تلقائياً في شاشة البداية، الترويسة، المشاركة، الإشعارات، والموقع العام.</div>
              </div>
            </div>

            <label class="sv4-label">رابط الشعار الحالي</label>
            <input class="sv4-input" id="sv4-logo-url" style="direction:ltr;" placeholder="https://..." />

            <label class="sv4-label">أو ارفع شعاراً جديداً مباشرة من جهازك (PNG/SVG/WebP)</label>
            <input class="sv4-input" id="sv4-logo-file" type="file" accept="image/*" />

            <label class="sv4-label">الوصف التسويقي للمنصة (يظهر في الموقع وفهرسة Google)</label>
            <input class="sv4-input" id="sv4-tagline" placeholder="ص — عالمك المتكامل للقراءة، البودكاست، والوسائط" />

            <button class="sv4-btn" id="sv4-save-brand">حفظ وتعميم الشعار والهوية</button>
            <div class="sv4-status" id="sv4-brand-status"></div>
          </div>
        </div>

        <!-- 4. تبويب التحكم في الوحدات -->
        <div class="sv4-pane" id="pane-modules">
          <div class="sv4-card">
            <div class="sv4-toggle">
              <div>
                <div style="font-size:13.5px;font-weight:700;">إتاحة قسم المناهج الدراسية</div>
                <div style="font-size:11.5px;color:#64748b;">عند إيقافه يختفي تماماً حتى من صفحة إعدادات المستخدم</div>
              </div>
              <input type="checkbox" id="sv4-curriculum" />
            </div>

            <div class="sv4-toggle">
              <div>
                <div style="font-size:13.5px;font-weight:700;">فتح الموقع العام للزوار والفهرسة (SEO)</div>
                <div style="font-size:11.5px;color:#64748b;">عرض الكتب والبودكاست مع زر «ثبّت تطبيق ص» بدلاً من القراءة</div>
              </div>
              <input type="checkbox" id="sv4-storefront" />
            </div>

            <div class="sv4-toggle">
              <div>
                <div style="font-size:13.5px;font-weight:700;">السماح بقارئ ملفات PDF/EPUB المحلية في الويب</div>
                <div style="font-size:11.5px;color:#64748b;">خيار اختياري لمستخدمي الكمبيوتر في إعدادات الموقع</div>
              </div>
              <input type="checkbox" id="sv4-weblocal" />
            </div>

            <button class="sv4-btn" style="margin-top:12px;" id="sv4-save-modules">حفظ صلاحيات الوحدات</button>
            <div class="sv4-status" id="sv4-modules-status"></div>
          </div>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  // التبديل بين التبويبات
  overlay.querySelectorAll(".sv4-tab").forEach(tab => {
    tab.addEventListener("click", () => {
      overlay.querySelectorAll(".sv4-tab").forEach(t => t.classList.remove("active"));
      overlay.querySelectorAll(".sv4-pane").forEach(p => p.classList.remove("active"));
      tab.classList.add("active");
      document.getElementById(tab.dataset.pane)?.classList.add("active");
    });
  });

  fab.addEventListener("click", () => {
    overlay.classList.add("open");
    loadAllData();
  });
  document.getElementById("sv4-close").addEventListener("click", () => overlay.classList.remove("open"));
  overlay.addEventListener("click", (e) => { if (e.target === overlay) overlay.classList.remove("open"); });

  // أحداث الإشعارات والبحث الذكي
  const nType = document.getElementById("sv4-n-type");
  const searchWrap = document.getElementById("sv4-search-wrap");
  const urlWrap = document.getElementById("sv4-url-wrap");
  const searchInput = document.getElementById("sv4-search-input");

  nType.addEventListener("change", () => {
    selectedTarget = null;
    document.getElementById("sv4-selected-chip").classList.remove("show");
    document.getElementById("sv4-search-results").style.display = "none";
    searchInput.value = "";
    searchWrap.style.display = (nType.value === "book" || nType.value === "podcast") ? "block" : "none";
    urlWrap.style.display = nType.value === "url" ? "block" : "none";
    if (nType.value === "book" || nType.value === "podcast") renderSearchResults("");
  });

  searchInput.addEventListener("input", () => renderSearchResults(searchInput.value));
  searchInput.addEventListener("focus", () => renderSearchResults(searchInput.value));
  document.getElementById("sv4-clear-chip").addEventListener("click", () => {
    selectedTarget = null;
    document.getElementById("sv4-selected-chip").classList.remove("show");
  });

  document.getElementById("sv4-check-bridge").addEventListener("click", checkBridgeHealth);
  document.getElementById("sv4-send-btn").addEventListener("click", sendSmartNotification);
  document.getElementById("sv4-save-web").addEventListener("click", () => savePlatformSettings("sv4-web-status"));
  document.getElementById("sv4-save-brand").addEventListener("click", () => savePlatformSettings("sv4-brand-status", true));
  document.getElementById("sv4-save-modules").addEventListener("click", () => savePlatformSettings("sv4-modules-status"));
  document.getElementById("sv4-logo-url").addEventListener("input", updateLogoPreview);
  document.getElementById("sv4-logo-file").addEventListener("change", (e) => {
    const f = e.target.files?.[0];
    if (f) uploadLogoFile(f);
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", mountUi);
} else {
  mountUi();
}
