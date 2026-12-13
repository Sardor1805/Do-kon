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
  });
});

// ================= MIJOZ QO'SHISH =================
document.getElementById("m-qoshish").addEventListener("click", async () => {
  const ismi = document.getElementById("m-ismi").value.trim();
  const telefon = document.getElementById("m-telefon").value.trim();
  let telegram = document.getElementById("m-telegram").value.trim();

  if (!ismi) return toast("Ism kiriting", "error");

  telegram = telegram.replace(/^@/, "");

  const { error } = await sb.from("mijozlar").insert({
    ismi,
    telefon,
    telegram: telegram || null,
  });
  if (error) return toast("Xato: " + error.message, "error");

  toast("Mijoz qo'shildi", "ok");
  document.getElementById("m-ismi").value = "";
  document.getElementById("m-telefon").value = "";
  document.getElementById("m-telegram").value = "";
  mijozlarniYukla();
});

// ================= MIJOZLAR RO'YXATI =================
async function mijozlarniYukla() {
  const el = document.getElementById("mijozlar-royxat");
  el.innerHTML = `<div class="mijoz-bosh">Yuklanmoqda...</div>`;

  const { data: mijozlar } = await sb.from("mijozlar").select("*").order("ismi");
  if (!mijozlar || !mijozlar.length) {
    el.innerHTML = `<div class="mijoz-bosh">Mijoz yo'q</div>`;
    return;
  }

  // Har bir mijoz uchun qarz
  const { data: sotuvlar } = await sb.from("sotuvlar")
    .select("mijoz_id, sotuv_narx").eq("tolov_turi", "nasiya");
  const { data: tolovlar } = await sb.from("tolovlar").select("mijoz_id, summa");

  const qarzMap = {};
  (sotuvlar || []).forEach(s => {
    qarzMap[s.mijoz_id] = (qarzMap[s.mijoz_id] || 0) + Number(s.sotuv_narx);
  });
  (tolovlar || []).forEach(t => {
    qarzMap[t.mijoz_id] = (qarzMap[t.mijoz_id] || 0) - Number(t.summa);
  });

  el.innerHTML = mijozlar.map(m => {
    const qarz = Math.max(0, qarzMap[m.id] || 0);
    const boshHarf = (m.ismi || "?").charAt(0).toUpperCase();
    const telToza = (m.telefon || "").replace(/[^\d+]/g, "");
    const tgUsername = (m.telegram || "").replace(/^@/, "");

    return `<div class="mijoz-item" data-id="${m.id}">
      <div class="mijoz-avatar" data-id="${m.id}">${boshHarf}</div>
      <div class="mijoz-info" data-id="${m.id}">
        <div class="mijoz-ismi">${m.ismi}</div>
        <div class="mijoz-tel">${m.telefon || "—"}</div>
      </div>
      <div class="mijoz-qarz ${qarz === 0 ? "nol" : ""}">${fmtSom(qarz)}</div>
      <div class="mijoz-amallar">
        <button class="mijoz-tugma tahrir" data-id="${m.id}" title="Tahrirlash">✏️</button>
        ${telToza ? `<a href="tel:${telToza}" class="mijoz-tugma tel" title="Telefon qilish">📞</a>` : ""}
        ${tgUsername ? `<a href="https://t.me/${tgUsername}" target="_blank" class="mijoz-tugma tg" title="Telegram">✈️</a>` : ""}
      </div>
    </div>`;
  }).join("");

  el.querySelectorAll(".mijoz-avatar, .mijoz-info").forEach(item => {
    item.addEventListener("click", () => kartaOch(item.dataset.id));
  });

  el.querySelectorAll(".mijoz-tugma.tahrir").forEach(btn => {
    btn.addEventListener("click", async (e) => {
      e.stopPropagation();
      const id = btn.dataset.id;
      const { data: m } = await sb.from("mijozlar").select("*").eq("id", id).single();
      if (m) tahrirOch(m.id, m.ismi, m.telefon || "", m.telegram || "");
    });
  });
}

// ================= MIJOZ KARTASI =================
let joriyMijoz = null;
let joriyHaridlar = [];
let joriyTolovlar = [];

async function kartaOch(id) {
  const { data: m } = await sb.from("mijozlar").select("*").eq("id", id).single();
  if (!m) return;
  joriyMijoz = m;

  document.getElementById("karta-ismi").textContent = m.ismi;
  document.getElementById("karta-tel").textContent = m.telefon || "—";

  // Telegram
  const tgUsername = (m.telegram || "").replace(/^@/, "");
  const tgEl = document.getElementById("karta-tg");
  if (tgUsername) {
    tgEl.innerHTML = `<a href="https://t.me/${tgUsername}" target="_blank">✈️ @${tgUsername}</a>`;
  } else {
    tgEl.innerHTML = "";
  }

  // Nasiya sotuvlar
  const { data: haridlar } = await sb.from("sotuvlar")
    .select("*, tavarlar(kod, model, marka)")
    .eq("mijoz_id", id)
    .eq("tolov_turi", "nasiya")
    .order("sana", { ascending: false });

  // To'lovlar
  const { data: tolovlar } = await sb.from("tolovlar")
    .select("*").eq("mijoz_id", id).order("sana", { ascending: false });

  joriyHaridlar = haridlar || [];
  joriyTolovlar = tolovlar || [];

  // Har bir sotuv uchun to'langan summani hisoblash
  // (tolovlar.sotuv_id bo'yicha)
  const tolanganMap = {};
  joriyTolovlar.forEach(t => {
    if (t.sotuv_id) {
      tolanganMap[t.sotuv_id] = (tolanganMap[t.sotuv_id] || 0) + Number(t.summa);
    }
  });

  // Faqat to'lanmagan haridlar
  const tolanmagan = joriyHaridlar.filter(h => {
    const tolangan = tolanganMap[h.id] || 0;
    return tolangan < Number(h.sotuv_narx);
  });

  // Umumiy qarz = to'lanmagan haridlar summasi
  const qarz = tolanmagan.reduce((a, h) => {
    const tolangan = tolanganMap[h.id] || 0;
    return a + (Number(h.sotuv_narx) - tolangan);
  }, 0);

  document.getElementById("karta-qarz").textContent = fmtSom(Math.max(0, qarz));

  // ---- TO'LANMAGAN HARIDLAR ----
  const elH = document.getElementById("karta-haridlar");
  if (!tolanmagan.length) {
    elH.innerHTML = `<div class="harid-bosh">To'lanmagan harid yo'q</div>`;
  } else {
    elH.innerHTML = tolanmagan.map(h => {
      const t = h.tavarlar || {};
      const tolangan = tolanganMap[h.id] || 0;
      const qoldiq = Number(h.sotuv_narx) - tolangan;
      return `<div class="harid-item">
        <div class="harid-yuqori">
          <div>
            <div class="harid-nom">${t.kod || "—"} · ${t.model || ""} ${t.marka || ""}</div>
            <div class="harid-sana">${fmtSana(h.sana)}</div>
            ${tolangan > 0 ? `<div class="harid-qoldiq">To'langan: ${fmtSom(tolangan)} · Qoldiq: ${fmtSom(qoldiq)}</div>` : ""}
          </div>
          <div class="harid-sum">${fmtSom(qoldiq)}</div>
        </div>
        <button class="harid-tolash" data-id="${h.id}" data-qoldiq="${qoldiq}">To'lash</button>
      </div>`;
    }).join("");

    elH.querySelectorAll(".harid-tolash").forEach(b => {
      b.addEventListener("click", () => tolovOch(b.dataset.id, Number(b.dataset.qoldiq)));
    });
  }

  // ---- OXIRGI 10 TO'LOV ----
  const elT = document.getElementById("karta-tolovlar");
  const oxirgi10 = joriyTolovlar.slice(0, 10);
  if (!oxirgi10.length) {
    elT.innerHTML = `<div class="tolov-bosh">To'lov tarixi yo'q</div>`;
  } else {
    elT.innerHTML = oxirgi10.map(t => `
      <div class="tolov-item">
        <span class="tolov-icon">✓</span>
        <div class="tolov-info">
          <div class="tolov-sum">${fmtSom(t.summa)}</div>
          <div class="tolov-sana">${fmtSana(t.sana)}</div>
        </div>
        <button class="tolov-bekor" data-id="${t.id}" data-sum="${t.summa}">✕</button>
      </div>
    `).join("");

    elT.querySelectorAll(".tolov-bekor").forEach(b => {
      b.addEventListener("click", () => tolovBekor(b.dataset.id, Number(b.dataset.sum)));
    });
  }

  document.getElementById("karta-modal").classList.remove("gizli");
}

document.getElementById("karta-yop").addEventListener("click", () => {
  document.getElementById("karta-modal").classList.add("gizli");
  joriyMijoz = null;
});

// ================= TO'LOV OCHISH =================
let joriySotuvId = null;

function tolovOch(sotuvId, qoldiq) {
  joriySotuvId = sotuvId;
  const h = joriyHaridlar.find(x => String(x.id) === String(sotuvId));
  if (!h) return;

  const t = h.tavarlar || {};
  document.getElementById("tolov-info").innerHTML = `
    <div class="nom">${t.kod || "—"} · ${t.model || ""} ${t.marka || ""}</div>
    <div class="qator"><span>Sotuv narxi</span><b>${fmtSom(h.sotuv_narx)}</b></div>
    <div class="qator"><span>Qoldiq</span><b style="color:var(--qizil)">${fmtSom(qoldiq)}</b></div>
  `;

  document.getElementById("tolov-summa").value = qoldiq;
  document.getElementById("tolov-modal").classList.remove("gizli");
}

document.getElementById("tolov-yop").addEventListener("click", () => {
  document.getElementById("tolov-modal").classList.add("gizli");
  joriySotuvId = null;
});

document.getElementById("tolov-tasdiq").addEventListener("click", async () => {
  const summa = Number(document.getElementById("tolov-summa").value);
  if (!summa || summa <= 0) return toast("Summani kiriting", "error");
  if (!joriySotuvId) return;

  const { error } = await sb.from("tolovlar").insert({
    mijoz_id: joriyMijoz.id,
    sotuv_id: joriySotuvId,
    summa: summa,
  });

  if (error) return toast("Xato: " + error.message, "error");

  toast("To'lov saqlandi", "ok");
  document.getElementById("tolov-modal").classList.add("gizli");
  joriySotuvId = null;
  kartaOch(joriyMijoz.id);
  mijozlarniYukla();
});

// ================= TO'LOVNI BEKOR QILISH =================
async function tolovBekor(tolovId, summa) {
  if (!confirm(`${fmtSom(summa)} to'lovni bekor qilishni tasdiqlaysizmi?`)) return;

  const { error } = await sb.from("tolovlar").delete().eq("id", tolovId);
  if (error) return toast("Xato: " + error.message, "error");

  toast("To'lov bekor qilindi", "ok");
  kartaOch(joriyMijoz.id);
  mijozlarniYukla();
}

// ================= MIJOZNI TAHRIRLASH =================
function tahrirOch(id, ismi, telefon, telegram) {
  document.getElementById("t-ismi").value = ismi;
  document.getElementById("t-telefon").value = telefon;
  document.getElementById("t-telegram").value = telegram || "";
  document.getElementById("tahrir-modal").dataset.id = id;
  document.getElementById("tahrir-modal").classList.remove("gizli");
}

document.getElementById("tahrir-yop").addEventListener("click", () => {
  document.getElementById("tahrir-modal").classList.add("gizli");
});

document.getElementById("t-saqlash").addEventListener("click", async () => {
  const id = document.getElementById("tahrir-modal").dataset.id;
  const ismi = document.getElementById("t-ismi").value.trim();
  const telefon = document.getElementById("t-telefon").value.trim();
  let telegram = document.getElementById("t-telegram").value.trim();

  if (!ismi) return toast("Ism kiriting", "error");

  telegram = telegram.replace(/^@/, "");

  const { error } = await sb.from("mijozlar")
    .update({ ismi, telefon, telegram: telegram || null })
    .eq("id", id);
  if (error) return toast("Xato: " + error.message, "error");

  toast("Tahrirlandi", "ok");
  document.getElementById("tahrir-modal").classList.add("gizli");
  mijozlarniYukla();
});

// ================= EXCEL EKSPORT =================
document.getElementById("excel-btn").addEventListener("click", async () => {
  if (!joriyMijoz) return;

  const haridlarSheet = (joriyHaridlar || []).map(h => ({
    "Sana": fmtSana(h.sana),
    "Kod": h.tavarlar?.kod || "",
    "Model": h.tavarlar?.model || "",
    "Marka": h.tavarlar?.marka || "",
    "Summa": Number(h.sotuv_narx),
    "To'lov turi": h.tolov_turi,
  }));

  const tolovlarSheet = (joriyTolovlar || []).map(t => ({
    "Sana": fmtSana(t.sana),
    "To'lov summasi": Number(t.summa),
  }));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(haridlarSheet), "Haridlar");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(tolovlarSheet), "To'lovlar");
  XLSX.writeFile(wb, `mijoz_${joriyMijoz.ismi.replace(/\s+/g, "_")}.xls`);

  toast("Excel yuklandi", "ok");
});

// ================= USTAMA =================
document.querySelectorAll(".u-opt").forEach(opt => {
  opt.addEventListener("click", () => {
    document.querySelectorAll(".u-opt").forEach(o => o.classList.remove("aktiv"));
    opt.classList.add("aktiv");
  });
});

document.getElementById("u-saqlash").addEventListener("click", async () => {
  const tur_id = document.getElementById("u-tur").value;
  const turi = document.querySelector('input[name="u-turi"]:checked').value;
  const qiymat = Number(document.getElementById("u-qiymat").value);

  if (!tur_id) return toast("Tur tanlang", "error");
  if (!qiymat || qiymat < 0) return toast("Qiymat kiriting", "error");

  const payload = {
    tur_id,
    foiz: turi === "foiz" ? qiymat : 0,
    qiymat: turi === "qiymat" ? qiymat : 0,
  };

  const { error } = await sb.from("ustamalar").upsert(payload, { onConflict: "tur_id" });
  if (error) return toast("Xato: " + error.message, "error");

  toast("Ustama saqlandi", "ok");
  document.getElementById("u-qiymat").value = "";
  ustamalarniYukla();
});

async function ustamalarniYukla() {
  const el = document.getElementById("ustamalar-royxat");
  el.innerHTML = `<div class="amal-bosh">Yuklanmoqda...</div>`;

  const { data } = await sb.from("ustamalar")
    .select("*, turlar(nomi)").order("id");

  if (!data || !data.length) {
    el.innerHTML = `<div class="amal-bosh">Ustama yo'q</div>`;
    return;
  }

  el.innerHTML = data.map(u => {
    const matn = u.foiz > 0 ? `${u.foiz}%` : `${fmtSom(u.qiymat)} so'm`;
    return `<div class="amal">
      <span class="amal-tavsif">${u.turlar?.nomi || "—"}</span>
      <span class="amal-val">${matn}</span>
      <button class="amal-ochir" data-id="${u.id}">✕</button>
    </div>`;
  }).join("");

  el.querySelectorAll(".amal-ochir").forEach(b => {
    b.addEventListener("click", async () => {
      if (!confirm("Ustamani o'chirish?")) return;
      await sb.from("ustamalar").delete().eq("id", b.dataset.id);
      ustamalarniYukla();
    });
  });
}

// ================= TURLARNI BOSHQARISH =================
document.getElementById("tur-qoshish").addEventListener("click", async () => {
  const nomi = document.getElementById("tur-nomi").value.trim();
  if (!nomi) return toast("Tur nomini kiriting", "error");

  const { error } = await sb.from("turlar").insert({ nomi });
  if (error) return toast("Xato: " + error.message, "error");

  toast("Tur qo'shildi", "ok");
  document.getElementById("tur-nomi").value = "";
  turlarniYukla();
});

async function turlarniYukla() {
  const { data } = await sb.from("turlar").select("id, nomi").order("nomi");
  const sel = document.getElementById("u-tur");
  sel.innerHTML = `<option value="">— Tur tanlang —</option>` +
    (data || []).map(t => `<option value="${t.id}">${t.nomi}</option>`).join("");

  const el = document.getElementById("turlar-royxat");
  if (!data || !data.length) {
    el.innerHTML = `<div class="amal-bosh">Tur yo'q</div>`;
    return;
  }
  el.innerHTML = data.map(t => `
    <div class="tur-chip">
      ${t.nomi}
      <button data-id="${t.id}">✕</button>
    </div>`).join("");

  el.querySelectorAll(".tur-chip button").forEach(b => {
    b.addEventListener("click", async () => {
      if (!confirm("Tur o'chirilsinmi? Unga bog'liq tavarlar 'Boshqa' bo'lib qoladi.")) return;
      await sb.from("turlar").delete().eq("id", b.dataset.id);
      turlarniYukla();
      ustamalarniYukla();
    });
  });
}

// ================= ISHGA TUSHIRISH =================
temaYangila();
mijozlarniYukla();
turlarniYukla();
ustamalarniYukla();
