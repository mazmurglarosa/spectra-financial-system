import { TrainingModule } from '../types/training';

export const TRAINING_MODULES_LEVEL_4_5: TrainingModule[] = [
  {
    id: 'mod-17',
    code: 'MODUL 17',
    level: 4,
    levelTitle: 'Tax Intelligence & Landed Cost',
    title: 'Kalkulator Harga Domestik (Simulasi Non-Jurnal)',
    summary: 'Menggunakan Kalkulator Harga & Pajak untuk simulasi pembelian lokal (contoh 10 unit Perlengkapan Kantor @Rp1.000.000 + ongkir Rp500.000) tanpa membuat proyek atau jurnal.',
    estimatedMinutes: 5,
    targetTab: 'landed-cost',
    relatedVideoId: 'vid-04',
    objectives: [
      'Menghitung estimasi biaya pembelian dalam negeri secara cepat tanpa wajib pelanggan atau persetujuan.',
      'Memastikan kalkulator tidak pernah membuat jurnal atau mengubah stok gudang.'
    ],
    keyTakeaways: [
      'Saat memilih Pembelian Dalam Negeri (Lokal), bea masuk & pungutan impor otomatis Rp 0.',
      'Simulasi tersimpan terpisah sebagai skenario kalkulator (tidak menulis ke Jurnal Umum maupun Persediaan).'
    ],
    steps: [
      {
        id: 'mod-17-s1',
        moduleId: 'mod-17',
        stepNumber: 1,
        title: 'Pilih Pembelian Dalam Negeri (Lokal) & Isi Simulasi Rp10.000.000 + Ongkir Rp500.000',
        bhumiNarration: 'Apabila Anda hanya ingin mengetahui estimasi harga pembelian, gunakan Kalkulator Harga & Pajak. Anda tidak perlu membuat proyek pengadaan atau transaksi keuangan! Klik "Pembelian Dalam Negeri (Lokal)", lalu praktikkan mengisi item: misal Perlengkapan Kantor Qty = 10, Harga = 1000000 (total sebelum pajak Rp10.000.000) dan Ongkos Kirim Domestik = 500000. Kalkulasi ini tidak membuat jurnal.',
        bhumiPose: 'guiding',
        targetTab: 'landed-cost',
        targetSelector: '[data-tour="lc-scope-domestic"]',
        instruction: 'Buka Kalkulator Harga & Pajak -> pilih "Pembelian Dalam Negeri (Lokal)" -> periksa rincian total/HPP domestik di panel kanan.',
        exampleData: [
          'Kondisi: Pembelian Dalam Negeri (Lokal)',
          'Barang: Perlengkapan kantor | Qty: 10 | Harga: 1000000 | Total: Rp10.000.000',
          'Ongkos Kirim: 500000 | Catatan: Tidak semua pembelian domestik punya tarif pajak yang sama.'
        ],
        successConditionText: 'Mode Kalkulator bernilai DOMESTIC dan rincian hasil domestik tampil tanpa membuat transaksi baru.',
        resultExplanation: 'Simulasi Domestik selesai! Bea masuk dan pungutan impor otomatis nol, dan jumlah transaksi Jurnal Umum Anda tetap tidak bertambah.',
        errorExplanation: 'Klik tombol "Pembelian Dalam Negeri (Lokal)" pada halaman Kalkulator Harga & Pajak.',
        requiresAction: true,
        validate: (ctx) => ({
          passed:
            ctx.activeTab === 'landed-cost' &&
            ctx.landedCostScenario.purchaseScope === 'DOMESTIC' &&
            ctx.transactions.length === ctx.baselineSnapshot.txCount,
          errorHint: 'Buka Kalkulator Harga & Pajak lalu pilih tombol "Pembelian Dalam Negeri (Lokal)".'
        })
      }
    ],
    userGuideSections: {
      overview: 'Kalkulator Harga Domestik memudahkan tim mengecek estimasi harga barang lokal, ongkos kirim, status pajak PKP/Non-PKP, serta target margin jual sebelum pengadaan dimulai.',
      whenToUse: 'Untuk mengecek harga penawaran supplier lokal secara cepat sebelum memutuskan beli.',
      steps: [
        'Buka Kalkulator Harga & Pajak.',
        'Klik "Pembelian Dalam Negeri (Lokal)".',
        'Masukkan nama barang, Qty, Harga Satuan (IDR), ongkos kirim, dan opsi pajak kreditabel.',
        'Baca HPP per unit dan Margin di panel kanan; ekspor CSV bila diperlukan.'
      ],
      exampleInput: '10 unit Perlengkapan Kantor @ Rp1.000.000 + Ongkir Rp500.000.',
      expectedResult: 'Estimasi HPP total Rp10.500.000 (Rp1.050.000/unit sebelum PPN masukan kreditabel) tanpa membuat jurnal.',
      commonMistakes: [
        'Menganggap semua transaksi domestik dikenakan PPN 11% otomatis (perlu cek status PKP supplier dan jenis barang).'
      ],
      securityWarning: 'Data tarif di Mode Demo berlabel simulasi dan tidak mengubah master tarif Production.'
    }
  },
  {
    id: 'mod-18',
    code: 'MODUL 18',
    level: 4,
    levelTitle: 'Tax Intelligence & Landed Cost',
    title: 'Kalkulator Impor (CIF, Bea Masuk, PPN & PPh 22)',
    summary: 'Memahami istilah FOB, Freight, Insurance, CIF, Bea Masuk, PPN Impor, PPh 22, PPnBM, serta perbedaan Total Pengeluaran Kas vs HPP.',
    estimatedMinutes: 6,
    targetTab: 'landed-cost',
    relatedVideoId: 'vid-04',
    objectives: [
      'Memahami komponen pembentuk nilai pabean impor (FOB + Freight + Insurance = CIF) dan komponen pungutan impor.',
      'Membedakan Total Pengeluaran Kas (Cash Outlay) dengan HPP Persediaan ketika PPN & PPh 22 dapat dikreditkan.'
    ],
    keyTakeaways: [
      'Contoh aritmetika pembelajaran saja: Harga Rp5.000.000 + Freight Rp900.000 + Asuransi Rp100.000 = CIF Rp6.000.000; asumsi BM 7,5% (Rp450.000) -> DPP Rp6.450.000 -> PPN 11% (Rp709.500) -> PPh 22 2,5% (Rp161.250) -> Kas keluar Rp7.320.750.',
      'Harga barang (FOB) yang murah belum tentu menghasilkan total biaya pembelian paling rendah.'
    ],
    steps: [
      {
        id: 'mod-18-s1',
        moduleId: 'mod-18',
        stepNumber: 1,
        title: 'Uji Mode Pembelian Luar Negeri (Impor) & Pajak Kreditabel',
        bhumiNarration: 'Harga barang yang murah belum tentu menghasilkan biaya pembelian paling murah. Kita harus memperhitungkan FOB, Freight, Insurance (= CIF), Kurs, Bea Masuk, PPN impor, PPh Pasal 22, PPnBM bila berlaku, dan biaya tambahan! Sebagai ilustrasi aritmetika latihan saja (bukan tarif resmi semua barang): FOB Rp5jt + Freight Rp900rb + Asuransi Rp100rb = CIF Rp6jt; dengan asumsi BM 7,5% (Rp450rb) menjadi Rp6,45jt, PPN efektif asumsi 11% (Rp709.500) dan PPh 22 asumsi 2,5% (Rp161.250), maka Total Kas Keluar = Rp7.320.750—namun HPP dapat lebih rendah jika PPN/PPh 22 dikreditkan! Klik "Pembelian Luar Negeri (Impor)" untuk mencoba di kalkulator aktual.',
        bhumiPose: 'thinking',
        targetTab: 'landed-cost',
        targetSelector: '[data-tour="lc-scope-import"]',
        instruction: 'Klik tombol "Pembelian Luar Negeri (Impor)" pada Kalkulator Harga & Pajak lalu tinjau komponen CIF, Bea Masuk, PPN Impor, PPh 22, serta opsi "Pajak Kreditabel Dipisahkan dari HPP".',
        exampleData: [
          'Ilustrasi Aritmetika (Label Asumsi Belajar): CIF Rp6jt -> BM 7,5% Rp450rb -> PPN 11% Rp709.500 -> PPh 22 2,5% Rp161.250 -> Kas Keluar Rp7.320.750',
          'Jika Tax Engine aktif di kalkulator, engine memakai tarif HS Code terverifikasi.'
        ],
        successConditionText: 'Mode Kalkulator bernilai IMPORT dan breakdown biaya impor terlihat di panel kanan.',
        resultExplanation: 'Kini Anda dapat membaca pemisahan Total Pengeluaran Kas Impor, Pajak Kreditabel (aset/uang muka pajak), dan Landed HPP Persediaan secara presisi.',
        errorExplanation: 'Klik tombol "Pembelian Luar Negeri (Impor)" di halaman Kalkulator Harga & Pajak.',
        requiresAction: true,
        validate: (ctx) => ({
          passed: ctx.activeTab === 'landed-cost' && ctx.landedCostScenario.purchaseScope === 'IMPORT',
          errorHint: 'Pilih tombol "Pembelian Luar Negeri (Impor)" pada Kalkulator Harga & Pajak.'
        })
      }
    ],
    userGuideSections: {
      overview: 'Kalkulator Impor menghitung konversi kurs valas ke IDR, nilai pabean CIF, Bea Masuk, PPN Impor, PPh Pasal 22, serta pemisahan pajak kreditabel dari HPP.',
      whenToUse: 'Saat mengevaluasi pembelian dari vendor luar negeri sebelum membuat proyek pengadaan.',
      steps: [
        'Buka Kalkulator Harga & Pajak dan klik "Pembelian Luar Negeri (Impor)".',
        'Pilih Mata Uang (USD/EUR/CNY/SGD/JPY) dan kurs IDR.',
        'Aktifkan "Gunakan Tarif Terverifikasi Tax Engine (HS Code)" dan pilih HS Code yang sesuai.',
        'Masukkan item, ongkos kirim (Freight), asuransi, biaya pelabuhan/tambahan, lalu amati ringkasan Kas Keluar vs HPP.'
      ],
      exampleInput: 'HS Code 8481.80.99 | USD 16.250 | Centang Pajak Kreditabel Dipisahkan dari HPP.',
      expectedResult: 'Menampilkan estimasi pengeluaran kas total serta nilai HPP bersih per SKU dan margin kotornya.',
      commonMistakes: [
        'Menyamakan persentase latihan asumsi (mis. 7,5% BM) sebagai tarif resmi semua HS Code.',
        'Melupakan biaya Freight, Asuransi, dan handling pelabuhan saat menghitung harga pokok.'
      ],
      securityWarning: 'Angka asumsi persentase di panduan ini semata untuk ilustrasi aritmetika; jangan pernah memasukkan tarif asumsi ke master Production.'
    }
  },
  {
    id: 'mod-19',
    code: 'MODUL 19',
    level: 4,
    levelTitle: 'Tax Intelligence & Landed Cost',
    title: 'Perbandingan Supplier (Total Landed Cost)',
    summary: 'Membandingkan beberapa penawaran supplier berdasarkan total landed cost, pajak, dan faktor non-harga (kualitas, garansi, lead time) tanpa memilih supplier secara otomatis.',
    estimatedMinutes: 4,
    targetTab: 'landed-cost',
    relatedVideoId: 'vid-04',
    objectives: [
      'Membuktikan mengapa harga barang termurah (Supplier A Rp4,5jt -> total Rp6,25jt) bisa kalah hemat dibanding total landed cost terendah (Supplier B Rp4,9jt -> total Rp5,8jt).',
      'Menimbang kualitas, spesifikasi, garansi, lead time, dan risiko supplier di luar harga.'
    ],
    keyTakeaways: [
      'Keputusan pengadaan melihat Total Biaya Mendarat (Landed Cost) ditambah risiko garansi & lead time, bukan hanya harga barang di katalog.',
      'Kalkulator menampilkan simulasi untuk pertimbangan manusia; tidak pernah otomatis memilih atau menyetujui supplier.'
    ],
    steps: [
      {
        id: 'mod-19-s1',
        moduleId: 'mod-19',
        stepNumber: 1,
        title: 'Evaluasi Skenario 3 Supplier Menggunakan Kalkulator',
        bhumiNarration: 'Bayangkan 3 supplier dengan barang berspesifikasi setara: Supplier A menawarkan harga barang Rp4.500.000 namun total biaya pengiriman & pajak menjadi Rp6.250.000; Supplier B harga barang Rp4.900.000 tetapi total biaya hanya Rp5.800.000; Supplier C harga Rp5.200.000 dan total Rp7.100.000. Supplier A mempunyai harga barang paling murah, tetapi Supplier B memiliki estimasi biaya total paling rendah! Selain biaya, tetap pertimbangkan kualitas, garansi, lead time, dan risiko supplier. Cobalah ubah angka ongkos kirim atau harga barang pada Kalkulator sekarang untuk melihat perubahan Total Kas / HPP secara nyata.',
        bhumiPose: 'guiding',
        targetTab: 'landed-cost',
        targetSelector: '[data-tour="lc-summary-card"]',
        instruction: 'Ubah nilai Freight/Ongkir atau Harga item di Kalkulator Harga & Pajak (mis. uji angka 4900000 atau ubah biaya kirim) dan amati perubahan Total Estimasi Kas & HPP per Unit di panel hasil.',
        exampleData: [
          'Supplier A: Barang Rp4,5jt -> Total Rp6,25jt',
          'Supplier B: Barang Rp4,9jt -> Total Rp5,8jt (Total biaya paling efisien)',
          'Supplier C: Barang Rp5,2jt -> Total Rp7,1jt'
        ],
        successConditionText: 'Pengguna aktif menguji perubahan parameter biaya di Kalkulator Harga & Pajak.',
        resultExplanation: 'Anda melihat langsung bagaimana biaya kirim, tarif pajak, dan biaya tambahan mengubah total biaya mendarat antar-supplier.',
        errorExplanation: 'Ubah harga, qty, kurs, atau biaya kirim pada Kalkulator Harga & Pajak untuk melihat perbandingan biaya.',
        requiresAction: true,
        validate: (ctx) => ({
          passed:
            ctx.activeTab === 'landed-cost' &&
            Boolean(ctx.domEvents['lc_scenario_changed'] && ctx.domEvents['lc_scenario_changed'].at >= ctx.stepEnteredAt),
          errorHint: 'Ubah salah satu angka (harga item, freight, asuransi, atau kurs) di Kalkulator Harga & Pajak.'
        })
      }
    ],
    userGuideSections: {
      overview: 'Panduan membandingkan total landed cost dari beberapa vendor/supplier menggunakan simulasi Kalkulator Harga & Pajak.',
      whenToUse: 'Saat membandingkan penawaran harga lokal vs impor atau dua pemasok dengan skema pengiriman berbeda.',
      steps: [
        'Catat penawaran Supplier A (harga FOB/lokal + ongkir + asuransi + pajak) lalu catat Total Kas & HPP.',
        'Ubah angka sesuai penawaran Supplier B dan bandingkan hasilnya.',
        'Evaluasi faktor non-biaya: kualitas barang, syarat garansi, waktu tunggu (lead time), dan rekam jejak supplier.',
        'Gunakan hasil evaluasi untuk keputusan pengajuan ke A.2.'
      ],
      exampleInput: 'Bandingkan penawaran Rp4.500.000 (total Rp6.250.000) vs Rp4.900.000 (total Rp5.800.000).',
      expectedResult: 'Pemahaman objektif bahwa Supplier B lebih hemat Rp450.000 secara total landed cost.',
      commonMistakes: [
        'Langsung memenangkan tender hanya berdasarkan harga barang terendah sebelum memperhitungkan ongkir & bea.'
      ],
      securityWarning: 'Kalkulator hanya alat bantu hitung simulasi; keputusan final supplier tetap melalui SOP evaluasi dan approval resmi.'
    }
  },
  {
    id: 'mod-20',
    code: 'MODUL 20',
    level: 4,
    levelTitle: 'Tax Intelligence & Landed Cost',
    title: 'Automated Tax Intelligence & Kontrol Regulasi',
    summary: 'Memantau kurs pajak mingguan, masa berlaku, sumber regulasi resmi, status VERIFIED_ACTIVE vs PENDING_CFO_APPROVAL, serta pemeriksaan manual.',
    estimatedMinutes: 5,
    targetTab: 'tax-intelligence',
    relatedVideoId: 'vid-04',
    objectives: [
      'Membaca status validasi tarif (VERIFIED_ACTIVE vs PENDING_CFO_APPROVAL vs UNKNOWN).',
      'Memahami mekanisme pengecekan kurs mingguan, pengecekan regulasi 14-harian, serta eksekusi pemeriksaan manual.'
    ],
    keyTakeaways: [
      'Referensi dengan status PENDING_CFO_APPROVAL belum otomatis menjadi tarif aktif hingga disetujui ApU/CFO.',
      'Tarif tidak ditemukan (UNKNOWN) berbeda dengan tarif 0%; sistem bersikap fail-closed demi kehati-hatian fiskal.'
    ],
    steps: [
      {
        id: 'mod-20-s1',
        moduleId: 'mod-20',
        stepNumber: 1,
        title: 'Periksa Kurs Pajak, Sumber Regulasi & Uji Cek Manual (14-Harian)',
        bhumiNarration: 'Tax Intelligence membantu perusahaan memantau referensi perpajakan, kurs pajak, dan perubahan regulasi. Perhatikan jadwal kurs mingguan dan pemeriksaan regulasi setiap 14 hari di halaman ini. Ingat: status PENDING_CFO_APPROVAL BELUM aktif otomatis, dan tarif yang tidak ditemukan tidak boleh dianggap 0%! Selain jadwal sistem, jangan mengklaim scheduler latar telah berjalan tanpa bukti run—Anda dapat mengklik "Periksa Pembaruan Manual" untuk menguji pemeriksaannya sekarang.',
        bhumiPose: 'thinking',
        targetTab: 'tax-intelligence',
        targetSelector: '[data-tour="tax-engine-tab-btn"]',
        instruction: 'Buka menu Tax Intelligence -> pilih tab "Tax Engine Regulasi, HS Code, Kurs & Profil Pajak (SOP A.1)" untuk melihat kurs KMK, masa berlaku, sumber regulasi, dan status tarif.',
        successConditionText: 'Pengguna membuka tab Tax Engine Regulasi di modul Tax Intelligence.',
        resultExplanation: 'Anda kini dapat memverifikasi tarif aktif vs usulan tertunda CFO dan memeriksa sumber peraturan pajak sebelum melakukan kalkulasi impor.',
        errorExplanation: 'Buka menu Tax Intelligence dan klik tab "Tax Engine Regulasi, HS Code, Kurs & Profil Pajak (SOP A.1)".',
        requiresAction: true,
        validate: (ctx) => ({
          passed:
            ctx.activeTab === 'tax-intelligence' &&
            (ctx.domEvents['tax_tab_changed']?.payload?.subTab === 'tax-engine' ||
              ctx.domEvents['tax_manual_check']?.at >= ctx.stepEnteredAt),
          errorHint: 'Buka Tax Intelligence lalu tekan tab kedua "Tax Engine Regulasi, HS Code, Kurs & Profil Pajak (SOP A.1)".'
        })
      }
    ],
    userGuideSections: {
      overview: 'Menyediakan pemindai kepatuhan pajak SPT/PPN pembukuan sekaligus pustaka regulasi HS Code, kurs pajak KMK mingguan, dan antrean persetujuan tarif.',
      whenToUse: 'Sebelum melakukan simulasi/pengadaan impor maupun saat rekonsiliasi kepatuhan fiskal bulanan.',
      steps: [
        'Buka Procurement & Inventory -> Tax Intelligence.',
        'Periksa Pemindai Kepatuhan Pembukuan (estimasi PPh Badan 31E & PPN).',
        'Pindah ke tab "Tax Engine Regulasi, HS Code, Kurs & Profil Pajak (SOP A.1)".',
        'Tinjau Kurs Mingguan, Masa Berlaku, Referensi Regulasi resmi, serta status VERIFIED_ACTIVE vs PENDING_CFO_APPROVAL.'
      ],
      exampleInput: 'Cek HS Code 8481.80.99 (tarif BM, PPN 12%x11/12=11%, PPh 22 2,5%, status VERIFIED_ACTIVE).',
      expectedResult: 'Tarif tervalidasi tampil lengkap beserta tombol sumber regulasi dan status validasi.',
      commonMistakes: [
        'Menganggap tarif berstatus PENDING_CFO_APPROVAL sudah resmi dipakai sebelum disetujui CFO.',
        'Menganggap barang yang belum ada di tabel HS Code otomatis bertarif 0%.'
      ],
      securityWarning: 'Di Mode Demo, tombol pemeriksaan manual hanya mensimulasikan pengecekan lokal tanpa mengaktifkan tarif resmi Production.'
    }
  },
  {
    id: 'mod-21',
    code: 'MODUL 21',
    level: 5,
    levelTitle: 'Complete Business Simulation',
    title: 'Simulasi Terpadu Satu Proyek dari Awal Sampai Selesai',
    summary: 'Latihan end-to-end berurutan melalui Mode Demo: Kalkulator -> Tax Intelligence -> Buat Proyek -> Planning & Margin -> Approval CEO -> PO/GRN & Biaya -> Dispatch/Receive Gudang -> Invoice/Bayar/BAST -> Jurnal & Laporan.',
    estimatedMinutes: 15,
    targetTab: 'landed-cost',
    relatedVideoId: 'vid-05',
    objectives: [
      'Menghubungkan seluruh siklus bisnis SPECTRA dalam satu simulasi nyata terintegrasi.',
      'Memahami keterkaitan dokumen fisik, otorisasi SOP, persediaan gudang, piutang, dan laporan keuangan.'
    ],
    keyTakeaways: [
      'Tidak ada langkah yang melompati gerbang SOP atau membuat jurnal ganda secara diam-diam.',
      'Setelah latihan selesai, periksa Dashboard/Laporan Sederhana untuk membuktikan angka akuntansi dan stok tetap konsisten.'
    ],
    steps: [
      {
        id: 'mod-21-s1',
        moduleId: 'mod-21',
        stepNumber: 1,
        title: 'Tahap 1 — Kalkulator & Verifikasi Referensi Pajak',
        bhumiNarration: 'Selamat datang di Simulasi Terpadu! Langkah 1–4: buka Kalkulator Harga & Pajak, periksa komponen barang & margin untuk skenario pembelian Anda (atau gunakan "Lanjutkan ke Pembelian"), lalu pastikan referensi tarif/kurs di Tax Intelligence terverifikasi sebelum membuat proyek pengadaan.',
        bhumiPose: 'welcoming',
        targetTab: 'landed-cost',
        targetSelector: '[data-tour="lc-continue-proc-btn"]',
        instruction: 'Di Kalkulator Harga & Pajak, tinjau item simulasi Anda (boleh ubah nilai/kurs) lalu klik "Lanjutkan ke Pembelian" untuk masuk ke Pengadaan Barang.',
        successConditionText: 'Pengguna mengevaluasi simulasi kalkulator dan meneruskannya ke Pengadaan Barang.',
        resultExplanation: 'Estimasi modal & HPP dari kalkulator kini siap dipakai sebagai acuan perencanaan pengadaan.',
        errorExplanation: 'Buka Kalkulator Harga & Pajak lalu tekan tombol "Lanjutkan ke Pembelian".',
        requiresAction: true,
        validate: (ctx) => ({
          passed: ctx.activeTab === 'procurement-inventory',
          errorHint: 'Klik "Lanjutkan ke Pembelian" pada halaman Kalkulator Harga & Pajak untuk melanjutkan ke Pengadaan Barang.'
        })
      },
      {
        id: 'mod-21-s2',
        moduleId: 'mod-21',
        stepNumber: 2,
        title: 'Tahap 2 — Buat Draf Pengadaan, Cek Planning & Persetujuan CFO/CEO',
        bhumiNarration: 'Langkah 5–9: Pada Pengadaan Barang, tinjau estimasi modal/keuntungan (Kontrak Pre-PPN vs Est. HPP & Margin), buat draf proyek baru (atau pilih proyek aktif), lalu jalankan Review Finansial (CFO) dan Persetujuan Final (CEO) via Uji Peran Demo sesuai aturan SOP A.1–A.3.',
        bhumiPose: 'guiding',
        targetTab: 'procurement-inventory',
        targetSelector: '[data-tour="proc-ceo-approve-btn"]',
        instruction: 'Buat proyek baru atau pilih proyek di Pengadaan Barang, cek margin pada bar proyek, dan berikan minimal 1 persetujuan CFO/CEO pada panel Otorisasi Tahap A.3.',
        successConditionText: 'Persetujuan tahap A.3 atau proyek baru tercatat di workspace demo.',
        resultExplanation: 'Proyek telah melewati gerbang otorisasi A.3 dengan jejak peran yang sah.',
        errorExplanation: 'Berikan Review CFO atau Persetujuan Final CEO (dengan Uji Peran Demo sesuai jabatan) pada panel Otorisasi Tahap A.3.',
        requiresAction: true,
        validate: (ctx) => ({
          passed:
            ctx.procurementWorkspace.projects.reduce((s, p) => s + p.approvals.length, 0) >
              ctx.baselineSnapshot.approvalCount ||
            ctx.procurementWorkspace.projects.length > ctx.baselineSnapshot.projectCount,
          errorHint: 'Buat proyek baru atau tekan tombol Review CFO / Persetujuan CEO di tab Proyek Pengadaan Barang.'
        })
      },
      {
        id: 'mod-21-s3',
        moduleId: 'mod-21',
        stepNumber: 3,
        title: 'Tahap 3 — PO, GRN/QC & Mutasi Gudang (Dispatch -> Receive)',
        bhumiNarration: 'Langkah 10–17: Setelah disetujui, proses PO & GRN (atau catat QC/biaya tambahan jika diperlukan), lalu buka "Tracking & Gudang" untuk memindahkan stok (Dispatch -> Receive) serta memeriksa konsistensi persediaan.',
        bhumiPose: 'guiding',
        targetTab: 'procurement-tracking',
        targetSelector: '[data-tour="wh-dispatch-btn"]',
        instruction: 'Buka halaman Tracking & Gudang, eksekusi Dispatch transfer antar-gudang lalu Konfirmasi Receive agar stok tujuan terupdate.',
        successConditionText: 'Tercatat transfer baru yang selesai (RECEIVED) atau mutasi gudang baru di Tracking & Gudang.',
        resultExplanation: 'Persediaan telah berpindah ke gudang tujuan dengan total persediaan global tetap akurat.',
        errorExplanation: 'Buka Tracking & Gudang lalu jalankan 1 siklus Dispatch dan Konfirmasi Receive.',
        requiresAction: true,
        validate: (ctx) => ({
          passed:
            ctx.activeTab === 'procurement-tracking' &&
            ctx.procurementWorkspace.transfers.some(t => t.status === 'RECEIVED') &&
            ctx.procurementWorkspace.transfers.length > ctx.baselineSnapshot.transferCount,
          errorHint: 'Di Tracking & Gudang, lakukan Eksekusi Dispatch lalu klik Konfirmasi Receive pada baris transfer tersebut.'
        })
      },
      {
        id: 'mod-21-s4',
        moduleId: 'mod-21',
        stepNumber: 4,
        title: 'Tahap 4 — Penagihan, Pembayaran & Serah Terima (BAST)',
        bhumiNarration: 'Langkah 18–21: Buka "Penagihan & Serah Terima" untuk memeriksa/menerbitkan invoice proyek, mencatat pembayaran, melihat sisa piutang, dan menerbitkan BAST (FORM 005) atau mengirim draf jurnal penjualan/pelunasan ke Jurnal Otomatis.',
        bhumiPose: 'guiding',
        targetTab: 'procurement-billing',
        targetSelector: '[data-tour="billing-invoice-card"]',
        instruction: 'Buka halaman Penagihan & Serah Terima, lalu catat pembayaran atau terbitkan FORM 005 atau klik "Draft Jurnal Penjualan / Pelunasan".',
        successConditionText: 'Terdapat pembayaran baru, penerbitan BAST FORM 005, atau pengguna meneruskan draf ke Jurnal Otomatis.',
        resultExplanation: 'Dokumen tagihan, arus penerimaan kas piutang, dan berita acara serah terima kini terhubung ke persiapan jurnal keuangan.',
        errorExplanation: 'Pada Penagihan & Serah Terima, catat 1 pembayaran, terbitkan FORM 005, atau klik Draft Jurnal.',
        requiresAction: true,
        validate: (ctx) => {
          const pays = ctx.procurementWorkspace.projects.reduce((s, p) => s + (p.invoice?.payments.length || 0), 0);
          const handovers = ctx.procurementWorkspace.projects.filter(p => p.handoverStatus === 'ISSUED_ARCHIVED').length;
          return {
            passed:
              ctx.activeTab === 'auto-journal' ||
              pays > ctx.baselineSnapshot.paymentCount ||
              handovers > ctx.baselineSnapshot.handoverIssuedCount,
            errorHint: 'Catat pembayaran / terbitkan FORM 005 / klik Draft Jurnal di Penagihan & Serah Terima.'
          };
        }
      },
      {
        id: 'mod-21-s5',
        moduleId: 'mod-21',
        stepNumber: 5,
        title: 'Tahap 5 — Tinjau Jurnal & Laporan Keuangan Akhir',
        bhumiNarration: 'Langkah 22–24: Terakhir, buka Jurnal Umum / Laporan Sederhana / Overview untuk meninjau hasil keuangan proyek Anda! Pastikan seluruh alur tercatat seimbang dan profitabilitas proyek terpantau.',
        bhumiPose: 'celebration',
        targetTab: 'simple-reports',
        targetSelector: '[data-tour="nav-simple-reports"]',
        instruction: 'Buka Jurnal Umum, Laporan Sederhana, atau Procurement Overview untuk menyelesaikan peninjauan akhir.',
        successConditionText: 'Halaman Jurnal Umum, Laporan Sederhana, atau Overview terbuka untuk verifikasi akhir.',
        resultExplanation: 'Selamat! Anda telah menyelesaikan simulasi pengadaan dari perencanaan hingga penyelesaian keuangan. Sekarang Anda memahami bagaimana barang, dokumen, transaksi, dan laporan saling terhubung di dalam SPECTRA.',
        errorExplanation: 'Buka salah satu halaman hasil: Jurnal Umum & AJP, Laporan Sederhana, atau Procurement Overview.',
        requiresAction: true,
        validate: (ctx) => ({
          passed: ['simple-reports', 'journals', 'procurement-overview', 'psak-report', 'dashboard'].includes(ctx.activeTab),
          errorHint: 'Buka Laporan Sederhana, Jurnal Umum & AJP, atau Procurement Overview untuk menutup simulasi.'
        })
      }
    ],
    userGuideSections: {
      overview: 'Simulasi terpadu 24 aktivitas inti dari Kalkulator -> Tax Intelligence -> Pengadaan SOP A.1–B.7 -> Mutasi Gudang -> Penagihan/BAST -> Laporan Keuangan.',
      whenToUse: 'Sebagai latihan akhir komprehensif sebelum pengguna menggunakan sistem Production.',
      steps: [
        'Hitung simulasi & cek tarif di Kalkulator dan Tax Intelligence.',
        'Buat/tinjau proyek dan selesaikan otorisasi CFO -> CEO.',
        'Lakukan Dispatch & Receive di Tracking & Gudang.',
        'Kelola Invoice, Pembayaran, & FORM 005 BAST di Penagihan & Serah Terima.',
        'Verifikasi jurnal terkait, Laporan Keuangan, dan ringkasan profitabilitas di Overview.'
      ],
      exampleInput: 'Skenario proyek PRJ-202612-001 lengkap di Mode Demo.',
      expectedResult: 'Seluruh status proyek, stok gudang 1.000 unit, piutang, draf jurnal, dan laporan konsisten 100%.',
      commonMistakes: [
        'Melompati review CFO/CEO sebelum mencoba menerbitkan PO.',
        'Membuat jurnal manual duplikat atas transaksi pengadaan yang sudah memiliki draf jurnal.'
      ],
      securityWarning: 'Setelah selesai simulasi di Mode Demo, Anda boleh menekan Reset Data Demo atau Muat Ulang Data Contoh tanpa memengaruhi sistem perusahaan.'
    }
  }
];
