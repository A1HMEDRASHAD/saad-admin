/* ==========================================================================
   وحدة ترقية لوحة تحكم «ص» (saad-admin/v3-upgrade.js) — الإصدار 3.0.0
   - إدارة التحديث الذاتي للتطبيق (رقم الإصدار، رابط APK، ملاحظات التحديث، التحديث الإلزامي)
   - ضبط Google Web Client ID وبصمة SHA-256
   - إرسال إشعارات فورية إلى الهواتف (حتى والتطبيق مغلق عبر FCM) + إشعار تلقائي للكتب الجديدة
   ========================================================================== */

import { getApps, getApp, initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  addDoc,
  getDocs,
  collection,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

const FB_CONFIG = {
  apiKey: "AIzaSyDb6xRfUCCyU5fsV-_uKrZF6Xnxsaw7dSg",
  authDomain: "saad-app01.firebaseapp.com",
  projectId: "saad-app01",
  storageBucket: "saad-app01.firebasestorage.app",
  messagingSenderId: "645662863980",
  appId: "1:645662863980:web:ff7e2e4672eb726f3ede49"
};

const DEFAULT_BRIDGE = "https://saad-bridge.a1hmedrashad.workers.dev";
const app = getApps().length ? getApp() : initializeApp(FB_CONFIG);
const auth = getAuth(app);
const db = getFirestore(app);

function safeSlugTopic(prefix, raw) {
  let hash = 0;
  const str = String(raw || "").trim().toLowerCase();
  for (let i = 0; i < str.length; i++) hash = ((hash << 5) - hash + str.charCodeAt(i)) | 0;
  return `${prefix}_${Math.abs(hash).toString(36)}`;
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}

function injectStyles() {
  if (document.getElementById("saad-v3-admin-css")) return;
  const st = document.createElement("style");
  st.id = "saad-v3-admin-css";
  st.textContent = `
    #saad-v3-fab{position:fixed;bottom:20px;left:20px;z-index:9990;background:#1e3a5f;color:#fff;border:none;border-radius:999px;padding:12px 18px;font-family:inherit;font-weight:700;font-size:.88rem;box-shadow:0 10px 28px rgba(30,58,95,.32);cursor:pointer;display:flex;align-items:center;gap:8px}
    #saad-v3-modal-bg{position:fixed;inset:0;z-index:9995;background:rgba(15,23,42,.58);backdrop-filter:blur(6px);display:none;place-items:center;padding:16px}
    #saad-v3-modal-bg.open{display:grid}
    .v3-box{background:#fff;color:#161b22;border-radius:20px;max-width:680px;width:100%;max-height:90vh;overflow:auto;padding:22px;box-shadow:0 24px 60px rgba(0,0,0,.25);direction:rtl}
    .v3-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;border-bottom:1px solid #e5e7eb;padding-bottom:10px}
    .v3-tabs{display:flex;gap:8px;margin-bottom:16px;flex-wrap:wrap}
    .v3-tab{padding:8px 14px;border-radius:12px;border:1px solid #cbd5e1;background:#f8fafc;cursor:pointer;font-weight:700;font-family:inherit;font-size:.84rem}
    .v3-tab.active{background:#1e3a5f;color:#fff;border-color:#1e3a5f}
    .v3-pane{display:none}
    .v3-pane.active{display:block}
    .v3-field{margin-bottom:12px}
    .v3-field label{display:block;font-weight:700;font-size:.83rem;margin-bottom:5px;color:#334155}
    .v3-field input,.v3-field textarea,.v3-field select{width:100%;box-sizing:border-box;padding:10px 12px;border-radius:10px;border:1px solid #cbd5e1;font-family:inherit;font-size:.88rem}
    .v3-row{display:grid;grid-template-columns:1fr 1fr;gap:10px}
    .v3-btn{background:#1e3a5f;color:#fff;border:none;border-radius:12px;padding:11px 18px;font-weight:700;cursor:pointer;font-family:inherit;font-size:.88rem}
    .v3-btn-soft{background:#e2e8f0;color:#1e3a5f}
    .v3-msg{margin-top:10px;padding:10px 12px;border-radius:10px;font-size:.83rem;display:none}
    .v3-msg.ok{display:block;background:#ecfdf5;color:#065f46;border:1px solid #a7f3d0}
    .v3-msg.err{display:block;background:#fef2f2;color:#991b1b;border:1px solid #fecaca}
    .v3-book-row{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px;border:1px solid #e2e8f0;border-radius:12px;margin-bottom:8px}
  `;
  document.head.appendChild(st);
}

function buildPanel() {
  if (document.getElementById("saad-v3-fab")) return;
  injectStyles();

  const fab = document.createElement("button");
  fab.id = "saad-v3-fab";
  fab.type = "button";
  fab.textContent = "⚡ الإشعارات والتحديث الذاتي (v3)";
  document.body.appendChild(fab);

  const bg = document.createElement("div");
  bg.id = "saad-v3-modal-bg";
  bg.innerHTML = `
    <div class="v3-box">
      <div class="v3-head">
        <strong style="font-size:1.05rem;">مركز الإشعارات والتحديث الذاتي — ص v3.0</strong>
        <button type="button" id="v3-close-btn" class="v3-btn v3-btn-soft" style="padding:6px 12px;">✕</button>
      </div>

      <div class="v3-tabs">
        <button type="button" class="v3-tab active" data-v3-tab="push">إرسال إشعار فوري</button>
        <button type="button" class="v3-tab" data-v3-tab="books">إشعار إصدار جديد</button>
        <button type="button" class="v3-tab" data-v3-tab="release">تحديث التطبيق (APK) و Google</button>
      </div>

      <div id="v3-pane-push" class="v3-pane active">
        <form id="v3-form-push">
          <div class="v3-field">
            <label>عنوان الإشعار</label>
            <input type="text" id="v3-push-title" required placeholder="مثال: وصل تحديث جديد لتطبيق ص!">
          </div>
          <div class="v3-field">
            <label>نص الرسالة</label>
            <textarea id="v3-push-body" rows="3" required placeholder="اكتب نص الإشعار الذي سيصل لشاشة القفل..."></textarea>
          </div>
          <div class="v3-row">
            <div class="v3-field">
              <label>الفئة المستهدفة</label>
              <select id="v3-push-topic">
                <option value="saad_all">جميع مستخدمي التطبيق</option>
                <option value="saad_pro">مشتركو عضوية ص Pro</option>
              </select>
            </div>
            <div class="v3-field">
              <label>عند الضغط على الإشعار يفتح</label>
              <select id="v3-push-open-type">
                <option value="app">الصفحة الرئيسية للتطبيق</option>
                <option value="update">نافذة تحديث التطبيق</option>
                <option value="podcasts">عالم البودكاست</option>
                <option value="book">كتاب محدد (ضع معرّفه)</option>
                <option value="partner">مكتبة محددة (ضع معرّفها)</option>
              </select>
            </div>
          </div>
          <div class="v3-field">
            <label>معرّف الكتاب أو المكتبة (اختياري)</label>
            <input type="text" id="v3-push-open-id" dir="ltr" placeholder="يُترك فارغاً إذا اخترت الرئيسية أو التحديث">
          </div>
          <button type="submit" class="v3-btn" id="v3-btn-send-push">إرسال الإشعار الآن</button>
          <div id="v3-push-msg" class="v3-msg"></div>
        </form>
      </div>

      <div id="v3-pane-books" class="v3-pane">
        <p style="font-size:.84rem;color:#475569;margin-top:0;">اضغط زر الإرسال بجانب أي كتاب لإرسال إشعار فوري لجميع متابعي المكتبة والمؤلف حتى والتطبيق مغلق:</p>
        <div id="v3-latest-books-list">جاري تحميل أحدث الكتب...</div>
        <div id="v3-book-push-msg" class="v3-msg"></div>
      </div>

      <div id="v3-pane-release" class="v3-pane">
        <form id="v3-form-release">
          <div class="v3-row">
            <div class="v3-field">
              <label>رقم الإصدار الأحدث (Version Name)</label>
              <input type="text" id="v3-ver-name" dir="ltr" placeholder="3.0.0">
            </div>
            <div class="v3-field">
              <label>الكود الرقمي للإصدار (Version Code)</label>
              <input type="number" id="v3-ver-code" dir="ltr" min="1" placeholder="3">
            </div>
          </div>
          <div class="v3-field">
            <label>الرابط المباشر لملف التحديث (.apk من GitHub Releases)</label>
            <input type="url" id="v3-apk-url" dir="ltr" placeholder="https://github.com/.../saad-release.apk">
          </div>
          <div class="v3-field">
            <label>ملخص المزايا الجديدة (يظهر للمستخدم في نافذة التحديث)</label>
            <textarea id="v3-release-notes" rows="3" placeholder="- فتح فوري بدون إنترنت&#10;- تشغيل البودكاست بالخلفية"></textarea>
          </div>
          <div class="v3-field">
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
              <input type="checkbox" id="v3-force-update" style="width:auto;">
              <span>جعل هذا التحديث إلزامياً (يمنع تجاوز النافذة قبل التحديث)</span>
            </label>
          </div>
          <hr style="border:none;border-top:1px solid #e2e8f0;margin:14px 0;">
          <div class="v3-field">
            <label>Google Web Client ID (لتسجيل الدخول السريع في أندرويد)</label>
            <input type="text" id="v3-google-cid" dir="ltr" placeholder="645662863980-xxxx.apps.googleusercontent.com">
          </div>
          <div class="v3-field">
            <label>بصمة شهادة أندرويد (SHA-256)</label>
            <input type="text" id="v3-sha256" dir="ltr" placeholder="0F:72:16:...">
          </div>
          <button type="submit" class="v3-btn">حفظ إعدادات الإصدار والتحديث</button>
          <div id="v3-release-msg" class="v3-msg"></div>
        </form>
      </div>
    </div>
  `;
  document.body.appendChild(bg);

  let bridgeUrl = DEFAULT_BRIDGE;

  function showMsg(id, text, ok = true) {
    const el = document.getElementById(id);
    if (!el) return;
    el.className = `v3-msg ${ok ? "ok" : "err"}`;
    el.textContent = text;
  }

  async function sendBroadcast({ title, body, topic, openType, openId }) {
    const user = auth.currentUser;
    if (!user) throw new Error("يجب تسجيل الدخول بحساب الإدارة أولاً.");

    await addDoc(collection(db, "notifications"), {
      title,
      body,
      topic,
      openType: openType || "app",
      openId: openId || "",
      createdAt: serverTimestamp()
    });

    const token = await user.getIdToken();
    const res = await fetch(`${bridgeUrl.replace(/\/+$/, "")}/push/send`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },
      body: JSON.stringify({ title, body, topic, openType, openId })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      throw new Error(data.error || `حُفظ الإشعار داخل التطبيق لكن تعذّر إرسال FCM (${res.status}).`);
    }
    return data;
  }

  async function loadData() {
    const [appSnap, partnersSnap, booksSnap] = await Promise.all([
      getDoc(doc(db, "settings", "app")).catch(() => null),
      getDocs(collection(db, "partners")).catch(() => null),
      getDocs(collection(db, "books")).catch(() => null)
    ]);

    const s = appSnap?.exists() ? appSnap.data() : {};
    bridgeUrl = s.saadBridgeUrl || DEFAULT_BRIDGE;
    document.getElementById("v3-ver-name").value = s.latestVersionName || "3.0.0";
    document.getElementById("v3-ver-code").value = s.latestVersionCode || 3;
    document.getElementById("v3-apk-url").value = s.appDownloadUrl || "";
    document.getElementById("v3-release-notes").value = s.releaseNotes || "";
    document.getElementById("v3-force-update").checked = Boolean(s.forceUpdate);
    document.getElementById("v3-google-cid").value = s.googleWebClientId || "";
    document.getElementById("v3-sha256").value = s.androidSha256 || "";

    const topicSel = document.getElementById("v3-push-topic");
    const partners = partnersSnap ? partnersSnap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((p) => p.trashed !== true) : [];
    topicSel.innerHTML = `
      <option value="saad_all">جميع مستخدمي التطبيق</option>
      <option value="saad_pro">مشتركو عضوية ص Pro</option>
      ${partners.map((p) => `<option value="${p.type === "curriculum" ? "curr_" : "partner_"}${esc(p.id)}">${p.type === "curriculum" ? "طلاب منهج: " : "متابعو مكتبة: "}${esc(p.name)}</option>`).join("")}
    `;

    const partnerMap = new Map(partners.map((p) => [p.id, p]));
    const books = booksSnap
      ? booksSnap.docs
          .map((d) => ({ id: d.id, ...d.data(), ms: d.data().createdAt?.toMillis?.() || 0 }))
          .filter((b) => b.trashed !== true && b.published !== false)
          .sort((a, b) => b.ms - a.ms)
          .slice(0, 12)
      : [];

    const listEl = document.getElementById("v3-latest-books-list");
    listEl.innerHTML = books.length
      ? books.map((b) => {
          const pName = partnerMap.get(b.partnerId)?.name || "منصة ص";
          return `
            <div class="v3-book-row">
              <div>
                <strong style="display:block;font-size:.9rem;">${esc(b.title)}</strong>
                <span style="font-size:.78rem;color:#64748b;">${esc(b.authorName || "")} · ${esc(pName)}</span>
              </div>
              <button type="button" class="v3-btn" style="padding:7px 12px;font-size:.78rem;"
                data-notify-book="${esc(b.id)}"
                data-notify-title="${esc(b.title)}"
                data-notify-partner="${esc(b.partnerId || "")}"
                data-notify-author="${esc(b.authorName || "")}"
                data-notify-pname="${esc(pName)}">
                إشعار المتابعين
              </button>
            </div>`;
        }).join("")
      : `<p style="color:#64748b;">لا توجد كتب منشورة حالياً.</p>`;
  }

  fab.addEventListener("click", () => { bg.classList.add("open"); loadData(); });
  document.getElementById("v3-close-btn").addEventListener("click", () => bg.classList.remove("open"));
  bg.addEventListener("click", (e) => { if (e.target === bg) bg.classList.remove("open"); });

  bg.querySelectorAll(".v3-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      bg.querySelectorAll(".v3-tab").forEach((t) => t.classList.toggle("active", t === tab));
      bg.querySelectorAll(".v3-pane").forEach((p) => p.classList.toggle("active", p.id === `v3-pane-${tab.dataset.v3Tab}`));
    });
  });

  document.getElementById("v3-form-push").addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = document.getElementById("v3-btn-send-push");
    btn.disabled = true;
    try {
      await sendBroadcast({
        title: document.getElementById("v3-push-title").value.trim(),
        body: document.getElementById("v3-push-body").value.trim(),
        topic: document.getElementById("v3-push-topic").value,
        openType: document.getElementById("v3-push-open-type").value,
        openId: document.getElementById("v3-push-open-id").value.trim()
      });
      showMsg("v3-push-msg", "تم إرسال الإشعار الفوري بنجاح ✓", true);
      e.target.reset();
    } catch (err) {
      showMsg("v3-push-msg", err.message, false);
    } finally {
      btn.disabled = false;
    }
  });

  document.getElementById("v3-latest-books-list").addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-notify-book]");
    if (!btn) return;
    btn.disabled = true;
    const { notifyBook, notifyTitle, notifyPartner, notifyAuthor, notifyPname } = btn.dataset;
    const title = `إصدار جديد: ${notifyTitle}`;
    const body = `صدر الآن كتاب «${notifyTitle}»${notifyAuthor ? ` للكاتب ${notifyAuthor}` : ""} عبر ${notifyPname}.`;
    try {
      const jobs = [];
      if (notifyPartner) jobs.push(sendBroadcast({ title, body, topic: `partner_${notifyPartner}`, openType: "book", openId: notifyBook }));
      if (notifyAuthor) jobs.push(sendBroadcast({ title, body, topic: safeSlugTopic("author", notifyAuthor), openType: "book", openId: notifyBook }));
      if (!jobs.length) jobs.push(sendBroadcast({ title, body, topic: "saad_all", openType: "book", openId: notifyBook }));
      await Promise.all(jobs);
      showMsg("v3-book-push-msg", `تم إرسال إشعار «${notifyTitle}» لجميع متابعي المكتبة والمؤلف ✓`, true);
    } catch (err) {
      showMsg("v3-book-push-msg", err.message, false);
    } finally {
      btn.disabled = false;
    }
  });

  document.getElementById("v3-form-release").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await setDoc(doc(db, "settings", "app"), {
        latestVersionName: document.getElementById("v3-ver-name").value.trim() || "3.0.0",
        latestVersionCode: Number(document.getElementById("v3-ver-code").value) || 3,
        appDownloadUrl: document.getElementById("v3-apk-url").value.trim(),
        releaseNotes: document.getElementById("v3-release-notes").value.trim(),
        forceUpdate: document.getElementById("v3-force-update").checked,
        googleWebClientId: document.getElementById("v3-google-cid").value.trim(),
        androidSha256: document.getElementById("v3-sha256").value.trim(),
        updatedAt: serverTimestamp()
      }, { merge: true });
      showMsg("v3-release-msg", "تم حفظ إعدادات التحديث الذاتي وبصمات التطبيق بنجاح ✓", true);
    } catch (err) {
      showMsg("v3-release-msg", err.message, false);
    }
  });
}

onAuthStateChanged(auth, (user) => {
  if (user) buildPanel();
});
