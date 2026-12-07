import { TrainingModule } from '../types/training';

export const TRAINING_MODULES_LEVEL_3: TrainingModule[] = [
  {
    id: 'mod-08',
    code: 'MODUL 08',
    level: 3,
    levelTitle: 'Procurement & Inventory',
    title: 'Pengenalan 6 Submenu Procurement & Inventory',
    summary: 'Memahami perbedaan fungsi antara Overview, Pengadaan Barang, Tracking & Gudang, Penagihan & Serah Terima, Tax Intelligence, dan Kalkulator Harga & Pajak.',
    estimatedMinutes: 4,
    targetTab: 'procurement-overview',
    relatedVideoId: 'vid-03',
    objectives: [
      'Memahami pembagian fungsi keenam submenu dalam kelompok Procurement & Inventory.',
      'Mengetahui kapan cukup menggunakan Kalkulator vs kapan harus menjalankan proyek pengadaan resmi SOP A.1–B.7.'
    ],
    keyTakeaways: [
      'Kalkulator Harga & Pajak hanya untuk simulasi estimasi non-jurnal; Pengadaan Barang menjalankan proyek nyata SOP A.1–B.7.',
      'Overview memantau ringkasan dan profitabilitas proyek, Tracking & Gudang mengelola mutasi stok antar-gudang, Penagihan mengelola Invoice/Piutang/BAST.'
    ],
    steps: [
      {
        id: 'mod-08-s1',
        moduleId: 'mod-08',
        stepNumber: 1,
        title: 'Kenali Overview & Peta 6 Submenu Procurement',
        bhumiNarration: 'Procurement membantu perusahaan mengelola pembelian barang secara terstruktur, mulai dari perencanaan, persetujuan, pembelian, penerimaan, sampai penagihan dan serah terima. Pahami bedanya: Kalkulator Harga & Pajak untuk mengecek estimasi; Pengadaan Barang saat menjalankan pengadaan; Overview memantau proyek & margin; Tracking & Gudang memantau stok; Penagihan & Serah Terima menyelesaikan invoice & BAST; dan Tax Intelligence memantau regulasi pajak.',
        bhumiPose: 'guiding',
        targetTab: 'procurement-overview',
        targetSelector: '[data-tour="nav-proc-overview"]',
        instruction: 'Buka submenu Overview di kelompok Procurement & Inventory untuk melihat ringkasan proyek, stok 4 gudang, eskalasi piutang >45 hari, dan tarif Tax Engine aktif.',
        successConditionText: 'Halaman Procurement Overview terbuka.',
        resultExplanation: 'Overview memberi pandangan eksekutif lintas modul sebelum Anda masuk ke detail operasional pengadaan.',
        errorExplanation: 'Klik submenu Overview di kelompok Procurement & Inventory.',
        requiresAction: true,
        validate: (ctx) => ({
          passed: ctx.activeTab === 'procurement-overview',
          errorHint: 'Buka halaman Overview di menu Procurement & Inventory.'
        })
      },
      {
        id: 'mod-08-s2',
        moduleId: 'mod-08',
        stepNumber: 2,
        title: 'Buka Submenu Pengadaan Barang',
        bhumiNarration: 'Dari Overview, kita dapat langsung beralih ke "Pengadaan Barang" tempat proyek Single Project ID dibuat dan dijalankan sesuai tahapan SOP A.1 sampai B.7.',
        bhumiPose: 'guiding',
        targetTab: 'procurement-inventory',
        targetSelector: '[data-tour="nav-proc-inventory"]',
        instruction: 'Klik tombol "Buka Pengadaan Barang" pada Overview atau pilih menu Pengadaan Barang di navigasi.',
        successConditionText: 'Halaman Pengadaan Barang terbuka.',
        resultExplanation: 'Bagus! Anda sudah siap mempraktikkan pembuatan proyek, approval, PO/GRN, mutasi gudang, dan penagihan.',
        errorExplanation: 'Klik submenu Pengadaan Barang.',
        requiresAction: true,
        validate: (ctx) => ({
          passed: ctx.activeTab === 'procurement-inventory',
          errorHint: 'Buka menu Pengadaan Barang untuk melanjutkan.'
        })
      }
    ],
    userGuideSections: {
      overview: 'Kelompok Procurement & Inventory terdiri dari 6 submenu terintegrasi di bawah aturan SOP Rev.1 A.1–B.7.',
      whenToUse: 'Saat merencanakan pembelian barang proyek, mengecek estimasi impor/lokal, menyetujui PO, menggeser stok gudang, dan menerbitkan tagihan/BAST.',
      steps: [
        'Gunakan Kalkulator Harga & Pajak untuk cek estimasi awal tanpa membuat proyek.',
        'Gunakan Tax Intelligence untuk memastikan HS Code & kurs pajak aktif.',
        'Gunakan Pengadaan Barang untuk mengelola siklus Single Project ID, approval CFO/CEO, PO & GRN.',
        'Gunakan Tracking & Gudang untuk mutasi Dispatch -> Receive dan Penagihan untuk FORM 004/005.'
      ],
      exampleInput: 'Pilih proyek PRJ-202612-001 pada Overview / Pengadaan Barang.',
      expectedResult: 'Menampilkan kontrak Pre-PPN, Est. HPP, Margin 20%, stok gudang, dan status tagihan.',
      commonMistakes: [
        'Langsung membuat proyek tanpa mengecek kelengkapan HS Code & estimasi HPP.'
      ],
      securityWarning: 'Persetujuan CFO/CEO pada akun Production tidak boleh diwakilkan oleh akun non-pemegang otoritas.'
    }
  },
  {
    id: 'mod-09',
    code: 'MODUL 09',
    level: 3,
    levelTitle: 'Procurement & Inventory',
    title: 'Membuat Proyek Pengadaan (Single Project ID)',
    summary: 'Mengenal seluruh field proyek pengadaan aktual (pelanggan, supplier, kuantitas, kurs, HS Code) serta membuat draf proyek baru di Mode Demo.',
    estimatedMinutes: 6,
    targetTab: 'procurement-inventory',
    relatedVideoId: 'vid-03',
    objectives: [
      'Memahami peran Single Project ID sebagai kunci pengikat dokumen A.1–B.7.',
      'Membuat draf proyek pengadaan baru di Mode Demo tanpa mencampur data perusahaan aktual.'
    ],
    keyTakeaways: [
      'HS Code dan negara asal barang menentukan bea masuk & pajak impor; tarif yang tidak diketahui tidak boleh dianggap 0%.',
      'Nilai kontrak Pre-PPN dan estimasi HPP menjadi acuan awal analisis profitabilitas.'
    ],
    steps: [
      {
        id: 'mod-09-s1',
        moduleId: 'mod-09',
        stepNumber: 1,
        title: 'Isi & Simpan Draf Proyek Pengadaan Simulasi (1.000 Unit)',
        bhumiNarration: 'Pada tab "Proyek SOP A.1–B.7 & Revisi", tersedia form "Buat Single Project ID Baru (A.2)". Field inti pada proyek meliputi Judul/Nama proyek, Pelanggan, Supplier utama, Kontrak Pre-PPN, Estimasi Beli/HPP (serta rincian item barang, kuantitas, harga satuan, mata uang, negara asal, freight, asuransi, HS Code pada proyek atau kalkulator/PO). Ingat: tarif HS Code yang tidak diketahui TIDAK boleh dianggap 0%! Cobalah buat satu proyek simulasi baru: mis. "Pengadaan 1.000 Unit Smartphone Simulasi".',
        bhumiPose: 'guiding',
        targetTab: 'procurement-inventory',
        targetSelector: '[data-tour="proc-create-project-btn"]',
        instruction: 'Isi Judul Proyek (mis. "Pengadaan 1.000 Unit Smartphone Simulasi"), Pelanggan, Supplier, Kontrak Pre-PPN (mis. 2000000000), Est. HPP (mis. 1600000000), lalu klik "+ Buat Proyek Pengadaan".',
        exampleData: [
          'Judul: Pengadaan 1.000 Unit Smartphone Simulasi',
          'Pelanggan: PT Mitra Karya Nusantara (Simulasi)',
          'Kontrak Pre-PPN: 2000000000 | Est. HPP: 1600000000'
        ],
        successConditionText: 'Proyek baru bertambah pada daftar Single Project ID Aktif.',
        resultExplanation: 'Berhasil! Single Project ID baru langsung tercipta dan dapat dibuka kembali kapan saja di dropdown Proyek Aktif.',
        errorExplanation: 'Lengkapi judul proyek di form "Buat Single Project ID Baru (A.2)" dan klik "+ Buat Proyek Pengadaan".',
        requiresAction: true,
        validate: (ctx) => ({
          passed: ctx.procurementWorkspace.projects.length > ctx.baselineSnapshot.projectCount,
          errorHint: 'Isi judul proyek pada form kiri di subtab Proyek lalu klik "+ Buat Proyek Pengadaan".'
        })
      }
    ],
    userGuideSections: {
      overview: 'Single Project ID menghubungkan perencanaan awal, formulir persetujuan, PO, penerimaan gudang, klaim, hingga invoice.',
      whenToUse: 'Saat memulai rencana pengadaan barang baru untuk pelanggan atau kebutuhan operasional proyek.',
      steps: [
        'Buka Procurement & Inventory -> Pengadaan Barang -> subtab Proyek SOP A.1–B.7.',
        'Isi Judul, Pelanggan, Supplier, Nilai Kontrak Pre-PPN, dan Estimasi Beli/HPP.',
        'Klik "+ Buat Proyek Pengadaan" lalu periksa dropdown Proyek Aktif.'
      ],
      exampleInput: 'Kontrak Pre-PPN Rp2.000.000.000, Estimasi HPP Rp1.600.000.000.',
      expectedResult: 'Proyek baru muncul pada dropdown Proyek Aktif dan siap diajukan review.',
      commonMistakes: [
        'Memasukkan nilai kontrak sudah termasuk PPN ke kolom Kontrak Pre-PPN (pendapatan selalu dicatat Pre-PPN).',
        'Menganggap tarif impor 0% padahal HS Code belum diverifikasi di Tax Engine.'
      ],
      securityWarning: 'Pastikan proyek latihan hanya dibuat dalam Mode Demo Klien terisolasi.'
    }
  },
  {
    id: 'mod-10',
    code: 'MODUL 10',
    level: 3,
    levelTitle: 'Procurement & Inventory',
    title: 'Preliminary Planning & Profitability (FORM 001)',
    summary: 'Memahami perhitungan laba kotor, margin 20%, kebutuhan modal, kas keluar, HPP, pajak kreditabel, serta pratinjau/ekspor FORM 001.',
    estimatedMinutes: 5,
    targetTab: 'procurement-inventory',
    relatedVideoId: 'vid-03',
    objectives: [
      'Memahami perbedaan Kebutuhan Modal, Pengeluaran Kas, HPP, Pajak Kreditabel, Pendapatan Pre-PPN, Laba Kotor, dan Margin.',
      'Membuka tab "5 Formulir Resmi & Snapshot" untuk melihat Preliminary Planning Form (FORM 001).'
    ],
    keyTakeaways: [
      'Ilustrasi konsep: 1.000 unit x HPP Rp1.600.000 = Rp1.600.000.000 vs Jual Pre-PPN Rp2.000.000 = Rp2.000.000.000 menghasilkan Laba Kotor Rp400.000.000 (Gross Margin 20%).',
      'Laba kotor belum sama dengan laba bersih karena masih bisa dikurangi biaya operasional dan kewajiban pajak lainnya.'
    ],
    steps: [
      {
        id: 'mod-10-s1',
        moduleId: 'mod-10',
        stepNumber: 1,
        title: 'Bandingkan Angka Profitabilitas & Buka Preliminary Planning (FORM 001)',
        bhumiNarration: 'Lihat ringkasan di bar Proyek Aktif (`PRJ-202612-001`): Kontrak Pre-PPN Rp2.000.000.000, Est. HPP Rp1.600.000.000, Margin 20% (Laba Kotor Rp400.000.000). Harga jual dikurangi HPP menghasilkan laba kotor—namun laba kotor belum sama dengan laba bersih karena masih ada beban operasional serta kewajiban lainnya. Pahami juga bedanya: Pengeluaran Kas termasuk PPN/PPh 22 yang dibayar, sedangkan Pajak Kreditabel dipisahkan dari HPP. Sekarang buka subtab "5 Formulir Resmi & Snapshot" untuk melihat FORM 001.',
        bhumiPose: 'guiding',
        targetTab: 'procurement-inventory',
        targetSelector: '[data-tour="proc-tab-forms"]',
        instruction: 'Pada halaman Pengadaan Barang, klik tab "5 Formulir Resmi & Snapshot" untuk melihat kartu 0001-FORM-FNC-001-IX-2026 (Preliminary Planning Form).',
        exampleData: [
          'Contoh konsep: 1.000 unit | HPP/unit Rp1,6jt | Jual Pre-PPN/unit Rp2jt | Laba Kotor Rp400jt (20%)'
        ],
        successConditionText: 'Pengguna membuka tab "5 Formulir Resmi & Snapshot".',
        resultExplanation: 'Tab Formulir menampilkan Preliminary Planning Form beserta tombol pratinjau HTML/XLSX resmi.',
        errorExplanation: 'Klik tombol tab "5 Formulir Resmi & Snapshot" di Pengadaan Barang.',
        requiresAction: true,
        validate: (ctx) => ({
          passed:
            ctx.activeTab === 'procurement-inventory' &&
            ctx.domEvents['proc_subtab_changed']?.payload?.subTab === 'forms',
          errorHint: 'Klik tab "5 Formulir Resmi & Snapshot" pada Pengadaan Barang.'
        })
      }
    ],
    userGuideSections: {
      overview: 'Preliminary Planning Form (FORM 001) menyajikan kelayakan margin, kebutuhan modal, serta proyeksi pendapatan pre-PPN dibanding estimasi HPP.',
      whenToUse: 'Pada tahap awal A.1–A.2 sebelum meminta otorisasi belanja ke CFO dan CEO.',
      steps: [
        'Pilih proyek di Pengadaan Barang untuk melihat ringkasan Kontrak Pre-PPN, Est. HPP, dan Margin (%).',
        'Buka tab "5 Formulir Resmi & Snapshot".',
        'Klik "HTML" atau "XLSX" pada kartu FORM 001 untuk meninjau dokumen perencanaan.',
        'Cek Overview untuk melihat perbandingan Est. HPP Awal vs Realisasi HPP Net dan Pajak Kreditabel.'
      ],
      exampleInput: 'Proyek PRJ-202612-001 -> Kontrak Pre-PPN Rp2.000.000.000 vs Est. HPP Rp1.600.000.000.',
      expectedResult: 'Estimasi Laba Kotor Rp400.000.000 (Margin 20%).',
      commonMistakes: [
        'Menyamakan Laba Kotor Proyek dengan Laba Bersih Perusahaan.',
        'Memasukkan PPN Masukan yang dapat dikreditkan ke dalam angka HPP barang.'
      ],
      securityWarning: 'Angka 20% ini adalah skenario contoh konsep; selalu pakai hasil aktual kalkulator/invoice untuk proyek nyata.'
    }
  },
  {
    id: 'mod-11',
    code: 'MODUL 11',
    level: 3,
    levelTitle: 'Procurement & Inventory',
    title: 'Persetujuan Pengadaan (SOP A.1–B.7 & Role Gate)',
    summary: 'Mengenal 7 peran SOP (ApU, Fds, CTO, COO, CFO, CEO, PTm), cara kerja Uji Peran Demo, Review CFO, Persetujuan Final CEO, dan Penolakan / Revisi.',
    estimatedMinutes: 7,
    targetTab: 'procurement-inventory',
    relatedVideoId: 'vid-03',
    objectives: [
      'Memahami kewenangan terpisah antara ApU, Fds, CTO, COO, CFO, CEO, dan PTm.',
      'Mempraktikkan persetujuan menggunakan "Uji Peran Demo" serta melihat mengapa peran non-CEO ditolak bila menekan tombol CEO.'
    ],
    keyTakeaways: [
      'Persetujuan pembelian bukan berarti pembayaran telah dilakukan; persetujuan hanya otorisasi untuk melanjutkan proses SOP.',
      'Revisi nilai kontrak atau kuantitas otomatis menginvalidasi persetujuan lama (SOP Revision Loop A.2 -> A.3).'
    ],
    steps: [
      {
        id: 'mod-11-s1',
        moduleId: 'mod-11',
        stepNumber: 1,
        title: 'Uji Pemisahan Peran Least Privilege (Non-CEO vs CFO)',
        bhumiNarration: 'Dalam SOP A.1–B.7: ApU memvalidasi regulasi/pajak, Fds memeriksa dokumen & biaya, CTO menilai spesifikasi teknis, COO mengelola operasional & gudang, CFO melakukan review finansial, CEO memberi persetujuan final tunggal pembelian, dan PTm menerbitkan serah terima. Cobalah ganti dropdown "Uji Peran Demo" ke "Direktur Keuangan (CFO)" dan klik "Review & Setujui Finansial (CFO)". Perhatikan bahwa jika Anda bukan CEO lalu menekan tombol CEO, sistem menolaknya dengan sopan!',
        bhumiPose: 'thinking',
        targetTab: 'procurement-inventory',
        targetSelector: '[data-tour="proc-role-selector"]',
        instruction: 'Buka tab "Proyek SOP A.1–B.7 & Revisi", pilih peran "Direktur Keuangan (CFO)" pada dropdown Uji Peran Demo, lalu klik "Review & Setujui Finansial (CFO)".',
        successConditionText: 'Persetujuan/review baru tercatat atau Uji Peran Demo berhasil diubah menjadi CFO.',
        resultExplanation: 'Anda melihat kontrol otorisasi bekerja nyata: peran teknis/Admin IT atau CFO tidak pernah mendapat akses persetujuan final CEO.',
        errorExplanation: 'Pilih peran CFO di Uji Peran Demo pada bagian atas Pengadaan Barang lalu klik "Review & Setujui Finansial (CFO)".',
        requiresAction: true,
        validate: (ctx) => ({
          passed:
            ctx.procurementWorkspace.projects.reduce((s, p) => s + p.approvals.length, 0) >
              ctx.baselineSnapshot.approvalCount ||
            ctx.demoRoleOverride === 'CFO',
          errorHint: 'Ubah "Uji Peran Demo" menjadi Direktur Keuangan (CFO) dan klik tombol Review CFO pada panel Otorisasi Tahap A.3.'
        })
      },
      {
        id: 'mod-11-s2',
        moduleId: 'mod-11',
        stepNumber: 2,
        title: 'Berikan Persetujuan Final CEO (YA)',
        bhumiNarration: 'Persetujuan pembelian bukan berarti pembayaran telah dilakukan. Persetujuan memberikan otorisasi untuk melanjutkan proses sesuai SOP. Sekarang ganti "Uji Peran Demo" menjadi "Direktur Utama (CEO)" lalu klik "Persetujuan Final CEO (YA)" (atau uji "Tolak / Tangguhkan" untuk melihat SOP Revision Loop).',
        bhumiPose: 'celebration',
        targetTab: 'procurement-inventory',
        targetSelector: '[data-tour="proc-ceo-approve-btn"]',
        instruction: 'Pilih peran "Direktur Utama (CEO)" di Uji Peran Demo lalu klik "Persetujuan Final CEO (YA)".',
        successConditionText: 'Log persetujuan bertambah dengan keputusan dari CEO.',
        resultExplanation: 'Otorisasi CEO sah tercatat di riwayat proyek! Tahap proyek kini siap menuju penerbitan Purchase Order (A.4).',
        errorExplanation: 'Pastikan dropdown "Uji Peran Demo" bernilai Direktur Utama (CEO) sebelum mengklik "Persetujuan Final CEO (YA)".',
        requiresAction: true,
        validate: (ctx) => ({
          passed:
            ctx.procurementWorkspace.projects.reduce((s, p) => s + p.approvals.length, 0) >
            ctx.baselineSnapshot.approvalCount,
          errorHint: 'Pilih peran Direktur Utama (CEO) lalu tekan "Persetujuan Final CEO (YA)".'
        })
      }
    ],
    userGuideSections: {
      overview: 'Mengatur pemisahan wewenang (Least Privilege) 7 jabatan dalam alur pengadaan SOP A.1–B.7.',
      whenToUse: 'Saat meninjau kelayakan proyek (CFO), memberi izin final beli (CEO), atau menguji kontrol akses dalam Mode Demo.',
      steps: [
        'Di Mode Demo, gunakan dropdown "Uji Peran Demo" untuk berpindah peran sementara.',
        'Peran CFO menekan "Review & Setujui Finansial (CFO)".',
        'Peran CEO menekan "Persetujuan Final CEO (YA)" atau "Tolak / Tangguhkan (CEO — TIDAK)".',
        'Jika terjadi revisi kontrak/kuantitas pasca-approval, approval sebelumnya otomatis di-invalidate.'
      ],
      exampleInput: 'Switch Uji Peran Demo -> CEO -> klik "Persetujuan Final CEO (YA)".',
      expectedResult: 'Status proyek berpindah ke A.4 dan daftar approval mencatat jejak audit.',
      commonMistakes: [
        'Mengira tombol Persetujuan Final CEO otomatis membayar uang ke supplier.',
        'Mencoba menekan tombol CEO saat login sebagai Admin IT atau staf lain.'
      ],
      securityWarning: 'Uji Peran Demo hanya tersedia di Mode Demo terisolasi dan tidak pernah ada di akun Production.'
    }
  },
  {
    id: 'mod-12',
    code: 'MODUL 12',
    level: 3,
    levelTitle: 'Procurement & Inventory',
    title: 'Purchase Order & Penerimaan Barang (GRN)',
    summary: 'Memahami penerbitan PO dari proyek yang telah disetujui CEO, pencatatan penerimaan barang GRN, pemeriksaan QC, dan batas aktual penerimaan sebagian.',
    estimatedMinutes: 6,
    targetTab: 'procurement-inventory',
    relatedVideoId: 'vid-03',
    objectives: [
      'Memahami syarat penerbitan PO (wajib persetujuan CEO tahap A.4).',
      'Mempraktikkan pencatatan penerimaan barang (GRN) serta memahami perlakuan penerimaan fisik sebagian vs penerimaan penuh.'
    ],
    keyTakeaways: [
      'Jangan mencatat seluruh barang telah diterima apabila jumlah fisik yang datang belum lengkap.',
      'Pada antarmuka aktual SPECTRA saat ini, tombol "Terima Barang (GRN)" memproses kuantitas PO secara penuh; untuk selisih parsial (mis. datang 800 dari 1.000 unit), catat sisa/temuan di tab Biaya Tambahan, QC & Klaim atau mutasi gudang.'
    ],
    steps: [
      {
        id: 'mod-12-s1',
        moduleId: 'mod-12',
        stepNumber: 1,
        title: 'Buka Tab PO & Penerimaan GRN',
        bhumiNarration: 'Purchase Order merupakan dokumen pemesanan barang kepada supplier, sedangkan GRN digunakan untuk mencatat penerimaan barang. Mari buka tab "PO & Penerimaan GRN" untuk memeriksa daftar PO proyek yang telah disetujui, supplier, spesifikasi item SKU, serta kuantitas pesanan.',
        bhumiPose: 'guiding',
        targetTab: 'procurement-inventory',
        targetSelector: '[data-tour="proc-tab-orders"]',
        instruction: 'Klik tab "PO & Penerimaan GRN" di halaman Pengadaan Barang.',
        successConditionText: 'Tab PO & Penerimaan GRN tampil dengan daftar PO & form pembuatan PO.',
        resultExplanation: 'Anda melihat daftar Purchase Order beserta form penambahan baris SKU dan tombol Terima Barang (GRN).',
        errorExplanation: 'Klik tab "PO & Penerimaan GRN" pada Pengadaan Barang.',
        requiresAction: true,
        validate: (ctx) => ({
          passed:
            ctx.activeTab === 'procurement-inventory' &&
            ctx.domEvents['proc_subtab_changed']?.payload?.subTab === 'orders',
          errorHint: 'Klik tab "PO & Penerimaan GRN" untuk melihat Purchase Order & GRN.'
        })
      },
      {
        id: 'mod-12-s2',
        moduleId: 'mod-12',
        stepNumber: 2,
        title: 'Pahami Aturan Penerimaan Parsial & Catat PO/GRN',
        bhumiNarration: 'Prinsip penting gudang: jangan mencatat seluruh barang telah diterima apabila jumlah fisik yang datang belum lengkap (misalnya dipesan 1.000 unit, baru tiba 800 unit dan sisa 200 belum tiba), karena waktu penerimaan fisik memengaruhi pengakuan persediaan! Di versi SPECTRA saat ini, pencatatan selisih qty parsial menggunakan temuan QC/Discrepancy sedangkan "Terima Barang (GRN)" memperbarui stok penuh PO setelah barang lengkap. Cobalah terbitkan PO baru (jika proyek A.4) atau periksa baris PO yang ada.',
        bhumiPose: 'thinking',
        targetTab: 'procurement-inventory',
        targetSelector: '[data-tour="proc-po-submit-btn"]',
        instruction: 'Isi Vendor/SKU di form PO lalu klik "Terbitkan Purchase Order", atau klik "Terima Barang (GRN)" pada PO yang tersedia.',
        exampleData: ['SKU: MAT-B12 | Qty: 100 | Harga/Unit: 1600000 | Pembayaran: Utang (20001)'],
        successConditionText: 'Daftar PO bertambah atau status GRN diperbarui pada workspace demo.',
        resultExplanation: 'PO tercatat rapi tanpa auto-posting ganda sebelum tombol "Posting ke Jurnal" ditekan.',
        errorExplanation: 'Tambahkan minimal 1 baris item SKU ("+ Baris") lalu klik "Terbitkan Purchase Order" (pastikan proyek aktif sudah disetujui CEO).',
        requiresAction: true,
        validate: (ctx) => ({
          passed:
            ctx.procurementWorkspace.orders.length > ctx.baselineSnapshot.orderCount ||
            ctx.procurementWorkspace.orders.some(o => o.status === 'RECEIVED'),
          errorHint: 'Buat 1 PO baru (+ Baris lalu Terbitkan Purchase Order) atau proses Terima Barang (GRN) jika tersedia.'
        })
      }
    ],
    userGuideSections: {
      overview: 'Mengelola penerbitan Purchase Order ke vendor dan pencatatan Goods Receipt Note (GRN) untuk menambah persediaan.',
      whenToUse: 'Setelah proyek memperoleh Persetujuan Final CEO (tahap A.4) dan saat pengiriman dari vendor tiba di gudang.',
      steps: [
        'Buka tab "PO & Penerimaan GRN".',
        'Pilih vendor, metode pembayaran (Utang 20001 / Kas 10001), dan tambahkan baris SKU (+ Baris).',
        'Klik "Terbitkan Purchase Order".',
        'Saat fisik barang tiba sesuai kelengkapan, klik "Terima Barang (GRN)" -> opsional "Posting ke Jurnal".'
      ],
      exampleInput: 'PO 100 unit SKU MAT-B12 ke Toko Sumber Perlengkapan.',
      expectedResult: 'PO terbit dan setelah GRN diterima, stok masuk ke gudang dengan Moving Average Cost terbaru.',
      commonMistakes: [
        'Menerbitkan PO sebelum proyek memiliki persetujuan sah CEO.',
        'Melakukan posting ke jurnal dua kali (sistem memiliki proteksi anti double-post).'
      ],
      securityWarning: 'Catatan antarmuka aktual: fitur split-qty langsung per tombol GRN belum tersedia; catat kekurangan fisik barang lewat QC & Klaim sebelum GRN penuh.'
    }
  },
  {
    id: 'mod-13',
    code: 'MODUL 13',
    level: 3,
    levelTitle: 'Procurement & Inventory',
    title: 'Tracking & Multi-Warehouse (Latihan 100 Unit A -> D)',
    summary: 'Mempraktikkan transfer antar-gudang 2 tahap: Dispatch 100 unit dari Gudang A (400->300, In Transit 100) lalu Receive di Gudang D (0->100, Total tetap 1.000 unit).',
    estimatedMinutes: 7,
    targetTab: 'procurement-tracking',
    relatedVideoId: 'vid-03',
    objectives: [
      'Memahami perbedaan Stok Tersedia (Available) dan Barang Dalam Perjalanan (In Transit).',
      'Mempraktikkan Dispatch dan Receive 100 unit dari Gudang A ke Gudang D dengan invarian total 1.000 unit.',
      'Memahami mengapa transfer melebihi stok tersedia ditolak sistem.'
    ],
    keyTakeaways: [
      'Transfer internal antar-gudang tidak menambah atau mengurangi total persediaan perusahaan (tetap 1.000 unit).',
      'Proteksi over-dispatch mencegah stok gudang asal menjadi negatif.'
    ],
    steps: [
      {
        id: 'mod-13-s1',
        moduleId: 'mod-13',
        stepNumber: 1,
        title: 'Latihan Dispatch 100 Unit dari Gudang A ke Gudang D',
        bhumiNarration: 'Lihat stok awal demo SKU MAT-B12: Gudang A = 400 unit, Gudang B = 350 unit, Gudang C = 250 unit, Gudang D = 0 unit (Total = 1.000 unit). Barang yang dikirim dari Gudang A belum boleh langsung menambah Gudang D sebelum tiba! Pilih Asal: Gudang A, Tujuan: Gudang D, Qty: 100, lalu klik "Eksekusi Dispatch (In-Transit)". Jika Anda mengisi >400, sistem otomatis menolaknya.',
        bhumiPose: 'guiding',
        targetTab: 'procurement-tracking',
        targetSelector: '[data-tour="wh-dispatch-btn"]',
        instruction: 'Di Tracking & Gudang, pilih Gudang Asal = Gudang A, Gudang Tujuan = Gudang D, Qty = 100, lalu klik "Eksekusi Dispatch (In-Transit)".',
        exampleData: [
          'Asal: Gudang A (400 -> 300)',
          'Tujuan: Gudang D (masih 0 saat In Transit)',
          'Qty: 100 -> In Transit = 100 | Total Perusahaan = tetap 1.000'
        ],
        successConditionText: 'Transfer IN_TRANSIT tercipta, stok Gudang A berkurang 100 (menjadi 300), In Transit = 100, total tetap 1.000.',
        resultExplanation: 'Barang sudah meninggalkan gudang asal, tetapi belum diterima oleh gudang tujuan. Oleh karena itu, barang tercatat sebagai In Transit.',
        errorExplanation: 'Pastikan Gudang Asal (Gudang A) berbeda dengan Tujuan (Gudang D) dan Qty = 100 (<= 400).',
        requiresAction: true,
        validate: (ctx) => {
          const hasInTransit = ctx.procurementWorkspace.transfers.some(
            t => t.status === 'IN_TRANSIT' && t.fromWarehouseId === 'wh-a' && t.toWarehouseId === 'wh-d' && t.qtyDispatched === 100
          );
          const inTransitDiff =
            ctx.procurementWorkspace.warehouseStocks.reduce((s, x) => s + x.inTransitOutQty, 0) >
            ctx.baselineSnapshot.inTransitStock;
          return {
            passed: hasInTransit || inTransitDiff,
            errorHint: 'Pilih Asal: Gudang A, Tujuan: Gudang D, Jumlah: 100, lalu klik "Eksekusi Dispatch (In-Transit)".'
          };
        }
      },
      {
        id: 'mod-13-s2',
        moduleId: 'mod-13',
        stepNumber: 2,
        title: 'Latihan Receive 100 Unit di Gudang D',
        bhumiNarration: 'Sekarang barang fisik telah tiba di Gudang D! Periksa tabel Status Transfer Antar-Gudang dan klik tombol hijau "Konfirmasi Receive" pada baris transfer berstatus IN_TRANSIT.',
        bhumiPose: 'celebration',
        targetTab: 'procurement-tracking',
        targetSelector: '[data-tour="wh-receive-btn"]',
        instruction: 'Klik tombol "Konfirmasi Receive" pada tiket transfer Gudang A -> Gudang D di tabel Status Transfer.',
        exampleData: [
          'Hasil Akhir: Gudang A=300, B=350, C=250, D=100, In Transit=0, Total Perusahaan=1.000 unit.'
        ],
        successConditionText: 'Transfer berstatus RECEIVED, Gudang D bertambah 100, In Transit kembali 0, total tetap 1.000 unit.',
        resultExplanation: 'Perpindahan barang telah selesai. Total persediaan perusahaan tidak bertambah atau berkurang karena ini merupakan transfer internal.',
        errorExplanation: 'Klik tombol "Konfirmasi Receive" pada baris transfer IN_TRANSIT.',
        requiresAction: true,
        validate: (ctx) => {
          const dStock = ctx.procurementWorkspace.warehouseStocks
            .filter(s => s.warehouseId === 'wh-d')
            .reduce((sum, s) => sum + (Number(s.availableQty) || 0), 0);
          const inTransitNow = ctx.procurementWorkspace.warehouseStocks
            .reduce((sum, s) => sum + (Number(s.inTransitOutQty) || 0), 0);
          const receivedDone = ctx.procurementWorkspace.transfers.some(
            t => t.status === 'RECEIVED' && t.fromWarehouseId === 'wh-a' && t.toWarehouseId === 'wh-d'
          );
          return {
            passed: receivedDone && dStock >= 100 && inTransitNow === 0,
            errorHint: 'Tekan tombol "Konfirmasi Receive" pada baris transfer Gudang A -> Gudang D (IN_TRANSIT).'
          };
        }
      }
    ],
    userGuideSections: {
      overview: 'Mengelola master gudang dinamis tanpa batas jumlah serta transfer stok antar-gudang 2 tahap (Dispatch -> In Transit -> Receive).',
      whenToUse: 'Saat mengirim stok antar-cabang atau ke gudang proyek site tanpa mengubah nilai persediaan total perusahaan.',
      steps: [
        'Buka Tracking & Gudang.',
        'Pilih Gudang Asal, Gudang Tujuan, SKU, dan jumlah pengiriman.',
        'Klik "Eksekusi Dispatch (In-Transit)" -> status masuk IN_TRANSIT.',
        'Setelah barang fisik tiba di lokasi tujuan, klik "Konfirmasi Receive".'
      ],
      exampleInput: 'Dispatch 100 unit MAT-B12 dari Gudang A (400) ke Gudang D (0), lalu Receive 100 unit.',
      expectedResult: 'A=300, B=350, C=250, D=100, In Transit=0, Total persediaan=1.000 unit.',
      commonMistakes: [
        'Menginput qty transfer melebihi Available stok gudang asal.',
        'Memilih gudang asal dan gudang tujuan yang sama.'
      ],
      securityWarning: 'Gudang yang sudah memiliki histori transaksi tidak dihapus melainkan dinonaktifkan demi integritas audit.'
    }
  },
  {
    id: 'mod-14',
    code: 'MODUL 14',
    level: 3,
    levelTitle: 'Procurement & Inventory',
    title: 'Additional Costs, Quality Control & Claims (FORM 002)',
    summary: 'Mempraktikkan pencatatan biaya tambahan logistik Rp2.000.000 dan 2 unit kerusakan barang, serta membedakan diajukan vs disetujui vs dibayar/diterima.',
    estimatedMinutes: 6,
    targetTab: 'procurement-inventory',
    relatedVideoId: 'vid-03',
    objectives: [
      'Membedakan biaya diajukan vs disetujui vs aktual, serta klaim diajukan vs diterima kas.',
      'Mencatat biaya tambahan logistik Rp2.000.000 dan laporan QC/Klaim untuk 2 unit rusak.'
    ],
    keyTakeaways: [
      'Biaya yang diajukan belum tentu sudah dibayar; klaim yang disetujui juga belum tentu sudah diterima sebagai uang kas.',
      'Tidak semua biaya tambahan otomatis dianggap HPP tanpa dasar & persetujuan akuntansi yang sah.'
    ],
    steps: [
      {
        id: 'mod-14-s1',
        moduleId: 'mod-14',
        stepNumber: 1,
        title: 'Catat Biaya Tambahan Logistik Rp2.000.000 & Temuan QC 2 Unit Rusak',
        bhumiNarration: 'Biaya yang diajukan belum tentu sudah dibayar. Klaim yang diajukan juga belum tentu sudah diterima sebagai uang. SPECTRA harus membedakan setiap kondisi tersebut! Buka tab "Biaya Tambahan, QC & Klaim (FORM 002)" lalu catat biaya tambahan logistik Rp2.000.000 beserta alasan & bukti, serta catat inspeksi QC/klaim atas 2 unit rusak.',
        bhumiPose: 'thinking',
        targetTab: 'procurement-inventory',
        targetSelector: '[data-tour="proc-tab-costs"]',
        instruction: 'Klik tab "Biaya Tambahan, QC & Klaim (FORM 002)" -> tambahkan 1 Biaya Tambahan (mis. Logistik/Demurrage 2000000) ATAU 1 Catatan QC / Klaim 2 unit rusak.',
        exampleData: [
          'Biaya: Demurrage / Logistik Tambahan | Nominal: 2000000 | Alasan: Penambahan waktu angkut',
          'QC/Klaim: 2 unit rusak saat pengiriman'
        ],
        successConditionText: 'Tercatat penambahan biaya tambahan atau laporan QC/klaim pada proyek demo.',
        resultExplanation: 'Data tambahan logistik & klaim kini tercatat dengan status eksplisit (diajukan / disetujui / aktual / menunggu kas), bukan asumsi otomatis.',
        errorExplanation: 'Buka tab "Biaya Tambahan, QC & Klaim (FORM 002)" lalu simpan minimal 1 biaya tambahan atau temuan QC/klaim.',
        requiresAction: true,
        validate: (ctx) => {
          const costs = ctx.procurementWorkspace.projects.reduce((s, p) => s + p.additionalCosts.length, 0);
          const qcs = ctx.procurementWorkspace.projects.reduce((s, p) => s + p.additionalCosts.filter(c => ['DAMAGE', 'SHORTAGE', 'REPAIR', 'RETURN_SUPPLIER'].includes(c.category)).length, 0);
          const claims = ctx.procurementWorkspace.projects.reduce((s, p) => s + p.additionalCosts.filter(c => Number(c.claimProposedIdr || 0) > 0).length, 0);
          return {
            passed:
              costs > ctx.baselineSnapshot.additionalCostCount ||
              qcs > ctx.baselineSnapshot.qcCount ||
              claims > ctx.baselineSnapshot.claimCount,
            errorHint: 'Buka tab "Biaya Tambahan, QC & Klaim (FORM 002)" dan kirim 1 form biaya tambahan (Rp2.000.000) atau QC/Klaim.'
          };
        }
      }
    ],
    userGuideSections: {
      overview: 'Modul pengendalian biaya tak terduga (FORM 002), pemeriksaan kualitas (QC), dan pelacakan klaim ke supplier/ekspedisi.',
      whenToUse: 'Saat muncul biaya tambahan di luar anggaran awal atau ditemukan barang cacat/rusak saat penerimaan.',
      steps: [
        'Buka tab "Biaya Tambahan, QC & Klaim (FORM 002)".',
        'Isi jenis biaya, nominal, alasan, dan lampiran referensi bukti.',
        'Catat laporan QC (jumlah rusak/cacat) dan ajukan klaim ke supplier bila relevan.',
        'Bedakan status klaim/biaya disetujui dengan tanggal uang benar-benar diterima/dibayar.'
      ],
      exampleInput: 'Biaya logistik tambahan Rp2.000.000 & QC 2 unit rusak.',
      expectedResult: 'Riwayat biaya & klaim tersimpan pada Single Project ID dengan pelacakan status terpisah.',
      commonMistakes: [
        'Menganggap klaim kerusakan yang disetujui supplier otomatis menambah saldo Kas padahal uang belum ditransfer.'
      ],
      securityWarning: 'Seluruh biaya tambahan wajib memiliki otorisasi berjenjang sesuai SOP 0001-FORM-FNC-002.'
    }
  },
  {
    id: 'mod-15',
    code: 'MODUL 15',
    level: 3,
    levelTitle: 'Procurement & Inventory',
    title: 'Penagihan, Piutang >45 Hari & Serah Terima (FORM 004 & 005)',
    summary: 'Mengelola invoice proyek, pembayaran sebagian (contoh tagihan Rp222jt, bayar Rp100jt, sisa Rp122jt), eskalasi piutang >45 hari, serta BAST FORM 005.',
    estimatedMinutes: 6,
    targetTab: 'procurement-billing',
    relatedVideoId: 'vid-03',
    objectives: [
      'Membedakan penerbitan invoice, pembayaran sebagian, pelunasan piutang, dan serah terima tanggungjawab.',
      'Mempraktikkan pencatatan pembayaran cicilan / eskalasi piutang >45 hari dan penerbitan BAST FORM 005.'
    ],
    keyTakeaways: [
      'Pembayaran sebagian menjadikan status Belum Lunas dan menyisakan piutang yang akurat (mis. Rp222jt - Rp100jt = Rp122jt).',
      'SOP Rev.1 Sec 5.6e mewajibkan eskalasi ke CEO apabila piutang belum lunas >45 hari setelah barang diterima pelanggan.'
    ],
    steps: [
      {
        id: 'mod-15-s1',
        moduleId: 'mod-15',
        stepNumber: 1,
        title: 'Catat Pembayaran Sebagian / Eskalasi Piutang & Serah Terima (BAST)',
        bhumiNarration: 'Lihat modul "Penagihan & Serah Terima": tersedia invoice proyek dengan data subtotal Pre-PPN, PPN Keluaran, jatuh tempo, dan status pengiriman ke pelanggan. Contoh pemahaman saldo: jika total tagihan Rp222.000.000 dan diterima Rp100.000.000, maka sisa piutang Rp122.000.000. Pelanggan telah melakukan pembayaran sebagian. Karena itu, status tagihan belum lunas. Di proyek demo PRJ-202612-001 juga terdapat peringatan piutang >45 hari! Cobalah catat 1 pembayaran demo ATAU catat eskalasi CFO->CEO / terbitkan FORM 005.',
        bhumiPose: 'guiding',
        targetTab: 'procurement-billing',
        targetSelector: '[data-tour="billing-invoice-card"]',
        instruction: 'Pada halaman Penagihan & Serah Terima, lakukan salah satu tindakan demo aman: catat pembayaran demo (+ Catat Pembayaran), ATAU catat eskalasi >45 hari, ATAU terbitkan FORM 005 BAST.',
        exampleData: [
          'Contoh konsep piutang: Tagihan Rp222.000.000 - Bayar Rp100.000.000 = Sisa Piutang Rp122.000.000',
          'Demo PRJ-202612-001: masukkan Nominal Bayar mis. 50000000 dan Ref "TRF-DEMO-01"'
        ],
        successConditionText: 'Tercatat pembayaran demo, eskalasi piutang, atau penerbitan FORM 005 pada proyek demo.',
        resultExplanation: 'Hebat! Anda memahami bahwa penagihan (FORM 004), pencatatan pembayaran, eskalasi >45 hari, dan BAST serah terima (FORM 005) adalah kejadian akuntansi & hukum terpisah.',
        errorExplanation: 'Jalankan aksi pencatatan pembayaran, eskalasi CFO->CEO, atau penerbitan FORM 005 di halaman Penagihan & Serah Terima.',
        requiresAction: true,
        validate: (ctx) => {
          const pays = ctx.procurementWorkspace.projects.reduce((s, p) => s + (p.invoice?.payments.length || 0), 0);
          const handovers = ctx.procurementWorkspace.projects.filter(p => p.handoverStatus === 'ISSUED_ARCHIVED').length;
          const escalated = ctx.procurementWorkspace.projects.some(p => Boolean(p.invoice?.escalatedToCeoAt));
          return {
            passed:
              pays > ctx.baselineSnapshot.paymentCount ||
              handovers > ctx.baselineSnapshot.handoverIssuedCount ||
              escalated,
            errorHint: 'Pada halaman Penagihan & Serah Terima, catat 1 pembayaran demo, tekan Eskalasi >45 hari, atau Terbitkan FORM 005.'
          };
        }
      }
    ],
    userGuideSections: {
      overview: 'Mengelola Invoice Penjualan (FORM 004), pemantauan sisa piutang, eskalasi macet >45 hari, dan Letter of Transfer of Responsibility (FORM 005).',
      whenToUse: 'Saat menagih pelanggan proyek, memantau cicilan pembayaran, dan menandatangani/mengarsipkan serah terima barang.',
      steps: [
        'Buka Penagihan & Serah Terima dan pilih proyek aktif.',
        'Terbitkan Invoice + Snapshot FORM 004 bila belum ada.',
        'Catat pembayaran tiap kali transfer pelanggan masuk agar sisa piutang terhitung otomatis.',
        'Jika >45 hari sejak barang diterima dan belum lunas, klik Eskalasi Resmi CFO -> CEO.',
        'Isi penerima sah dan klik Terbitkan & Arsipkan FORM 005 untuk serah terima.'
      ],
      exampleInput: 'Bayar sebagian Rp100.000.000 atas tagihan Rp222.000.000 -> Sisa Rp122.000.000 (Belum Lunas).',
      expectedResult: 'Status piutang dan draf jurnal penjualan/pelunasan terbentuk tanpa mencampur kas yang belum diterima.',
      commonMistakes: [
        'Menganggap penerbitan Invoice langsung menambah saldo Kas.',
        'Mengirim tagihan atau mencetak BAST dengan tanda tangan direksi palsu.'
      ],
      securityWarning: 'Jangan pernah menerbitkan atau mengirim invoice percobaan ke kontak pelanggan Production yang sebenarnya.'
    }
  },
  {
    id: 'mod-16',
    code: 'MODUL 16',
    level: 3,
    levelTitle: 'Procurement & Inventory',
    title: 'Lima Formulir Resmi Procurement (FORM 001–005)',
    summary: 'Mengenal kelima formulir resmi perusahaan, tahapan SOP masing-masing, snapshot immutable, dan ekspor dokumen tanpa tanda tangan otomatis palsu.',
    estimatedMinutes: 5,
    targetTab: 'procurement-inventory',
    relatedVideoId: 'vid-03',
    objectives: [
      'Menghafal fungsi & tahap SOP untuk FORM 001, 002, 003, 004, dan 005.',
      'Menerbitkan snapshot immutable di Mode Demo serta mengekspor format HTML/XLSX resmi.'
    ],
    keyTakeaways: [
      'Snapshot yang sudah diterbitkan bersifat immutable (terkunci di versi terbitnya meskipun master data proyek berubah di kemudian hari).',
      'SPECTRA sengaja mengosongkan tanda tangan direksi otomatis agar tetap memerlukan pengesahan manusia yang sah.'
    ],
    steps: [
      {
        id: 'mod-16-s1',
        moduleId: 'mod-16',
        stepNumber: 1,
        title: 'Terbitkan Snapshot & Tinjau FORM 001–005',
        bhumiNarration: 'Lima formulir resmi SPECTRA: (1) FORM 001 Preliminary Planning (Tahap A.1–A.2), (2) FORM 002 Additional Costs Approval (Saat ada biaya tambahan), (3) FORM 003 Purchasing Approval (Tahap A.3), (4) FORM 004 Invoice (Tahap B.6), dan (5) FORM 005 Letter of Transfer of Responsibility / Serah Terima (Tahap B.7). Buka tab "5 Formulir Resmi & Snapshot" dan klik "Terbitkan Snapshot" pada salah satu formulir untuk melihat arsip immutable.',
        bhumiPose: 'celebration',
        targetTab: 'procurement-inventory',
        targetSelector: '[data-tour="proc-tab-forms"]',
        instruction: 'Buka tab "5 Formulir Resmi & Snapshot" di Pengadaan Barang lalu klik "Terbitkan Snapshot" (atau unduh HTML/XLSX) pada salah satu dari 5 formulir.',
        successConditionText: 'Snapshot formulir baru diterbitkan di Mode Demo.',
        resultExplanation: 'Snapshot resmi versi baru telah dikunci dengan stempel waktu & tanpa auto-signature palsu.',
        errorExplanation: 'Buka tab "5 Formulir Resmi & Snapshot" lalu tekan tombol "Terbitkan Snapshot" pada salah satu formulir.',
        requiresAction: true,
        validate: (ctx) => ({
          passed:
            ctx.procurementWorkspace.projects.reduce((s, p) => s + p.issuedForms.length, 0) >
            ctx.baselineSnapshot.formSnapshotsCount,
          errorHint: 'Klik tab "5 Formulir Resmi & Snapshot" lalu tekan "Terbitkan Snapshot" pada FORM 001/002/003/004/005.'
        })
      }
    ],
    userGuideSections: {
      overview: 'Menyediakan generator resmi HTML & XLSX untuk 5 formulir keuangan SOP PT Nirwana Bhumi Energi (0001-FORM-FNC-001 s.d. 005).',
      whenToUse: 'Untuk audit internal, persetujuan formal, penagihan pelanggan, dan berita acara serah terima.',
      steps: [
        'Buka tab "5 Formulir Resmi & Snapshot".',
        'Klik "Terbitkan Snapshot" untuk membekukan versi resmi dokumen saat ini.',
        'Unduh HTML (cetak PDF) atau XLSX untuk didistribusikan dan ditandatangani manual.'
      ],
      exampleInput: 'Terbitkan Snapshot FORM 001 pada PRJ-202612-001.',
      expectedResult: 'Versi snapshot V1/V2/... tampil dengan timestamp tanpa stempel tanda tangan palsu.',
      commonMistakes: [
        'Mengedit data proyek tanpa menerbitkan ulang snapshot formulir terbaru.'
      ],
      securityWarning: 'Dilarang menambahkan gambar tanda tangan direksi secara otomatis atau menggunakan formulir demo sebagai dokumen hukum asli.'
    }
  }
];
