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

// ================= GLOBAL =================
let joriyDavr = "haftalik";
let grafik = null;
let tugaganTavarlar = [];
let arxivTavarlar = [];

// ================= DAVR TUGMALARI =================
document.querySelectorAll(".davr-tugma").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".davr-tugma").forEach(b => b.classList.remove("aktiv"));
    btn.classList.add("aktiv");
    joriyDavr = btn.dataset.davr;
    yukla();
  });
});

// ================= YANGILASH =================
document.getElementById("yangila").addEventListener("click", yukla);

// ================= DAVR ORALIG'I =================
function davrOraligi() {
  const now = new Date();
  const boshi = new Date();

  if (joriyDavr === "haftalik") boshi.setDate(now.getDate() - 7);
  else if (joriyDavr === "oylik") boshi.setDate(now.getDate() - 30);
  else return { boshi: null, tugashi: null }; // umumiy

  boshi.setHours(0, 0, 0, 0);
  return { boshi: boshi.toISOString(), tugashi: now.toISOString() };
}

// ================= ASOSIY YUKLASH =================
async function yukla() {
  const { boshi, tugashi } = davrOraligi();

  try {
    // Sotuvlar
    let sotuvSo_rov = sb.from("sotuvlar")
      .select("sotuv_narx, tolov_turi, sana, tavarlar(kod, model, marka, tan_narx)");
    if (boshi) sotuvSo_rov = sotuvSo_rov.gte("sana", boshi).lte("sana", tugashi);

    const { data: sotuvlar } = await sotuvSo_rov;

    // Xizmatlar
    let xizmatSo_rov = sb.from("xizmatlar").select("narx, tolov_turi, sana");
    if (boshi) xizmatSo_rov = xizmatSo_rov.gte("sana", boshi).lte("sana", tugashi);
    const { data: xizmatlar } = await xizmatSo_rov;

    // Xarajatlar
    let xarajatSo_rov = sb.from("xarajatlar").select("narx, sana");
    if (boshi) xarajatSo_rov = xarajatSo_rov.gte("sana", boshi).lte("sana", tugashi);
    const { data: xarajatlar } = await xarajatSo_rov;

    hisoblaAsosiy(sotuvlar || [], xizmatlar || [], xarajatlar || []);
    topTavarlar(sotuvlar || []);
    omborQiymati();
    grafikChiz();

  } catch (e) {
    console.error(e);
    toast("Yuklashda xato: " + e.message, "error");
  }
}

// ================= ASOSIY KO'RSATKICHLAR =================
function hisoblaAsosiy(sotuvlar, xizmatlar, xarajatlar) {
  const tolov = { naqd: 0, karta: 0, plastik: 0, nasiya: 0 };
  let tushum = 0;
  let tanNarx = 0;

  sotuvlar.forEach(s => {
    const sum = Number(s.sotuv_narx) || 0;
    tushum += sum;
    tanNarx += Number(s.tavarlar?.tan_narx || 0);
    if (tolov[s.tolov_turi] !== undefined) tolov[s.tolov_turi] += sum;
  });

  xizmatlar.forEach(x => {
    const sum = Number(x.narx) || 0;
    tushum += sum;
    if (tolov[x.tolov_turi] !== undefined) tolov[x.tolov_turi] += sum;
  });

  const chiqim = xarajatlar.reduce((a, x) => a + Number(x.narx), 0);
  const foyda = tushum - tanNarx - chiqim;
  const soni = sotuvlar.length;

  document.getElementById("r-tushum").textContent = fmtSom(tushum);
  document.getElementById("r-tan-narx").textContent = fmtSom(tanNarx);
  document.getElementById("r-chiqim").textContent = fmtSom(chiqim);
  document.getElementById("r-foyda").textContent = fmtSom(foyda);
  document.getElementById("r-soni").textContent = soni + " ta";

  document.getElementById("r-naqd").textContent = fmtSom(tolov.naqd);
  document.getElementById("r-karta").textContent = fmtSom(tolov.karta);
  document.getElementById("r-plastik").textContent = fmtSom(tolov.plastik);
  document.getElementById("r-nasiya").textContent = fmtSom(tolov.nasiya);

  document.getElementById("r-xizmat").textContent = fmtSom(
    xizmatlar.reduce((a, x) => a + Number(x.narx), 0)
  );
  document.getElementById("r-xizmat-soni").textContent = xizmatlar.length + " ta";

  document.getElementById("r-xarajat").textContent = fmtSom(chiqim);
  document.getElementById("r-xarajat-soni").textContent = xarajatlar.length + " ta";
}

// ================= TOP 10 TAVARLAR =================
function topTavarlar(sotuvlar) {
  const guruh = {};
  sotuvlar.forEach(s => {
    const t = s.tavarlar || {};
    const id = t.kod || "—";
    if (!guruh[id]) {
      guruh[id] = {
        kod: t.kod,
        model: t.model,
        marka: t.marka,
        soni: 0,
        jami: 0,
      };
    }
    guruh[id].soni += 1;
    guruh[id].jami += Number(s.sotuv_narx) || 0;
  });

  const sorted = Object.values(guruh)
    .sort((a, b) => b.soni - a.soni)
    .slice(0, 10);

  const tbody = document.getElementById("top-tbody");
  if (!sorted.length) {
    tbody.innerHTML = `<tr><td colspan="4" class="bosh">Sotuv yo'q</td></tr>`;
    return;
  }

  tbody.innerHTML = sorted.map((t, i) => `
    <tr>
      <td class="kod">${i + 1}. ${t.kod || "—"}</td>
      <td>${(t.model || "") + (t.marka ? " / " + t.marka : "") || "—"}</td>
      <td class="markaz">${t.soni}</td>
      <td class="ong">${fmtSom(t.jami)}</td>
    </tr>
  `).join("");
}

// ================= OMBOR QIYMATI =================
async function omborQiymati() {
  const { data } = await sb.from("tavarlar")
    .select("soni, tan_narx, arxiv, turlar(nomi)")
    .gt("soni", 0);

  const tbody = document.getElementById("ombor-tbody");
  if (!data || !data.length) {
    tbody.innerHTML = `<tr><td colspan="3" class="bosh">Ombor bo'sh</td></tr>`;
    document.getElementById("ombor-soni").textContent = "0";
    document.getElementById("ombor-tannarx").textContent = "0";
    return;
  }

  const guruh = {};
  data.forEach(t => {
    if (t.arxiv) return;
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

  document.getElementById("ombor-soni").textContent = jamiSoni;
  document.getElementById("ombor-tannarx").textContent = fmtSom(jamiTannarx);
}

// ================= GRAFIK (7 KUN) =================
async function grafikChiz() {
  const boshi = new Date();
  boshi.setDate(boshi.getDate() - 6);
  boshi.setHours(0, 0, 0, 0);

  const { data: sotuvlar } = await sb.from("sotuvlar")
    .select("sotuv_narx, sana, tavarlar(tan_narx)")
    .gte("sana", boshi.toISOString());

  const { data: xarajatlar } = await sb.from("xarajatlar")
    .select("narx, sana")
    .gte("sana", boshi.toISOString());

  // Kunlik guruh
  const kunlar = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    d.setHours(0, 0, 0, 0);
    kunlar.push({
      sana: d,
      label: d.toLocaleDateString("uz-UZ", { day: "2-digit", month: "2-digit" }),
      foyda: 0,
    });
  }

  sotuvlar?.forEach(s => {
    const sana = new Date(s.sana);
    sana.setHours(0, 0, 0, 0);
    const idx = kunlar.findIndex(k => k.sana.getTime() === sana.getTime());
    if (idx !== -1) {
      kunlar[idx].foyda += Number(s.sotuv_narx) - Number(s.tavarlar?.tan_narx || 0);
    }
  });

  xarajatlar?.forEach(x => {
    const sana = new Date(x.sana);
    sana.setHours(0, 0, 0, 0);
    const idx = kunlar.findIndex(k => k.sana.getTime() === sana.getTime());
    if (idx !== -1) {
      kunlar[idx].foyda -= Number(x.narx);
    }
  });

  const ctx = document.getElementById("foyda-grafik").getContext("2d");
  if (grafik) grafik.destroy();

  const tema = document.documentElement.getAttribute("data-tema");
  const matnRang = tema === "tungi" ? "#e5e7eb" : "#1a2230";
  const xiraRang = tema === "tungi" ? "#6b7280" : "#9ca3af";

  grafik = new Chart(ctx, {
    type: "line",
    data: {
      labels: kunlar.map(k => k.label),
      datasets: [{
        label: "Foyda",
        data: kunlar.map(k => k.foyda),
        borderColor: "#00e5ff",
        backgroundColor: "rgba(0, 229, 255, 0.15)",
        borderWidth: 2,
        fill: true,
        tension: 0.3,
        pointBackgroundColor: "#00e5ff",
        pointBorderColor: "#0a0e14",
        pointBorderWidth: 2,
        pointRadius: 5,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
      },
      scales: {
        x: {
          ticks: { color: xiraRang },
          grid: { color: "rgba(107, 114, 128, 0.1)" },
        },
        y: {
          ticks: {
            color: xiraRang,
            callback: (v) => fmtSom(v),
          },
          grid: { color: "rgba(107, 114, 128, 0.1)" },
        },
      },
    },
  });
}

// ================= MODAL OCHISH =================
document.getElementById("tugagan-btn").addEventListener("click", async () => {
  document.getElementById("tugagan-modal").classList.remove("gizli");
  await tugaganYukla();
});

document.getElementById("sotuv-tarix-btn").addEventListener("click", () => {
  document.getElementById("sotuv-modal").classList.remove("gizli");
});

document.getElementById("arxiv-btn").addEventListener("click", async () => {
  document.getElementById("arxiv-modal").classList.remove("gizli");
  await arxivYukla();
});

// Modal yopish
document.querySelectorAll(".modal-yop").forEach(btn => {
  btn.addEventListener("click", () => {
    document.getElementById(btn.dataset.modal).classList.add("gizli");
  });
});

// ================= TUGAGAN TAVARLAR =================
async function tugaganYukla() {
  const { data } = await sb.from("tavarlar")
    .select("*, turlar(nomi)")
    .eq("soni", 0)
    .eq("arxiv", false)
    .order("kod");

  tugaganTavarlar = data || [];
  const tbody = document.getElementById("tugagan-tbody");

  if (!tugaganTavarlar.length) {
    tbody.innerHTML = `<tr><td colspan="3" class="bosh">Tugagan tavar yo'q</td></tr>`;
    return;
  }

  tbody.innerHTML = tugaganTavarlar.map(t => `
    <tr>
      <td class="kod">${t.kod}</td>
      <td>${(t.model || "") + (t.marka ? " / " + t.marka : "") || "—"}</td>
      <td class="ong">${fmtSom(t.tan_narx)}</td>
    </tr>
  `).join("");
}

// ================= ARXIVLANGAN TAVARLAR =================
async function arxivYukla() {
  const { data } = await sb.from("tavarlar")
    .select("*, turlar(nomi)")
    .eq("arxiv", true)
    .order("kod");

  arxivTavarlar = data || [];
  const tbody = document.getElementById("arxiv-tbody");

  if (!arxivTavarlar.length) {
    tbody.innerHTML = `<tr><td colspan="3" class="bosh">Arxivlangan tavar yo'q</td></tr>`;
    return;
  }

  tbody.innerHTML = arxivTavarlar.map(t => `
    <tr>
      <td class="kod">${t.kod}</td>
      <td>${(t.model || "") + (t.marka ? " / " + t.marka : "") || "—"}</td>
      <td class="ong">${fmtSom(t.tan_narx)}</td>
    </tr>
  `).join("");
}

// ================= SOTUV TARIXI =================
document.getElementById("s-bugun").addEventListener("click", () => {
  const bugun = new Date().toISOString().slice(0, 10);
  document.getElementById("s-bos").value = bugun;
  document.getElementById("s-tug").value = bugun;
  sotuvTarixYukla();
});

document.getElementById("s-hafta").addEventListener("click", () => {
  const bos = new Date();
  bos.setDate(bos.getDate() - 6);
  document.getElementById("s-bos").value = bos.toISOString().slice(0, 10);
  document.getElementById("s-tug").value = new Date().toISOString().slice(0, 10);
  sotuvTarixYukla();
});

document.getElementById("s-oy").addEventListener("click", () => {
  const bos = new Date();
  bos.setDate(bos.getDate() - 29);
  document.getElementById("s-bos").value = bos.toISOString().slice(0, 10);
  document.getElementById("s-tug").value = new Date().toISOString().slice(0, 10);
  sotuvTarixYukla();
});

document.getElementById("s-bos").addEventListener("change", sotuvTarixYukla);
document.getElementById("s-tug").addEventListener("change", sotuvTarixYukla);

async function sotuvTarixYukla() {
  const bos = document.getElementById("s-bos").value;
  const tug = document.getElementById("s-tug").value;

  if (!bos || !tug) return;

  const bosIso = new Date(bos + "T00:00:00").toISOString();
  const tugIso = new Date(tug + "T23:59:59").toISOString();

  const { data } = await sb.from("sotuvlar")
    .select("*, tavarlar(kod, model, marka), mijozlar(ismi)")
    .gte("sana", bosIso)
    .lte("sana", tugIso)
    .order("sana", { ascending: false });

  const tbody = document.getElementById("sotuv-tarix-tbody");
  if (!data || !data.length) {
    tbody.innerHTML = `<tr><td colspan="5" class="bosh">Sotuv yo'q</td></tr>`;
    return;
  }

  tbody.innerHTML = data.map(s => {
    const t = s.tavarlar || {};
    return `<tr>
      <td style="font-size:11px">${fmtSana(s.sana)}</td>
      <td class="kod">${t.kod || "—"}</td>
      <td>${(t.model || "") + (t.marka ? " / " + t.marka : "") || "—"}</td>
      <td class="ong">${fmtSom(s.sotuv_narx)}</td>
      <td style="font-size:11px">${s.tolov_turi}</td>
    </tr>`;
  }).join("");
}

// ================= EXCEL: TUGAGAN =================
document.getElementById("tugagan-excel").addEventListener("click", () => {
  if (!tugaganTavarlar.length) return toast("Tugagan tavar yo'q", "error");

  const qatorlar = tugaganTavarlar.map(t => ({
    "Kodi": t.kod,
    "Model": t.model || "",
    "Marka": t.marka || "",
    "Tan narx": Number(t.tan_narx) || 0,
  }));

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(qatorlar);
  ws["!cols"] = [{ wch: 14 }, { wch: 18 }, { wch: 12 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(wb, ws, "Tugagan");
  XLSX.writeFile(wb, `tugagan_tavarlar_${new Date().toISOString().slice(0, 10)}.xls`);
  toast("Excel yuklandi", "ok");
});

// ================= EXCEL: ARXIV =================
document.getElementById("arxiv-excel").addEventListener("click", () => {
  if (!arxivTavarlar.length) return toast("Arxivlangan tavar yo'q", "error");

  const qatorlar = arxivTavarlar.map(t => ({
    "Kodi": t.kod,
    "Model": t.model || "",
    "Marka": t.marka || "",
    "Tan narx": Number(t.tan_narx) || 0,
  }));

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(qatorlar);
  ws["!cols"] = [{ wch: 14 }, { wch: 18 }, { wch: 12 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(wb, ws, "Arxiv");
  XLSX.writeFile(wb, `arxiv_tavarlar_${new Date().toISOString().slice(0, 10)}.xls`);
  toast("Excel yuklandi", "ok");
});

// ================= EXCEL: SOTUV TARIXI =================
document.getElementById("sotuv-excel").addEventListener("click", async () => {
  const bos = document.getElementById("s-bos").value;
  const tug = document.getElementById("s-tug").value;

  if (!bos || !tug) return toast("Sana tanlang", "error");

  const bosIso = new Date(bos + "T00:00:00").toISOString();
  const tugIso = new Date(tug + "T23:59:59").toISOString();

  const { data } = await sb.from("sotuvlar")
    .select("*, tavarlar(kod, model, marka, tan_narx), mijozlar(ismi)")
    .gte("sana", bosIso)
    .lte("sana", tugIso)
    .order("sana", { ascending: false });

  if (!data || !data.length) return toast("Sotuv yo'q", "error");

  const qatorlar = data.map(s => {
    const t = s.tavarlar || {};
    return {
      "Sana": fmtSana(s.sana),
      "Kodi": t.kod || "",
      "Model": t.model || "",
      "Marka": t.marka || "",
      "Tan narx": Number(t.tan_narx) || 0,
      "Sotuv narxi": Number(s.sotuv_narx) || 0,
      "To'lov turi": s.tolov_turi,
      "Mijoz": s.mijozlar?.ismi || "",
    };
  });

  const jamiTanNarx = qatorlar.reduce((a, q) => a + q["Tan narx"], 0);
  const jamiSotuv = qatorlar.reduce((a, q) => a + q["Sotuv narxi"], 0);

  qatorlar.push({});
  qatorlar.push({
    "Sana": "JAMI",
    "Kodi": `${qatorlar.length - 1} ta`,
    "Tan narx": jamiTanNarx,
    "Sotuv narxi": jamiSotuv,
  });

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(qatorlar);
  ws["!cols"] = [
    { wch: 18 }, { wch: 14 }, { wch: 18 }, { wch: 12 },
    { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 18 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, "Sotuvlar");
  XLSX.writeFile(wb, `sotuvlar_${bos}_${tug}.xls`);
  toast("Excel yuklandi", "ok");
});

// ================= ISHGA TUSHIRISH =================
temaYangila();
yukla();
