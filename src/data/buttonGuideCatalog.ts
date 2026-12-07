import { ButtonGuideEntry, GlossaryTerm } from '../types/training';

export const BUTTON_GUIDE_CATALOG: ButtonGuideEntry[] = [
  {
    id: 'btn-reset-demo',
    selector: '[data-tour="btn-reset-demo"]',
    tab: '*',
    name: 'Reset Data Demo',
    whatItDoes: 'Mengosongkan data latihan transaksi & workspace demo di browser sehingga kembali bersih (0 transaksi latihan).',
    whenToUse: 'Saat Anda ingin memulai skenario latihan dari kondisi kosong atau mengulang simulasi dari awal.',
    requiredData: 'Tidak ada (hanya berlaku di Mode Demo).',
    prerequisites: 'Akun aktif sedang berada dalam Mode Demo Klien terisolasi.',
    destination: 'Tetap di halaman aktif dengan data simulasi dibersihkan.',
    stateChanges: 'Menghapus transaksi simulasi di storage lokal demo (spectra_demo_*) sambil mempertahankan COA dasar.',
    isReversible: 'Tidak otomatis, namun data sampel dapat dimuat ulang dengan klik "Muat Ulang Data Contoh".',
    riskOrConsequence: 'Hanya memengaruhi browser demo lokal; 100% aman dan tidak menyentuh pembukuan Production.'
  },
  {
    id: 'btn-reload-demo',
    selector: '[data-tour="btn-reload-demo"]',
    tab: '*',
    name: 'Muat Ulang Data Contoh',
    whatItDoes: 'Memulihkan dataset sintetis standar Mode Demo (4 transaksi awal, PRJ-202612-001, stok 1.000 unit lintas 4 gudang).',
    whenToUse: 'Setelah melakukan Reset Demo atau jika data sampel terubah selama latihan.',
    requiredData: 'Tidak ada.',
    prerequisites: 'Mode Demo Klien aktif.',
    destination: 'Tetap di halaman aktif dengan seluruh angka latihan pulih ke kondisi standar.',
    stateChanges: 'Mengisi ulang akun, transaksi contoh, proyek PRJ-202612-001, dan stok gudang A=400, B=350, C=250, D=0.',
    isReversible: 'Menimpa modifikasi latihan terakhir di browser demo.',
    riskOrConsequence: 'Aman dari pembukuan resmi perusahaan.'
  },
  {
    id: 'btn-dashboard-add-tx',
    selector: '[data-tour="dashboard-add-tx"]',
    tab: 'dashboard',
    name: 'Tambah (Transaksi Jurnal Umum)',
    whatItDoes: 'Membuka formulir entri voucher jurnal umum manual (Debit/Kredit).',
    whenToUse: 'Ketika ingin mencatat penerimaan, pengeluaran, pembelian kredit, atau pelunasan langsung ke Jurnal Umum.',
    requiredData: 'Tanggal, No. Bukti, Keterangan, minimal 2 baris akun (Debit dan Kredit dengan total seimbang).',
    prerequisites: 'Sudah mengetahui akun Debit & Kredit yang sesuai.',
    destination: 'Membuka dialog TransactionModal.',
    stateChanges: 'Menyimpan transaksi baru ke daftar jurnal dan memperbarui seluruh KPI & laporan secara otomatis.',
    isReversible: 'Dapat diedit atau dihapus di menu Jurnal Umum & AJP dalam Mode Demo.',
    riskOrConsequence: 'Jurnal dengan total Debit != Kredit otomatis ditolak.'
  },
  {
    id: 'btn-ar-sample',
    selector: '[data-tour="ar-sample-btn"]',
    tab: 'auto-record',
    name: 'Contoh Resmi (Nota Baut & PB1)',
    whatItDoes: 'Memuat gambar bukti transaksi demo dan mengisi deskripsi latihan tanpa menghabiskan kuota AI.',
    whenToUse: 'Saat berlatih alur Auto Record di Mode Demo tanpa harus mengunggah foto struk fisik.',
    requiredData: 'Tidak ada.',
    prerequisites: 'Berada di modul Auto Record (Tahap 1: Upload Bukti & POS).',
    destination: 'Mengisi form unggah Tahap 1 dan pratinjau struk simulasi.',
    stateChanges: 'Mengatur preview bukti demo siap untuk diekstrak ke Tahap 2.',
    isReversible: 'Dapat diganti dengan unggah berkas lain atau klik Reset berkas.',
    riskOrConsequence: 'Aman, 0 kuota API Groq AI.'
  },
  {
    id: 'btn-ar-extract',
    selector: '[data-tour="ar-extract-btn"]',
    tab: 'auto-record',
    name: 'Jalankan Ekstraksi AI & HTR (Lanjut ke Tahap 2)',
    whatItDoes: 'Memproses gambar/PDF bukti transaksi menjadi daftar item terstruktur, verifikasi vertikal-horizontal, dan saran jurnal.',
    whenToUse: 'Setelah memilih kode POS, mengisi keterangan singkat, dan memilih file bukti / contoh demo.',
    requiredData: 'Kode POS terpilih + bukti gambar/PDF atau contoh simulasi.',
    prerequisites: 'Tahap 1 memiliki file bukti atau keterangan.',
    destination: 'Berpindah ke Tahap 2: Koreksi & Spreadsheet.',
    stateChanges: 'Membuat baris item ekstrak, menghitung total, dan mengecek indikasi biaya transfer bank.',
    isReversible: 'Pengguna dapat kembali ke tab Tahap 1 atau mengedit seluruh angka item di Tahap 2.',
    riskOrConsequence: 'Jika sistem mendeteksi kata biaya transfer namun nominal kosong, tombol simpan diblokir hingga dikonfirmasi.'
  },
  {
    id: 'btn-ar-proceed-aj',
    selector: '[data-tour="ar-proceed-aj-btn"]',
    tab: 'auto-record',
    name: 'Lanjutkan ke Jurnal Otomatis',
    whatItDoes: 'Menyimpan bukti ke arsip lokal sebagai menunggu jurnal dan membawa item terverifikasi ke modul Jurnal Otomatis.',
    whenToUse: 'Setelah angka dan item pada Tahap 2 diperiksa dan sesuai dengan bukti.',
    requiredData: 'Total transaksi > Rp 0 dan tidak ada biaya bank yang belum dikonfirmasi.',
    prerequisites: 'Item terverifikasi pada Tahap 2 dan biaya admin bank sudah dikonfirmasi.',
    destination: 'Berpindah ke modul Jurnal Otomatis dengan draf jurnal terisi.',
    stateChanges: 'Mencatat berkas ke daftar arsip/antrean jurnal dan menyimpan draft sementara.',
    isReversible: 'Belum memposting ke Jurnal Umum hingga disetujui di Jurnal Otomatis.',
    riskOrConsequence: 'Mencegah duplikasi karena nomor berkas dikunci secara berurutan.',
    disabledReasonResolver: (ctx) => {
      if (ctx.domEvents['ar_unconfirmed_fee']?.payload?.hasUnconfirmedFee) {
        return 'Nonaktif karena sistem mendeteksi biaya transfer bank pada struk belum dikonfirmasi di Tahap 2.';
      }
      return null;
    }
  },
  {
    id: 'btn-aj-approve',
    selector: '[data-tour="aj-approve-btn"]',
    tab: 'auto-journal',
    name: 'Approve & Simpan ke Jurnal Umum',
    whatItDoes: 'Membukukan draf jurnal otomatis secara resmi ke Jurnal Umum & AJP dan menandai berkas sudah dijurnal.',
    whenToUse: 'Setelah memeriksa akun Debit, Kredit, nominal seimbang, dan keterangan transaksi.',
    requiredData: 'Minimal 2 baris jurnal dengan total Debit = Total Kredit (Selisih Rp 0).',
    prerequisites: 'Selisih Debit/Kredit bernilai Rp 0 dan belum pernah diposting ganda.',
    destination: 'Memperbarui Jurnal Umum, Buku Besar, serta Laporan Keuangan.',
    stateChanges: 'Menambahkan transaksi permanen demo ke Jurnal Umum & mengupdate saldo akun.',
    isReversible: 'Dapat dihapus di Jurnal Umum Mode Demo jika diperlukan.',
    riskOrConsequence: 'Memengaruhi seluruh laporan laba rugi dan neraca begitu disetujui.',
    disabledReasonResolver: (ctx) => {
      if (ctx.domEvents['aj_balance_state']?.payload?.selisih > 0) {
        return 'Nonaktif karena Total Debit dan Kredit belum seimbang (Selisih > Rp 0).';
      }
      return null;
    }
  },
  {
    id: 'btn-proc-create-proj',
    selector: '[data-tour="proc-create-project-btn"]',
    tab: 'procurement-inventory',
    name: '+ Buat Proyek Pengadaan',
    whatItDoes: 'Mendaftarkan Single Project ID baru (`PRJ-...`) pada tahap perencanaan A.2 beserta nilai kontrak & estimasi HPP.',
    whenToUse: 'Saat memulai pengadaan baru setelah mengecek estimasi harga di Kalkulator.',
    requiredData: 'Judul proyek, nama pelanggan, estimasi kontrak pre-PPN, dan estimasi HPP.',
    prerequisites: 'Berada di subtab Proyek SOP A.1–B.7 & Revisi.',
    destination: 'Menambahkan proyek ke daftar Single Project ID Aktif.',
    stateChanges: 'Membuat entitas proyek baru di workspace pengadaan dan menyiapkan FORM 001.',
    isReversible: 'Dapat direvisi melalui mekanisme SOP Revision Loop.',
    riskOrConsequence: 'Perubahan pasca-persetujuan akan menginvalidasi persetujuan CEO/CFO lama.'
  },
  {
    id: 'btn-proc-approve-ceo',
    selector: '[data-tour="proc-ceo-approve-btn"]',
    tab: 'procurement-inventory',
    name: 'Persetujuan Final CEO (YA)',
    whatItDoes: 'Memberikan otorisasi final SOP tahap A.3 (FORM 003) sehingga pengadaan boleh menerbitkan Purchase Order.',
    whenToUse: 'Setelah Review Finansial CFO selesai dan proyek siap dibeli.',
    requiredData: 'Single Project ID terpilih dan peran aktif adalah CEO / Direktur Utama.',
    prerequisites: 'Peran demo/akun harus memiliki hak CEO (least privilege; Admin IT dan CFO diblokir).',
    destination: 'Tahap proyek berlanjut ke A.4 (Purchase Order siap diterbitkan).',
    stateChanges: 'Mencatat stempel audit persetujuan CEO yang sah.',
    isReversible: 'Jika proyek direvisi nantinya, persetujuan otomatis dibatalkan untuk review ulang.',
    riskOrConsequence: 'Persetujuan bukan pembayaran; hanya membuka izin penerbitan PO.',
    disabledReasonResolver: (ctx) => {
      if (ctx.isDemoMode && ctx.demoRoleOverride && ctx.demoRoleOverride !== 'CEO') {
        return `Diblokir oleh SOP Least Privilege: peran uji aktif adalah ${ctx.demoRoleOverride}, bukan Direktur Utama (CEO).`;
      }
      return null;
    }
  },
  {
    id: 'btn-wh-dispatch',
    selector: '[data-tour="wh-dispatch-btn"]',
    tab: 'procurement-tracking',
    name: 'Eksekusi Dispatch (In-Transit)',
    whatItDoes: 'Tahap 1 transfer internal: mengurangi stok tersedia gudang asal dan memindahkan qty tersebut ke status In Transit.',
    whenToUse: 'Ketika barang meninggalkan gudang asal menuju gudang tujuan namun belum tiba secara fisik.',
    requiredData: 'Gudang asal != gudang tujuan, SKU valid, Qty > 0 dan <= stok tersedia gudang asal.',
    prerequisites: 'Peran aktif memiliki kewenangan Gudang / COO dan stok asal mencukupi.',
    destination: 'Membuat tiket transfer berstatus IN_TRANSIT di tabel mutasi.',
    stateChanges: 'Stok asal berkurang, In-Transit bertambah, total stok perusahaan tetap konstan.',
    isReversible: 'Diselesaikan dengan konfirmasi Receive di gudang tujuan.',
    riskOrConsequence: 'Sistem menolak transfer melebihi stok tersedia agar tidak terjadi stok negatif.'
  },
  {
    id: 'btn-wh-receive',
    selector: '[data-tour="wh-receive-btn"]',
    tab: 'procurement-tracking',
    name: 'Konfirmasi Receive',
    whatItDoes: 'Tahap 2 transfer internal: menuntaskan transfer IN_TRANSIT dan menambah stok tersedia pada gudang tujuan.',
    whenToUse: 'Ketika barang fisik benar-benar tiba di gudang tujuan.',
    requiredData: 'Tiket transfer berstatus IN_TRANSIT.',
    prerequisites: 'Transfer sudah di-dispatch lebih dulu.',
    destination: 'Status transfer berubah menjadi RECEIVED.',
    stateChanges: 'In-Transit berkurang, stok gudang tujuan bertambah, total stok perusahaan tetap sama.',
    isReversible: 'Sekali diterima tidak dapat di-receive ulang (proteksi double-receive).',
    riskOrConsequence: 'Selisih qty (discrepancy) otomatis ditandai DISCREPANCY_REVIEW.'
  },
  {
    id: 'btn-lc-continue-proc',
    selector: '[data-tour="lc-continue-proc-btn"]',
    tab: 'landed-cost',
    name: 'Lanjutkan ke Pembelian',
    whatItDoes: 'Membawa hasil estimasi simulasi HPP ke modul Pengadaan Barang untuk dibuat menjadi proyek A.2.',
    whenToUse: 'Setelah simulasi Domestik/Impor selesai dievaluasi dan Anda siap memulai pengadaan resmi.',
    requiredData: 'Simulasi memiliki minimal 1 SKU dan kalkulasi tidak terblokir tarif UNKNOWN.',
    prerequisites: 'Apabila memakai HS Code impor, tarif Tax Engine tidak boleh UNKNOWN.',
    destination: 'Berpindah ke modul Pengadaan Barang.',
    stateChanges: 'Menyimpan handoff simulasi agar mudah diproses di pengadaan tanpa mengubah jurnal.',
    isReversible: 'Pengadaan tetap berupa draf hingga disetujui CEO.',
    riskOrConsequence: 'Kalkulator sendiri tidak pernah membuat jurnal atau mengubah stok.'
  }
];

export const GLOSSARY_TERMS: GlossaryTerm[] = [
  {
    term: 'Debit & Kredit',
    category: 'Akuntansi',
    shortDef: 'Dua sisi pembukuan berpasangan (double-entry) yang jumlah totalnya harus selalu sama pada setiap transaksi.',
    practicalExample: 'Beli perlengkapan tunai Rp500.000 -> Debit Beban Perlengkapan Kantor Rp500.000, Kredit Kas Rp500.000.'
  },
  {
    term: 'Chart of Accounts (COA)',
    category: 'Akuntansi',
    shortDef: 'Daftar kode dan nama akun perusahaan untuk mengelompokkan Harta, Utang, Modal, Pendapatan, dan Beban.',
    practicalExample: 'Kode 10001 untuk Kas (Header: 10000 Harta Lancar), 50006 untuk Beban Perlengkapan Kantor.'
  },
  {
    term: 'Saldo Normal (Db / Kr)',
    category: 'Akuntansi',
    shortDef: 'Sisi alami yang menambah nilai suatu akun. Aset & Beban bersaldo normal Debit (Db); Utang, Modal, & Pendapatan bersaldo normal Kredit (Kr).',
    practicalExample: 'Akun Kas (Db) bertambah saat didebit dan berkurang saat dikredit.'
  },
  {
    term: 'POS (Kode Jenis Transaksi Auto Record)',
    category: 'Akuntansi',
    shortDef: 'Klasifikasi tujuan transaksi pada Auto Record (misal POS A Pembelian Langsung, POS B Penjualan/Penerimaan) agar sistem menyarankan jurnal SAK yang tepat.',
    practicalExample: 'Memilih POS [A] untuk nota pengeluaran kas otomatis memasangkan beban dengan Kas (10001).'
  },
  {
    term: 'Single Project ID (PRJ-...)',
    category: 'Procurement',
    shortDef: 'Nomor identitas tunggal yang mengikat proyek dari tahap A.1 hingga B.7, seluruh 5 Formulir Resmi, PO, transfer gudang, biaya tambahan, hingga penagihan.',
    practicalExample: 'PRJ-202612-001 menghubungkan kontrak Rp2M, FORM 001–005, PO, dan piutang pelanggan.'
  },
  {
    term: 'SOP Revision Loop (A.2 -> A.3)',
    category: 'Procurement',
    shortDef: 'Aturan kontrol internal: setiap perubahan nilai kontrak, kuantitas, atau spesifikasi setelah persetujuan otomatis membatalkan persetujuan lama untuk di-review ulang.',
    practicalExample: 'Revisi harga PO menandai approval CEO sebelumnya invalid sehingga perlu persetujuan ulang.'
  },
  {
    term: 'In-Transit Inventory (Transfer 2-Tahap)',
    category: 'Procurement',
    shortDef: 'Stok yang sudah di-Dispatch dari gudang asal namun belum di-Receive di gudang tujuan. Menjaga total persediaan perusahaan selalu konsisten.',
    practicalExample: 'Dispatch 100 unit dari Gudang A (400->300) memunculkan 100 In-Transit hingga Gudang D mengonfirmasi Receive (0->100).'
  },
  {
    term: 'CIF (Cost, Insurance, Freight)',
    category: 'Perpajakan',
    shortDef: 'Nilai pabean impor yang terdiri dari harga barang (FOB) ditambah biaya pengiriman laut/udara (Freight) dan asuransi.',
    practicalExample: 'Harga Rp5.000.000 + Freight Rp900.000 + Asuransi Rp100.000 = CIF Rp6.000.000.'
  },
  {
    term: 'Pajak Kreditabel (PPN Masukan & PPh 22)',
    category: 'Perpajakan',
    shortDef: 'Pajak yang dibayar saat beli/impor bagi PKP/API yang dapat dikreditkan sehingga dipisahkan dari HPP persediaan (bukan menjadi biaya produk), berbeda dengan pengeluaran kas total.',
    practicalExample: 'Keluar kas total Rp7.320.750 termasuk PPN & PPh 22, namun HPP persediaan hanya CIF + Bea Masuk bila pajak dapat dikreditkan.'
  },
  {
    term: 'Fail-Closed Tax Engine & PENDING_CFO_APPROVAL',
    category: 'Perpajakan',
    shortDef: 'Tarif yang tidak ditemukan tidak pernah dianggap 0%, dan usulan tarif baru hasil pembaruan regulasi wajib menunggu persetujuan ApU/CFO sebelum aktif.',
    practicalExample: 'HS Code baru berstatus PENDING_CFO_APPROVAL tidak dipakai menghitung resmi hingga disetujui.'
  }
];
