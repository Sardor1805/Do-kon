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
    if (btn.dataset.tab === "kirim") kirimChiqimLogYukla();
  });
});

// ================= GLOBAL =================
let barchaTavarlar = [];
let joriyTavar = null;

// ================= TURLAR BO'YICHA JAMLANMA =================
async function turlarYukla() {
  const { data } = await sb.from("tavarlar").select("soni, tan_narx, turlar(nomi)");
  const tbody = document.getElementById("turlar-tbody");
  if (!data || !data.length) {
    tbody.innerHTML = `<tr><td colspan="3" class="bosh">Tavar yo'q</td></tr>`;
    document.getElementById("jami-soni").textContent = "0";
    document.getElementById("jami-tannarx").textContent = "0";
    return;
  }

  const guruh = {};
  data.forEach(t => {
    const nom = t.turlar?.nomi || "Boshqa";
    if (!guruh[nom]) guruh[nom] = { soni: 0, tannarx: 0 };
    guruh[nom].soni += Number(t.soni || 0);
    guruh[nom].tannarx += Number(t.tan_narx || 0) * Number(t.soni || 0);
  });

  let jamiSoni = 0, jamiTannarx = 0;
  tbody.innerHTML = Object.entries(guruh).map(([nom, g]) => {
    jamiSoni += g.soni;
    jamiTannarx += g.tannarx;
    return `<tr>
      <td>${nom}</td>
      <td class="markaz">${g.soni}</td>
      <td class="ong">${fmtSom(g.tannarx)}</td>
    </tr>`;
  }).join("");

  document.getElementById("jami-soni").textContent = jamiSoni;
  document.getElementById("jami-tannarx").textContent = fmtSom(jamiTannarx);
}

// ================= TUR SELECT =================
async function turlarniYukla() {
  const { data } = await sb.from("turlar").select("id, nomi").order("nomi");
  const sel = document.getElementById("t-tur");
  sel.innerHTML = `<option value="">— Tur tanlang —</option>` +
    (data || []).map(t => `<option value="${t.id}">${t.nomi}</option>`).join("");
}

// ================= RANGLARNI YUKLASH (datalist) =================
async function ranglarniYukla() {
  const { data } = await sb.from("ranglar").select("nomi").order("nomi");
  const datalist = document.getElementById("ranglar-list");
  datalist.innerHTML = (data || []).map(r => `<option value="${r.nomi}">`).join("");
}

// ================= YANGI RANGNI SAQLASH =================
async function rangSaqlash(rang) {
  if (!rang) return;
  const { data: mavjud } = await sb.from("ranglar").select("id").eq("nomi", rang).maybeSingle();
  if (!mavjud) {
    await sb.from("ranglar").insert({ nomi: rang });
    await ranglarniYukla();
  }
}

// ================= TAVARLARNI YUKLASH (barchasi, qidiruv uchun) =================
async function tavarlarniYukla() {
  const { data } = await sb.from("tavarlar")
    .select("*, turlar(nomi)")
    .order("kod");
  barchaTavarlar = data || [];
}

// ================= UNIVERSAL QIDIRUV (Tahrirlash tabi) =================
let qTimer = null;
const kodInput = document.getElementById("t-kod");
const holatEl = document.getElementById("t-holat");
const saqlashBtn = document.getElementById("t-saqlash");
const tozalashBtn = document.getElementById("t-tozalash");
const natijalarEl = document.getElementById("t-qidiruv-natijalar");

kodInput.addEventListener("input", () => {
  clearTimeout(qTimer);
  qTimer = setTimeout(kodQidir, 200);
});

function kodQidir() {
  const matn = kodInput.value.trim().toLowerCase();
  holatEl.classList.add("gizli");
  joriyTavar = null;
  tozalashBtn.classList.add("gizli");

  if (!matn) {
    natijalarEl.classList.add("gizli");
    formaniTozalash();
    saqlashBtn.textContent = "QO'SHISH";
    return;
  }

  // Ketma-ket so'z qidiruvi
  const sozlar = matn.split(/\s+/).filter(Boolean);
  let natijalar = barchaTavarlar;
  for (const soz of sozlar) {
    natijalar = natijalar.filter(t => {
      const m = [t.kod, t.model, t.marka, t.turlar?.nomi]
        .filter(Boolean).join(" ").toLowerCase();
      return m.includes(soz);
    });
  }
  natijalar = natijalar.slice(0, 20);

  if (natijalar.length) {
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
      item.addEventListener("click", () => {
        const t = barchaTavarlar.find(x => String(x.id) === String(item.dataset.id));
        if (t) kodTavarTanla(t);
      });
    });
  } else {
    natijalarEl.classList.add("gizli");
    holatEl.classList.remove("gizli");
    holatEl.className = "holat yangi";
    holatEl.innerHTML = `<div class="nom">+ Yangi tavar</div>
      <div>Bu kod bazada yo'q, qo'shish mumkin</div>`;
    formaniTozalash(true);
    saqlashBtn.textContent = "QO'SHISH";
    tozalashBtn.classList.add("gizli");
  }
}

function kodTavarTanla(t) {
  joriyTavar = t;
  natijalarEl.classList.add("gizli");
  kodInput.value = t.kod;

  holatEl.classList.remove("gizli");
  holatEl.className = "holat bor";
  holatEl.innerHTML = `<div class="nom">✓ Mavjud tavar — tahrirlash</div>
    <div>${t.model || ""} ${t.marka || ""} · ${t.turlar?.nomi || "—"} · ${t.soni} ta</div>`;

  document.getElementById("t-tur").value = t.tur_id || "";
  document.getElementById("t-model").value = t.model || "";
  document.getElementById("t-marka").value = t.marka || "";
  document.getElementById("t-tan-narx").value = t.tan_narx || "";
  document.getElementById("t-soni").value = t.soni || "";
  document.getElementById("t-rang").value = t.rang || "";
  document.getElementById("t-holati").value = t.holati || "yangi";
  document.getElementById("t-qoshimcha").value = t.qoshimcha || "";
  saqlashBtn.textContent = "TAHRIRLASH";
  tozalashBtn.classList.remove("gizli");
}

function formaniTozalash(kodSaqlansin = false) {
  if (!kodSaqlansin) kodInput.value = "";
  document.getElementById("t-tur").value = "";
  document.getElementById("t-model").value = "";
  document.getElementById("t-marka").value = "";
  document.getElementById("t-tan-narx").value = "";
  document.getElementById("t-soni").value = "";
  document.getElementById("t-rang").value = "";
  document.getElementById("t-holati").value = "yangi";
  document.getElementById("t-qoshimcha").value = "";
  holatEl.classList.add("gizli");
  joriyTavar = null;
  saqlashBtn.textContent = "QO'SHISH";
  tozalashBtn.classList.add("gizli");
}

tozalashBtn.addEventListener("click", () => formaniTozalash());

// ================= SAQLASH (INSERT yoki UPDATE) =================
saqlashBtn.addEventListener("click", async () => {
  const kod = kodInput.value.trim();
  const tur_id = document.getElementById("t-tur").value || null;
  const model = document.getElementById("t-model").value.trim();
  const marka = document.getElementById("t-marka").value.trim();
  const tan_narx = Number(document.getElementById("t-tan-narx").value) || 0;
  const soni = Number(document.getElementById("t-soni").value) || 0;
  const rang = document.getElementById("t-rang").value.trim();
  const holati = document.getElementById("t-holati").value;
  const qoshimcha = document.getElementById("t-qoshimcha").value.trim();

  if (!kod) return toast("Kod kiriting", "error");
  if (!tur_id) return toast("Tur tanlang", "error");
  if (!model) return toast("Model kiriting", "error");
  if (!marka) return toast("Marka kiriting", "error");
  if (!tan_narx || tan_narx <= 0) return toast("Tan narx kiriting", "error");
  if (soni < 0) return toast("Soni noto'g'ri", "error");

  saqlashBtn.disabled = true;

  try {
    if (rang) await rangSaqlash(rang);

    const payload = {
      kod, tur_id, model, marka, tan_narx, soni,
      rang: rang || null,
      holati: holati || "yangi",
      qoshimcha: qoshimcha || null,
    };

    if (joriyTavar) {
      const { error } = await sb.from("tavarlar").update(payload).eq("id", joriyTavar.id);
      if (error) throw error;
      toast("Tahrirlandi", "ok");
    } else {
      const { error } = await sb.from("tavarlar").insert(payload);
      if (error) throw error;
      toast("Qo'shildi", "ok");
    }
    formaniTozalash();
    natijalarEl.classList.add("gizli");
    await tavarlarniYukla();
    turlarYukla();
  } catch (e) {
    toast("Xato: " + e.message, "error");
  }
  saqlashBtn.disabled = false;
});

// ================= KIRIM =================
document.getElementById("kirim-btn").addEventListener("click", async () => {
  const matn = document.getElementById("kirim-kodlar").value.trim();
  if (!matn) return toast("Kodlarni kiriting", "error");

  const kodlar = matn.split(/[\s,]+/).filter(k => k.length > 0);
  if (!kodlar.length) return toast("Kod topilmadi", "error");

  const btn = document.getElementById("kirim-btn");
  btn.disabled = true;

  const hisob = {};
  kodlar.forEach(k => (hisob[k] = (hisob[k] || 0) + 1));

  let muvaffaqiyat = 0;
  const topilmadi = [];

  for (const [kod, son] of Object.entries(hisob)) {
    const { data: t } = await sb.from("tavarlar")
      .select("id, soni").ilike("kod", kod).limit(1).maybeSingle();

    if (!t) {
      topilmadi.push({ kod, son });
      continue;
    }

    await sb.from("tavarlar").update({ soni: t.soni + son }).eq("id", t.id);
    await sb.from("kirim_chiqim").insert({
      tavar_id: t.id, turi: "kirim", soni: son, izoh: "Kodlar bo'yicha kirim"
    });
    muvaffaqiyat += son;
  }

  btn.disabled = false;
  document.getElementById("kirim-kodlar").value = "";

  if (topilmadi.length) {
    const jamiYoq = topilmadi.reduce((a, x) => a + x.son, 0);
    toast(`Kirim: ${muvaffaqiyat} ta qo'shildi. ${topilmadi.length} ta kod topilmadi (${jamiYoq} ta).`, "error");
    topilmadiRoyxat(topilmadi);
  } else {
    toast(`Kirim: ${muvaffaqiyat} ta qo'shildi`, "ok");
    yopTopilmadiRoyxat();
  }

  await tavarlarniYukla();
  turlarYukla();
  kirimChiqimLogYukla();
});

// ================= BAZADA YO'Q KODLAR =================
function topilmadiRoyxat(list) {
  const blok = document.getElementById("topilmadi-blok");
  const el = document.getElementById("topilmadi-royxat");
  el.innerHTML = list.map(x => `
    <div class="topilmadi-chip">
      ${x.kod}
      ${x.son > 1 ? `<span class="son">×${x.son}</span>` : ""}
    </div>
  `).join("");
  blok.classList.remove("gizli");
  blok.scrollIntoView({ behavior: "smooth", block: "center" });
}

function yopTopilmadiRoyxat() {
  document.getElementById("topilmadi-blok").classList.add("gizli");
  document.getElementById("topilmadi-royxat").innerHTML = "";
}

document.getElementById("topilmadi-yop").addEventListener("click", yopTopilmadiRoyxat);

// ================= CHIQIM (universal qidiruv bilan) =================
let chiqimTimer = null;
const chiqimKodInput = document.getElementById("chiqim-kod");
const chiqimNatijalarEl = document.getElementById("chiqim-qidiruv-natijalar");
let chiqimTanlangan = null;

chiqimKodInput.addEventListener("input", () => {
  clearTimeout(chiqimTimer);
  chiqimTimer = setTimeout(chiqimQidir, 200);
});

function chiqimQidir() {
  const matn = chiqimKodInput.value.trim().toLowerCase();
  chiqimTanlangan = null;

  if (!matn) {
    chiqimNatijalarEl.classList.add("gizli");
    return;
  }

  const sozlar = matn.split(/\s+/).filter(Boolean);
  let natijalar = barchaTavarlar;
  for (const soz of sozlar) {
    natijalar = natijalar.filter(t => {
      const m = [t.kod, t.model, t.marka, t.turlar?.nomi]
        .filter(Boolean).join(" ").toLowerCase();
      return m.includes(soz);
    });
  }
  natijalar = natijalar.slice(0, 20);

  if (!natijalar.length) {
    chiqimNatijalarEl.classList.remove("gizli");
    chiqimNatijalarEl.innerHTML = `<div class="qidiruv-bosh">Hech narsa topilmadi</div>`;
    return;
  }

  chiqimNatijalarEl.classList.remove("gizli");
  chiqimNatijalarEl.innerHTML = natijalar.map(t => `
    <div class="qidiruv-item" data-id="${t.id}">
      <span class="q-kod">${t.kod}</span>
      <div class="q-info">
        <div class="q-model">${t.model || "—"}</div>
        <div class="q-marka">${t.marka || ""}${t.turlar?.nomi ? " · " + t.turlar.nomi : ""}</div>
      </div>
      <span class="q-soni">${t.soni} ta</span>
    </div>
  `).join("");

  chiqimNatijalarEl.querySelectorAll(".qidiruv-item").forEach(item => {
    item.addEventListener("click", () => {
      const t = barchaTavarlar.find(x => String(x.id) === String(item.dataset.id));
      if (t) {
        chiqimTanlangan = t;
        chiqimKodInput.value = t.kod;
        chiqimNatijalarEl.classList.add("gizli");
        document.getElementById("chiqim-soni").max = t.soni;
      }
    });
  });
}

// ================= CHIQIM SAQLASH =================
document.getElementById("chiqim-btn").addEventListener("click", async () => {
  const kod = chiqimKodInput.value.trim();
  const soni = Number(document.getElementById("chiqim-soni").value);
  const izoh = document.getElementById("chiqim-izoh").value.trim();

  if (!kod) return toast("Kod kiriting", "error");
  if (!soni || soni <= 0) return toast("Soni kiriting", "error");

  // Tanlangan tavar yoki kod bo'yicha qidirish
  let t = chiqimTanlangan;
  if (!t || t.kod !== kod) {
    const { data } = await sb.from("tavarlar").select("id, soni").ilike("kod", kod).limit(1).maybeSingle();
    t = data;
  }

  if (!t) return toast("Bunday kod omborda yo'q", "error");
  if (t.soni < soni) return toast(`Omborda faqat ${t.soni} ta bor`, "error");

  await sb.from("tavarlar").update({ soni: t.soni - soni }).eq("id", t.id);
  await sb.from("kirim_chiqim").insert({
    tavar_id: t.id, turi: "chiqim", soni, izoh: izoh || "Chiqim"
  });

  toast("Chiqim saqlandi", "ok");
  chiqimKodInput.value = "";
  document.getElementById("chiqim-soni").value = "";
  document.getElementById("chiqim-izoh").value = "";
  chiqimTanlangan = null;
  await tavarlarniYukla();
  turlarYukla();
  kirimChiqimLogYukla();
});

// ================= KIRIM/CHIQIM LOG =================
async function kirimChiqimLogYukla() {
  const el = document.getElementById("kirim-chiqim-log");
  el.innerHTML = `<div class="amal-bosh">Yuklanmoqda...</div>`;

  const { data } = await sb.from("kirim_chiqim")
    .select("*, tavarlar(kod, model)")
    .order("sana", { ascending: false })
    .limit(10);

  if (!data || !data.length) {
    el.innerHTML = `<div class="amal-bosh">Amal yo'q</div>`;
    return;
  }

  el.innerHTML = data.map(k => {
    const t = k.tavarlar || {};
    const belgi = k.turi === "kirim" ? "📥" : "📤";
    const rang = k.turi === "kirim" ? "var(--yashil)" : "var(--qizil)";
    return `<div class="amal">
      <span style="color:${rang}">${belgi}</span>
      <span class="amal-tavsif">${t.kod || "—"} — ${k.soni} ta ${k.izoh ? "· " + k.izoh : ""}</span>
      <span class="amal-vaqt">${fmtSana(k.sana)}</span>
    </div>`;
  }).join("");
}

// ================= ISHGA TUSHIRISH =================
temaYangila();
turlarYukla();
turlarniYukla();
ranglarniYukla();
tavarlarniYukla();
