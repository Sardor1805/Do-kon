// ================= TEMA =================
function temaYangila() {
  const joriy = localStorage.getItem("tema") || "tungi";
  document.documentElement.setAttribute("data-tema", joriy);
  document.getElementById("tema-tugma").textContent = joriy === "tungi" ? "☀️" : "🌙";
  document.querySelector('meta[name="theme-color"]').content = joriy === "tungi" ? "#0a0e14" : "#f5f7fa";
}

document.getElementById("tema-tugma").addEventListener("click", () => {
  const joriy = document.documentElement.getAttribute("data-tema");
  const yangi = joriy === "tungi" ? "kunduz" : "tungi";
  localStorage.setItem("tema", yangi);
  temaYangila();
});

// ================= SOAT =================
function soatniYangila() {
  document.getElementById("soat").textContent = new Date().toTimeString().slice(0, 5);
}
setInterval(soatniYangila, 1000);
soatniYangila();
tablarniChiz();

// ================= TABLAR =================
document.querySelectorAll(".tab-tugma").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-tugma").forEach(b => b.classList.remove("aktiv"));
    document.querySelectorAll(".tab-panel").forEach(p => p.classList.remove("aktiv"));
    btn.classList.add("aktiv");
    document.getElementById("panel-" + btn.dataset.tab).classList.add("aktiv");
    const logTuri = btn.dataset.tab === "tavar" ? "sotuv" : btn.dataset.tab;
    amallarniYukla(logTuri);
  });
});

// ================= GLOBAL =================
let joriyTavar = null;
let barchaTavarlar = [];
const qidiruvInput = document.getElementById("tavar-qidiruv");
const natijalarEl = document.getElementById("qidiruv-natijalar");
const infoEl = document.getElementById("tavar-info");
const sotuvNarxEl = document.getElementById("sotuv-narx");
const soniInput = document.getElementById("sotuv-soni");

// ================= TAVARLARNI YUKLASH =================
async function tavarlarniYukla() {
  const { data } = await sb.from("tavarlar")
    .select("*, turlar(nomi)")
    .gt("soni", 0)
    .order("kod");
  barchaTavarlar = data || [];
}

// ================= QIDIRUV (universal) =================
let qTimer = null;
qidiruvInput.addEventListener("input", () => {
  clearTimeout(qTimer);
  qTimer = setTimeout(qidir, 200);
});

function qidir() {
  const matn = qidiruvInput.value.trim().toLowerCase();
  joriyTavar = null;
  infoEl.classList.add("gizli");

  if (!matn) {
    natijalarEl.classList.add("gizli");
    return;
  }

  const natijalar = barchaTavarlar.filter(t => {
    const m = [t.kod, t.model, t.marka, t.turlar?.nomi]
      .filter(Boolean).join(" ").toLowerCase();
    return m.includes(matn);
  }).slice(0, 20);

  if (!natijalar.length) {
    natijalarEl.classList.remove("gizli");
    natijalarEl.innerHTML = `<div class="qidiruv-bosh">Hech narsa topilmadi</div>`;
    return;
  }

  natijalarEl.classList.remove("gizli");
  natijalarEl.innerHTML = natijalar.map(t => `
    <div class="qidiruv-item" data-id="${t.id}">
      <span class="q-kod">${t.kod}</span>
      <div class="q-info">
        <div class="q-model">${t.model || "—"}</div>
        <div class="q-marka">${t.marka || ""}${t.turlar?.nomi ? " · " + t.turlar.nomi : ""}</div>
      </div>
      <span class="q-soni">${t.soni} ta</span>
    </div>
  `).join("");

  natijalarEl.querySelectorAll(".qidiruv-item").forEach(item => {
    item.addEventListener("click", () => tavarTanla(item.dataset.id));
  });
}

// ================= TAVAR TANLASH =================
function tavarTanla(id) {
  const t = barchaTavarlar.find(x => String(x.id) === String(id));
  if (!t) return;

  joriyTavar = t;

  // Natijalarni yopish
  natijalarEl.classList.add("gizli");
  qidiruvInput.value = t.kod;

  // Info ko'rsatish
  infoEl.classList.remove("gizli");
  infoEl.innerHTML = `
    <div class="nom">${t.model || ""} ${t.marka || ""}</div>
    <div class="qator"><span>Kod</span><b>${t.kod}</b></div>
    <div class="qator"><span>Tur</span><b>${t.turlar?.nomi || "—"}</b></div>
    <div class="qator"><span>Tan narx</span><b>${fmtSom(t.tan_narx)}</b></div>
    <div class="qator"><span>Omborda</span><b>${t.soni} ta</b></div>`;

  // Soni 1 ga
  soniInput.value = 1;
  soniInput.max = t.soni;

  // Sotuv narxi = tan narx (minimal)
  sotuvNarxEl.value = t.tan_narx || "";
  sotuvNarxEl.min = t.tan_narx || 0;
  document.getElementById("min-narx-belgi").textContent = `(min: ${fmtSom(t.tan_narx)})`;
}

// ================= SONI +/− =================
document.getElementById("soni-kam").addEventListener("click", () => {
  const v = Number(soniInput.value) || 1;
  if (v > 1) soniInput.value = v - 1;
});
document.getElementById("soni-kop").addEventListener("click", () => {
  const v = Number(soniInput.value) || 1;
  const max = joriyTavar ? joriyTavar.soni : 999;
  if (v < max) soniInput.value = v + 1;
});

// Soni qo'lda kiritilganda tekshirish
soniInput.addEventListener("input", () => {
  let v = parseInt(soniInput.value) || 1;
  if (v < 1) v = 1;
  if (joriyTavar && v > joriyTavar.soni) v = joriyTavar.soni;
  soniInput.value = v;
});

// ================= SOTUV NARXI TEKSHIRUVI =================
sotuvNarxEl.addEventListener("input", () => {
  if (!joriyTavar) return;
  const min = Number(joriyTavar.tan_narx) || 0;
  const v = Number(sotuvNarxEl.value) || 0;
  if (v < min) {
    sotuvNarxEl.value = min;
    toast(`Sotuv narxi tan narxdan kam bo'lmaydi (${fmtSom(min)})`, "error");
  }
});

// ================= TO'LOV TURI — TAVAR =================
document.querySelectorAll('input[name="tolov"]').forEach(r => {
  r.addEventListener("change", () => {
    const nasiya = document.querySelector('input[name="tolov"]:checked').value === "nasiya";
    document.getElementById("mijoz-blok").classList.toggle("gizli", !nasiya);
  });
});

// ================= TO'LOV TURI — XIZMAT =================
document.querySelectorAll('input[name="xizmat-tolov"]').forEach(r => {
  r.addEventListener("change", () => {
    const nasiya = document.querySelector('input[name="xizmat-tolov"]:checked').value === "nasiya";
    document.getElementById("xizmat-mijoz-blok").classList.toggle("gizli", !nasiya);
  });
});

// ================= MIJOZLAR =================
async function mijozlarniYukla() {
  const { data } = await sb.from("mijozlar").select("id, ismi").order("ismi");
  const ops = `<option value="">— Mijoz tanlang —</option>` +
    (data || []).map(m => `<option value="${m.id}">${m.ismi}</option>`).join("");
  document.getElementById("mijoz-select").innerHTML = ops;
  document.getElementById("xizmat-mijoz-select").innerHTML = ops;
}

// ================= TAVAR SOTISH =================
document.getElementById("tavar-saqlash").addEventListener("click", async () => {
  const soni = parseInt(soniInput.value) || 1;
  const narx = Number(sotuvNarxEl.value);
  const tolov = document.querySelector('input[name="tolov"]:checked').value;
  const mijozId = document.getElementById("mijoz-select").value || null;

  if (!joriyTavar) return toast("Tavarni tanlang", "error");
  if (!narx || narx <= 0) return toast("Sotuv narxini kiriting", "error");
  if (narx < joriyTavar.tan_narx) return toast(`Sotuv narxi tan narxdan kam bo'lmaydi`, "error");
  if (soni < 1) return toast("Soni kamida 1", "error");
  if (soni > joriyTavar.soni) return toast(`Omborda faqat ${joriyTavar.soni} ta`, "error");
  if (tolov === "nasiya" && !mijozId) return toast("Nasiyada mijoz majburiy", "error");

  const btn = document.getElementById("tavar-saqlash");
  btn.disabled = true;

  try {
    // 1) sotuvlar ga yozish (har bir dona uchun alohida)
    const sotuvlar = [];
    for (let i = 0; i < soni; i++) {
      sotuvlar.push({
        tavar_id: joriyTavar.id,
        sotuv_narx: narx,
        tolov_turi: tolov,
        mijoz_id: mijozId,
      });
    }

    const { data: sotuvData, error: sotuvError } = await sb.from("sotuvlar")
      .insert(sotuvlar).select();
    if (sotuvError) throw sotuvError;

    // 2) ombordan kamaytirish
    const { error: updateError } = await sb.from("tavarlar")
      .update({ soni: joriyTavar.soni - soni })
      .eq("id", joriyTavar.id);
    if (updateError) console.error("update xato:", updateError);

    // 3) amallar_log
    const tavsif = `${joriyTavar.kod} × ${soni} sotildi — ${fmtSom(narx * soni)} (${tolov})`;
    const { error: logError } = await sb.from("amallar_log").insert({
      turi: "sotuv",
      tavsif,
      payload: {
        sotuv_ids: sotuvData.map(s => s.id),
        tavar_id: joriyTavar.id,
        soni: soni,
        soni_oldingi: joriyTavar.soni,
      },
    });
    if (logError) console.error("log xato:", logError);

    toast(`${soni} ta sotildi`, "ok");

    // Tozalash
    qidiruvInput.value = "";
    infoEl.classList.add("gizli");
    natijalarEl.classList.add("gizli");
    soniInput.value = 1;
    sotuvNarxEl.value = "";
    document.getElementById("min-narx-belgi").textContent = "";
    joriyTavar = null;

    // Tavarlarni qayta yuklash
    await tavarlarniYukla();
    amallarniYukla("sotuv");
  } catch (e) {
    console.error(e);
    toast("Xato: " + e.message, "error");
  }
  btn.disabled = false;
});

// ================= XIZMAT =================
document.getElementById("xizmat-saqlash").addEventListener("click", async () => {
  const izoh = document.getElementById("xizmat-izoh").value.trim();
  const narx = Number(document.getElementById("xizmat-narx").value);
  const tolov_turi = document.querySelector('input[name="xizmat-tolov"]:checked').value;
  const mijozId = document.getElementById("xizmat-mijoz-select").value || null;

  if (!izoh) return toast("Izoh kiriting", "error");
  if (!narx || narx <= 0) return toast("Narx kiriting", "error");
  if (tolov_turi === "nasiya" && !mijozId) return toast("Nasiyada mijoz majburiy", "error");

  const btn = document.getElementById("xizmat-saqlash");
  btn.disabled = true;

  const insertData = { izoh, narx, tolov_turi };
  if (tolov_turi === "nasiya" && mijozId) insertData.mijoz_id = Number(mijozId);

  const { data, error } = await sb.from("xizmatlar").insert(insertData).select().single();
  if (error) {
    console.error(error);
    toast("Xato: " + error.message, "error");
    btn.disabled = false;
    return;
  }

  await sb.from("amallar_log").insert({
    turi: "xizmat",
    tavsif: `Xizmat: ${izoh} — ${fmtSom(narx)} (${tolov_turi})`,
    payload: { xizmat_id: data.id },
  });

  toast("Xizmat saqlandi", "ok");
  document.getElementById("xizmat-izoh").value = "";
  document.getElementById("xizmat-narx").value = "";
  document.querySelector('input[name="xizmat-tolov"][value="naqd"]').checked = true;
  document.getElementById("xizmat-mijoz-blok").classList.add("gizli");
  btn.disabled = false;
  amallarniYukla("xizmat");
});

// ================= XARAJAT =================
document.getElementById("xarajat-saqlash").addEventListener("click", async () => {
  const izoh = document.getElementById("xarajat-izoh").value.trim();
  const narx = Number(document.getElementById("xarajat-narx").value);
  const tolov_turi = document.querySelector('input[name="xarajat-tolov"]:checked').value;

  if (!izoh) return toast("Izoh kiriting", "error");
  if (!narx || narx <= 0) return toast("Narx kiriting", "error");

  const btn = document.getElementById("xarajat-saqlash");
  btn.disabled = true;

  const { data, error } = await sb.from("xarajatlar").insert({ izoh, narx, tolov_turi }).select().single();
  if (error) {
    console.error(error);
    toast("Xato: " + error.message, "error");
    btn.disabled = false;
    return;
  }

  await sb.from("amallar_log").insert({
    turi: "xarajat",
    tavsif: `Xarajat: ${izoh} — ${fmtSom(narx)} (${tolov_turi})`,
    payload: { xarajat_id: data.id },
  });

  toast("Xarajat saqlandi", "ok");
  document.getElementById("xarajat-izoh").value = "";
  document.getElementById("xarajat-narx").value = "";
  document.querySelector('input[name="xarajat-tolov"][value="naqd"]').checked = true;
  btn.disabled = false;
  amallarniYukla("xarajat");
});

// ================= OXIRGI 10 AMAL =================
async function amallarniYukla(turi) {
  const konteyner = document.getElementById("amallar-" + (turi === "sotuv" ? "tavar" : turi));
  if (!konteyner) return;
  konteyner.innerHTML = `<div class="amal-bosh">Yuklanmoqda...</div>`;

  const { data, error } = await sb.from("amallar_log")
    .select("*")
    .eq("turi", turi)
    .order("sana", { ascending: false })
    .limit(10);

  if (error) {
    konteyner.innerHTML = `<div class="amal-bosh">Xato: ${error.message}</div>`;
    return;
  }

  if (!data || !data.length) {
    konteyner.innerHTML = `<div class="amal-bosh">Amal yo'q</div>`;
    return;
  }

  konteyner.innerHTML = data.map(a => `
    <div class="amal ${a.bekor_qilindi ? "bekor" : ""}">
      <span class="amal-tavsif">${a.tavsif}</span>
      <span class="amal-vaqt">${fmtSana(a.sana)}</span>
      ${a.bekor_qilindi ? "" : `<button class="amal-bekor" data-id="${a.id}" data-turi="${a.turi}">✕</button>`}
    </div>
  `).join("");

  konteyner.querySelectorAll(".amal-bekor").forEach(b => {
    b.addEventListener("click", () => bekorQil(b.dataset.id, b.dataset.turi));
  });
}

// ================= BEKOR QILISH =================
async function bekorQil(logId, turi) {
  if (!confirm("Bu amalni bekor qilishni tasdiqlaysizmi?")) return;

  const { data: log, error: logError } = await sb.from("amallar_log")
    .select("payload").eq("id", logId).single();

  if (logError || !log) {
    toast("Log topilmadi", "error");
    return;
  }

  const payload = log.payload || {};

  if (turi === "sotuv") {
    // Barcha sotuvlarni o'chirish
    if (payload.sotuv_ids && payload.sotuv_ids.length) {
      await sb.from("sotuvlar").delete().in("id", payload.sotuv_ids);
    } else if (payload.sotuv_id) {
      await sb.from("sotuvlar").delete().eq("id", payload.sotuv_id);
    }
    // Omborga qaytarish
    if (payload.tavar_id) {
      const { data: t } = await sb.from("tavarlar").select("soni").eq("id", payload.tavar_id).single();
      const qaytarish = payload.soni || 1;
      if (t) await sb.from("tavarlar").update({ soni: t.soni + qaytarish }).eq("id", payload.tavar_id);
    }
  } else if (turi === "xizmat") {
    if (payload.xizmat_id) await sb.from("xizmatlar").delete().eq("id", payload.xizmat_id);
  } else if (turi === "xarajat") {
    if (payload.xarajat_id) await sb.from("xarajatlar").delete().eq("id", payload.xarajat_id);
  }

  await sb.from("amallar_log").update({ bekor_qilindi: true }).eq("id", logId);
  toast("Bekor qilindi", "ok");
  await tavarlarniYukla();
  amallarniYukla(turi);
}

// ================= SKANER =================
let skaner = null;
document.getElementById("skaner-btn").addEventListener("click", () => {
  document.getElementById("skaner-modal").classList.remove("gizli");
  skaner = new Html5Qrcode("skaner-reader");
  skaner.start(
    { facingMode: "environment" },
    { fps: 10, qrbox: { width: 250, height: 150 } },
    (matn) => {
      qidiruvInput.value = matn;
      qidir();
      skanerniYop();
    },
    () => {}
  ).catch(e => toast("Kamera xatosi: " + e, "error"));
});

function skanerniYop() {
  document.getElementById("skaner-modal").classList.add("gizli");
  if (skaner) { skaner.stop().catch(() => {}); skaner = null; }
}
document.getElementById("skaner-yop").addEventListener("click", skanerniYop);

// ================= ISHGA TUSHIRISH =================
temaYangila();
mijozlarniYukla();
tavarlarniYukla();
amallarniYukla("sotuv");
