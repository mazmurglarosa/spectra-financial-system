/**
 * =========================================================================================
 * SPECTRA AUTOMATION BOT - GOOGLE APPS SCRIPT
 * SINKRONISASI BUKTI TRANSAKSI KE SPREADSHEET (datasheet_bukti_transaksi)
 * & MANAJEMEN FOLDER GOOGLE DRIVE (Data Hasil Transaksi)
 * =========================================================================================
 * 
 * Target Tabel:
 * PT. NIRWANA BHUMI ENERGY — INTEGRATED MANAGEMENT SYSTEMS (FINANCE MANAGEMENT)
 * Header Berada pada Baris 5 (Kolom A s.d. K)
 * Baris Pengisian Data: Tepat Mulai dari Sel A6 hingga K6 ke bawah (A6:K6, A7:K7, dst.)
 * 
 * Kolom A (1) : No
 * Kolom B (2) : Tanggal
 * Kolom C (3) : Bulan
 * Kolom D (4) : Tahun
 * Kolom E (5) : Nama Transaksi (apa yang dibeli/terjadi)
 * Kolom F (6) : Harga satuan
 * Kolom G (7) : kuantitas
 * Kolom H (8) : Harga total
 * Kolom I (9) : Nomor Berkas
 * Kolom J (10): Link Berkas
 * Kolom K (11): POS
 * 
 * PEMISAHAN FOLDER GOOGLE DRIVE:
 * 1. Folder "data_web" (1W0rIE3dXHVm6JwB9glV0yWB80QcEUywn):
 *    KHUSUS untuk aset web, foto background, logo perusahaan, settings.
 * 2. Folder "Data Hasil Transaksi" (1W4Z0NCD_UhCbopryM4li2V0LgqDe_oE9):
 *    KHUSUS untuk seluruh berkas fisik bukti transaksi (BT/...) dari Auto Record.
 * =========================================================================================
 */

// Konfigurasi Tabel Sesuai Format Resmi PT. Nirwana Bhumi Energy
var CONFIG = {
  TARGET_SHEET_NAME: 'main',                                            // Nama Sheet / Tab yang dituju
  START_ROW: 6,                                                         // Baris pertama pengisian data (A6 s.d. K6)
  START_COL: 1,                                                         // Kolom A (Kolom ke-1)
  TOTAL_COLS: 11,                                                       // Kolom A s.d. K (11 kolom)
  TRANSACTIONS_FOLDER_ID: '1W4Z0NCD_UhCbopryM4li2V0LgqDe_oE9',         // Folder Data Hasil Transaksi
  WEB_DATA_FOLDER_ID: '1W0rIE3dXHVm6JwB9glV0yWB80QcEUywn',              // Folder data_web (khusus web assets)
  BACKUP_FOLDER_NAME: 'SPECTRA_SYSTEM_BACKUPS'                          // Folder Khusus Snapshot Backup JSON
};

/**
 * Menu Kustom di Google Spreadsheet saat file dibuka
 */
function onOpen() {
  var ui = SpreadsheetApp.getUi();
  ui.createMenu('⚡ SPECTRA Bot')
    .addItem('📥 Isi Contoh Transaksi Resmi (Mulai Baris A6)', 'isiContohTransaksiResmi')
    .addItem('🎨 Rapikan Format Tabel (A6:K)', 'rapikanFormatTabel')
    .addSeparator()
    .addItem('📦 Pindahkan Berkas BT Lama ke Folder Data Hasil Transaksi', 'pindahkanBuktiTransaksiKeDataHasil')
    .addItem('💾 Info Folder Backup JSON Sistem', 'tampilkanInfoFolderBackup')
    .addSeparator()
    .addItem('🗑️ Reset Total: Kosongkan Tabel (A6:K) & Folder Hasil Transaksi', 'eksekusiResetTotalDenganKonfirmasi')
    .addToUi();
}

/**
 * Endpoint HTTP GET (Untuk cek status bot & uji koneksi)
 */
function doGet(e) {
  try {
    var sheet = getTargetSheet();
    var lastRow = sheet.getLastRow();
    var dataCount = Math.max(0, lastRow - CONFIG.START_ROW + 1);

    // Pemeriksaan izin Drive non-destruktif untuk deteksi dini error OAuth DriveApp.getFolderById
    var driveAuthorized = false;
    var driveAuthError = null;
    var backupFolderReady = false;
    try {
      var txFolderCheck = DriveApp.getFolderById(CONFIG.TRANSACTIONS_FOLDER_ID);
      var backupCheck = txFolderCheck.getFoldersByName(CONFIG.BACKUP_FOLDER_NAME);
      driveAuthorized = true;
      backupFolderReady = backupCheck.hasNext();
    } catch (driveErr) {
      driveAuthorized = false;
      driveAuthError = driveErr.toString();
    }

    var response = {
      status: 'online',
      system: 'SPECTRA_FINANCIAL_SYSTEM',
      bot: 'SPECTRA Spreadsheet & Drive Automation Bot',
      sheetName: sheet.getName(),
      startRow: CONFIG.START_ROW,
      startCol: 'A (Kolom 1)',
      endCol: 'K (Kolom 11)',
      currentLastRow: lastRow,
      totalDataRows: dataCount,
      transactionsFolderId: CONFIG.TRANSACTIONS_FOLDER_ID,
      driveAuthorized: driveAuthorized,
      backupFolderReady: backupFolderReady,
      driveAuthError: driveAuthError,
      timestamp: new Date().toISOString(),
      message: driveAuthorized
        ? 'Bot Google Apps Script aktif! Izin Spreadsheet & Google Drive (A6:K + Backup) terotorisasi penuh.'
        : 'Bot Google Apps Script online, TETAPI otorisasi Google Drive belum diberikan. Jalankan fungsi menu di Sheets atau redeploy dengan scope https://www.googleapis.com/auth/drive.'
    };

    return ContentService.createTextOutput(JSON.stringify(response))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({
      status: 'error',
      message: err.toString()
    })).setMimeType(ContentService.MimeType.JSON);
  }
}

/**
 * Mengambil secret bot yang dikonfigurasi pada Script Properties.
 * File > Project Properties > Script Properties (Key: SPECTRA_BOT_SECRET).
 */
function getBotSecret() {
  var props = PropertiesService.getScriptProperties();
  var secret = props.getProperty('SPECTRA_BOT_SECRET') ||
               props.getProperty('BOT_SECRET') ||
               props.getProperty('SECRET_KEY');
  return secret ? secret.trim() : '';
}

/**
 * Menghitung hash SHA-256 hex string dari konten teks
 */
function computeSha256Hex(contentStr) {
  var rawBytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, contentStr, Utilities.Charset.UTF_8);
  var hex = '';
  for (var i = 0; i < rawBytes.length; i++) {
    var b = rawBytes[i];
    var val = (b < 0 ? b + 256 : b).toString(16);
    hex += (val.length === 1 ? '0' : '') + val;
  }
  return hex.toLowerCase();
}

/**
 * Endpoint HTTP POST (Menerima data JSON dari SPECTRA SIKEU2 dengan Validasi Keamanan Ketat)
 */
function doPost(e) {
  try {
    var rawContent = e.postData ? e.postData.contents : '';
    if (!rawContent) {
      return ContentService.createTextOutput(JSON.stringify({
        status: 'error',
        code: 'EMPTY_PAYLOAD',
        message: 'Payload kosong / tidak ada data yang dikirim.',
        timestamp: new Date().toISOString()
      })).setMimeType(ContentService.MimeType.JSON);
    }

    var payload;
    try {
      payload = JSON.parse(rawContent);
    } catch (parseErr) {
      return ContentService.createTextOutput(JSON.stringify({
        status: 'error',
        code: 'INVALID_JSON',
        message: 'Format payload bukan JSON valid: ' + parseErr.message,
        timestamp: new Date().toISOString()
      })).setMimeType(ContentService.MimeType.JSON);
    }

    // =========================================================================
    // 1. VALIDASI SECRET (WAJIB COCOK DENGAN SCRIPT PROPERTIES)
    // =========================================================================
    var expectedSecret = getBotSecret();
    if (!expectedSecret) {
      return ContentService.createTextOutput(JSON.stringify({
        status: 'error',
        code: 'SERVER_MISCONFIGURED',
        message: 'OTORISASI GAGAL: SPECTRA_BOT_SECRET belum dikonfigurasi di Script Properties Google Apps Script.',
        timestamp: new Date().toISOString()
      })).setMimeType(ContentService.MimeType.JSON);
    }

    if (!payload.secret || typeof payload.secret !== 'string' || payload.secret.trim() !== expectedSecret) {
      return ContentService.createTextOutput(JSON.stringify({
        status: 'error',
        code: 'UNAUTHORIZED',
        message: 'Otorisasi ditolak: Secret SPECTRA Bot tidak valid atau tidak disertakan.',
        timestamp: new Date().toISOString()
      })).setMimeType(ContentService.MimeType.JSON);
    }

    // =========================================================================
    // 2. VALIDASI TIMESTAMP & REPLAY ATTACK PREVENTION (NONCE)
    // =========================================================================
    if (!payload.timestamp || typeof payload.timestamp !== 'string') {
      return ContentService.createTextOutput(JSON.stringify({
        status: 'error',
        code: 'MISSING_TIMESTAMP',
        message: 'Parameter timestamp ISO wajib disertakan.',
        timestamp: new Date().toISOString()
      })).setMimeType(ContentService.MimeType.JSON);
    }

    var clientTime = new Date(payload.timestamp).getTime();
    var now = new Date().getTime();
    if (isNaN(clientTime) || Math.abs(now - clientTime) > 5 * 60 * 1000) {
      return ContentService.createTextOutput(JSON.stringify({
        status: 'error',
        code: 'EXPIRED_OR_INVALID_TIMESTAMP',
        message: 'Permintaan ditolak: Timestamp kedaluwarsa atau di luar toleransi 5 menit.',
        timestamp: new Date().toISOString()
      })).setMimeType(ContentService.MimeType.JSON);
    }

    if (!payload.nonce || typeof payload.nonce !== 'string' || payload.nonce.trim().length < 8) {
      return ContentService.createTextOutput(JSON.stringify({
        status: 'error',
        code: 'INVALID_NONCE',
        message: 'Parameter nonce kriptografis (min 8 karakter) wajib disertakan untuk mencegah serangan replay.',
        timestamp: new Date().toISOString()
      })).setMimeType(ContentService.MimeType.JSON);
    }

    var cache = CacheService.getScriptCache();
    var nonceKey = 'spectra_nonce_' + payload.nonce.trim();
    if (cache.get(nonceKey)) {
      return ContentService.createTextOutput(JSON.stringify({
        status: 'error',
        code: 'REPLAY_ATTACK_DETECTED',
        message: 'Replay terdeteksi: Nonce ini sudah pernah diproses sebelumnya.',
        timestamp: new Date().toISOString()
      })).setMimeType(ContentService.MimeType.JSON);
    }
    // Simpan nonce selama 10 menit (600 detik)
    cache.put(nonceKey, '1', 600);

    // =========================================================================
    // 3. ROUTING AKSI DENGAN NAMA KANONIKAL KETAT (TANPA ALIAS)
    // =========================================================================
    var action = payload.action;

    // Aksi 1: Simpan Backup JSON ke Google Drive (SAVE_BACKUP_JSON)
    if (action === 'SAVE_BACKUP_JSON') {
      var fileName = payload.fileName || ('spectra-backup-' + new Date().toISOString().replace(/[:.]/g, '-') + '.json');
      var contentStr = typeof payload.content === 'string' ? payload.content : JSON.stringify(payload.content, null, 2);
      
      if (!contentStr || contentStr.trim().length === 0) {
        throw new Error('Konten snapshot backup kosong.');
      }

      var backupFolder = getOrCreateBackupFolder();
      var file = backupFolder.createFile(fileName, contentStr, MimeType.PLAIN_TEXT);
      var fileId = file.getId();
      var fileSize = file.getSize();

      // Verifikasi ulang dengan membaca konten langsung dari Drive
      var checkContent = file.getBlob().getDataAsString();
      if (!checkContent || checkContent.length === 0) {
        file.setTrashed(true);
        throw new Error('Gagal membaca ulang berkas snapshot yang baru dibuat di Google Drive.');
      }

      // Verifikasi integritas kriptografis SHA-256
      var computedHash = computeSha256Hex(checkContent);
      if (payload.sha256) {
        var expectedHash = payload.sha256.trim().toLowerCase();
        if (computedHash !== expectedHash) {
          file.setTrashed(true);
          throw new Error('Integritas snapshot gagal: SHA-256 Drive (' + computedHash + ') tidak cocok dengan muatan (' + expectedHash + '). Berkas dibatalkan.');
        }
      }

      return ContentService.createTextOutput(JSON.stringify({
        status: 'success',
        action: 'SAVE_BACKUP_JSON',
        fileId: fileId,
        fileName: fileName,
        fileSize: fileSize,
        fileUrl: file.getUrl(),
        isVerifiedReadable: true,
        sha256: computedHash,
        timestamp: new Date().toISOString()
      })).setMimeType(ContentService.MimeType.JSON);
    }

    // Aksi 2: Baca Backup JSON dari Google Drive (Dibatasi HANYA folder backup resmi)
    if (action === 'READ_BACKUP_JSON') {
      if (!payload.fileId || typeof payload.fileId !== 'string') {
        throw new Error('fileId wajib disertakan untuk membaca backup.');
      }

      var fileIdToRead = payload.fileId.trim();
      var targetFile = DriveApp.getFileById(fileIdToRead);
      var backupFolder = getOrCreateBackupFolder();
      var backupFolderId = backupFolder.getId();

      // Verifikasi kepemilikan parent folder: wajib berada di dalam SPECTRA_SYSTEM_BACKUPS
      var parents = targetFile.getParents();
      var isInsideOfficialBackupFolder = false;
      while (parents.hasNext()) {
        if (parents.next().getId() === backupFolderId) {
          isInsideOfficialBackupFolder = true;
          break;
        }
      }

      if (!isInsideOfficialBackupFolder) {
        return ContentService.createTextOutput(JSON.stringify({
          status: 'error',
          code: 'FORBIDDEN_FILE_ACCESS',
          message: 'Akses ditolak: Berkas bukan berada di dalam folder backup resmi SPECTRA (' + CONFIG.BACKUP_FOLDER_NAME + '). Akses diblokir demi keamanan.',
          timestamp: new Date().toISOString()
        })).setMimeType(ContentService.MimeType.JSON);
      }

      var readContent = targetFile.getBlob().getDataAsString();
      var readSha256 = computeSha256Hex(readContent);

      return ContentService.createTextOutput(JSON.stringify({
        status: 'success',
        action: 'READ_BACKUP_JSON',
        fileId: fileIdToRead,
        fileName: targetFile.getName(),
        fileSize: targetFile.getSize(),
        sha256: readSha256,
        content: readContent,
        timestamp: new Date().toISOString()
      })).setMimeType(ContentService.MimeType.JSON);
    }

    // Aksi 3: Kosongkan Baris A6:K (Hanya aksi kanonikal CLEAR_TRANSACTIONS_A6_K, tanpa alias)
    if (action === 'CLEAR_TRANSACTIONS_A6_K') {
      var shouldClearDrive = payload.clearDrive === true;
      var resetResult = eksekusiResetTotal(shouldClearDrive);
      var resetResponse = {
        status: 'success',
        action: 'CLEAR_TRANSACTIONS_A6_K',
        message: 'SUKSES RESET: Tabel Spreadsheet (A6:K) telah dikosongkan. Baris data tersisa: ' + resetResult.dataRowsRemaining + '.',
        rowsCleared: resetResult.rowsCleared,
        dataRowsRemaining: resetResult.dataRowsRemaining,
        isCleared: resetResult.isCleared,
        deletedFilesCount: resetResult.deletedFilesCount,
        timestamp: new Date().toISOString()
      };
      return ContentService.createTextOutput(JSON.stringify(resetResponse))
        .setMimeType(ContentService.MimeType.JSON);
    }

    // Aksi 4: Verifikasi Kekosongan Tabel (Hanya aksi kanonikal VERIFY_EMPTY)
    if (action === 'VERIFY_EMPTY') {
      var sheetVerify = getTargetSheet();
      var currentLastRow = sheetVerify.getLastRow();
      var a6kCheck = countNonEmptyRowsInA6K(sheetVerify);
      return ContentService.createTextOutput(JSON.stringify({
        status: 'success',
        action: 'VERIFY_EMPTY',
        isEmpty: a6kCheck.nonEmptyRows === 0,
        currentLastRow: currentLastRow,
        startRow: CONFIG.START_ROW,
        dataRowsRemaining: a6kCheck.nonEmptyRows,
        timestamp: new Date().toISOString()
      })).setMimeType(ContentService.MimeType.JSON);
    }

    // Aksi 5: Migrasi Berkas Lama (Hanya aksi kanonikal moveOldReceipts)
    if (action === 'moveOldReceipts') {
      var moveResult = pindahkanBuktiTransaksiKeDataHasilInternal();
      return ContentService.createTextOutput(JSON.stringify({
        status: 'success',
        action: 'moveOldReceipts',
        message: 'Berhasil memindahkan ' + moveResult.movedCount + ' berkas ke folder Data Hasil Transaksi.',
        movedCount: moveResult.movedCount,
        files: moveResult.movedNames,
        timestamp: new Date().toISOString()
      })).setMimeType(ContentService.MimeType.JSON);
    }

    // Aksi 6: Append Rows Transaksi (Kanonikal appendRows)
    if (action === 'appendRows' || (!action && payload.rows)) {
      var rows = payload.rows || (Array.isArray(payload) ? payload : [payload]);
      if (!rows || rows.length === 0) {
        throw new Error('Array baris transaksi (rows) kosong.');
      }

      var sheet = getTargetSheet();
      var insertResult = insertTransactionRows(sheet, rows);

      var response = {
        status: 'success',
        action: 'appendRows',
        message: 'Berhasil menyinkronkan ' + rows.length + ' baris transaksi ke Google Spreadsheet mulai dari baris A' + insertResult.startRow + ' hingga K' + insertResult.endRow + '!',
        insertedCount: rows.length,
        startRow: insertResult.startRow,
        endRow: insertResult.endRow,
        cellRange: 'A' + insertResult.startRow + ':K' + insertResult.endRow,
        timestamp: new Date().toISOString()
      };

      return ContentService.createTextOutput(JSON.stringify(response))
        .setMimeType(ContentService.MimeType.JSON);
    }

    // Aksi tidak dikenal / alias tidak diizinkan -> Ditolak keras (Fail-Closed)
    return ContentService.createTextOutput(JSON.stringify({
      status: 'error',
      code: 'UNKNOWN_OR_UNAUTHORIZED_ACTION',
      message: 'Aksi "' + action + '" tidak diizinkan atau tidak dikenali oleh SPECTRA Bot.',
      timestamp: new Date().toISOString()
    })).setMimeType(ContentService.MimeType.JSON);

  } catch (err) {
    var errorResponse = {
      status: 'error',
      code: 'EXECUTION_ERROR',
      message: 'Gagal memproses data: ' + err.toString(),
      timestamp: new Date().toISOString()
    };

    return ContentService.createTextOutput(JSON.stringify(errorResponse))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

/**
 * Mengambil sheet target 'main' atau sheet pertama yang berisi tabel
 */
function getTargetSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(CONFIG.TARGET_SHEET_NAME);
  
  if (!sheet) {
    var allSheets = ss.getSheets();
    for (var i = 0; i < allSheets.length; i++) {
      if (allSheets[i].getName().toLowerCase() === CONFIG.TARGET_SHEET_NAME.toLowerCase()) {
        sheet = allSheets[i];
        break;
      }
    }
  }

  if (!sheet) {
    sheet = ss.getSheets()[0];
  }

  return sheet;
}

/**
 * Mencari baris kosong berikutnya di bawah header (mulai baris 6)
 */
function findNextEmptyRow(sheet) {
  var lastRow = sheet.getLastRow();
  if (lastRow < CONFIG.START_ROW) {
    return CONFIG.START_ROW;
  }

  var numRowsToCheck = lastRow - CONFIG.START_ROW + 1;
  var rangeA = sheet.getRange(CONFIG.START_ROW, 1, numRowsToCheck, 1).getValues();
  var rangeE = sheet.getRange(CONFIG.START_ROW, 5, numRowsToCheck, 1).getValues();

  for (var i = 0; i < numRowsToCheck; i++) {
    var valA = rangeA[i][0];
    var valE = rangeE[i][0];
    if ((valA === '' || valA === null || valA === undefined) &&
        (valE === '' || valE === null || valE === undefined)) {
      return CONFIG.START_ROW + i;
    }
  }

  return lastRow + 1;
}

/**
 * Memasukkan baris transaksi ke dalam tabel sheet mulai Kolom A s.d. K
 */
function insertTransactionRows(sheet, rows) {
  var targetRow = findNextEmptyRow(sheet);
  var numRows = rows.length;
  var values = [];

  for (var i = 0; i < numRows; i++) {
    var r = rows[i];

    var no = r.no !== undefined && r.no !== null ? Number(r.no) : (targetRow - CONFIG.START_ROW + i + 1);
    var tanggal = r.tanggal ? Number(r.tanggal) : new Date().getDate();
    var bulan = r.bulan ? Number(r.bulan) : (new Date().getMonth() + 1);
    var tahun = r.tahun ? Number(r.tahun) : new Date().getFullYear();
    var namaTransaksi = r.namaTransaksi || r.nama || '-';
    var hargaSatuan = r.hargaSatuan !== null && r.hargaSatuan !== undefined && r.hargaSatuan !== '' ? Number(r.hargaSatuan) : '';
    var kuantitas = r.kuantitas !== null && r.kuantitas !== undefined && r.kuantitas !== '' ? Number(r.kuantitas) : '';
    var hargaTotal = Number(r.hargaTotal || r.totalPrice || 0);
    var nomorBerkas = r.nomorBerkas || '-';
    var linkBerkas = r.linkBerkas || '';
    var pos = r.pos || 'A';

    var linkVal = linkBerkas;
    if (linkBerkas && (linkBerkas.startsWith('http://') || linkBerkas.startsWith('https://'))) {
      linkVal = '=HYPERLINK("' + linkBerkas + '"; "Lihat Berkas")';
    }

    values.push([
      no,
      tanggal,
      bulan,
      tahun,
      namaTransaksi,
      hargaSatuan,
      kuantitas,
      hargaTotal,
      nomorBerkas,
      linkVal,
      pos
    ]);
  }

  var range = sheet.getRange(targetRow, CONFIG.START_COL, numRows, CONFIG.TOTAL_COLS);
  range.setValues(values);

  formatTableRange(sheet, targetRow, numRows);

  return {
    startRow: targetRow,
    endRow: targetRow + numRows - 1
  };
}

/**
 * Styling dan format angka agar rapi persis sesuai template resmi
 */
function formatTableRange(sheet, startRow, numRows) {
  var fullRange = sheet.getRange(startRow, CONFIG.START_COL, numRows, CONFIG.TOTAL_COLS);
  
  fullRange.setFontFamily('Arial');
  fullRange.setFontSize(10);
  fullRange.setFontColor('#000000');
  fullRange.setVerticalAlignment('middle');
  fullRange.setBorder(true, true, true, true, true, true, '#000000', SpreadsheetApp.BorderStyle.SOLID);

  // Kolom A (No) -> Center
  sheet.getRange(startRow, 1, numRows, 1).setHorizontalAlignment('center').setNumberFormat('0');
  // Kolom B, C, D (Tanggal, Bulan, Tahun) -> Center
  sheet.getRange(startRow, 2, numRows, 3).setHorizontalAlignment('center').setNumberFormat('0');
  // Kolom E (Nama Transaksi) -> Left & Wrap
  sheet.getRange(startRow, 5, numRows, 1).setHorizontalAlignment('left').setWrap(true);
  // Kolom F (Harga satuan) -> Right & Ribuan
  sheet.getRange(startRow, 6, numRows, 1).setHorizontalAlignment('right').setNumberFormat('#,##0');
  // Kolom G (kuantitas) -> Center
  sheet.getRange(startRow, 7, numRows, 1).setHorizontalAlignment('center').setNumberFormat('#,##0');
  // Kolom H (Harga total) -> Right & Ribuan
  sheet.getRange(startRow, 8, numRows, 1).setHorizontalAlignment('right').setNumberFormat('#,##0');
  // Kolom I (Nomor Berkas) -> Center & Text
  sheet.getRange(startRow, 9, numRows, 1).setHorizontalAlignment('center').setNumberFormat('@');
  // Kolom J (Link Berkas) -> Center
  sheet.getRange(startRow, 10, numRows, 1).setHorizontalAlignment('center');
  // Kolom K (POS) -> Center & Bold
  sheet.getRange(startRow, 11, numRows, 1).setHorizontalAlignment('center').setFontWeight('bold');
}

/**
 * Menghitung jumlah baris pada area A6:K yang masih berisi nilai non-kosong.
 * Mencegah false-positive apabila ada catatan di luar kolom K atau formatting sisa.
 */
function countNonEmptyRowsInA6K(sheet) {
  var lastRow = sheet.getLastRow();
  if (lastRow < CONFIG.START_ROW) {
    return { lastRow: lastRow, nonEmptyRows: 0 };
  }
  var numRows = lastRow - CONFIG.START_ROW + 1;
  var values = sheet.getRange(CONFIG.START_ROW, CONFIG.START_COL, numRows, CONFIG.TOTAL_COLS).getValues();
  var nonEmpty = 0;
  for (var r = 0; r < values.length; r++) {
    for (var c = 0; c < values[r].length; c++) {
      var cell = values[r][c];
      if (cell !== '' && cell !== null && cell !== undefined) {
        nonEmpty++;
        break;
      }
    }
  }
  return { lastRow: lastRow, nonEmptyRows: nonEmpty };
}

/**
 * FUNGSI INTI: Eksekusi Reset Total (Tabel A6:K & Folder Google Drive)
 */
function eksekusiResetTotal(shouldClearDrive) {
  var sheet = getTargetSheet();
  var lastRow = sheet.getLastRow();
  
  // 1. Kosongkan tabel Spreadsheet mulai dari baris A6 ke bawah (Kolom A s.d. K)
  var rowsCleared = 0;
  if (lastRow >= CONFIG.START_ROW) {
    rowsCleared = lastRow - CONFIG.START_ROW + 1;
    sheet.getRange(CONFIG.START_ROW, CONFIG.START_COL, rowsCleared, CONFIG.TOTAL_COLS).clearContent().clearFormat();
  }

  var deletedFilesCount = 0;

  // 2. Kosongkan berkas bukti transaksi di folder "Data Hasil Transaksi" HANYA jika shouldClearDrive === true
  // File cadangan snapshot (spectra-backup-*) dan folder cadangan DIKECUALIKAN & DILINDUNGI PENUH!
  if (shouldClearDrive === true) {
    var transFolder = DriveApp.getFolderById(CONFIG.TRANSACTIONS_FOLDER_ID);
    var transFiles = transFolder.getFiles();
    while (transFiles.hasNext()) {
      var f = transFiles.next();
      var name = f.getName();
      // Proteksi mutlak file cadangan snapshot
      if (name.indexOf('spectra-backup') === 0 || name.indexOf('.json') !== -1) {
        continue;
      }
      f.setTrashed(true);
      deletedFilesCount++;
    }
  }

  var verifyA6K = countNonEmptyRowsInA6K(sheet);

  return {
    success: true,
    rowsCleared: rowsCleared,
    deletedFilesCount: deletedFilesCount,
    dataRowsRemaining: verifyA6K.nonEmptyRows,
    isCleared: verifyA6K.nonEmptyRows === 0
  };
}

/**
 * FUNGSI MENU: Eksekusi Reset Total dengan Konfirmasi Dialog
 */
function eksekusiResetTotalDenganKonfirmasi() {
  var ui = SpreadsheetApp.getUi();
  var confirm = ui.alert(
    'Konfirmasi Reset Total',
    'PERINGATAN: Apakah Anda yakin ingin melakukan RESET TOTAL?\n\n' +
    '1. Seluruh data transaksi di tabel (A6 s.d. K) akan dikosongkan.\n' +
    '2. Seluruh file bukti transaksi di folder "Data Hasil Transaksi" akan dihapus ke Sampah.\n' +
    '3. Header resmi baris 1 s.d. 5 dan aset web di folder "data_web" akan tetap aman.',
    ui.ButtonSet.YES_NO
  );

  if (confirm === ui.Button.YES) {
    var res = eksekusiResetTotal(true);
    ui.alert(
      'Reset Total Selesai',
      'Tabel Spreadsheet telah dikosongkan mulai dari baris A6, dan ' + res.deletedFilesCount + ' berkas transaksi di Google Drive telah dihapus bersih ke Sampah.',
      ui.ButtonSet.OK
    );
  }
}

/**
 * FUNGSI PEMINDAHAN: Pindahkan berkas transaksi lama dari data_web ke Data Hasil Transaksi
 */
function pindahkanBuktiTransaksiKeDataHasilInternal() {
  var webFolder = DriveApp.getFolderById(CONFIG.WEB_DATA_FOLDER_ID);
  var transFolder = DriveApp.getFolderById(CONFIG.TRANSACTIONS_FOLDER_ID);
  
  var files = webFolder.getFiles();
  var movedCount = 0;
  var movedNames = [];

  while (files.hasNext()) {
    var file = files.next();
    var name = file.getName();
    
    var isTransactionFile = name.indexOf('BT') !== -1 || 
                            name.indexOf('Bukti Transfer') !== -1;
    var isWebAsset = name.indexOf('SPECTRA-SETTINGS') !== -1 || 
                     name.indexOf('SPECTRA-STORAGE') !== -1 || 
                     name.indexOf('SPECTRA-OFFLOAD-TEST') !== -1 ||
                     name.indexOf('spectra_test_sync') !== -1 ||
                     name.indexOf('background') !== -1 ||
                     name.indexOf('corporate') !== -1 ||
                     name.indexOf('booting') !== -1 ||
                     name.indexOf('login') !== -1;

    if (isTransactionFile && !isWebAsset) {
      file.moveTo(transFolder);
      movedCount++;
      movedNames.push(name);
    }
  }

  return { movedCount: movedCount, movedNames: movedNames };
}

function pindahkanBuktiTransaksiKeDataHasil() {
  var res = pindahkanBuktiTransaksiKeDataHasilInternal();
  var ui = SpreadsheetApp.getUi();
  var msg = 'Berhasil memindahkan ' + res.movedCount + ' berkas bukti transaksi ke folder "Data Hasil Transaksi"!\n\nBerkas web (gambar 2) tetap aman di folder data_web.';
  if (res.movedNames.length > 0) {
    msg += '\n\nDaftar berkas yang dipindahkan:\n- ' + res.movedNames.slice(0, 5).join('\n- ');
    if (res.movedNames.length > 5) msg += '\n... dan ' + (res.movedNames.length - 5) + ' lainnya.';
  }
  ui.alert('Sukses Migrasi Berkas', msg, ui.ButtonSet.OK);
}

/**
 * FUNGSI MENU: Isi contoh transaksi resmi mulai A6:K6
 */
function isiContohTransaksiResmi() {
  var sheet = getTargetSheet();
  var sampleRows = [
    {
      no: 1, tanggal: 26, bulan: 10, tahun: 2026,
      namaTransaksi: 'Baut Ukuran 12', hargaSatuan: 10000, kuantitas: 10, hargaTotal: 100000,
      nomorBerkas: 'BT/0001/26X26',
      linkBerkas: 'https://drive.google.com/drive/folders/1W4Z0NCD_UhCbopryM4li2V0LgqDe_oE9?usp=sharing',
      pos: 'A'
    },
    {
      no: 1, tanggal: 26, bulan: 10, tahun: 2026,
      namaTransaksi: 'Baut Ukuran 15', hargaSatuan: 15000, kuantitas: 20, hargaTotal: 300000,
      nomorBerkas: 'BT/0001/26X26',
      linkBerkas: 'https://drive.google.com/drive/folders/1W4Z0NCD_UhCbopryM4li2V0LgqDe_oE9?usp=sharing',
      pos: 'A'
    },
    {
      no: 1, tanggal: 26, bulan: 10, tahun: 2026,
      namaTransaksi: 'Pajak Pembelian PB1 (10%)', hargaSatuan: null, kuantitas: null, hargaTotal: 40000,
      nomorBerkas: 'BT/0001/26X26',
      linkBerkas: 'https://drive.google.com/drive/folders/1W4Z0NCD_UhCbopryM4li2V0LgqDe_oE9?usp=sharing',
      pos: 'A'
    }
  ];

  var res = insertTransactionRows(sheet, sampleRows);
  SpreadsheetApp.getUi().alert('Sukses! 3 baris contoh transaksi resmi dimasukkan pada sel A' + res.startRow + ' s.d. K' + res.endRow + '.');
}

/**
 * FUNGSI MENU: Rapikan format tabel A6:K
 */
function rapikanFormatTabel() {
  var sheet = getTargetSheet();
  var lastRow = sheet.getLastRow();
  if (lastRow >= CONFIG.START_ROW) {
    formatTableRange(sheet, CONFIG.START_ROW, lastRow - CONFIG.START_ROW + 1);
    SpreadsheetApp.getUi().alert('Format tabel (A6:K' + lastRow + ') berhasil dirapikan!');
  } else {
    SpreadsheetApp.getUi().alert('Belum ada data pada baris 6 ke bawah.');
  }
}

/**
 * FUNGSI HELPER: Ambil atau Buat Folder Khusus Backup JSON Sistem di Google Drive.
 * FAIL-CLOSED: Tidak boleh diam-diam jatuh ke folder transaksi bila otorisasi Drive gagal,
 * agar READ_BACKUP_JSON tetap terisolasi di SPECTRA_SYSTEM_BACKUPS.
 */
function getOrCreateBackupFolder() {
  try {
    var parentFolder = DriveApp.getFolderById(CONFIG.TRANSACTIONS_FOLDER_ID);
    var subFolders = parentFolder.getFoldersByName(CONFIG.BACKUP_FOLDER_NAME);
    if (subFolders.hasNext()) {
      return subFolders.next();
    }
    return parentFolder.createFolder(CONFIG.BACKUP_FOLDER_NAME);
  } catch (err) {
    throw new Error(
      'Otorisasi Google Drive gagal pada DriveApp.getFolderById (' + CONFIG.TRANSACTIONS_FOLDER_ID + '). ' +
      'Pastikan appsscript.json memuat scope https://www.googleapis.com/auth/drive, pemilik akun memiliki akses Edit folder, ' +
      'lalu lakukan Deploy > Manage deployments > New version (Execute as: Me). Detail: ' + err.toString()
    );
  }
}

/**
 * FUNGSI MENU: Tampilkan Info Folder Backup JSON
 */
function tampilkanInfoFolderBackup() {
  var folder = getOrCreateBackupFolder();
  var ui = SpreadsheetApp.getUi();
  ui.alert(
    'Folder Backup JSON SPECTRA',
    'Folder pencadangan JSON sebelum reset sistem:\n\n' +
    'Nama: ' + folder.getName() + '\n' +
    'ID: ' + folder.getId() + '\n' +
    'URL: ' + folder.getUrl() + '\n\n' +
    'Seluruh snapshot transaksi diunggah secara otomatis ke folder ini sebelum reset.',
    ui.ButtonSet.OK
  );
}
