import { VideoEpisode } from '../types/training';

export const VIDEO_EPISODES: VideoEpisode[] = [
  {
    id: 'vid-01',
    code: 'EPISODE 01',
    level: 1,
    title: 'Mengenal SPECTRA, Mode Demo & Dashboard Keuangan',
    description: 'Rekaman antarmuka asli SPECTRA Mode Demo: memahami perbedaan Production vs Demo, membaca KPI Dashboard, Grafik 5 Pilar, dan Transaksi Terakhir.',
    durationSec: 28,
    videoUrl: './videos/demo/ep1-fundamentals.mp4',
    subtitleUrl: './videos/demo/ep1-fundamentals.vtt',
    posterPose: 'welcoming',
    relatedModuleIds: ['mod-01', 'mod-02'],
    practiceModuleId: 'mod-02',
    bhumiIntroTip: 'Perhatikan banner kuning Mode Demo di atas layar. Seluruh klik dan transaksi contoh di video ini terisolasi 100% dari pembukuan PT Nirwana Bhumi Energi.',
    bhumiOutroSummary: 'Anda telah melihat cara membaca Saldo Kas, Aset, Liabilitas, Ekuitas, dan Laba Rugi langsung dari Dashboard.',
    chapters: [
      { timeSec: 0, label: 'Sapaan BHUMI & Mode Demo vs Production' },
      { timeSec: 8, label: 'Navigasi Sidebar & Header Demo Control' },
      { timeSec: 16, label: 'Membaca KPI & Grafik 5 Pilar Keuangan' }
    ]
  },
  {
    id: 'vid-02',
    code: 'EPISODE 02',
    level: 2,
    title: 'Alur Lengkap Auto Record -> Jurnal Otomatis -> Laporan Keuangan',
    description: 'Demonstrasi pencatatan bukti transaksi Rp500.000 melalui Tahap 1 & 2 Auto Record, review seimbang Debit/Kredit di Jurnal Otomatis, hingga verifikasi di Jurnal Umum & COA.',
    durationSec: 36,
    videoUrl: './videos/demo/ep2-autorecord-accounting.mp4',
    subtitleUrl: './videos/demo/ep2-autorecord-accounting.vtt',
    posterPose: 'guiding',
    relatedModuleIds: ['mod-03', 'mod-04', 'mod-05', 'mod-06', 'mod-07'],
    practiceModuleId: 'mod-03',
    bhumiIntroTip: 'Selalu bandingkan hasil pembacaan dengan angka dokumen asli di Tahap 2 Koreksi & Spreadsheet sebelum melanjutkan ke Jurnal Otomatis.',
    bhumiOutroSummary: 'Setiap jurnal yang disetujui otomatis memperbarui Jurnal Umum, Buku Besar, COA, dan Laporan PSAK.',
    chapters: [
      { timeSec: 0, label: 'Memilih POS & Unggah / Contoh Bukti Tahap 1' },
      { timeSec: 10, label: 'Pemeriksaan & Koreksi Angka Tahap 2' },
      { timeSec: 20, label: 'Verifikasi Debit = Kredit di Jurnal Otomatis' },
      { timeSec: 28, label: 'Dampak di Jurnal Umum, COA & Laporan Keuangan' }
    ]
  },
  {
    id: 'vid-03',
    code: 'EPISODE 03',
    level: 3,
    title: 'Procurement SOP A.1–B.7, Transfer Gudang 100 Unit & Penagihan',
    description: 'Alur pengadaan terhubung Single Project ID: Overview, Pengadaan Barang, Uji Peran Demo CFO/CEO, PO & GRN, Dispatch/Receive 100 unit Gudang A->D, dan Invoice/BAST.',
    durationSec: 40,
    videoUrl: './videos/demo/ep3-procurement-warehouse.mp4',
    subtitleUrl: './videos/demo/ep3-procurement-warehouse.vtt',
    posterPose: 'guiding',
    relatedModuleIds: ['mod-08', 'mod-09', 'mod-10', 'mod-11', 'mod-12', 'mod-13', 'mod-14', 'mod-15', 'mod-16'],
    practiceModuleId: 'mod-13',
    bhumiIntroTip: 'Perhatikan bagaimana total persediaan 1.000 unit tidak pernah berubah selama transfer internal Dispatch (Gudang A 400->300, In Transit 100) sampai Receive di Gudang D (0->100).',
    bhumiOutroSummary: 'Pemisahan wewenang Least Privilege (CFO review vs CEO final) dan 5 Formulir Resmi menjaga kepatuhan audit proyek.',
    chapters: [
      { timeSec: 0, label: 'Single Project ID & 6 Submenu Procurement' },
      { timeSec: 11, label: 'Persetujuan Berjenjang via Uji Peran Demo' },
      { timeSec: 21, label: 'Dispatch 100 Unit & Receive Antar-Gudang' },
      { timeSec: 31, label: 'Penagihan Parsial & FORM 004 / FORM 005' }
    ]
  },
  {
    id: 'vid-04',
    code: 'EPISODE 04',
    level: 4,
    title: 'Kalkulator Harga & Pajak (Domestik & Impor) serta Tax Intelligence',
    description: 'Simulasi non-jurnal biaya pembelian lokal & impor CIF, perbandingan antar supplier, pemeriksaan kurs pajak mingguan, serta validasi HS Code fail-closed.',
    durationSec: 32,
    videoUrl: './videos/demo/ep4-tax-landedcost.mp4',
    subtitleUrl: './videos/demo/ep4-tax-landedcost.vtt',
    posterPose: 'thinking',
    relatedModuleIds: ['mod-17', 'mod-18', 'mod-19', 'mod-20'],
    practiceModuleId: 'mod-17',
    bhumiIntroTip: 'Kalkulator tidak membuat jurnal atau stok. Gunakan untuk mengecek apakah pajak kreditabel (PPN/PPh 22) membedakan kas keluar dan HPP.',
    bhumiOutroSummary: 'Tarif dengan status PENDING_CFO_APPROVAL tidak otomatis aktif hingga disetujui ApU/CFO.',
    chapters: [
      { timeSec: 0, label: 'Simulasi Pembelian Dalam Negeri vs Impor' },
      { timeSec: 11, label: 'Breakdown CIF, Bea Masuk, PPN & PPh 22' },
      { timeSec: 22, label: 'Pemantauan Kurs & Regulasi di Tax Intelligence' }
    ]
  },
  {
    id: 'vid-05',
    code: 'EPISODE 05',
    level: 5,
    title: 'Simulasi Terpadu E2E: Kalkulator -> Proyek -> Gudang -> Laporan',
    description: 'Rangkuman visual keterkaitan menyeluruh antara simulasi harga, pengadaan SOP A.1–B.7, mutasi persediaan, invoice & serah terima, hingga pembukuan akhir.',
    durationSec: 36,
    videoUrl: './videos/demo/ep5-e2e-simulation.mp4',
    subtitleUrl: './videos/demo/ep5-e2e-simulation.vtt',
    posterPose: 'celebration',
    relatedModuleIds: ['mod-21'],
    practiceModuleId: 'mod-21',
    bhumiIntroTip: 'Setelah memahami setiap modul secara terpisah, Episode 05 ini menyambungkan seluruh alur bisnis perusahaan dari awal sampai akhir.',
    bhumiOutroSummary: 'Siap mempraktikkan Modul 21 secara mandiri di Mode Demo!',
    chapters: [
      { timeSec: 0, label: 'Tahap Perencanaan: Kalkulator & Tax Engine' },
      { timeSec: 12, label: 'Eksekusi Pengadaan, Approval & Mutasi Gudang' },
      { timeSec: 24, label: 'Penagihan, BAST & Verifikasi Laporan Keuangan' }
    ]
  }
];

export const OFFICIAL_INTRO_VIDEO: VideoEpisode = {
  id: 'vid-00-intro',
  code: 'VIDEO PENGENALAN RESMI',
  level: 1,
  title: 'Kenali SPECTRA dalam 3 Menit',
  description:
    'Video pengenalan resmi PT Nirwana Bhumi Energi (Meet SPECTRA with BHUMI): alur terpadu Dashboard Keuangan, Auto Record, Procurement SOP A.1–B.7, Kalkulator Harga & Pajak, serta belajar aman di Mode Demo.',
  durationSec: 152,
  videoUrl: './videos/demo/spectra-official-intro.mp4',
  subtitleUrl: './videos/demo/spectra-official-intro.vtt',
  posterPose: 'welcoming',
  relatedModuleIds: ['mod-01', 'mod-02', 'mod-03', 'mod-08', 'mod-17', 'mod-21'],
  practiceModuleId: 'mod-01',
  bhumiIntroTip:
    'Tonton video resmi berdurasi ±2,5 menit ini untuk memahami alur besar SPECTRA dari awal sampai akhir sebelum mulai latihan praktik.',
  bhumiOutroSummary:
    'SPECTRA — Smarter Finance. Simpler Workflow. Klik "Buka Halaman Praktik" untuk mulai dari Modul 01!',
  chapters: [
    { timeSec: 0, label: 'Scene 01 — Opening & Perkenalan BHUMI' },
    { timeSec: 18, label: 'Scene 02 — Apa Itu SPECTRA & Dashboard Keuangan' },
    { timeSec: 42, label: 'Scene 03 — Auto Record, Jurnal & Laporan PSAK' },
    { timeSec: 64, label: 'Scene 04 — Procurement & Pergudangan Real-Time' },
    { timeSec: 86, label: 'Scene 05 — Kalkulator Harga, Pajak & Tax Intelligence' },
    { timeSec: 107, label: 'Scene 06 — Belajar Aman di Mode Demo & Learning Center' },
    { timeSec: 127, label: 'Scene 07 — Ringkasan & Penutup' }
  ]
};
