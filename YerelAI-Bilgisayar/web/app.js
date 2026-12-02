// Yerel Asistan - ortak arayüz (bilgisayar ve telefon sürümleri aynı dosyayı kullanır).
// Arka uç (backend) nesnesi sürüme göre değişir:
//   listModels()                       -> { models: [{id, label}], default }
//   load(modelId, onProgress)          -> modeli hazırlar (telefonda indirir/yükler)
//   chat({model, mode, messages, signal}) -> async generator; metin parçaları üretir,
//                                         bitince { stats } nesnesi döndürür.

const MODLAR = [
  { id: "genel", ad: "Genel sohbet" },
  { id: "ders", ad: "Ders çalışma" },
  { id: "ceviri", ad: "Çeviri" },
  { id: "yazi", ad: "Yazı düzeltme" },
];

const ONERILER = {
  genel: ["Bana günlük plan yapmamda yardım et", "Yapay zeka nedir, kısaca anlat"],
  ders: ["Fotosentezi basitçe anlat", "Pisagor teoremini örnekle açıkla"],
  ceviri: ["Bugün hava çok güzel", "How are you doing today?"],
  yazi: ["yarın okula gelmiyecem çünki hastayım"],
};

const KAYIT = "yerel-asistan-v1";

function guvenliOku() {
  try { return JSON.parse(localStorage.getItem(KAYIT)) || {}; } catch { return {}; }
}
function guvenliYaz(veri) {
  try { localStorage.setItem(KAYIT, JSON.stringify(veri)); } catch { /* özel mod vb. */ }
}

function kacis(s) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Basit ve güvenli markdown: kod blokları, satır içi kod, kalın, italik, paragraf.
function markdown(metin) {
  metin = metin.replace(/<think>[\s\S]*?(<\/think>|$)/g, "").trim();
  const parcalar = metin.split(/```/);
  return parcalar.map((p, i) => {
    if (i % 2 === 1) {
      const kod = p.replace(/^[\w+-]*\n/, "");
      return `<pre><code>${kacis(kod)}</code></pre>`;
    }
    return kacis(p)
      .replace(/`([^`\n]+)`/g, "<code>$1</code>")
      .replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>")
      .replace(/(^|[\s(])\*([^*\n]+)\*/g, "$1<em>$2</em>")
      .split(/\n{2,}/)
      .filter((s) => s.trim())
      .map((s) => `<p>${s.replace(/\n/g, "<br>")}</p>`)
      .join("");
  }).join("");
}

export function baslat(backend) {
  const $ = (id) => document.getElementById(id);
  const sohbetEl = $("sohbet"), girdi = $("girdi"), gonder = $("gonder");
  const modelSec = $("model"), modSec = $("mod"), durum = $("durum");
  const ilerleme = $("ilerleme"), cubuk = ilerleme.firstElementChild;

  const kayit = guvenliOku();
  let mesajlar = Array.isArray(kayit.mesajlar) ? kayit.mesajlar : [];
  let mod = kayit.mod || "genel";
  let model = kayit.model || null;
  let hazir = false, calisiyor = false, iptal = null;

  const kaydet = () => guvenliYaz({ mesajlar, mod, model });

  function durumYaz(metin, hata = false) {
    durum.textContent = metin;
    durum.classList.toggle("hata", hata);
  }

  function ilerlemeYaz(oran) {
    ilerleme.style.display = oran == null ? "none" : "block";
    cubuk.style.width = `${Math.round((oran || 0) * 100)}%`;
  }

  for (const m of MODLAR) modSec.add(new Option(m.ad, m.id));
  modSec.value = mod;

  function karsilamaCiz() {
    const kutu = document.createElement("div");
    kutu.className = "karsilama";
    kutu.innerHTML = `<h2>Merhaba!</h2><p>${kacis(backend.aciklama)}</p>`;
    const oneriler = document.createElement("div");
    oneriler.className = "oneriler";
    for (const o of ONERILER[mod] || []) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = o;
      b.onclick = () => { girdi.value = o; gonderIslem(); };
      oneriler.append(b);
    }
    kutu.append(oneriler);
    sohbetEl.append(kutu);
  }

  function mesajCiz(m) {
    const el = document.createElement("div");
    el.className = `mesaj ${m.role}`;
    if (m.role === "user") el.textContent = m.content;
    else el.innerHTML = markdown(m.content) + (m.bilgi ? `<div class="bilgi">${kacis(m.bilgi)}</div>` : "");
    sohbetEl.append(el);
    return el;
  }

  function hepsiniCiz() {
    sohbetEl.innerHTML = "";
    if (!mesajlar.length) karsilamaCiz();
    mesajlar.forEach(mesajCiz);
    asagiKaydir();
  }

  function asagiKaydir() {
    const main = sohbetEl.parentElement;
    main.scrollTop = main.scrollHeight;
  }

  function dugmeGuncelle() {
    gonder.textContent = calisiyor ? "Durdur" : "Gönder";
    gonder.classList.toggle("durdur", calisiyor);
    gonder.disabled = !calisiyor && !hazir;
    modelSec.disabled = calisiyor;
  }

  async function modelYukle(id) {
    hazir = false;
    dugmeGuncelle();
    try {
      await backend.load(id, (oran, metin) => { ilerlemeYaz(oran); durumYaz(metin); });
      model = id;
      kaydet();
      hazir = true;
      ilerlemeYaz(null);
      durumYaz(backend.hazirMetni(id));
    } catch (e) {
      ilerlemeYaz(null);
      durumYaz(e.message || String(e), true);
    }
    dugmeGuncelle();
  }

  async function gonderIslem() {
    if (calisiyor) { iptal?.abort(); return; }
    const metin = girdi.value.trim();
    if (!metin || !hazir) return;
    girdi.value = "";
    girdi.style.height = "";
    if (!mesajlar.length) sohbetEl.innerHTML = "";

    const kullanici = { role: "user", content: metin };
    mesajlar.push(kullanici);
    mesajCiz(kullanici);
    const cevap = { role: "assistant", content: "" };
    const el = mesajCiz(cevap);
    el.classList.add("imlec");
    asagiKaydir();

    calisiyor = true;
    iptal = new AbortController();
    dugmeGuncelle();
    const baslangic = performance.now();
    try {
      const gecmis = mesajlar.slice(0, -1).slice(-20).concat(kullanici)
        .map(({ role, content }) => ({ role, content }));
      const akis = backend.chat({ model, mode: mod, messages: gecmis, signal: iptal.signal });
      let sonuc;
      while (!(sonuc = await akis.next()).done) {
        cevap.content += sonuc.value;
        el.innerHTML = markdown(cevap.content);
        asagiKaydir();
      }
      const sure = ((performance.now() - baslangic) / 1000).toFixed(1);
      const tps = sonuc.value?.tps;
      cevap.bilgi = iptal.signal.aborted ? "Durduruldu" : `${sure} sn${tps ? ` · ${tps} token/sn` : ""}`;
    } catch (e) {
      if (e.name === "AbortError" || iptal.signal.aborted) {
        cevap.bilgi = "Durduruldu";
      } else {
        cevap.content += (cevap.content ? "\n\n" : "") + "⚠️ " + (e.message || e);
        durumYaz(e.message || String(e), true);
      }
    }
    if (!cevap.content.trim()) cevap.content = "_(boş cevap)_";
    el.classList.remove("imlec");
    el.innerHTML = markdown(cevap.content) + (cevap.bilgi ? `<div class="bilgi">${kacis(cevap.bilgi)}</div>` : "");
    mesajlar.push(cevap);
    kaydet();
    calisiyor = false;
    dugmeGuncelle();
    girdi.focus();
  }

  $("form").addEventListener("submit", (e) => { e.preventDefault(); gonderIslem(); });
  girdi.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing && !matchMedia("(pointer: coarse)").matches) {
      e.preventDefault();
      gonderIslem();
    }
  });
  girdi.addEventListener("input", () => {
    girdi.style.height = "";
    girdi.style.height = Math.min(girdi.scrollHeight, 160) + "px";
  });
  $("yeni").addEventListener("click", () => {
    if (calisiyor) iptal?.abort();
    mesajlar = [];
    kaydet();
    hepsiniCiz();
    girdi.focus();
  });
  modSec.addEventListener("change", () => {
    mod = modSec.value;
    kaydet();
    if (!mesajlar.length) hepsiniCiz();
  });
  modelSec.addEventListener("change", () => modelYukle(modelSec.value));

  hepsiniCiz();
  dugmeGuncelle();

  (async () => {
    durumYaz("Modeller aranıyor...");
    try {
      const { models, default: varsayilan } = await backend.listModels();
      modelSec.innerHTML = "";
      for (const m of models) modelSec.add(new Option(m.label, m.id));
      const secim = models.some((m) => m.id === model) ? model
        : models.some((m) => m.id === varsayilan) ? varsayilan : models[0]?.id;
      if (!secim) throw new Error(backend.modelYokMetni);
      modelSec.value = secim;
      await modelYukle(secim);
    } catch (e) {
      durumYaz(e.message || String(e), true);
    }
  })();
}
