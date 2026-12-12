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
    // Barcha sotuvlar (kassa holati)
    const { data: barchaSotuvlar } = await sb.from("sotuvlar")
      .select("sotuv_narx, tolov_turi");

    // Barcha xizmatlar
    const { data: barchaXizmatlar } = await sb.from("xizmatlar")
      .select("narx, tolov_turi");

    // Barcha xarajatlar
    const { data: barchaXarajatlar } = await sb.from("xarajatlar")
      .select("narx, tolov_turi");

    // Nasiya sotuvlar va to'lovlar (qarz uchun)
    const { data: nasiyaSotuvlar } = await sb.from("sotuvlar")
      .select("sotuv_narx").eq("tolov_turi", "nasiya");
    const { data: tolovlar } = await sb.from("tolovlar").select("summa");

    // Bugungi sotuvlar (kunlik + jadval)
    const { data: bugungiSotuvlar } = await sb.from("sotuvlar")
      .select("*, tavarlar(kod, model, marka, tan_narx), mijozlar(ismi)")
      .gte("sana", boshi);

    // Bugungi xizmatlar va xarajatlar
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

  document.getElementById("kun-tushum").textContent = fmtSom(tushum);
  document.getElementById("kun-chiqim").textContent = fmtSom(chiqim);
  document.getElementById("kun-foyda").textContent  = fmtSom(foyda);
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

// ================= ISHGA TUSHIRISH =================
temaYangila();
yukla();
setInterval(yukla, 30000);
