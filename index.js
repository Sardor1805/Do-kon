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

// Pastki tablarni chizish
tablarniChiz();

// ================= YANGILASH =================
document.getElementById("yangila").addEventListener("click", yukla);

// ================= ASOSIY YUKLASH =================
async function yukla() {
  const boshi = bugunBoshi();
  const btn = document.getElementById("yangila");
  btn.style.transform = "rotate(360deg)";
  setTimeout(() => (btn.style.transform = ""), 400);

  try {
    const { data: barchaSotuvlar } = await sb.from("sotuvlar")
      .select("sotuv_narx, tolov_turi");

    const { data: barchaXizmatlar } = await sb.from("xizmatlar")
      .select("narx, tolov_turi");

    const { data: barchaXarajatlar } = await sb.from("xarajatlar")
      .select("narx, tolov_turi");

    const { data: nasiyaSotuvlar } = await sb.from("sotuvlar")
      .select("sotuv_narx").eq("tolov_turi", "nasiya");
    const { data: tolovlar } = await sb.from("tolovlar").select("summa");

    const { data: bugungiSotuvlar } = await sb.from("sotuvlar")
      .select("*, tavarlar(kod, model, marka, tan_narx), mijozlar(ismi)")
      .gte("sana", boshi);

    const { data: bugungiXizmatlar } = await sb.from("xizmatlar")
      .select("narx").gte("sana", boshi);
    const { data: bugungiXarajatlar } = await sb.from("xarajatlar")
      .select("narx").gte("sana", boshi);

    hisoblaKassa(
      barchaSotuvlar || [],
      barchaXizmatlar || [],
      barchaXarajatlar || [],
      nasiyaSotuvlar || [],
      tolovlar || []
    );

    hisoblaKunlik(
      bugungiSotuvlar || [],
      bugungiXizmatlar || [],
      bugungiXarajatlar || []
    );

    jadvalChiz(bugungiSotuvlar || []);
  } catch (e) {
    toast("Yuklashda xato: " + e.message, "error");
  }
}

// ================= KASSA HOLATI (JAMI) =================
function hisoblaKassa(sotuvlar, xizmatlar, xarajatlar, nasiyaSotuvlar, tolovlar) {
  const kassa = { naqd: 0, karta: 0, plastik: 0 };

  sotuvlar.forEach(s => {
    const sum = Number(s.sotuv_narx) || 0;
    if (s.tolov_turi === "naqd") kassa.naqd += sum;
    else if (s.tolov_turi === "karta") kassa.karta += sum;
    else if (s.tolov_turi === "plastik") kassa.plastik += sum;
  });

  xizmatlar.forEach(x => {
    const sum = Number(x.narx) || 0;
    if (x.tolov_turi === "naqd") kassa.naqd += sum;
    else if (x.tolov_turi === "karta") kassa.karta += sum;
    else if (x.tolov_turi === "plastik") kassa.plastik += sum;
  });

  xarajatlar.forEach(x => {
    const sum = Number(x.narx) || 0;
    if (x.tolov_turi === "naqd") kassa.naqd -= sum;
    else if (x.tolov_turi === "karta") kassa.karta -= sum;
    else if (x.tolov_turi === "plastik") kassa.plastik -= sum;
  });

  const jamiNasiya = nasiyaSotuvlar.reduce((a, s) => a + Number(s.sotuv_narx), 0);
  const jamiTolov  = tolovlar.reduce((a, t) => a + Number(t.summa), 0);
  const jamiQarz   = Math.max(0, jamiNasiya - jamiTolov);

  document.getElementById("kassa-naqd").textContent    = fmtSom(kassa.naqd);
  document.getElementById("kassa-karta").textContent   = fmtSom(kassa.karta);
  document.getElementById("kassa-plastik").textContent = fmtSom(kassa.plastik);
  document.getElementById("kassa-qarz").textContent    = fmtSom(jamiQarz);

  const jami = kassa.naqd + kassa.karta + kassa.plastik;
  document.getElementById("kassa-jami").textContent = fmtSom(jami);
}

// ================= KUNLIK =================
function hisoblaKunlik(sotuvlar, xizmatlar, xarajatlar) {
  const tushum = sotuvlar.reduce((a, s) => a + Number(s.sotuv_narx), 0)
               + xizmatlar.reduce((a, x) => a + Number(x.narx), 0);
  const tavarQiymati = sotuvlar.reduce(
    (a, s) => a + Number(s.tavarlar?.tan_narx || 0), 0
  );
  const chiqim = xarajatlar.reduce((a, x) => a + Number(x.narx), 0);
  const foyda = tushum - tavarQiymati - chiqim;
  const soni = sotuvlar.length;

  document.getElementById("kun-tushum").textContent = fmtSom(tushum);
  document.getElementById("kun-tavar").textContent  = fmtSom(tavarQiymati);
  document.getElementById("kun-chiqim").textContent = fmtSom(chiqim);
  document.getElementById("kun-foyda").textContent  = fmtSom(foyda);
  document.getElementById("kun-soni").textContent   = soni + " ta";
}

// ================= JADVAL =================
function jadvalChiz(sotuvlar) {
  const tbody = document.getElementById("sotilgan-tbody");
  if (!sotuvlar.length) {
    tbody.innerHTML = `<tr><td colspan="6" class="bosh">Bugun sotuv yo'q</td></tr>`;
    return;
  }
  tbody.innerHTML = sotuvlar.map(s => {
    const t = s.tavarlar || {};
    const mijoz = s.mijozlar?.ismi
      ? `<span class="mijoz-nasiya">${s.mijozlar.ismi}</span>`
      : "—";
    return `
      <tr>
        <td class="kod">${t.kod || "—"}</td>
        <td>${(t.model || "") + (t.marka ? " / " + t.marka : "") || "—"}</td>
        <td class="markaz">1</td>
        <td class="ong">${fmtSom(t.tan_narx)}</td>
        <td class="ong">${fmtSom(s.sotuv_narx)}</td>
        <td>${mijoz}</td>
      </tr>`;
  }).join("");
}

// ================= EXCEL EKSPORT =================
// ================= EXCEL EKSPORT =================
async function excelYukla(sanaBoshi, sanaTugashi, faylNomi) {
  try {
    let so_rov = sb.from("sotuvlar")
      .select("sana, tavarlar(kod, model, marka, tan_narx)")
      .order("sana", { ascending: true });

    if (sanaBoshi) so_rov = so_rov.gte("sana", sanaBoshi);
    if (sanaTugashi) so_rov = so_rov.lte("sana", sanaTugashi);

    const { data, error } = await so_rov;
    if (error) throw error;

    if (!data || !data.length) {
      toast("Bu davrda sotuv yo'q", "error");
      return;
    }

    const qatorlar = data.map(s => {
      const t = s.tavarlar || {};
      return {
        "Tavar kodi": t.kod || "",
        "Model": t.model || "",
        "Marka": t.marka || "",
        "Tan narx": Number(t.tan_narx) || 0,
        "Soni": 1,
        "Sotilgan sana": fmtSana(s.sana),
      };
    });

    // JAMI qatori (faqat tan narx bo'yicha)
    const jamiTanNarx = qatorlar.reduce((a, q) => a + q["Tan narx"], 0);
    const jamiSoni = qatorlar.length;

    qatorlar.push({});
    qatorlar.push({
      "Tavar kodi": "JAMI",
      "Soni": jamiSoni,
      "Tan narx": jamiTanNarx,
    });

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(qatorlar);

    // Ustun kengliklari (6 ta ustun)
    ws["!cols"] = [
      { wch: 14 },  // Tavar kodi
      { wch: 18 },  // Model
      { wch: 12 },  // Marka
      { wch: 12 },  // Tan narx
      { wch: 6 },   // Soni
      { wch: 18 },  // Sotilgan sana
    ];

    XLSX.utils.book_append_sheet(wb, ws, "Sotuvlar");
    XLSX.writeFile(wb, faylNomi);

    toast(`${jamiSoni} ta sotuv yuklandi`, "ok");
  } catch (e) {
    toast("Xato: " + e.message, "error");
  }
}
// Bugungi sotuvlar
document.getElementById("excel-bugun").addEventListener("click", () => {
  const boshi = bugunBoshi();
  const tugashi = new Date().toISOString();
  const sana = new Date().toISOString().slice(0, 10);
  excelYukla(boshi, tugashi, `sotuvlar_${sana}.xls`);
});

// Sana oralig'i
document.getElementById("excel-oralik").addEventListener("click", () => {
  const bos = document.getElementById("excel-bos").value;
  const tug = document.getElementById("excel-tug").value;

  if (!bos || !tug) return toast("Ikkala sanani tanlang", "error");
  if (bos > tug) return toast("Boshlanish sanasi tugashdan katta", "error");

  const bosIso = new Date(bos + "T00:00:00").toISOString();
  const tugIso = new Date(tug + "T23:59:59").toISOString();

  excelYukla(bosIso, tugIso, `sotuvlar_${bos}_${tug}.xls`);
});

// ================= ISHGA TUSHIRISH =================
temaYangila();
yukla();
setInterval(yukla, 30000);
