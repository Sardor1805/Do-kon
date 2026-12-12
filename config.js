// ================= SUPABASE ULANISH =================
const SUPABASE_URL = "https://jqwckwmsmiieaptqligc.supabase.co";
const SUPABASE_KEY = "sb_publishable_HzrGVUPht9qNLOci6SIZyA_1F-XPROA";

const { createClient } = window.supabase;
const sb = createClient(SUPABASE_URL, SUPABASE_KEY);

// ================= YORDAMCHILAR =================
function fmtSom(n) {
  if (n == null || isNaN(n)) return "0";
  return Number(n).toLocaleString("ru-RU").replace(/,/g, " ");
}

function fmtSana(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString("uz-UZ") + " " +
         d.toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit" });
}

function bugunBoshi() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

function toast(msg, tur = "info") {
  let el = document.getElementById("toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "toast";
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.style.background = tur === "error" ? "#e53935" : tur === "ok" ? "#2e7d32" : "#333";
  el.style.opacity = "1";
  clearTimeout(el._t);
  el._t = setTimeout(() => (el.style.opacity = "0"), 2500);
}

// ================= OFLAYN NAVBAT =================
function navbatgaQosh(jadval, amal, payload) {
  const q = JSON.parse(localStorage.getItem("navbat") || "[]");
  q.push({ jadval, amal, payload, vaqt: Date.now() });
  localStorage.setItem("navbat", JSON.stringify(q));
}

async function navbatniYubor() {
  const q = JSON.parse(localStorage.getItem("navbat") || "[]");
  if (!q.length) return;
  const qoldi = [];
  for (const item of q) {
    try {
      const { error } = await sb.from(item.jadval)[item.amal](item.payload);
      if (error) throw error;
    } catch (e) {
      qoldi.push(item);
    }
  }
  localStorage.setItem("navbat", JSON.stringify(qoldi));
  if (!qoldi.length) toast("Oflayn yozuvlar yuborildi", "ok");
}

setInterval(() => {
  if (navigator.onLine) navbatniYubor();
}, 15000);
window.addEventListener("online", navbatniYubor);

async function yoz(jadval, amal, payload, options = {}) {
  if (!navigator.onLine) {
    navbatgaQosh(jadval, amal, payload);
    toast("Oflayn: keyinroq yuboriladi", "info");
    return { data: null, error: null, oflayn: true };
  }
  try {
    let q = sb.from(jadval)[amal](payload);
    if (options.eq) q = q.eq(options.eq[0], options.eq[1]);
    const { data, error } = await q.select();
    if (error) throw error;
    return { data, error: null };
  } catch (e) {
    toast("Xato: " + e.message, "error");
    return { data: null, error: e };
  }
}

// ================= PASTKI TAB =================
const TABLAR = [
  { fayl: "index.html",   nom: "Kassa",   icon: "🏠" },
  { fayl: "sotuv.html",   nom: "Sotuv",   icon: "🛒" },
  { fayl: "ombor.html",   nom: "Ombor",   icon: "📦" },
  { fayl: "mijoz.html",   nom: "Mijoz",   icon: "👤" },
  { fayl: "qidiruv.html", nom: "Qidiruv", icon: "🔍" },
  { fayl: "hisobot.html", nom: "Hisobot", icon: "📊" },
];

function tablarniChiz() {
  const joriy = location.pathname.split("/").pop() || "index.html";
  const nav = document.createElement("nav");
  nav.className = "pastki-tab";
  nav.innerHTML = TABLAR.map(t => `
    <a href="${t.fayl}" class="tab ${t.fayl === joriy ? "aktiv" : ""}">
      <span class="tab-icon">${t.icon}</span>
      <span class="tab-nom">${t.nom}</span>
    </a>
  `).join("");
  document.body.appendChild(nav);
}

// Pastki tab CSS
const tabCss = document.createElement("style");
tabCss.textContent = `
.pastki-tab{position:fixed;bottom:0;left:0;right:0;display:flex;
  background:var(--karta,#141a24);border-top:1px solid var(--chegara,#1f2937);
  box-shadow:0 -2px 10px rgba(0,0,0,.2);z-index:1000;
  padding-bottom:env(safe-area-inset-bottom);}
.pastki-tab .tab{flex:1;display:flex;flex-direction:column;align-items:center;
  padding:8px 0;text-decoration:none;color:var(--xira,#6b7280);font-size:11px;transition:.2s;}
.pastki-tab .tab.aktiv{color:var(--aksent,#00e5ff);}
.pastki-tab .tab-icon{font-size:20px;line-height:1;}
.pastki-tab .tab-nom{margin-top:2px;}
body{padding-bottom:70px;}
`;
document.head.appendChild(tabCss);

// ================= SERVICE WORKER (avtomatik yangilanish) =================
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").then((reg) => {
      console.log("[SW] Ro'yxatdan o'tdi");

      // Har 60 sekundda yangilanishni tekshirish
      setInterval(() => {
        reg.update().catch(() => {});
      }, 60 * 1000);

      // Yangi SW topilganda
      reg.addEventListener("updatefound", () => {
        const yangiSW = reg.installing;
        if (!yangiSW) return;

        yangiSW.addEventListener("statechange", () => {
          if (yangiSW.state === "installed" && navigator.serviceWorker.controller) {
            console.log("[SW] Yangi versiya topildi");
            toast("Yangi versiya mavjud, yangilanmoqda...", "info");

            setTimeout(() => {
              yangiSW.postMessage("SKIP_WAITING");
              window.location.reload();
            }, 2000);
          }
        });
      });
    }).catch((err) => console.warn("[SW] Ro'yxatdan o'tmadi:", err));

    // SW dan xabar kelganda
    navigator.serviceWorker.addEventListener("message", (e) => {
      if (e.data?.turi === "YANGILANDI") {
        console.log("[SW] Yangi versiya faollashdi:", e.data.versiya);
      }
    });
  });
}

// ================= QO'LDA YANGILASH TUGMASI =================
function yangilashTugmasiniQosh() {
  const btn = document.createElement("button");
  btn.id = "yangilash-tugma";
  btn.className = "yangilash-tugma";
  btn.innerHTML = "🔄";
  btn.title = "Yangilash (keshni tozalash)";

  btn.addEventListener("click", async () => {
    if (!confirm("Ilova yangilanadi va kesh tozalanadi. Davom etilsinmi?")) return;

    btn.innerHTML = "⏳";
    btn.disabled = true;

    try {
      // 1) Barcha keshlarni o'chirish
      const keys = await caches.keys();
      await Promise.all(keys.map(k => caches.delete(k)));

      // 2) Service Worker ni ro'yxatdan o'tkazishni bekor qilish
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map(r => r.unregister()));

      // 3) localStorage dagi eski versiyani tozalash
      localStorage.removeItem("versiya");

      // 4) Sahifani qayta yuklash
      window.location.reload(true);

    } catch (e) {
      console.error("Yangilash xato:", e);
      toast("Xato: " + e.message, "error");
      btn.innerHTML = "🔄";
      btn.disabled = false;
    }
  });

  document.body.appendChild(btn);

  // CSS
  const style = document.createElement("style");
  style.textContent = `
    .yangilash-tugma {
      position: fixed;
      bottom: 90px;
      right: 16px;
      width: 48px;
      height: 48px;
      border-radius: 50%;
      background: var(--karta, #141a24);
      border: 1px solid var(--chegara, #1f2937);
      color: var(--aksent, #00e5ff);
      font-size: 20px;
      cursor: pointer;
      z-index: 999;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.3);
      transition: 0.2s;
    }
    .yangilash-tugma:hover {
      border-color: var(--aksent, #00e5ff);
      box-shadow: 0 0 16px rgba(0, 229, 255, 0.4);
    }
    .yangilash-tugma:active {
      transform: scale(0.92);
    }
    .yangilash-tugma:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
  `;
  document.head.appendChild(style);
}

// Sahifa yuklanganda tugmani qo'shish
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", yangilashTugmasiniQosh);
} else {
  yangilashTugmasiniQosh();
}
