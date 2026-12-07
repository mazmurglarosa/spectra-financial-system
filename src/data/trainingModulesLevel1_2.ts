import { TrainingModule } from '../types/training';

export const TRAINING_MODULES_LEVEL_1_2: TrainingModule[] = [
  {
    id: 'mod-01',
    code: 'MODUL 01',
    level: 1,
    levelTitle: 'SPECTRA Fundamentals',
    title: 'Pengenalan SPECTRA & Isolasi Mode Demo',
    summary: 'Mengenal arsitektur SPECTRA, navigasi Desktop & Mobile, menu akun, Mode Demo vs Production, Learning Center, diagnostik sistem, dan Reset Data Demo.',
    estimatedMinutes: 4,
    targetTab: 'dashboard',
    relatedVideoId: 'vid-01',
    objectives: [
      'Memahami fungsi utama SPECTRA sebagai sistem keuangan dan procurement terpadu.',
      'Membedakan lingkungan Production (data perusahaan resmi) dan Mode Demo (sandbox latihan).',
      'Mengenali navigasi utama, status keseimbangan neraca, Learning Center BHUMI, dan Reset Data Demo.'
    ],
    keyTakeaways: [
      'Data latihan di Mode Demo disimpan terpisah di browser (spectra_demo_*) dan tidak pernah masuk ke pembukuan resmi PT Nirwana Bhumi Energi.',
      'Tombol Reset Data Demo & Muat Ulang Data Contoh mengembalikan simulasi kapan saja tanpa memengaruhi Production.'
    ],
    steps: [
      {
        id: 'mod-01-s1',
        moduleId: 'mod-01',
        stepNumber: 1,
        title: 'Kenali Identitas Mode Demo vs Production',
        bhumiNarration: 'SPECTRA adalah sistem keuangan terintegrasi yang membantu perusahaan mencatat transaksi, mengelola pengadaan dan persediaan, memantau pajak, serta menyajikan laporan keuangan. Production digunakan untuk kegiatan perusahaan sebenarnya. Demo merupakan tempat berlatih. Data yang Anda masukkan selama latihan tidak boleh masuk ke pembukuan perusahaan.',
        bhumiPose: 'welcoming',
        targetTab: 'dashboard',
        targetSelector: '[data-tour="demo-banner"]',
        instruction: 'Perhatikan banner kuning di bagian atas layar ("MODE SIMULASI / DEMO KLIEN") serta tombol Reset Data Demo dan Muat Ulang Data Contoh.',
        exampleData: ['Status Aktif: PT Nusantara Solusi Digital (DEMO)'],
        successConditionText: 'Pengguna berada di Mode Demo terisolasi dan banner Demo terlihat.',
        resultExplanation: 'Selama banner kuning Mode Demo aktif, seluruh penyimpanan lokal memakai ruang simulasi terpisah sehingga aman bagi pembukuan perusahaan.',
        errorExplanation: 'Pastikan Anda mengakses SPECTRA melalui "Masuk Mode Demo Klien".',
        requiresAction: false,
        validate: (ctx) => ({
          passed: ctx.isDemoMode,
          reason: ctx.isDemoMode ? 'Mode Demo aktif.' : 'Bukan dalam Mode Demo.'
        })
      },
      {
        id: 'mod-01-s2',
        moduleId: 'mod-01',
        stepNumber: 2,
        title: 'Kenali Navigasi, Learning Center & Bantuan Diagnostik',
        bhumiNarration: 'Di sebelah kiri pada desktop (atau tombol Menu & Bottom Navigation di ponsel), tersedia kelompok menu: Dashboard, Buku Besar & Jurnal (termasuk Auto Record), Laporan Keuangan, serta Procurement & Inventory. Di sidebar atas juga terdapat indikator status koneksi sistem (bantuan diagnostik) dan akses ke Learning Center BHUMI.',
        bhumiPose: 'guiding',
        targetTab: 'dashboard',
        targetSelector: '[data-tour="sidebar-nav"]',
        instruction: 'Arahkan perhatian ke daftar menu navigasi dan pastikan Anda berada pada halaman Dashboard untuk melanjutkan.',
        successConditionText: 'Halaman Dashboard terbuka aktif.',
        resultExplanation: 'Anda telah mengenali seluruh titik kendali utama SPECTRA: navigasi modul, menu akun di footer sidebar, Learning Center BHUMI, status keseimbangan di header atas, serta tombol Reset Data Demo.',
        errorExplanation: 'Klik menu Dashboard pada sidebar atau Bottom Navigation.',
        requiresAction: true,
        validate: (ctx) => ({
          passed: ctx.activeTab === 'dashboard',
          errorHint: 'Buka halaman Dashboard melalui menu Dashboard terlebih dahulu.'
        })
      }
    ],
    userGuideSections: {
      overview: 'Modul pengenalan untuk memahami perbedaan lingkungan Production vs Mode Demo serta letak menu utama SPECTRA di layar desktop maupun mobile.',
      whenToUse: 'Digunakan oleh pengguna baru saat pertama kali membuka SPECTRA Mode Demo.',
      steps: [
        'Masuk ke Mode Demo Klien dari layar login.',
        'Pastikan banner Mode Simulasi / Demo Klien tampil di bagian atas.',
        'Telusuri menu Sidebar (desktop) atau Bottom Nav & tombol Menu (mobile).',
        'Kenali tombol Diagnostik Koneksi di kiri atas sidebar, Mode Panduan di header, dan Reset Data Demo.'
      ],
      exampleInput: 'Tidak diperlukan input data; cukup menavigasi menu Dashboard.',
      expectedResult: 'Pengguna memahami bahwa seluruh praktik di Mode Demo aman bagi data resmi PT Nirwana Bhumi Energi.',
      commonMistakes: [
        'Mengira angka simulasi di Mode Demo adalah saldo resmi perusahaan.',
        'Lupa bahwa Reset Data Demo hanya mereset browser demo, bukan database Production.'
      ],
      securityWarning: 'Jangan pernah menguji transaksi fiktif pada akun Production. Gunakan Mode Demo atau Learning Center untuk berlatih.'
    }
  },
  {
    id: 'mod-02',
    code: 'MODUL 02',
    level: 1,
    levelTitle: 'SPECTRA Fundamentals',
    title: 'Memahami Dashboard Keuangan',
    summary: 'Membaca arti, sumber data, dan dampak transaksi pada KPI Saldo Kas, Total Aset, Kewajiban & Ekuitas, Pendapatan, Beban, Grafik 5 Pilar, dan Transaksi Terakhir.',
    estimatedMinutes: 5,
    targetTab: 'dashboard',
    relatedVideoId: 'vid-01',
    objectives: [
      'Membaca ringkasan KPI pada Dashboard secara akurat.',
      'Mengetahui sumber akun COA dan bagaimana transaksi memengaruhi setiap kartu KPI.',
      'Membuka rincian transaksi atau laporan dari kartu/tautan interaktif pada Dashboard.'
    ],
    keyTakeaways: [
      'Kartu KPI pada Mode Demo menampilkan angka contoh sintetis yang berubah seketika setiap kali transaksi latihan disimpan.',
      'Anda dapat menekan Lihat Jurnal / Lihat Semua atau kartu cepat di hero Dashboard untuk memeriksa rincian angka.'
    ],
    steps: [
      {
        id: 'mod-02-s1',
        moduleId: 'mod-02',
        stepNumber: 1,
        title: 'Baca Kartu KPI & Grafik 5 Pilar Keuangan',
        bhumiNarration: 'Dashboard merupakan ringkasan kondisi keuangan perusahaan. Anda tidak perlu membuka setiap transaksi untuk melihat gambaran umum. Perhatikan KPI aktual di layar: Total Transaksi Terdaftar, Saldo Kas Utama (akun 10001), Total Aset, Kewajiban & Ekuitas, Total Pendapatan, Total Beban, Rasio Kesehatan Keuangan, Grafik Tren 5 Pilar, dan Transaksi Terakhir. Angka contoh pada Mode Demo ini hanya simulasi latihan.',
        bhumiPose: 'guiding',
        targetTab: 'dashboard',
        targetSelector: '[data-tour="dashboard-kpis"]',
        instruction: 'Tinjau kartu-kartu KPI di kolom kiri Dashboard serta Grafik Tren Dinamika 5 Pilar Keuangan di sebelah kanan.',
        exampleData: [
          'Saldo Kas Utama: sumber dari akun Kas (10001).',
          'Total Aset = Kewajiban & Ekuitas (neraca seimbang).',
          'Pendapatan vs Beban menentukan Laba Bersih di grafik & kartu.'
        ],
        successConditionText: 'Pengguna berada di halaman Dashboard meninjau KPI dan grafik.',
        resultExplanation: 'Setiap transaksi baru akan langsung menggeser Saldo Kas/Piutang/Utang serta garis pada Grafik 5 Pilar secara otomatis.',
        errorExplanation: 'Pastikan halaman Dashboard sedang terbuka.',
        requiresAction: false,
        validate: (ctx) => ({ passed: ctx.activeTab === 'dashboard' })
      },
      {
        id: 'mod-02-s2',
        moduleId: 'mod-02',
        stepNumber: 2,
        title: 'Buka Rincian Transaksi atau Laporan dari Dashboard',
        bhumiNarration: 'Sebagian KPI dan panel Dashboard bersifat interaktif: Anda dapat menekan tombol "Lihat Jurnal" pada kartu Total Transaksi Terdaftar, "Lihat Semua" pada Transaksi Terakhir, atau 4 tombol cepat di banner atas (Laporan Sederhana, Laporan Resmi, Quick Report, Analisis Rasio). Silakan klik salah satunya sekarang untuk memeriksa detailnya.',
        bhumiPose: 'guiding',
        targetTab: 'dashboard',
        targetSelector: '[data-tour="dashboard-lihat-jurnal"]',
        instruction: 'Klik "Lihat Jurnal", "Lihat Semua", atau salah satu tombol laporan di banner Dashboard (mis. Quick Report / Laporan Sederhana).',
        successConditionText: 'Pengguna berhasil berpindah ke tampilan detail transaksi/laporan (Jurnal Umum, Quick Report, Laporan Sederhana, Resmi, atau Rasio).',
        resultExplanation: 'Bagus! Anda baru saja melihat bagaimana ringkasan di Dashboard terhubung langsung ke bukti transaksi & laporan detail di baliknya.',
        errorExplanation: 'Klik salah satu tautan "Lihat Jurnal", "Lihat Semua", atau tombol cepat laporan di Dashboard.',
        requiresAction: true,
        validate: (ctx) => ({
          passed: ['journals', 'simple-reports', 'psak-report', 'quick-report', 'ratios'].includes(ctx.activeTab),
          errorHint: 'Tekan tombol "Lihat Jurnal" atau salah satu tombol laporan di Dashboard untuk memeriksa rincian.'
        })
      }
    ],
    userGuideSections: {
      overview: 'Dashboard menyajikan ringkasan real-time posisi aset, kas, kewajiban, ekuitas, pendapatan, beban, rasio likuiditas, tren grafik 5 pilar, serta 5 transaksi terbaru.',
      whenToUse: 'Setiap kali memantau kesehatan keuangan singkat sebelum menelusuri buku besar atau laporan resmi.',
      steps: [
        'Periksa pill status "Neraca Seimbang" pada header atas.',
        'Baca Saldo Kas Utama (akun 10001) dan Total Aset dibanding Kewajiban & Ekuitas.',
        'Amati Grafik Tren 5 Pilar (toggle garis dengan klik chip metrik di bawah grafik).',
        'Klik "Lihat Jurnal" atau 4 tombol ringkasan di banner untuk membuka detail angka.'
      ],
      exampleInput: 'Klik "Lihat Jurnal" atau tombol "Quick Report".',
      expectedResult: 'Aplikasi berpindah langsung ke rincian Jurnal Umum & AJP atau modul laporan yang dipilih.',
      commonMistakes: [
        'Menganggap total pendapatan pada kartu Dashboard sama dengan jumlah kas masuk tunai (pendapatan dapat berupa piutang).',
        'Mengira angka Demo adalah data Production.'
      ],
      securityWarning: 'Tombol Hapus (ikon tempat sampah) pada daftar Transaksi Terakhir menghapus baris pembukuan permanen jika dijalankan di akun Production.'
    }
  },
  {
    id: 'mod-03',
    code: 'MODUL 03',
    level: 2,
    levelTitle: 'Accounting & Financial Management',
    title: 'Cara Mencatat Transaksi melalui Auto Record (9 Langkah Wajib)',
    summary: 'Latihan langkah demi langkah mencatat pembelian perlengkapan kantor Rp500.000 melalui Auto Record Tahap 1, Koreksi Tahap 2, Jurnal Otomatis, hingga Jurnal Umum.',
    estimatedMinutes: 10,
    targetTab: 'auto-record',
    relatedVideoId: 'vid-02',
    objectives: [
      'Menjalankan siklus lengkap bukti transaksi: Upload Bukti -> Ekstraksi -> Koreksi -> Penentuan POS & Akun -> Verifikasi Jurnal -> Simpan -> Cek Hasil.',
      'Memahami mengapa hasil pembacaan AI/OCR tetap wajib diperiksa manual sebelum posting.'
    ],
    keyTakeaways: [
      'Auto Record Tahap 1 & 2 menyiapkan data & arsip bukti tanpa langsung mengubah saldo buku besar sebelum jurnal disetujui di Jurnal Otomatis.',
      'Jurnal yang seimbang (Debit = Kredit) belum tentu benar jika pemilihan akunnya keliru.'
    ],
    steps: [
      {
        id: 'mod-03-s1',
        moduleId: 'mod-03',
        stepNumber: 1,
        title: 'Langkah 1 — Membuka Modul Auto Record',
        bhumiNarration: 'Setiap pengeluaran atau penerimaan perusahaan perlu memiliki bukti transaksi. SPECTRA membantu Anda membaca, memeriksa, dan menyiapkan pencatatan berdasarkan bukti tersebut. Mari berlatih mencatat pembelian perlengkapan kantor senilai Rp500.000 dibayar melalui bank. Silakan buka halaman Auto Record.',
        bhumiPose: 'guiding',
        targetTab: 'auto-record',
        targetSelector: '[data-tour="nav-auto-record"]',
        instruction: 'Klik menu Auto Record di sidebar (atau di Bottom Navigation pada mobile).',
        successConditionText: 'Halaman Auto Record aktif terbuka.',
        resultExplanation: 'Anda sudah berada di halaman Auto Record. Perhatikan bahwa proses terbagi menjadi 3 tab: Tahap 1 (Upload Bukti & POS), Tahap 2 (Koreksi & Spreadsheet), dan Arsip.',
        errorExplanation: 'Klik menu Auto Record pada navigasi untuk membuka halaman perekaman bukti.',
        requiresAction: true,
        validate: (ctx) => ({
          passed: ctx.activeTab === 'auto-record',
          errorHint: 'Silakan buka halaman Auto Record terlebih dahulu.'
        })
      },
      {
        id: 'mod-03-s2',
        moduleId: 'mod-03',
        stepNumber: 2,
        title: 'Langkah 2 — Upload / Pilih Bukti Transaksi Demo',
        bhumiNarration: 'Di Tahap 1, Anda dapat mengunggah foto nota, struk thermal, bukti transfer bank (JPG/PNG), maupun faktur PDF. Ingat bedanya: bukti pembayaran menunjukkan uang berpindah; struk/nota adalah bukti pembelian ritel; sedangkan invoice adalah dokumen tagihan. Untuk latihan aman tanpa kuota AI, klik "Contoh Resmi" atau unggah berkas simulasi.',
        bhumiPose: 'guiding',
        targetTab: 'auto-record',
        targetSelector: '[data-tour="ar-sample-btn"]',
        instruction: 'Pada bagian "3. Unggah Berkas Bukti Transaksi", klik tombol "Contoh Resmi (Nota Baut & PB1)" atau pilih berkas gambar/PDF latihan.',
        exampleData: [
          'Format didukung: JPG, PNG, PDF.',
          'Keterangan latihan: DATA DEMO Pembelian Perlengkapan Kantor Rp500.000'
        ],
        successConditionText: 'Gambar/berkas bukti transaksi atau contoh simulasi berhasil dimuat di Tahap 1.',
        resultExplanation: 'Bukti transaksi telah tampil di panel pratinjau kanan beserta nomor berkas otomatis (BT/....).',
        errorExplanation: 'Klik "Contoh Resmi" atau pilih berkas bukti agar pratinjau dokumen terisi.',
        requiresAction: true,
        validate: (ctx) => ({
          passed: Boolean(ctx.domEvents['ar_receipt_loaded'] && ctx.domEvents['ar_receipt_loaded'].at >= ctx.stepEnteredAt),
          errorHint: 'Klik tombol "Contoh Resmi" atau unggah file bukti transaksi pada Tahap 1.'
        })
      },
      {
        id: 'mod-03-s3',
        moduleId: 'mod-03',
        stepNumber: 3,
        title: 'Langkah 3 — Jalankan Ekstraksi / AI Scan Struk',
        bhumiNarration: 'SPECTRA mencoba membaca informasi dari bukti transaksi: Tanggal, Nama supplier, Keterangan, Nama barang, Jumlah barang, Harga satuan, Diskon, Pajak, dan Total transaksi. Namun, hasil pembacaan harus tetap diperiksa karena angka atau tulisan pada dokumen dapat terbaca keliru. Pada Mode Demo, tombol ekstraksi atau "Input Manual" berjalan aman memakai simulasi lokal.',
        bhumiPose: 'thinking',
        targetTab: 'auto-record',
        targetSelector: '[data-tour="ar-extract-btn"]',
        instruction: 'Klik tombol "Jalankan Ekstraksi AI & HTR (Lanjut ke Tahap 2)" untuk memproses bukti ke tahap koreksi.',
        successConditionText: 'Sistem berpindah ke Tahap 2: Koreksi & Spreadsheet dengan tabel item terisi.',
        resultExplanation: 'Ekstraksi berhasil dan Anda otomatis diarahkan ke Tahap 2 untuk membandingkan setiap angka dokumen.',
        errorExplanation: 'Tekan tombol "Jalankan Ekstraksi AI & HTR (Lanjut ke Tahap 2)".',
        requiresAction: true,
        validate: (ctx) => ({
          passed: Boolean(ctx.domEvents['ar_stage_change']?.payload?.stage === 'tahap2'),
          errorHint: 'Klik tombol ekstraksi atau tab Tahap 2 setelah memuat bukti.'
        })
      },
      {
        id: 'mod-03-s4',
        moduleId: 'mod-03',
        stepNumber: 4,
        title: 'Langkah 4 — Pemeriksaan & Koreksi Angka (Contoh Total Rp500.000)',
        bhumiNarration: 'Sekarang Anda berada di Tahap 2: Koreksi & Spreadsheet. Bandingkan angka pada dokumen asli dengan tabel item ekstraksi. Untuk skenario latihan kita ("Pembelian perlengkapan kantor senilai Rp500.000"), periksa nama item dan ubah total harga agar tepat Rp500.000 jika belum sesuai sebelum disimpan.',
        bhumiPose: 'thinking',
        targetTab: 'auto-record',
        targetSelector: '[data-tour="ar-tahap2-table"]',
        instruction: 'Ubah nominal / harga item pada tabel koreksi Tahap 2 sehingga Total Transaksi bernilai tepat Rp500.000 (atau periksa kecocokannya dengan skenario).',
        exampleData: [
          'Item: Perlengkapan Kantor (DATA DEMO)',
          'Qty: 1 | Harga/Total: 500000'
        ],
        successConditionText: 'Total nilai pada Tahap 2 terverifikasi sebesar Rp 500.000 (atau telah dikoreksi sesuai input).',
        resultExplanation: 'Angka dokumen dan tabel koreksi telah sesuai (Rp500.000). Data siap diteruskan untuk penentuan akun.',
        errorExplanation: 'Edit nominal item di tabel Tahap 2 hingga Total terhitung sebesar Rp500.000 (500000).',
        requiresAction: true,
        validate: (ctx) => {
          const totalChanged = ctx.domEvents['ar_total_updated']?.payload?.grandTotal;
          if (typeof totalChanged === 'number' && Math.round(totalChanged) === 500000) {
            return { passed: true };
          }
          return {
            passed: false,
            errorHint: 'Sesuaikan harga total pada item di tabel Tahap 2 menjadi 500000 (Rp 500.000).'
          };
        }
      },
      {
        id: 'mod-03-s5',
        moduleId: 'mod-03',
        stepNumber: 5,
        title: 'Langkah 5 — Menentukan Jenis Transaksi (Kode POS)',
        bhumiNarration: 'Pada SPECTRA Auto Record, jenis transaksi ditentukan lewat Kode POS di bagian atas (mis. POS [A] Pembelian Langsung untuk pengeluaran operasional/aset tunai-bank, dibanding penerimaan, pembelian kredit, pelunasan utang, atau penerimaan piutang). Pastikan jenis transaksi sesuai karena POS menentukan akun lawan otomatis.',
        bhumiPose: 'guiding',
        targetTab: 'auto-record',
        targetSelector: '[data-tour="ar-proceed-aj-btn"]',
        instruction: 'Pastikan transaksi pengeluaran perlengkapan kantor ini menggunakan POS [A] (Pembelian Langsung / Pengeluaran), lalu klik "Lanjutkan ke Jurnal Otomatis".',
        successConditionText: 'Pengguna meneruskan berkas Rp500.000 dari Auto Record ke halaman Jurnal Otomatis.',
        resultExplanation: 'Auto Record telah membungkus bukti & baris item ke dalam draf Jurnal Otomatis untuk ditinjau Debit/Kreditnya.',
        errorExplanation: 'Klik tombol "Lanjutkan ke Jurnal Otomatis" di bagian bawah Tahap 2 Auto Record.',
        requiresAction: true,
        validate: (ctx) => ({
          passed: ctx.activeTab === 'auto-journal',
          errorHint: 'Klik "Lanjutkan ke Jurnal Otomatis" agar berkas diteruskan ke review jurnal SAK.'
        })
      },
      {
        id: 'mod-03-s6',
        moduleId: 'mod-03',
        stepNumber: 6,
        title: 'Langkah 6 — Menentukan Akun Debit & Kredit (COA Demo)',
        bhumiNarration: 'Akun membantu SPECTRA mengetahui apakah uang digunakan untuk biaya, pembelian aset, pembayaran utang, atau kegiatan lainnya. Untuk latihan ini, perlengkapan langsung dibebankan: pilih akun Debit "50006 - Beban Perlengkapan Kantor" Rp500.000 dan Kredit "10001 - Kas" Rp500.000 (COA default SPECTRA menggunakan 10001 Kas untuk kas/bank operasional). Catatan: jika perlengkapan memenuhi kriteria pengakuan sebagai aset di neraca, akunya dapat dicatat ke 10006 Perlengkapan Kantor.',
        bhumiPose: 'guiding',
        targetTab: 'auto-journal',
        targetSelector: '[data-tour="aj-lines-editor"]',
        instruction: 'Pada panel Usulan Jurnal di Jurnal Otomatis, pastikan baris DEBIT memakai akun 50006 (Beban Perlengkapan Kantor) senilai 500000 dan baris KREDIT memakai akun 10001 (Kas) senilai 500000.',
        exampleData: [
          'DEBIT: 50006 - Beban Perlengkapan Kantor = 500000',
          'KREDIT: 10001 - Kas = 500000'
        ],
        successConditionText: 'Baris jurnal di Jurnal Otomatis memuat akun 50006 Debit 500.000 dan akun 10001 Kredit 500.000 dengan total seimbang.',
        resultExplanation: 'Pemilihan akun Debit (Beban Perlengkapan Kantor) dan Kredit (Kas) sudah tepat sesuai kebijakan latihan.',
        errorExplanation: 'Pilih akun 50006 pada baris Debit (500000) dan akun 10001 pada baris Kredit (500000) di Jurnal Otomatis.',
        requiresAction: true,
        validate: (ctx) => {
          const aj = ctx.domEvents['aj_lines_state']?.payload;
          if (!aj || !Array.isArray(aj.lines)) {
            return { passed: false, errorHint: 'Pastikan halaman Jurnal Otomatis terbuka dengan usulan jurnal.' };
          }
          const hasDebit50006 = aj.lines.some((l: any) => l.accountCode === '50006' && Number(l.debit) === 500000);
          const hasCredit10001 = aj.lines.some((l: any) => l.accountCode === '10001' && Number(l.credit) === 500000);
          if (hasDebit50006 && hasCredit10001 && aj.selisih === 0) {
            return { passed: true };
          }
          return {
            passed: false,
            errorHint: 'Atur dropdown baris Debit menjadi "50006 - Beban Perlengkapan Kantor" (500000) dan Kredit menjadi "10001 - Kas" (500000).'
          };
        }
      },
      {
        id: 'mod-03-s7',
        moduleId: 'mod-03',
        stepNumber: 7,
        title: 'Langkah 7 — Verifikasi Keseimbangan & Kebenaran Jurnal',
        bhumiNarration: 'Debit dan kredit harus memiliki total yang sama (Status: Seimbang Selisih Rp 0). Namun, jurnal yang seimbang belum tentu benar apabila pemilihan akunnya salah. Karena itu, periksa kembali akun (50006 vs 10001), nominal (Rp500.000), keterangan, dan nomor berkas BT/... sebelum menyetujui.',
        bhumiPose: 'thinking',
        targetTab: 'auto-journal',
        targetSelector: '[data-tour="aj-balance-bar"]',
        instruction: 'Verifikasi bahwa indikator Status bertuliskan "Status: Seimbang (Selisih Rp 0)" dan nominal Total Debit = Total Kredit = Rp 500.000.',
        successConditionText: 'Total Debit = Total Kredit = Rp 500.000 dan selisih Rp 0.',
        resultExplanation: 'Jurnal tervalidasi seimbang (Rp 500.000 / Rp 500.000) dan akun telah sesuai dengan bukti transaksi.',
        errorExplanation: 'Periksa kembali agar Total Debit sama dengan Total Kredit sehingga Selisih = Rp 0.',
        requiresAction: true,
        validate: (ctx) => {
          const aj = ctx.domEvents['aj_lines_state']?.payload;
          return {
            passed: Boolean(aj && aj.selisih === 0 && aj.totalDebit > 0),
            errorHint: 'Pastikan Total Debit = Total Kredit dan lebih besar dari Rp 0.'
          };
        }
      },
      {
        id: 'mod-03-s8',
        moduleId: 'mod-03',
        stepNumber: 8,
        title: 'Langkah 8 — Menyimpan Transaksi Demo ke Pembukuan',
        bhumiNarration: 'Di Jurnal Otomatis, tombol "Approve & Simpan ke Jurnal Umum" membukukan jurnal secara final ke daftar Jurnal Umum & AJP Mode Demo (berbeda dengan "Simpan Rekaman Saja" di Auto Record yang baru menyimpan draf arsip). Jangan membuat jurnal kedua jika sudah diposting! Sekarang klik "Approve & Simpan ke Jurnal Umum".',
        bhumiPose: 'guiding',
        targetTab: 'auto-journal',
        targetSelector: '[data-tour="aj-approve-btn"]',
        instruction: 'Klik tombol hijau "Approve & Simpan ke Jurnal Umum".',
        successConditionText: 'Jumlah transaksi pada state aplikasi bertambah minimal 1 dan memuat transaksi Rp500.000.',
        resultExplanation: 'Transaksi resmi demo berhasil dibukukan ke Jurnal Umum & Buku Besar lokal demo!',
        errorExplanation: 'Klik tombol "Approve & Simpan ke Jurnal Umum" untuk menyelesaikan penyimpanan.',
        requiresAction: true,
        validate: (ctx) => {
          const added = ctx.transactions.length > ctx.baselineSnapshot.txCount;
          const has500k = ctx.transactions.some(
            t => t.totalDebit === 500000 && t.lines.some(l => l.accountCode === '50006' || l.accountCode === '10006')
          );
          return {
            passed: added || has500k,
            errorHint: 'Tekan tombol "Approve & Simpan ke Jurnal Umum" agar transaksi tersimpan ke Jurnal Umum demo.'
          };
        }
      },
      {
        id: 'mod-03-s9',
        moduleId: 'mod-03',
        stepNumber: 9,
        title: 'Langkah 9 — Memeriksa Hasil di Jurnal Umum',
        bhumiNarration: 'Sekarang mari periksa transaksi yang baru Anda buat di Jurnal Umum & AJP. Perhatikan dampaknya terhadap sistem: saldo Kas berkurang Rp500.000, Beban Perlengkapan Kantor bertambah Rp500.000, serta Debit dan Kredit seimbang.',
        bhumiPose: 'celebration',
        targetTab: 'journals',
        targetSelector: '[data-tour="nav-journals"]',
        instruction: 'Buka menu Jurnal Umum & AJP untuk memastikan transaksi Rp500.000 telah tercatat di histori pembukuan demo.',
        successConditionText: 'Halaman Jurnal Umum & AJP terbuka dan transaksi baru tampil.',
        resultExplanation: 'Bagus! Anda telah berhasil mencatat transaksi pengeluaran perusahaan.',
        errorExplanation: 'Klik menu Jurnal Umum & AJP di navigasi.',
        requiresAction: true,
        validate: (ctx) => ({
          passed: ctx.activeTab === 'journals' && ctx.transactions.some(t => t.totalDebit === 500000),
          errorHint: 'Buka halaman Jurnal Umum & AJP untuk memeriksa hasil transaksi Rp 500.000 yang baru dicatat.'
        })
      }
    ],
    userGuideSections: {
      overview: 'Auto Record membantu mengekstrak bukti transaksi (nota, struk, bukti transfer, faktur) dan meneruskannya ke Jurnal Otomatis sebelum masuk ke Jurnal Umum.',
      whenToUse: 'Setiap kali ada bukti transaksi fisik atau PDF yang ingin dicatat tanpa mengetik ulang semua baris dari nol.',
      steps: [
        'Buka Auto Record -> Tahap 1: pilih kode POS dan keterangan.',
        'Unggah gambar/PDF bukti atau klik "Contoh Resmi" di Mode Demo.',
        'Klik "Jalankan Ekstraksi AI & HTR (Lanjut ke Tahap 2)".',
        'Koreksi angka/item jika ada selisih atau biaya admin bank yang belum terkonfirmasi.',
        'Klik "Lanjutkan ke Jurnal Otomatis", verifikasi akun Debit/Kredit dan pastikan Selisih Rp 0.',
        'Klik "Approve & Simpan ke Jurnal Umum", lalu cek di Jurnal Umum & AJP.'
      ],
      exampleInput: 'POS [A], Item: Perlengkapan Kantor, Nominal Rp500.000 -> Debit 50006 (Beban Perlengkapan Kantor), Kredit 10001 (Kas).',
      expectedResult: 'Saldo Kas berkurang Rp500.000, Beban bertambah Rp500.000, transaksi muncul di Jurnal Umum.',
      commonMistakes: [
        'Langsung menyetujui jurnal yang seimbang padahal akun yang dipilih salah.',
        'Lupa mengonfirmasi biaya admin bank saat muncul peringatan biaya transfer di Tahap 2.',
        'Mencatat ulang bukti yang sudah berstatus "Sudah Dijurnal" sehingga terjadi duplikasi.'
      ],
      securityWarning: 'Jika Anda menyimpan di akun Production, persetujuan di Jurnal Otomatis langsung masuk ke pembukuan perusahaan dan Google Spreadsheet jika bot aktif.'
    }
  },
  {
    id: 'mod-04',
    code: 'MODUL 04',
    level: 2,
    levelTitle: 'Accounting & Financial Management',
    title: 'Pencatatan Penerimaan, Pembelian Kredit, Utang & Piutang',
    summary: 'Empat latihan terpisah menggunakan formulir transaksi aktual untuk memahami perbedaan perlakuan pendapatan tunai, pembelian kredit, pelunasan utang, dan penerimaan piutang.',
    estimatedMinutes: 10,
    targetTab: 'journals',
    relatedVideoId: 'vid-02',
    objectives: [
      'Membedakan pencatatan pendapatan jasa tunai (Debit Kas, Kredit Pendapatan) vs penerimaan piutang (Debit Kas, Kredit Piutang).',
      'Memahami bahwa pelunasan utang bukan pengakuan beban kedua, dan penerimaan piutang bukan pendapatan baru.'
    ],
    keyTakeaways: [
      'Gunakan tombol "+ Tambah Transaksi" di Jurnal Umum & AJP untuk mencatat 4 skenario berbeda sesuai COA default SPECTRA.',
      'Contoh latihan ini belum memasukkan perlakuan PPN/PPh khusus dan tidak boleh dianggap template tunggal semua kondisi pajak.'
    ],
    steps: [
      {
        id: 'mod-04-s1',
        moduleId: 'mod-04',
        stepNumber: 1,
        title: 'Latihan A — Penerimaan Pendapatan Jasa Tunai Rp2.000.000',
        bhumiNarration: 'Mari masuk ke Jurnal Umum & AJP. Latihan A: asumsikan jasa telah diselesaikan dan memenuhi syarat pengakuan pendapatan tunai Rp2.000.000. Pencatatannya adalah Debit Kas (10001) Rp2.000.000 dan Kredit Pendapatan Jasa / Usaha (40001) Rp2.000.000. Klik "+ Jurnal Baru" dan simpan latihan ini.',
        bhumiPose: 'guiding',
        targetTab: 'journals',
        targetSelector: '[data-tour="journals-add-btn"]',
        instruction: 'Klik "+ Jurnal Baru", isi Tanggal & Keterangan, pilih Debit 10001 Kas (2000000) dan Kredit 40001 Pendapatan Jasa / Usaha (2000000), lalu simpan.',
        exampleData: [
          'Tipe: Kas Masuk (KM) / Umum',
          'Debit: 10001 - Kas = 2000000',
          'Kredit: 40001 - Pendapatan Jasa / Usaha = 2000000'
        ],
        successConditionText: 'Transaksi Rp2.000.000 dengan Debit 10001 dan Kredit 40001 tersimpan di Jurnal Umum.',
        resultExplanation: 'Tepat! Saldo Kas bertambah Rp2.000.000 sekaligus Pendapatan Jasa bertambah Rp2.000.000.',
        errorExplanation: 'Buat transaksi bernominal 2000000 dengan Debit 10001 dan Kredit 40001.',
        requiresAction: true,
        validate: (ctx) => ({
          passed: ctx.transactions.some(
            t =>
              t.totalDebit === 2000000 &&
              t.lines.some(l => l.accountCode === '10001' && l.debit === 2000000) &&
              t.lines.some(l => l.accountCode === '40001' && l.credit === 2000000)
          ),
          errorHint: 'Simpan transaksi Rp2.000.000 dengan Debit 10001 (Kas) dan Kredit 40001 (Pendapatan Jasa / Usaha).'
        })
      },
      {
        id: 'mod-04-s2',
        moduleId: 'mod-04',
        stepNumber: 2,
        title: 'Latihan B — Pembelian Persediaan Secara Kredit Rp3.000.000',
        bhumiNarration: 'Sekarang Latihan B: perusahaan membeli persediaan barang dagang secara kredit Rp3.000.000 (asumsi barang sudah diterima). Catat dengan Debit 10002 - Persediaan Barang Dagang Rp3.000.000 dan Kredit 20001 - Utang Usaha/Dagang Rp3.000.000.',
        bhumiPose: 'guiding',
        targetTab: 'journals',
        targetSelector: '[data-tour="journals-add-btn"]',
        instruction: 'Klik "+ Jurnal Baru" -> buat entri Debit 10002 (Persediaan Barang Dagang) 3000000 dan Kredit 20001 (Utang Usaha/Dagang) 3000000.',
        exampleData: [
          'Tipe: Pembelian (FB) / Umum',
          'Debit: 10002 - Persediaan Barang Dagang = 3000000',
          'Kredit: 20001 - Utang Usaha/Dagang = 3000000'
        ],
        successConditionText: 'Transaksi pembelian kredit Rp3.000.000 (Debit 10002, Kredit 20001) tersimpan.',
        resultExplanation: 'Aset Persediaan bertambah Rp3.000.000 dan Utang Usaha naik Rp3.000.000 tanpa mengurangi Kas saat ini.',
        errorExplanation: 'Pastikan akun Debit adalah 10002 dan akun Kredit adalah 20001 senilai 3000000.',
        requiresAction: true,
        validate: (ctx) => ({
          passed: ctx.transactions.some(
            t =>
              t.totalDebit === 3000000 &&
              t.lines.some(l => l.accountCode === '10002' && l.debit === 3000000) &&
              t.lines.some(l => l.accountCode === '20001' && l.credit === 3000000)
          ),
          errorHint: 'Simpan transaksi pembelian kredit Rp3.000.000 dengan Debit 10002 dan Kredit 20001.'
        })
      },
      {
        id: 'mod-04-s3',
        moduleId: 'mod-04',
        stepNumber: 3,
        title: 'Latihan C — Pelunasan Utang Rp3.000.000 (Bukan Beban Baru)',
        bhumiNarration: 'Hati-hati pada Latihan C! Saat melunasi utang usaha Rp3.000.000, kita TIDAK boleh mencatat beban lagi agar tidak terjadi pengakuan beban ganda. Kita cukup mendebit Utang Usaha/Dagang (20001) Rp3.000.000 dan mengkredit Kas (10001) Rp3.000.000.',
        bhumiPose: 'thinking',
        targetTab: 'journals',
        targetSelector: '[data-tour="journals-add-btn"]',
        instruction: 'Klik "+ Jurnal Baru" -> catat pelunasan utang: Debit 20001 (Utang Usaha/Dagang) 3000000, Kredit 10001 (Kas) 3000000.',
        exampleData: [
          'Debit: 20001 - Utang Usaha/Dagang = 3000000',
          'Kredit: 10001 - Kas = 3000000'
        ],
        successConditionText: 'Transaksi pelunasan utang Rp3.000.000 (Debit 20001, Kredit 10001) tersimpan.',
        resultExplanation: 'Utang Usaha kembali Rp 0 dan saldo Kas berkurang Rp3.000.000. Laporan laba rugi tidak terdistorsi beban ganda.',
        errorExplanation: 'Jangan memilih akun beban (5xxxx); pilih Debit 20001 (Utang Usaha/Dagang) dan Kredit 10001 (Kas).',
        requiresAction: true,
        validate: (ctx) => ({
          passed: ctx.transactions.some(
            t =>
              t.totalDebit === 3000000 &&
              t.lines.some(l => l.accountCode === '20001' && l.debit === 3000000) &&
              t.lines.some(l => l.accountCode === '10001' && l.credit === 3000000)
          ),
          errorHint: 'Simpan pelunasan utang Rp3.000.000 dengan Debit 20001 dan Kredit 10001.'
        })
      },
      {
        id: 'mod-04-s4',
        moduleId: 'mod-04',
        stepNumber: 4,
        title: 'Latihan D — Penerimaan Pembayaran Piutang Demo Rp1.000.000',
        bhumiNarration: 'Dalam data awal Mode Demo tersedia Piutang Usaha Rp12.000.000 dari PT Mitra Karya Nusantara (KM-2612-001). Jika pelanggan membayar Rp1.000.000, ini BUKAN pendapatan baru karena pendapatan sudah diakui saat tagihan dibuat! Catat: Debit 10001 Kas Rp1.000.000 dan Kredit 10003 Piutang Usaha Rp1.000.000.',
        bhumiPose: 'celebration',
        targetTab: 'journals',
        targetSelector: '[data-tour="journals-add-btn"]',
        instruction: 'Klik "+ Jurnal Baru" -> catat penerimaan piutang: Debit 10001 (Kas) 1000000, Kredit 10003 (Piutang Usaha) 1000000.',
        exampleData: [
          'Debit: 10001 - Kas = 1000000',
          'Kredit: 10003 - Piutang Usaha = 1000000'
        ],
        successConditionText: 'Keempat jenis transaksi berhasil dipraktikkan dan transaksi pelunasan piutang Rp1.000.000 tersimpan.',
        resultExplanation: 'Sempurna! Saldo Kas naik Rp1.000.000 dan Piutang Usaha turun Rp1.000.000 (sisa Rp11.000.000) tanpa menggandakan pendapatan.',
        errorExplanation: 'Gunakan akun Kredit 10003 (Piutang Usaha), bukan akun Pendapatan (40001).',
        requiresAction: true,
        validate: (ctx) => ({
          passed: ctx.transactions.some(
            t =>
              t.totalDebit === 1000000 &&
              t.lines.some(l => l.accountCode === '10001' && l.debit === 1000000) &&
              t.lines.some(l => l.accountCode === '10003' && l.credit === 1000000)
          ),
          errorHint: 'Simpan penerimaan piutang Rp1.000.000 dengan Debit 10001 dan Kredit 10003.'
        })
      }
    ],
    userGuideSections: {
      overview: 'Menjelaskan pencatatan transaksi kas masuk jasa, pembelian kredit, pelunasan utang, dan penerimaan piutang melalui modal voucher jurnal aktual.',
      whenToUse: 'Saat mencatat transaksi langsung tanpa scan nota, atau saat melakukan jurnal penyesuaian dan pelunasan.',
      steps: [
        'Buka Jurnal Umum & AJP lalu klik "+ Jurnal Baru".',
        'Pilih tipe transaksi yang sesuai (JU, KM, KK, FP, FB, atau AJP).',
        'Pilih akun Debit dan Kredit dari akun detail (bukan Header).',
        'Pastikan Total Debit = Total Kredit sebelum menekan Simpan.'
      ],
      exampleInput: 'Penerimaan piutang: Debit 10001 Kas Rp1.000.000 | Kredit 10003 Piutang Usaha Rp1.000.000.',
      expectedResult: 'Saldo akun piutang berkurang dan kas bertambah tanpa menambah pendapatan kedua kali.',
      commonMistakes: [
        'Mencatat pelunasan utang ke akun Beban.',
        'Mencatat pelunasan piutang pelanggan sebagai Pendapatan baru.'
      ],
      securityWarning: 'Latihan sederhana ini tidak memasukkan PPN/PPh terpisah. Pada transaksi kena pajak resmi, gunakan tarif/akun pajak yang berlaku.'
    }
  },
  {
    id: 'mod-05',
    code: 'MODUL 05',
    level: 2,
    levelTitle: 'Accounting & Financial Management',
    title: 'Jurnal Otomatis & Jurnal Umum (Anti-Duplikasi)',
    summary: 'Memahami perbedaan draf vs jurnal terposting, cara memfilter dan memeriksa referensi bukti, mengoreksi atau mengekspor jurnal, serta pencegahan pencatatan ganda.',
    estimatedMinutes: 5,
    targetTab: 'journals',
    relatedVideoId: 'vid-02',
    objectives: [
      'Membedakan draf pada antrean Jurnal Otomatis dengan histori permanen di Jurnal Umum & AJP.',
      'Menemukan transaksi berdasarkan tanggal, nomor bukti, atau mitra serta mencegah pencatatan dua kali.'
    ],
    keyTakeaways: [
      'Jurnal Otomatis membantu menyiapkan pencatatan; Jurnal Umum menampilkan seluruh histori yang telah sah masuk ke buku besar.',
      'Jika transaksi berasal dari modul Procurement, periksa referensi bukti sebelum mencatat ulang di Auto Record.'
    ],
    steps: [
      {
        id: 'mod-05-s1',
        moduleId: 'mod-05',
        stepNumber: 1,
        title: 'Bandingkan Jurnal Otomatis vs Jurnal Umum',
        bhumiNarration: 'Jurnal Otomatis membantu menyiapkan pencatatan (termasuk tab Antrean Berkas & Usulan Jurnal SAK), sedangkan Jurnal Umum digunakan untuk memeriksa histori pencatatan yang telah masuk ke pembukuan. Ingat aturan emas: satu transaksi tidak boleh dicatat dua kali! Apabila transaksi pengadaan sudah memiliki jurnal dari Procurement, periksa nomor referensinya dulu sebelum memproses ulang di Auto Record.',
        bhumiPose: 'guiding',
        targetTab: 'auto-journal',
        targetSelector: '[data-tour="nav-auto-journal"]',
        instruction: 'Buka menu Jurnal Otomatis untuk melihat tab Pembentukan Jurnal, Antrean Berkas, dan Riwayat Jurnal Otomatis.',
        successConditionText: 'Halaman Jurnal Otomatis terbuka.',
        resultExplanation: 'Anda kini dapat membedakan antara draf antrean yang belum diposting dengan jurnal terposting.',
        errorExplanation: 'Klik menu Jurnal Otomatis pada navigasi.',
        requiresAction: true,
        validate: (ctx) => ({
          passed: ctx.activeTab === 'auto-journal',
          errorHint: 'Buka modul Jurnal Otomatis terlebih dahulu.'
        })
      },
      {
        id: 'mod-05-s2',
        moduleId: 'mod-05',
        stepNumber: 2,
        title: 'Cari, Filter, Koreksi & Ekspor di Jurnal Umum & AJP',
        bhumiNarration: 'Beralihlah ke Jurnal Umum & AJP. Di sini Anda dapat menyaring transaksi berdasarkan tipe (JU, AJP, KM, KK, FP, FB), rentang tanggal, maupun kotak pencarian No. Bukti / Keterangan / Mitra, serta mengklik ikon Edit untuk koreksi atau tombol "Export Excel".',
        bhumiPose: 'guiding',
        targetTab: 'journals',
        targetSelector: '[data-tour="journals-search"]',
        instruction: 'Buka Jurnal Umum & AJP lalu ketik kata kunci (mis. "SIMULASI" atau "JU-2612") atau klik salah satu filter tipe transaksi.',
        successConditionText: 'Pengguna aktif di Jurnal Umum & AJP dan berinteraksi dengan pencarian atau filter.',
        resultExplanation: 'Pencarian cepat memudahkan audit nomor referensi bukti, sehingga pencatatan ganda antar-modul dapat dicegah.',
        errorExplanation: 'Buka Jurnal Umum & AJP lalu gunakan kotak pencarian atau filter tipe transaksi.',
        requiresAction: true,
        validate: (ctx) => ({
          passed:
            ctx.activeTab === 'journals' &&
            Boolean(ctx.domEvents['journals_filtered'] && ctx.domEvents['journals_filtered'].at >= ctx.stepEnteredAt),
          errorHint: 'Buka Jurnal Umum & AJP lalu ketik pada kotak pencarian atau tekan salah satu tombol filter Tipe.'
        })
      }
    ],
    userGuideSections: {
      overview: 'Panduan mengelola antrean draf Jurnal Otomatis serta mengaudit, mengedit, mencari, dan mengekspor histori di Jurnal Umum & AJP.',
      whenToUse: 'Saat meninjau draf bukti atau memeriksa kebenaran histori transaksi yang telah masuk pembukuan.',
      steps: [
        'Cek draf antrean di Jurnal Otomatis sebelum mengklik Approve & Simpan.',
        'Buka Jurnal Umum & AJP untuk memeriksa seluruh transaksi terposting.',
        'Gunakan pencarian No. Bukti atau filter tanggal untuk mendeteksi duplikasi.',
        'Gunakan ikon Edit untuk koreksi atau Export Excel untuk arsip audit.'
      ],
      exampleInput: 'Ketik "KM-2612" pada kolom pencarian Jurnal Umum & AJP.',
      expectedResult: 'Menampilkan transaksi KM-2612-001 beserta baris Debit dan Kredit yang seimbang.',
      commonMistakes: [
        'Mencatat ulang bukti transaksi yang sudah dibukukan melalui Event Journal di Procurement.',
        'Menganggap draf di Antrean Auto Record sudah mengubah saldo Laporan Keuangan.'
      ],
      securityWarning: 'Koreksi atau penghapusan jurnal pada sistem Production diaudit dan mengubah neraca secara langsung.'
    }
  },
  {
    id: 'mod-06',
    code: 'MODUL 06',
    level: 2,
    levelTitle: 'Accounting & Financial Management',
    title: 'Memahami Chart of Accounts (COA)',
    summary: 'Memahami pengelompokan akun Aset, Liabilitas, Ekuitas, Pendapatan, Beban, Saldo Normal (Db/Kr), Header vs Detail, dan pencarian akun.',
    estimatedMinutes: 5,
    targetTab: 'coa',
    relatedVideoId: 'vid-02',
    objectives: [
      'Memahami struktur kode 5 digit COA SPECTRA (1xxxx Aset, 2xxxx Liabilitas, 3xxxx Ekuitas, 4xxxx Pendapatan, 5xxxx Beban).',
      'Membedakan akun Header (tidak boleh dipilih saat jurnal) vs akun Detail serta arti Pos (Nrc/Lr) dan Saldo Normal (Db/Kr).'
    ],
    keyTakeaways: [
      'Jangan mengubah atau menghapus akun standar perusahaan pada pembukuan resmi.',
      'Akun Header berfungsi sebagai judul kelompok di laporan; selalu pilih akun Detail untuk transaksi.'
    ],
    steps: [
      {
        id: 'mod-06-s1',
        moduleId: 'mod-06',
        stepNumber: 1,
        title: 'Jelajahi Struktur & Saldo Normal di Daftar Akun (COA)',
        bhumiNarration: 'Chart of Accounts merupakan daftar akun yang digunakan perusahaan untuk mengelompokkan seluruh transaksi keuangan. Di SPECTRA: kode 1xxxx adalah Aset (Harta), 2xxxx Liabilitas (Utang), 3xxxx Ekuitas (Modal), 4xxxx Pendapatan, dan 5xxxx Beban. Perhatikan badge "HEADER" vs akun detail serta kolom SN (Saldo Normal: Db untuk aset & beban; Kr untuk utang, modal, pendapatan).',
        bhumiPose: 'guiding',
        targetTab: 'coa',
        targetSelector: '[data-tour="coa-search"]',
        instruction: 'Buka Daftar Akun (COA), lalu cari kata kunci "Perlengkapan" atau "Kas" pada kotak pencarian atau pilih tab kategori.',
        exampleData: ['10000 = Header Harta Lancar', '10001 = Kas (Nrc · Db)', '50006 = Beban Perlengkapan Kantor (Lr · Db)'],
        successConditionText: 'Halaman Daftar Akun (COA) terbuka dan pencarian/filter digunakan.',
        resultExplanation: 'Anda kini dapat menemukan kode akun yang tepat dengan cepat dan membedakan akun Header dari akun Detail.',
        errorExplanation: 'Buka menu Daftar Akun (COA) lalu gunakan kotak pencarian atau tab kategori.',
        requiresAction: true,
        validate: (ctx) => ({
          passed:
            ctx.activeTab === 'coa' &&
            Boolean(ctx.domEvents['coa_filtered'] && ctx.domEvents['coa_filtered'].at >= ctx.stepEnteredAt),
          errorHint: 'Buka Daftar Akun (COA) dan ketik kata kunci pencarian akun (mis. "Kas") atau pilih salah satu tab kategori.'
        })
      }
    ],
    userGuideSections: {
      overview: 'Chart of Accounts (COA) mengatur seluruh perkiraan standar yang dipakai modul jurnal dan pelaporan SPECTRA.',
      whenToUse: 'Saat memastikan kode akun, mengecek saldo berjalan tiap perkiraan, atau mencari akun yang cocok untuk suatu transaksi.',
      steps: [
        'Buka Daftar Akun (COA).',
        'Gunakan kolom pencarian nama/kode atau tab kelompok (Harta Lancar, Utang Lancar, Beban Usaha, dll).',
        'Perhatikan kolom Pos (Nrc = Neraca, Lr = Laba Rugi) dan SN (Saldo Normal Db/Kr).',
        'Hindari memilih akun bertanda HEADER saat membuat transaksi.'
      ],
      exampleInput: 'Cari "50006" -> Beban Perlengkapan Kantor (Pos: Lr, SN: Db).',
      expectedResult: 'Daftar tersaring menampilkan kode akun, saldo awal, dan saldo berjalan.',
      commonMistakes: [
        'Menghapus akun COA inti yang memiliki histori transaksi.',
        'Tertukar antara 10006 Perlengkapan Kantor (Aset Lancar) dengan 50006 Beban Perlengkapan Kantor (Beban Laba Rugi).'
      ],
      securityWarning: 'Hanya ubah/tambah akun COA di Mode Demo saat berlatih; perubahan COA Production hanya oleh penanggung jawab akuntansi.'
    }
  },
  {
    id: 'mod-07',
    code: 'MODUL 07',
    level: 2,
    levelTitle: 'Accounting & Financial Management',
    title: 'Membaca Laporan Keuangan & Melihat Dampak Transaksi',
    summary: 'Mengenal Laporan Sederhana (Neraca Saldo, Laba Rugi, Posisi Keuangan, Arus Kas), Buku Besar (Ledger), dan Laporan PSAK menggunakan data aktual demo.',
    estimatedMinutes: 6,
    targetTab: 'simple-reports',
    relatedVideoId: 'vid-02',
    objectives: [
      'Mengetahui fungsi masing-masing laporan keuangan di SPECTRA dengan bahasa yang sederhana.',
      'Melihat secara langsung dampak transaksi latihan terhadap Buku Besar, Laba Rugi, dan Posisi Keuangan.'
    ],
    keyTakeaways: [
      'Pembelian perlengkapan kantor Rp500.000 mengurangi Kas (Aset di Neraca) sekaligus menambah Beban Perlengkapan Kantor (mengurangi Laba di Laba Rugi).',
      'Seluruh angka laporan dihitung deterministik langsung dari transaksi Mode Demo.'
    ],
    steps: [
      {
        id: 'mod-07-s1',
        moduleId: 'mod-07',
        stepNumber: 1,
        title: 'Buka Buku Besar & Laporan Sederhana (Neraca Saldo -> Arus Kas)',
        bhumiNarration: 'Setiap transaksi latihan yang tadi Anda catat otomatis mengalir ke Buku Besar dan Laporan Keuangan. Pembelian perlengkapan kantor yang tadi Anda catat mengurangi saldo kas/bank dan menambah beban; karena itu transaksi tersebut memengaruhi Posisi Keuangan dan Laba Rugi! Mari buka Laporan Sederhana.',
        bhumiPose: 'guiding',
        targetTab: 'simple-reports',
        targetSelector: '[data-tour="simple-reports-tabs"]',
        instruction: 'Buka menu Laporan Sederhana lalu klik tab "Laporan Laba Rugi" atau "Laporan Posisi Keuangan" atau "Arus Kas".',
        successConditionText: 'Pengguna membuka Laporan Sederhana (dan dapat meninjau Laba Rugi / Posisi Keuangan / Arus Kas / PSAK / Buku Besar).',
        resultExplanation: 'Anda melihat angka riil hasil penggabungan saldo awal dan transaksi demo di Laba Rugi maupun Posisi Keuangan (Neraca).',
        errorExplanation: 'Buka menu Laporan Sederhana dan pilih tab laporan yang ingin ditinjau.',
        requiresAction: true,
        validate: (ctx) => ({
          passed: ['simple-reports', 'profit-loss', 'balance-sheet', 'cash-flow', 'trial-balance', 'worksheet', 'capital-changes', 'ledger', 'psak-report'].includes(ctx.activeTab),
          errorHint: 'Buka menu Laporan Sederhana, Buku Besar (Ledger), atau Laporan Resmi (PSAK).'
        })
      },
      {
        id: 'mod-07-s2',
        moduleId: 'mod-07',
        stepNumber: 2,
        title: 'Tinjau Buku Besar (Ledger) atau Laporan Resmi PSAK',
        bhumiNarration: 'Untuk melihat mutasi kronologis per satu akun (misalnya melihat seluruh keluar-masuk akun 10001 Kas), gunakan "Buku Besar (Ledger)". Sedangkan untuk penyajian direksi dan publik bilingual sesuai standar PSAK beserta CALK, gunakan "Laporan Resmi (PSAK)". Silakan buka salah satunya.',
        bhumiPose: 'celebration',
        targetTab: 'psak-report',
        targetSelector: '[data-tour="nav-psak"]',
        instruction: 'Klik menu Buku Besar (Ledger) atau Laporan Resmi (PSAK) di navigasi.',
        successConditionText: 'Pengguna membuka Buku Besar (Ledger) atau Laporan Resmi (PSAK).',
        resultExplanation: 'Luar biasa! Anda kini memahami siklus utuh akuntansi di SPECTRA: dari bukti transaksi hingga laporan keuangan standar.',
        errorExplanation: 'Pilih menu Buku Besar (Ledger) atau Laporan Resmi (PSAK).',
        requiresAction: true,
        validate: (ctx) => ({
          passed: ['ledger', 'psak-report'].includes(ctx.activeTab),
          errorHint: 'Buka halaman Buku Besar (Ledger) atau Laporan Resmi (PSAK).'
        })
      }
    ],
    userGuideSections: {
      overview: 'SPECTRA menyajikan Neraca Saldo, Neraca Lajur 10 Kolom, Laba Rugi, Posisi Keuangan (Neraca), Perubahan Modal, Arus Kas, Buku Besar, dan Laporan Resmi PSAK Bilingual.',
      whenToUse: 'Untuk mengevaluasi profitabilitas, likuiditas, arus kas, atau menyiapkan laporan resmi akhir periode.',
      steps: [
        'Buka Laporan Sederhana untuk meninjau 6 tab laporan operasional.',
        'Buka Buku Besar (Ledger) dan pilih akun tertentu (mis. 10001 Kas) untuk melihat detail mutasi.',
        'Buka Laporan Resmi (PSAK) untuk format bilingual Indonesia-Inggris & ekspor Excel (.xlsx).'
      ],
      exampleInput: 'Pilih tab "Laporan Laba Rugi" di Laporan Sederhana.',
      expectedResult: 'Menampilkan total pendapatan, beban operasional termasuk beban perlengkapan Rp500.000 (jika sudah dicatat), dan laba bersih.',
      commonMistakes: [
        'Membaca Arus Kas dengan mengharapkan transaksi kredit (pembelian utang / penjualan piutang belum dibayar) muncul di arus kas tunai.'
      ],
      securityWarning: 'Laporan Resmi (PSAK) bersifat publik/eksekutif; pastikan seluruh transaksi periode telah diperiksa seimbang sebelum dicetak.'
    }
  }
];
