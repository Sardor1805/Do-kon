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
let barchaTavarlar = [];

// ================= TAVARLARNI YUKLASH (barchasi, soni 0 ham) =================
async function tavarlarniYukla() {
  const { data, error } = await sb.from("tavarlar")
    .select("*, turlar(id, nomi)")
    .order("kod");

  if (error) {
    console.error("Tavarlarni yuklashda xato:", error);
    toast("Xato: " + error.message, "error");
    return;
  }

  barchaTavarlar = data || [];
  console.log("Yuklangan tavarlar:", barchaTavarlar.length);

  turFiltrniYangila();
  markaFiltrniYangila();
  rangFiltrniYangila();
  qidir();
}

// ================= TUR FILTRI =================
function turFiltrniYangila() {
  const sel = document.getElementById("f-tur");
  const joriy = sel.value;

  const turMap = {};
  barchaTavarlar.forEach(t => {
    if (t.turlar && t.turlar.id && t.turlar.nomi) {
      turMap[t.turlar.id] = t.turlar.nomi;
    }
  });

  sel.innerHTML = `<option value="">— Barchasi —</option>` +
    Object.entries(turMap)
      .sort((a, b) => a[1].localeCompare(b[1]))
      .map(([id, nomi]) => `<option value="${id}">${nomi}</option>`)
      .join("");

  if (joriy && turMap[joriy]) sel.value = joriy;
}

// ================= MARKA FILTRI =================
function markaFiltrniYangila() {
  const turId = document.getElementById("f-tur").value;
  const sel = document.getElementById("f-marka");
  const joriy = sel.value;

  const markalar = new Set();
  barchaTavarlar.forEach(t => {
    if (turId && String(t.tur_id) !== String(turId)) return;
    if (t.marka) markalar.add(t.marka);
  });

  sel.innerHTML = `<option value="">— Barchasi —</option>` +
    [...markalar].sort().map(m => `<option value="${m}">${m}</option>`).join("");

  if (joriy && [...markalar].includes(joriy)) sel.value = joriy;
  else sel.value = "";
}

// ================= RANG FILTRI =================
function rangFiltrniYangila() {
  const turId = document.getElementById("f-tur").value;
  const marka = document.getElementById("f-marka").value;
  const sel = document.getElementById("f-rang");
  const joriy = sel.value;

  const ranglar = new Set();
  barchaTavarlar.forEach(t => {
    if (turId && String(t.tur_id) !== String(turId)) return;
    if (marka && t.marka !== marka) return;
    if (t.rang) ranglar.add(t.rang);
  });

  sel.innerHTML = `<option value="">— Barchasi —</option>` +
    [...ranglar].sort().map(r => `<option value="${r}">${r}</option>`).join("");

  if (joriy && [...ranglar].includes(joriy)) sel.value = joriy;
  else sel.value = "";
}

// ================= ASOSIY QIDIRUV =================
function qidir() {
  const turId = document.getElementById("f-tur").value;
  const marka = document.getElementById("f-marka").value;
  const rang = document.getElementById("f-rang").value;
  const holati = document.getElementById("f-holati").value;
  const matn = document.getElementById("q-input").value;

  // Barcha tavarlar (soni 0 bo'lsa ham)
  let natija = [...barchaTavarlar];

  // Filtrlar
  if (turId) natija = natija.filter(t => String(t.tur_id) === String(turId));
  if (marka) natija = natija.filter(t => t.marka === marka);
  if (rang) natija = natija.filter(t => t.rang === rang);
  if (holati) {
    if (holati === "yangi") {
      natija = natija.filter(t => !t.holati || t.holati === "yangi");
    } else {
      natija = natija.filter(t => t.holati === holati);
    }
  }

  // Matn bo'yicha ketma-ket toraytirish
  if (matn.trim()) {
    const sozlar = matn.toLowerCase().trim().split(/\s+/).filter(Boolean);
    for (const soz of sozlar) {
      natija = natija.filter(t => {
        const m = [t.kod, t.model, t.marka, t.turlar?.nomi]
          .filter(Boolean).join(" ").toLowerCase();
        return m.includes(soz);
      });
    }
  }

  // Natija sarlavhasi
  const sarlavha = document.getElementById("natija-sarlavha");
  const soni = natija.length;
  const jamiTavar = natija.reduce((a, t) => a + Number(t.soni || 0), 0);

  if (matn.trim() || turId || marka || rang || holati) {
    sarlavha.classList.remove("gizli");
    document.getElementById("natija-soni").textContent = `${soni} ta natija`;
    document.getElementById("natija-jami").textContent = `— jami ${jamiTavar} ta tavar`;
  } else {
    sarlavha.classList.add("gizli");
  }

  // Jadval
  const tbody = document.getElementById("natija-tbody");
  if (!soni) {
    tbody.innerHTML = `<tr><td colspan="8" class="bosh">Natija topilmadi</td></tr>`;
    return;
  }

  tbody.innerHTML = natija.map(t => {
    const holatiMatn = !t.holati || t.holati === "yangi" ? "Yangi" : "Ishlatilgan";
    const holatiClass = !t.holati || t.holati === "yangi" ? "holati-yangi" : "holati-ishlatilgan";
    const arxivClass = t.arxiv ? "arxivlangan" : "";
    const arxivBelgi = t.arxiv ? `<span class="arxiv-belgi">Arxiv</span>` : "";

    return `<tr class="${arxivClass}">
      <td class="kod">${t.kod} ${arxivBelgi}</td>
      <td class="model-nom">${t.model || "—"}</td>
      <td>${t.marka || "—"}</td>
      <td class="rang-nom">${t.rang || "—"}</td>
      <td class="${holatiClass}">${holatiMatn}</td>
      <td class="markaz">${t.soni}</td>
      <td class="ong">${fmtSom(t.tan_narx)}</td>
      <td class="markaz">
        ${t.arxiv
          ? `<button class="arxiv-btn qaytar" data-id="${t.id}" title="Arxivdan qaytarish">↩️</button>`
          : `<button class="arxiv-btn" data-id="${t.id}" title="Arxivlash">📦</button>`}
      </td>
    </tr>`;
  }).join("");

  // Arxivlash tugmalari
  tbody.querySelectorAll(".arxiv-btn").forEach(btn => {
    btn.addEventListener("click", () => arxivla(btn.dataset.id, btn.classList.contains("qaytar")));
  });
}

// ================= ARXIVLASH =================
async function arxivla(id, qaytar) {
  const yangiHolat = !qaytar;
  const matn = qaytar ? "Arxivdan qaytarilsinmi?" : "Bu tavar arxivlansinmi?";
  if (!confirm(matn)) return;

  const { error } = await sb.from("tavarlar")
    .update({ arxiv: yangiHolat })
    .eq("id", id);

  if (error) return toast("Xato: " + error.message, "error");

  toast(qaytar ? "Arxivdan qaytarildi" : "Arxivlandi", "ok");

  // Mahalliy massivni yangilash
  const t = barchaTavarlar.find(x => String(x.id) === String(id));
  if (t) t.arxiv = yangiHolat;

  qidir();
}

// ================= HODISALAR =================
document.getElementById("f-tur").addEventListener("change", () => {
  markaFiltrniYangila();
  rangFiltrniYangila();
  qidir();
});

document.getElementById("f-marka").addEventListener("change", () => {
  rangFiltrniYangila();
  qidir();
});

document.getElementById("f-rang").addEventListener("change", qidir);
document.getElementById("f-holati").addEventListener("change", qidir);

let qTimer = null;
document.getElementById("q-input").addEventListener("input", () => {
  clearTimeout(qTimer);
  qTimer = setTimeout(qidir, 200);
});

document.getElementById("q-tozalash").addEventListener("click", () => {
  document.getElementById("q-input").value = "";
  document.getElementById("f-tur").value = "";
  document.getElementById("f-marka").value = "";
  document.getElementById("f-rang").value = "";
  document.getElementById("f-holati").value = "";
  markaFiltrniYangila();
  rangFiltrniYangila();
  qidir();
});

// ================= ISHGA TUSHIRISH =================
temaYangila();
tavarlarniYukla();
