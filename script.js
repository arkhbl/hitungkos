"use strict";

/* =====================================================
   HitungKos — perencana biaya hidup anak kos untuk mahasiswa baru
   (umum, berlaku di kota/kampus mana pun, bermotor maupun tidak)
   Biaya hidup per bulan = sewa + utilitas + transport + makan + lain-lain
   Konsep dominan : FUNGSI KOMPARASI + PERCABANGAN REKOMENDASI + INPUT
   Elemen logika  : [ARRAY/OBJEK] [INPUT & VALIDASI] [FUNGSI MODULAR]
                    [PERCABANGAN if/switch] [PERULANGAN loop]
   ===================================================== */

/* ---------- [ARRAY / OBJEK] Data ---------- */
// Array objek moda. Angka adalah estimasi, sesuaikan dengan kondisi di lapangan.
const MODA = [
  { id: "motor",  nama: "Motor pribadi", kecepatan: 30, tunggu: 0 },
  { id: "angkot", nama: "Angkot",        kecepatan: 18, tunggu: 10 },
  { id: "ojol",   nama: "Ojol",          kecepatan: 28, tunggu: 5 }, // tarif ojol dan angkot diisi di form
  { id: "jalan",  nama: "Jalan kaki",    kecepatan: 4.5, tunggu: 0 }  // hanya untuk jarak dekat, tanpa biaya
];
const FAKTOR_LALIN = { lancar: 1, ramai: 1.25, macet: 1.6 };

// Array objek pengeluaran lain (nilai awal bisa diubah di form)
const LAIN = [
  { id: "pulsa",     label: "Pulsa dan paket data",   nilai: 80000 },
  { id: "laundry",   label: "Laundry",                nilai: 60000 },
  { id: "nongkrong", label: "Nongkrong dan hiburan",  nilai: 150000 },
  { id: "pribadi",   label: "Kebutuhan pribadi",      nilai: 100000 }
];

// Objek label untuk rincian biaya
const LABEL_RINCIAN = {
  sewa: "Sewa kos", utilitas: "Listrik, air, wifi", transport: "Transport",
  makan: "Makan", lain: "Pengeluaran lain"
};

// Data awal contoh kos
// utilitas: biaya listrik/air/wifi per bulan di kos tsb (Rp). Isi 0 jika sudah termasuk sewa.
// Harga makan TIDAK lagi per kos: itu kebiasaan pribadi pengguna (lihat input makanHarga di bagian 2).
const CONTOH = [
  { nama: "Kos A (dekat kampus)", sewa: 900000, jarak: 1,  utilitas: 0,      ojol: 10000, angkot: 4000 },
  { nama: "Kos B (agak jauh)",    sewa: 650000, jarak: 6,  utilitas: 100000, ojol: 22000, angkot: 6000 },
  { nama: "Kos C (murah, jauh)",  sewa: 450000, jarak: 12, utilitas: 120000, ojol: 37000, angkot: 0 }
];

const PERAWATAN_PER_KM = 300;   // oli, ban, servis (Rp per km)
const MINGGU_PER_BULAN = 4;
const HARI_PER_BULAN = 30;
const MIN_KOS = 2;               // jumlah kos paling sedikit yang dibandingkan
const BATAS_SELISIH = 100000;   // jika hemat kurang dari ini, kos dekat lebih masuk akal
const BATAS_DOMINAN = 45;       // persen dari total untuk peringatan
const BATAS_JALAN_KAKI = 2;     // km, jarak maksimal yang masih wajar ditempuh jalan kaki

const $ = id => document.getElementById(id);
const rupiah = n => "Rp" + Math.round(n).toLocaleString("id-ID");
const bulatkan = n => Math.round(n / 1000) * 1000;
const jamTeks = jam => jam.toFixed(1).replace(".", ",") + " jam";

/* ---------- [PERULANGAN] Membuat kolom input ---------- */
function buatFormLain() {
  let html = "";
  for (const item of LAIN) {
    html += `<label>${item.label} (Rp) <input id="lain-${item.id}" type="number" inputmode="numeric" value="${item.nilai}"></label>`;
  }
  $("lainList").innerHTML = html;
}

// [PERCABANGAN] if: tampilkan/sembunyikan field motor sesuai pilihan kepemilikan motor
function perbaruiTampilanMotor() {
  const punya = $("punyaMotor").value === "ya";
  $("motorFields").hidden = !punya;
  $("hintTanpaMotor").hidden = punya;
}


// [ARRAY] Nama kolom tiap kos, dipakai untuk membuat id dan membaca isian
let nomorKos = 0; // penghitung agar id tiap blok kos selalu unik

// [FUNGSI MODULAR] Menambah satu blok kos. Isian kos lain tidak ikut terhapus.
function tambahKos(c = {}) {
  const i = nomorKos++;
  const isi = v => v === undefined ? "" : v;
  $("kosList").insertAdjacentHTML("beforeend", `<div class="kos" data-i="${i}">
      <label>Nama kos <input id="nama${i}" type="text" maxlength="30" value="${isi(c.nama)}"></label>
      <label>Sewa per bulan (Rp) <input id="sewa${i}" type="number" inputmode="numeric" value="${isi(c.sewa)}"></label>
      <label>Jarak ke kampus (km) <input id="jarak${i}" type="number" step="0.1" inputmode="decimal" value="${isi(c.jarak)}"></label>
      <label>Tarif ojol sekali jalan (Rp) <input id="ojol${i}" type="number" inputmode="numeric" value="${isi(c.ojol)}"></label>
      <label>Tarif angkot sekali jalan (Rp, kosong/0 = tidak ada) <input id="angkot${i}" type="number" inputmode="numeric" value="${isi(c.angkot)}"></label>
      <label>Listrik, air, wifi per bulan (Rp, kosong/0 = termasuk sewa) <input id="util${i}" type="number" inputmode="numeric" value="${isi(c.utilitas)}"></label>
      <button type="button" class="sekunder hapus">Hapus kos ini</button>
    </div>`);
  perbaruiTombolHapus();
}

// [PERULANGAN] Tombol hapus hanya muncul jika kos lebih dari batas minimal
function perbaruiTombolHapus() {
  const tombol = document.querySelectorAll(".hapus");
  for (const t of tombol) t.hidden = tombol.length <= MIN_KOS;
}

function buatFormKos() {
  for (let i = 0; i < MIN_KOS; i++) tambahKos(CONTOH[i]);
}

/* ---------- [INPUT & VALIDASI] ---------- */
function ambilInput() {
  const kos = [];
  // [PERULANGAN] baca semua blok kos yang ada di halaman, berapa pun jumlahnya
  for (const blok of document.querySelectorAll(".kos")) {
    const i = blok.dataset.i;
    kos.push({
      nama: $("nama" + i).value.trim(),
      sewa: parseInt($("sewa" + i).value, 10),
      jarak: parseFloat($("jarak" + i).value),
      ojol: parseInt($("ojol" + i).value, 10),
      angkot: parseInt($("angkot" + i).value || "0", 10),   // kosong dianggap 0
      utilitas: parseInt($("util" + i).value || "0", 10)    // kosong dianggap 0
    });
  }
  const lain = [];
  for (const item of LAIN) lain.push({ label: item.label, nilai: parseInt($("lain-" + item.id).value, 10) });

  const punyaMotor = $("punyaMotor").value;
  return {
    hari: parseInt($("hari").value, 10),
    lalin: $("lalin").value,
    punyaMotor,
    // Jika tidak punya motor, bensin/konsumsi tidak dipakai sehingga tidak perlu divalidasi.
    bensin: punyaMotor === "ya" ? parseInt($("bensin").value, 10) : 0,
    konsumsi: punyaMotor === "ya" ? parseFloat($("konsumsi").value) : 0,
    budget: parseInt($("budget").value, 10),
    prioritas: $("prioritas").value,
    makanHarga: parseInt($("makanHarga").value, 10),
    makanHari: parseInt($("makanHari").value, 10),
    lain, kos
  };
}

// Mengembalikan array pesan error. Kosong berarti input valid.
function validasiInput(d) {
  const error = [];
  if (!Number.isInteger(d.hari) || d.hari < 1 || d.hari > 7) error.push("Hari ke kampus harus 1 sampai 7.");
  // [PERCABANGAN] if: validasi bensin & konsumsi hanya relevan jika mahasiswa punya motor pribadi
  if (d.punyaMotor === "ya") {
    if (!Number.isInteger(d.bensin) || d.bensin <= 0) error.push("Harga bensin harus lebih dari 0.");
    if (!(d.konsumsi >= 10 && d.konsumsi <= 80)) error.push("Konsumsi motor wajarnya 10 sampai 80 km per liter.");
  }
  if (!Number.isInteger(d.budget) || d.budget <= 0) error.push("Budget bulanan harus lebih dari 0.");
  if (!Number.isInteger(d.makanHari) || d.makanHari < 1 || d.makanHari > 4) error.push("Makan per hari harus 1 sampai 4 kali.");
  if (!Number.isInteger(d.makanHarga) || d.makanHarga <= 0) error.push("Harga sekali makan harus lebih dari 0.");

  for (const item of d.lain) {
    if (!Number.isInteger(item.nilai) || item.nilai < 0) error.push(item.label + " harus angka 0 atau lebih.");
  }

  const dipakai = [];
  d.kos.forEach((k, i) => {
    const no = "Kos " + (i + 1) + ": ";
    if (k.nama.length < 3) error.push(no + "nama minimal 3 huruf.");
    if (!Number.isInteger(k.sewa) || k.sewa <= 0) error.push(no + "sewa harus lebih dari 0.");
    if (!(k.jarak > 0 && k.jarak <= 40)) error.push(no + "jarak harus lebih dari 0 dan maksimal 40 km.");
    if (!Number.isInteger(k.ojol) || k.ojol <= 0) error.push(no + "tarif ojol harus lebih dari 0.");
    if (!Number.isInteger(k.angkot) || k.angkot < 0) error.push(no + "tarif angkot harus 0 atau lebih (0 jika tidak ada angkot).");
    if (!Number.isInteger(k.utilitas) || k.utilitas < 0) error.push(no + "biaya listrik, air, wifi harus 0 atau lebih (0 jika sudah termasuk sewa).");
    if (dipakai.includes(k.nama.toLowerCase())) error.push(no + "nama kos tidak boleh sama.");
    dipakai.push(k.nama.toLowerCase());
  });
  return error;
}

/* ---------- [FUNGSI MODULAR] Perhitungan ---------- */
// [PERCABANGAN] if: apakah moda tersedia untuk kombinasi kos & kondisi mahasiswa ini?
function modaTersedia(kos, moda, d) {
  if (moda.id === "angkot" && kos.angkot === 0) return false;          // tidak ada jalur angkot
  if (moda.id === "motor" && d.punyaMotor === "tidak") return false;   // tidak punya motor pribadi
  if (moda.id === "jalan" && kos.jarak > BATAS_JALAN_KAKI) return false; // terlalu jauh untuk jalan kaki
  return true;
}

// [PERCABANGAN] switch: biaya sekali jalan menurut moda
function biayaSekaliJalan(moda, kos, d) {
  switch (moda.id) {
    case "motor":  return kos.jarak * (d.bensin / d.konsumsi + PERAWATAN_PER_KM);
    case "angkot": return kos.angkot;   // tarif angkot dari input kos
    case "ojol":   return kos.ojol;     // tarif ojol dari input kos
    case "jalan":  return 0;            // jalan kaki tidak mengeluarkan biaya
    default:       return 0;
  }
}

// [PERCABANGAN] if: faktor kemacetan lalu lintas hanya berlaku untuk kendaraan (motor/angkot/ojol).
// Jalan kaki tidak terjebak macet kendaraan, jadi faktornya selalu 1 (tidak dikalikan).
function waktuSekaliJalan(moda, jarak, d) {
  const faktor = moda.id === "jalan" ? 1 : FAKTOR_LALIN[d.lalin];
  return (jarak / moda.kecepatan) * 60 * faktor + moda.tunggu;
}

// [PERULANGAN] for...of: jumlah semua pengeluaran lain
function hitungTotalLain(daftar) {
  let total = 0;
  for (const item of daftar) total += item.nilai;
  return total;
}

// [PERULANGAN] for...in: jumlah semua nilai dalam objek rincian
function hitungTotalObjek(obj) {
  let total = 0;
  for (const k in obj) total += obj[k];
  return total;
}

// Satu kombinasi kos + moda menjadi satu objek lengkap
function hitungKombinasi(kos, moda, d) {
  const perjalanan = d.hari * MINGGU_PER_BULAN * 2; // pergi dan pulang
  const rincian = {
    sewa: kos.sewa,
    // Biaya listrik/air/wifi memang berbeda tiap kos, jadi langsung dipakai nilai per kos (0 jika sudah termasuk sewa)
    utilitas: kos.utilitas,
    transport: bulatkan(biayaSekaliJalan(moda, kos, d) * perjalanan),
    // Harga makan sama untuk semua kos karena ini kebiasaan pribadi pengguna, bukan ciri kosnya
    makan: d.makanHarga * d.makanHari * HARI_PER_BULAN,
    lain: hitungTotalLain(d.lain)
  };
  const jam = (waktuSekaliJalan(moda, kos.jarak, d) * perjalanan) / 60;
  return { kos, moda, rincian, transport: rincian.transport, total: hitungTotalObjek(rincian), jam };
}

/* ---------- [FUNGSI KOMPARASI] Bandingkan semua kos x moda ---------- */
// [PERULANGAN] nested loop: setiap kos dikombinasikan dengan setiap moda
function bandingkanSemua(d) {
  const hasil = [];
  for (const kos of d.kos) {
    for (const moda of MODA) {
      if (!modaTersedia(kos, moda, d)) continue;   // lewati moda yang tidak tersedia
      hasil.push(hitungKombinasi(kos, moda, d));
    }
  }
  let maxTotal = 0, maxJam = 0;
  for (const h of hasil) {
    if (h.total > maxTotal) maxTotal = h.total;
    if (h.jam > maxJam) maxJam = h.jam;
  }
  for (const h of hasil) h.skor = 0.5 * (h.total / maxTotal) + 0.5 * (h.jam / maxJam);
  return hasil;
}

// Cari elemen terkecil berdasarkan kunci (komparasi generik)
function cariTerbaik(daftar, kunci) {
  let terbaik = null;
  for (const h of daftar) {
    if (terbaik === null || h[kunci] < terbaik[kunci]) terbaik = h;
  }
  return terbaik;
}

// [PERULANGAN] for...in: cari kategori biaya terbesar
// Kategori "makan" sengaja dilewati: besarnya sudah ditentukan sendiri oleh pengguna
// (pilihan makan di luar/masak sendiri), bukan sesuatu yang perlu diperingatkan sebagai pemborosan kos.
function cariDominan(rincian, total) {
  let kunci = null, nilai = 0;
  for (const k in rincian) {
    if (k === "makan") continue;
    if (rincian[k] > nilai) { kunci = k; nilai = rincian[k]; }
  }
  return { kunci, persen: total > 0 ? Math.round((nilai / total) * 100) : 0 };
}

/* ---------- [PERCABANGAN REKOMENDASI] ---------- */
function kunciPrioritas(prioritas) {
  switch (prioritas) {
    case "hemat": return "total";
    case "cepat": return "jam";
    default:      return "skor";
  }
}

function pilihRekomendasi(hasil, d) {
  const kunci = kunciPrioritas(d.prioritas);
  const dalamBudget = hasil.filter(h => h.total <= d.budget);

  // Cabang 1: semua kombinasi melebihi budget
  if (dalamBudget.length === 0) {
    return { tipe: "lewat", pilihan: cariTerbaik(hasil, "total") };
  }
  const pilihan = cariTerbaik(dalamBudget, kunci);

  // Cabang 2: kos yang lebih jauh hanya menghemat sedikit dibanding kos terdekat
  let terdekat = d.kos[0];
  for (const k of d.kos) if (k.jarak < terdekat.jarak) terdekat = k;
  if (pilihan.kos !== terdekat) {
    const kandidatDekat = dalamBudget.filter(h => h.kos === terdekat);
    if (kandidatDekat.length > 0) {
      const alternatif = cariTerbaik(kandidatDekat, kunci);
      const selisih = alternatif.total - pilihan.total;
      if (selisih >= 0 && selisih < BATAS_SELISIH && d.prioritas !== "hemat") {
        return { tipe: "dekat", pilihan: alternatif, banding: pilihan };
      }
    }
  }
  // Cabang 3: pilihan terbaik sesuai prioritas
  return { tipe: "ok", pilihan };
}

// [PERCABANGAN] switch: saran untuk kategori biaya dominan
function saranDominan(kunci) {
  switch (kunci) {
    case "sewa":      return "Sewa mendominasi. Cari kos patungan atau yang sedikit lebih jauh bila waktunya masih masuk akal.";
    case "utilitas":  return "Cek kos yang listrik, air, dan wifinya sudah termasuk sewa.";
    case "transport": return "Ongkos jalan besar. Pertimbangkan kos yang lebih dekat atau kurangi hari ke kampus.";
    case "lain":      return "Pengeluaran lain membesar. Cek nongkrong dan langganan yang jarang terpakai.";
    default:          return "";
  }
}

/* ---------- Tampilan ---------- */
function teksRekomendasi(rek, d) {
  const p = rek.pilihan;
  const nama = p.kos.nama + " + " + p.moda.nama;
  switch (rek.tipe) {
    case "lewat":
      return { kelas: "lewat", judul: "Semua pilihan melebihi budget",
        catatan: ["Yang paling murah: " + nama + " (" + rupiah(p.total) + " per bulan), lebih " + rupiah(p.total - d.budget) + " dari budget.",
                  "Kurangi pengeluaran lain, kurangi hari ke kampus, atau naikkan budget."] };
    case "dekat":
      return { kelas: "dekat", judul: "Pilih " + nama,
        catatan: ["Total " + rupiah(p.total) + " per bulan, di jalan " + jamTeks(p.jam) + ".",
                  "Kos yang lebih jauh (" + rek.banding.kos.nama + ") hanya lebih hemat " + rupiah(p.total - rek.banding.total) + ", tidak sebanding dengan waktunya."] };
    default:
      return { kelas: "", judul: "Pilih " + nama,
        catatan: ["Total biaya hidup " + rupiah(p.total) + " per bulan.",
                  "Waktu di jalan sekitar " + jamTeks(p.jam) + " per bulan.",
                  "Sisa dari budget: " + rupiah(d.budget - p.total) + "."] };
  }
}

function renderRincian(p) {
  const dom = cariDominan(p.rincian, p.total);
  let html = `<div class="rincian"><h3>Rincian biaya: ${p.kos.nama} + ${p.moda.nama}</h3>`;
  // [PERULANGAN] for...in: baris dan bar untuk tiap kategori
  for (const k in p.rincian) {
    const persen = Math.round((p.rincian[k] / p.total) * 100);
    const dominan = k === dom.kunci && dom.persen >= BATAS_DOMINAN;
    html += `<div class="row"><span class="lbl k-${k}">${LABEL_RINCIAN[k]}</span><span>${rupiah(p.rincian[k])} (${persen}%)</span></div>
             <div class="bar"><i class="k-${k} ${dominan ? "dom" : ""}" style="width:${persen}%"></i></div>`;
  }
  if (dom.persen >= BATAS_DOMINAN) {
    html += `<div class="alert"><b>Kategori dominan: ${LABEL_RINCIAN[dom.kunci]} (${dom.persen}%)</b><br>${saranDominan(dom.kunci)}</div>`;
  }
  return html + "</div>";
}

function render(hasil, rek, d) {
  const teks = teksRekomendasi(rek, d);
  const termurah = cariTerbaik(hasil, "total");
  const tercepat = cariTerbaik(hasil, "jam");

  let html = `<div class="rek ${teks.kelas}"><h2>${teks.judul}</h2><ul>`;
  for (const c of teks.catatan) html += `<li>${c}</li>`;
  html += "</ul></div>" + renderRincian(rek.pilihan);

  // [PERULANGAN] satu kartu untuk setiap kos, tabel berisi setiap moda
  for (const kos of d.kos) {
    const adaPilihan = rek.pilihan.kos === kos;
    html += `<div class="kartu ${adaPilihan ? "pilih" : ""}">
      <div class="top"><b>${kos.nama}</b><span>Sewa ${rupiah(kos.sewa)} | ${kos.jarak} km</span></div>
      <div class="sub">Listrik, air, wifi ${kos.utilitas === 0 ? "termasuk sewa" : rupiah(kos.utilitas) + "/bulan"}${kos.angkot === 0 ? " | Angkot tidak tersedia" : ""}${d.punyaMotor === "tidak" ? " | Tanpa motor pribadi" : ""}${kos.jarak <= BATAS_JALAN_KAKI ? " | Bisa jalan kaki" : ""}</div>
      <div class="scroll"><table><tr><th>Moda</th><th>Transport</th><th>Total/bulan</th><th>Di jalan/bulan</th></tr>`;
    for (const h of hasil) {
      if (h.kos !== kos) continue;
      let badge = "";
      if (h === termurah) badge += '<span class="badge murah">Termurah</span>';
      if (h === tercepat) badge += '<span class="badge cepat">Tercepat</span>';
      html += `<tr class="${h === rek.pilihan ? "best" : ""}"><td><span class="m m-${h.moda.id}">${h.moda.nama}</span>${badge}</td>
        <td>${rupiah(h.transport)}</td><td>${rupiah(h.total)}</td><td>${jamTeks(h.jam)}</td></tr>`;
    }
    html += "</table></div></div>";
  }
  $("hasil").innerHTML = html;
}

/* ---------- Event ---------- */
$("form").addEventListener("submit", e => {
  e.preventDefault();
  const d = ambilInput();
  const error = validasiInput(d);
  $("error").textContent = error.join("\n");
  if (error.length) { $("hasil").innerHTML = ""; return; }

  const hasil = bandingkanSemua(d);
  const rek = pilihRekomendasi(hasil, d);
  render(hasil, rek, d);
  $("hasil").scrollIntoView({ behavior: "smooth", block: "start" });
});

$("punyaMotor").addEventListener("change", perbaruiTampilanMotor);

// Tambah kos kosong; hasil lama dihapus karena daftar kos sudah berubah
$("tambahKos").addEventListener("click", () => {
  tambahKos();
  $("hasil").innerHTML = "";
});

$("kosList").addEventListener("click", e => {
  if (!e.target.classList.contains("hapus")) return;
  e.target.closest(".kos").remove();
  perbaruiTombolHapus();
  $("hasil").innerHTML = "";
});

buatFormLain();
buatFormKos();
perbaruiTampilanMotor();
