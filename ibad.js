

const KUNCI_STORAGE = "smart-expense-transaksi";

/** @type {Array<{id: string, keterangan: string, jumlah: number, tipe: 'pemasukan'|'pengeluaran', waktu: string}>} */
let daftarTransaksi = [];

const pemformatRupiah = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0
});

/* -------------------------------------------------------------------------- */
/* Penyimpanan                                                                */
/* -------------------------------------------------------------------------- */

/** Membaca array transaksi dari LocalStorage saat aplikasi dimuat. */
function muatDariStorage() {
  try {
    const mentah = localStorage.getItem(KUNCI_STORAGE);
    if (!mentah) {
      daftarTransaksi = [];
      return;
    }
    const parsed = JSON.parse(mentah);
    daftarTransaksi = Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.warn("Gagal membaca LocalStorage:", error);
    daftarTransaksi = [];
  }
}

/** Menulis array transaksi ke LocalStorage agar tetap ada setelah refresh. */
function simpanKeStorage() {
  localStorage.setItem(KUNCI_STORAGE, JSON.stringify(daftarTransaksi));
}

/* -------------------------------------------------------------------------- */
/* Perhitungan & format                                                       */
/* -------------------------------------------------------------------------- */

/**
 * Menghitung saldo, total pemasukan, dan total pengeluaran.
 * Saldo = pemasukan - pengeluaran.
 */
function hitungRingkasan(transaksi = daftarTransaksi) {
  let pemasukan = 0;
  let pengeluaran = 0;

  for (const item of transaksi) {
    if (item.tipe === "pemasukan") {
      pemasukan += Number(item.jumlah) || 0;
    } else if (item.tipe === "pengeluaran") {
      pengeluaran += Number(item.jumlah) || 0;
    }
  }

  return {
    pemasukan,
    pengeluaran,
    saldo: pemasukan - pengeluaran
  };
}

/** Mengubah angka menjadi string Rupiah (contoh: Rp 12.500). */
function formatRupiah(nilai) {
  return pemformatRupiah.format(Number(nilai) || 0);
}

/* -------------------------------------------------------------------------- */
/* Render UI                                                                  */
/* -------------------------------------------------------------------------- */

/** Memperbarui tiga kartu ringkasan di dashboard. */
function renderKartuRingkasan() {
  const { saldo, pemasukan, pengeluaran } = hitungRingkasan();
  const elSaldo = document.getElementById("kartu-saldo");
  const elMasuk = document.getElementById("kartu-pemasukan");
  const elKeluar = document.getElementById("kartu-pengeluaran");

  if (elSaldo) elSaldo.textContent = formatRupiah(saldo);
  if (elMasuk) elMasuk.textContent = formatRupiah(pemasukan);
  if (elKeluar) elKeluar.textContent = formatRupiah(pengeluaran);

  if (elSaldo) {
    elSaldo.classList.toggle("text-rose-700", saldo < 0);
    elSaldo.classList.toggle("text-slate-900", saldo >= 0);
  }
}

/** Menggambar tabel riwayat atau menampilkan empty state. */
function renderTabelRiwayat() {
  const tbody = document.getElementById("tbody-riwayat");
  const empty = document.getElementById("empty-riwayat");
  if (!tbody || !empty) return;

  tbody.replaceChildren();

  if (daftarTransaksi.length === 0) {
    empty.classList.remove("hidden");
    return;
  }

  empty.classList.add("hidden");

  const terurut = [...daftarTransaksi].sort(
    (a, b) => new Date(b.waktu).getTime() - new Date(a.waktu).getTime()
  );

  for (const item of terurut) {
    const tr = document.createElement("tr");

    const tdWaktu = document.createElement("td");
    tdWaktu.className = "px-3 py-2 whitespace-nowrap text-slate-600";
    tdWaktu.textContent = formatWaktu(item.waktu);

    const tdKet = document.createElement("td");
    tdKet.className = "px-3 py-2 text-slate-800";
    tdKet.textContent = item.keterangan;

    const tdTipe = document.createElement("td");
    tdTipe.className = "px-3 py-2";
    const badge = document.createElement("span");
    const isMasuk = item.tipe === "pemasukan";
    badge.className = isMasuk
      ? "inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700"
      : "inline-flex rounded-full bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-700";
    badge.textContent = isMasuk ? "Pemasukan" : "Pengeluaran";
    tdTipe.appendChild(badge);

    const tdJumlah = document.createElement("td");
    tdJumlah.className = isMasuk
      ? "px-3 py-2 text-right font-medium text-emerald-700 whitespace-nowrap"
      : "px-3 py-2 text-right font-medium text-rose-700 whitespace-nowrap";
    tdJumlah.textContent = (isMasuk ? "+" : "−") + " " + formatRupiah(item.jumlah);

    const tdAksi = document.createElement("td");
    tdAksi.className = "px-3 py-2 text-right";
    const btnHapus = document.createElement("button");
    btnHapus.type = "button";
    btnHapus.className = "text-sm font-medium text-rose-600 hover:text-rose-800";
    btnHapus.textContent = "Hapus";
    btnHapus.setAttribute("aria-label", "Hapus transaksi " + item.keterangan);
    btnHapus.addEventListener("click", () => hapusTransaksi(item.id));
    tdAksi.appendChild(btnHapus);

    tr.append(tdWaktu, tdKet, tdTipe, tdJumlah, tdAksi);
    tbody.appendChild(tr);
  }
}

/** Menyegarkan kartu dan tabel setelah data berubah. */
function renderSemua() {
  renderKartuRingkasan();
  renderTabelRiwayat();
}

/** Format tanggal/waktu lokal Indonesia. */
function formatWaktu(isoString) {
  const tanggal = new Date(isoString);
  if (Number.isNaN(tanggal.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(tanggal);
}

/* -------------------------------------------------------------------------- */
/* Mutasi data                                                                */
/* -------------------------------------------------------------------------- */

/**
 * Menambahkan transaksi baru setelah validasi.
 * @returns {boolean} true jika berhasil disimpan
 */
function tambahTransaksi({ keterangan, jumlah, tipe, waktu }) {
  const bersih = (keterangan || "").trim();
  const angka = Number(jumlah);

  if (!bersih) return false;
  if (!Number.isFinite(angka) || angka <= 0) return false;
  if (tipe !== "pemasukan" && tipe !== "pengeluaran") return false;

  daftarTransaksi.push({
    id: buatId(),
    keterangan: bersih,
    jumlah: Math.round(angka),
    tipe,
    waktu: waktu || new Date().toISOString()
  });

  simpanKeStorage();
  renderSemua();
  return true;
}

/** Menghapus satu transaksi berdasarkan id. */
function hapusTransaksi(id) {
  daftarTransaksi = daftarTransaksi.filter((item) => item.id !== id);
  simpanKeStorage();
  renderSemua();
}

/** Menghapus seluruh riwayat setelah konfirmasi pengguna. */
function hapusSemuaTransaksi() {
  if (daftarTransaksi.length === 0) {
    window.alert("Belum ada transaksi untuk dihapus.");
    return;
  }

  const yakin = window.confirm("Hapus semua transaksi? Tindakan ini tidak dapat dibatalkan.");
  if (!yakin) return;

  daftarTransaksi = [];
  simpanKeStorage();
  renderSemua();
}

/** Mengunduh seluruh data transaksi sebagai file JSON. */
function eksporJSON() {
  const payload = {
    dieksporPada: new Date().toISOString(),
    ringkasan: hitungRingkasan(),
    transaksi: daftarTransaksi
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json"
  });
  const url = URL.createObjectURL(blob);
  const tautan = document.createElement("a");
  tautan.href = url;
  tautan.download = "smart-expense-" + tanggalNamaFile() + ".json";
  document.body.appendChild(tautan);
  tautan.click();
  tautan.remove();
  URL.revokeObjectURL(url);
}

function buatId() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }
  return "trx-" + Date.now() + "-" + Math.random().toString(16).slice(2);
}

function tanggalNamaFile() {
  return new Date().toISOString().slice(0, 10);
}

/* -------------------------------------------------------------------------- */
/* Form transaksi                                                             */
/* -------------------------------------------------------------------------- */

function tampilkanError(idElemen, pesan) {
  const el = document.getElementById(idElemen);
  if (!el) return;
  if (!pesan) {
    el.textContent = "";
    el.classList.add("hidden");
    return;
  }
  el.textContent = pesan;
  el.classList.remove("hidden");
}

function validasiFormTransaksi(keterangan, jumlah) {
  let valid = true;

  if (!keterangan.trim()) {
    tampilkanError("error-keterangan", "Keterangan tidak boleh kosong.");
    valid = false;
  } else {
    tampilkanError("error-keterangan", "");
  }

  const angka = Number(jumlah);
  if (!Number.isFinite(angka) || angka <= 0) {
    tampilkanError("error-jumlah", "Jumlah harus lebih dari 0.");
    valid = false;
  } else {
    tampilkanError("error-jumlah", "");
  }

  return valid;
}

function handleSubmitTransaksi(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const data = new FormData(form);
  const keterangan = String(data.get("keterangan") || "");
  const jumlah = data.get("jumlah");
  const tipe = String(data.get("tipe") || "pemasukan");

  if (!validasiFormTransaksi(keterangan, jumlah)) return;

  const berhasil = tambahTransaksi({ keterangan, jumlah, tipe });
  if (berhasil) {
    form.reset();
    document.getElementById("tipe-pemasukan").checked = true;
    document.getElementById("keterangan").focus();
  }
}

/* -------------------------------------------------------------------------- */
/* Mini POS Calculator                                                        */
/* -------------------------------------------------------------------------- */

function hitungKembalianPOS() {
  const total = Number(document.getElementById("pos-total").value) || 0;
  const bayar = Number(document.getElementById("pos-bayar").value) || 0;
  const elKembali = document.getElementById("pos-kembalian");
  const elStatus = document.getElementById("pos-status");

  if (total < 0 || bayar < 0) {
    elStatus.textContent = "Nilai tidak boleh negatif.";
    elStatus.className = "text-xs text-rose-600";
    elKembali.textContent = formatRupiah(0);
    return { total, bayar, kembalian: 0, cukup: false };
  }

  const kembalian = bayar - total;
  elKembali.textContent = formatRupiah(Math.max(kembalian, 0));

  if (bayar === 0 && total === 0) {
    elStatus.textContent = "Masukkan total dan uang dibayar.";
    elStatus.className = "text-xs text-slate-500";
  } else if (kembalian < 0) {
    elStatus.textContent = "Uang dibayar kurang " + formatRupiah(Math.abs(kembalian)) + ".";
    elStatus.className = "text-xs text-rose-600";
  } else {
    elStatus.textContent = "Pembayaran cukup. Kembalian " + formatRupiah(kembalian) + ".";
    elStatus.className = "text-xs text-emerald-700";
  }

  return { total, bayar, kembalian, cukup: kembalian >= 0 };
}

/** Opsional: masukkan total belanja POS sebagai satu pengeluaran di riwayat. */
function tambahkanBelanjaPOSKeRiwayat() {
  const { total, cukup } = hitungKembalianPOS();

  if (total <= 0) {
    window.alert("Isi total belanja lebih dari 0 terlebih dahulu.");
    return;
  }
  if (!cukup) {
    const lanjut = window.confirm("Uang dibayar masih kurang. Tetap catat sebagai pengeluaran?");
    if (!lanjut) return;
  }

  tambahTransaksi({
    keterangan: "Belanja POS",
    jumlah: total,
    tipe: "pengeluaran"
  });
}

/* -------------------------------------------------------------------------- */
/* Inisialisasi event listener                                                */
/* -------------------------------------------------------------------------- */

function inisialisasiEventListener() {
  document.getElementById("form-transaksi").addEventListener("submit", handleSubmitTransaksi);

  document.getElementById("form-transaksi").addEventListener("reset", () => {
    tampilkanError("error-keterangan", "");
    tampilkanError("error-jumlah", "");
  });

  document.getElementById("btn-ekspor").addEventListener("click", eksporJSON);
  document.getElementById("btn-hapus-semua").addEventListener("click", hapusSemuaTransaksi);

  document.getElementById("btn-hitung-pos").addEventListener("click", hitungKembalianPOS);
  document.getElementById("btn-pos-ke-riwayat").addEventListener("click", tambahkanBelanjaPOSKeRiwayat);

  document.getElementById("pos-total").addEventListener("input", hitungKembalianPOS);
  document.getElementById("pos-bayar").addEventListener("input", hitungKembalianPOS);
}

/** Titik masuk aplikasi: load storage, render, pasang listener. */
function init() {
  muatDariStorage();
  renderSemua();
  inisialisasiEventListener();
  hitungKembalianPOS();
}

document.addEventListener("DOMContentLoaded", init);
