import React, { useEffect, useState } from 'react';
import {
  ShieldAlert,
  AlertTriangle,
  Eye,
  EyeOff,
  RefreshCw,
  XCircle,
  CheckCircle2,
  Check,
  Download,
  Database,
  Loader2,
  ShieldCheck
} from 'lucide-react';
import { useAccounting } from '../../context/AccountingContext';
import { triggerSafeBlobDownload } from '../../utils/fileSecurity';
import { probeResetSystemHealth } from '../../lib/supabase';

interface ResetModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

const RESET_STAGES = [
  { id: 1, label: 'Memeriksa data' },
  { id: 2, label: 'Membuat backup' },
  { id: 3, label: 'Memverifikasi backup' },
  { id: 4, label: 'Mengosongkan pembukuan' },
  { id: 5, label: 'Mengosongkan Spreadsheet' },
  { id: 6, label: 'Membersihkan cache' },
  { id: 7, label: 'Memverifikasi hasil reset' }
];

export const ResetModal: React.FC<ResetModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const { resetWithPin, exportDatabaseJson, transactions, isDemoMode, resetDemoData } = useAccounting();
  const [pin, setPin] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [preserveDrive, setPreserveDrive] = useState(true);
  const [driveDeleteConfirmed, setDriveDeleteConfirmed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeStage, setActiveStage] = useState(0);
  const [backupDownloaded, setBackupDownloaded] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [errorRemediation, setErrorRemediation] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);
  const [isPartial, setIsPartial] = useState(false);
  const [successInfo, setSuccessInfo] = useState('');
  const [partialInfo, setPartialInfo] = useState('');
  const [recoveryProcedure, setRecoveryProcedure] = useState('');
  const [resetStats, setResetStats] = useState<{ deletedCount: number; spreadsheetOk: boolean } | null>(null);
  const [preflight, setPreflight] = useState<{
    checking: boolean;
    ready?: boolean;
    message?: string;
    remediation?: string;
    category?: string;
  }>({ checking: false });

  useEffect(() => {
    if (!isOpen || isDemoMode || isSuccess || isPartial) return;
    let cancelled = false;
    setPreflight({ checking: true });
    probeResetSystemHealth(false).then((res) => {
      if (cancelled) return;
      setPreflight({
        checking: false,
        ready: Boolean(res.ready ?? res.success),
        message: res.message,
        remediation: res.remediation,
        category: res.category
      });
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, isDemoMode, isSuccess, isPartial]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const handleDownloadBackup = () => {
    try {
      const jsonStr = exportDatabaseJson();
      triggerSafeBlobDownload(
        jsonStr,
        'application/json',
        `spectra_backup_pre_reset_${new Date().toISOString().slice(0, 10)}.json`
      );
      setBackupDownloaded(true);
    } catch (e: any) {
      setErrorMsg('Gagal mengunduh cadangan: ' + e?.message);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMsg('');
    setErrorRemediation('');

    if (confirmText.trim() !== 'RESET-SPECTRA') {
      setErrorMsg('Ketik "RESET-SPECTRA" dengan tepat pada kotak konfirmasi.');
      return;
    }

    if (!isDemoMode && !preserveDrive && !driveDeleteConfirmed) {
      setErrorMsg('Centang konfirmasi tambahan untuk penghapusan berkas transaksi di Google Drive.');
      return;
    }

    setIsSubmitting(true);
    setActiveStage(1);
    try {
      const res = isDemoMode
        ? await resetDemoData()
        : await resetWithPin(pin, {
            confirmCode: 'RESET-SPECTRA',
            clearDrive: !preserveDrive,
            zeroAccounts: true,
            onStageChange: (stage) => setActiveStage(stage)
          });

      if (res.success) {
        setActiveStage(7);
        setIsSuccess(true);
        setSuccessInfo(res.message);
        setResetStats({
          deletedCount: res.deletedTransactionsCount || 0,
          spreadsheetOk: res.spreadsheetReset ?? true
        });
        setPin('');
        setConfirmText('');
        if (onSuccess) onSuccess();
      } else if (res.status === 'PARTIAL_FAILURE') {
        setIsPartial(true);
        setPartialInfo(res.message);
        setRecoveryProcedure(res.recoveryProcedure || 'Buka Google Spreadsheet > Menu SPECTRA Bot > Reset Total');
        setResetStats({
          deletedCount: res.deletedTransactionsCount || 0,
          spreadsheetOk: false
        });
        setPin('');
        setConfirmText('');
        if (onSuccess) onSuccess();
      } else {
        setErrorMsg(res.message || 'Gagal mengeksekusi reset sistem.');
        if ((res as any).remediation) {
          setErrorRemediation(String((res as any).remediation));
        }
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal mengeksekusi reset sistem.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    if (isSubmitting) return;
    setIsSuccess(false);
    setIsPartial(false);
    setErrorMsg('');
    setErrorRemediation('');
    setPin('');
    setConfirmText('');
    setPreserveDrive(true);
    setDriveDeleteConfirmed(false);
    setActiveStage(0);
    setBackupDownloaded(false);
    setResetStats(null);
    setPartialInfo('');
    setRecoveryProcedure('');
    onClose();
  };

  const requiresExtraDriveConfirm = !isDemoMode && !preserveDrive && !driveDeleteConfirmed;

  return (
    <div
      className="fixed inset-0 modal-backdrop z-50 flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Reset Sistem Pembukuan"
    >
      <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full max-h-[92vh] overflow-y-auto animate-fadeIn border border-slate-200">
        {/* Header */}
        <div
          className={`text-white px-4 sm:px-5 py-3 flex justify-between items-center transition-colors ${
            isSuccess ? 'bg-emerald-700' : isPartial ? 'bg-amber-600' : 'bg-rose-700'
          }`}
        >
          <div className="flex items-center space-x-2 min-w-0">
            {isSuccess ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-200 shrink-0" />
            ) : isPartial ? (
              <AlertTriangle className="w-5 h-5 text-amber-200 shrink-0" />
            ) : (
              <ShieldAlert className="w-5 h-5 text-rose-200 shrink-0" />
            )}
            <h3 className="font-bold text-sm truncate">
              {isSuccess
                ? 'Sistem Berhasil Direset'
                : isPartial
                ? 'Reset Parsial: Tindakan Spreadsheet Diperlukan'
                : 'Otorisasi Keamanan: Perintah RESET SISTEM'}
            </h3>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleClose}
            aria-label="Tutup dialog"
            className="text-white/85 hover:text-white hover:bg-white/15 w-9 h-9 rounded-lg flex items-center justify-center text-xl font-bold cursor-pointer disabled:opacity-50 shrink-0"
          >
            &times;
          </button>
        </div>

        {/* Content */}
        {isSuccess ? (
          <div className="p-6 space-y-5 animate-fadeIn">
            <div className="text-center space-y-2">
              <div className="w-14 h-14 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-inner">
                <Check className="w-8 h-8 stroke-[3]" />
              </div>
              <h4 className="text-base font-bold text-slate-900">RESET SISTEM TOTAL BERHASIL</h4>
              <p className="text-xs text-slate-600 max-w-sm mx-auto">
                {successInfo ||
                  'Semua transaksi dan jurnal telah dibersihkan menjadi 0, dan seluruh saldo perkiraan akun telah dinol-kan (Rp 0).'}
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-2 text-xs">
              <div className="flex items-center space-x-2 text-slate-800">
                <div className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                </div>
                <span>
                  <b>Database Cloud &amp; Lokal:</b> 0 Transaksi ({resetStats?.deletedCount || 0} transaksi dibersihkan)
                </span>
              </div>
              <div className="flex items-center space-x-2 text-slate-800">
                <div className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                </div>
                <span>
                  <b>Master Bagan Akun &amp; Rekanan:</b> Utuh (seluruh saldo awal &amp; buku besar dinolkan Rp 0)
                </span>
              </div>
              <div className="flex items-center space-x-2 text-slate-800">
                <div className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                </div>
                <span>
                  <b>Google Spreadsheet ("datasheet_bukti_transaksi"):</b> Baris A6:K dikosongkan (Header 1–5 aman)
                </span>
              </div>
              <div className="flex items-center space-x-2 text-slate-800">
                <div className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                </div>
                <span>
                  <b>Google Drive:</b> {preserveDrive ? 'File bukti transaksi dipertahankan aman' : 'File transaksi dibersihkan (folder backup tetap aman)'}
                </span>
              </div>
              <div className="flex items-center space-x-2 text-slate-800">
                <div className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                </div>
                <span>
                  <b>Nomor Berkas Auto Record:</b> Kembali ke <b>BT/0001/...</b>
                </span>
              </div>
              <div className="flex items-center space-x-2 text-slate-800">
                <div className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                </div>
                <span>
                  <b>Cache Browser &amp; Rekonsiliasi Fiskal:</b> LocalStorage, IndexedDB, &amp; Draft dibersihkan
                </span>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={handleClose}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs py-2.5 px-4 rounded-lg shadow-sm flex items-center justify-center space-x-2 transition cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Mulai Pembukuan Baru yang Bersih</span>
              </button>
            </div>
          </div>
        ) : isPartial ? (
          <div className="p-6 space-y-5 animate-fadeIn">
            <div className="text-center space-y-2">
              <div className="w-14 h-14 bg-amber-100 text-amber-700 rounded-full flex items-center justify-center mx-auto shadow-inner">
                <AlertTriangle className="w-8 h-8 stroke-[2.5]" />
              </div>
              <h4 className="text-base font-bold text-slate-900">RESET DATABASE BERHASIL (PERLU TINDAKAN SPREADSHEET)</h4>
              <p className="text-xs text-slate-600 max-w-sm mx-auto">
                {partialInfo ||
                  'Database Supabase dan cache lokal telah berhasil dikosongkan (0 transaksi). Namun sinkronisasi Google Spreadsheet gagal.'}
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-2 text-xs">
              <div className="flex items-center space-x-2 text-slate-800">
                <div className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                </div>
                <span>
                  <b>Database Cloud &amp; Lokal:</b> 0 Transaksi (dibersihkan bersih)
                </span>
              </div>
              <div className="flex items-start space-x-2 text-amber-900 bg-amber-50 p-2.5 rounded border border-amber-200">
                <div className="w-5 h-5 rounded-full bg-amber-200 text-amber-800 flex items-center justify-center shrink-0 mt-0.5">
                  <AlertTriangle className="w-3.5 h-3.5 stroke-[2.5]" />
                </div>
                <div className="space-y-1">
                  <span>
                    <b>Google Spreadsheet ("datasheet_bukti_transaksi"):</b> Gagal dikosongkan otomatis.
                  </span>
                  <div className="text-[11px] font-semibold text-amber-800">
                    Langkah Pemulihan: {recoveryProcedure || 'Buka Google Spreadsheet > Menu SPECTRA Bot > Reset Total'}
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={handleClose}
                className="w-full bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs py-2.5 px-4 rounded-lg shadow-sm flex items-center justify-center space-x-2 transition cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Pahami &amp; Selesaikan</span>
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 space-y-4">
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800 space-y-1.5">
              <p className="font-bold flex items-center space-x-1">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{isDemoMode ? 'RESET SANDBOX DEMO KLIEN (TERISOLASI)' : 'PERINGATAN TINDAKAN KRITIS: RESET TOTAL PEMBUKUAN'}</span>
              </p>
              <p>
                {isDemoMode
                  ? `Tindakan ini hanya membersihkan ${transactions.length} transaksi simulasi demo & menolkan saldo demo di browser ini. Data Production aman 100%.`
                  : <>Menghapus seluruh transaksi ({transactions.length} transaksi), Auto Record, Jurnal, AJP, Buku Besar, Laporan/Fiskal, Spreadsheet A6:K, serta menol-kan saldo awal COA &amp; Rekanan (Rp 0).</>}
              </p>
              <p className="text-[11px] text-rose-700 font-medium">
                🛡️ <b>Dipertahankan Utuh:</b>{' '}
                {isDemoMode
                  ? 'Database Supabase Production, Google Drive & Spreadsheet resmi tidak tersentuh.'
                  : 'Pengaturan Perusahaan, Akun Pengguna & Password, Struktur 76 COA, Master Rekanan, Tampilan Web/Logo, Backup Drive, & Konfigurasi Integrasi.'}
              </p>
            </div>

            {/* Pre-flight Google Drive & Apps Script Check (Production) */}
            {!isDemoMode && (
              <div
                className={`rounded-lg p-2.5 border text-[11px] flex items-start gap-2 ${
                  preflight.checking
                    ? 'bg-slate-50 border-slate-200 text-slate-600'
                    : preflight.ready
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-amber-50 border-amber-300 text-amber-900'
                }`}
              >
                {preflight.checking ? (
                  <Loader2 className="w-4 h-4 animate-spin shrink-0 mt-0.5 text-slate-500" />
                ) : preflight.ready ? (
                  <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                )}
                <div className="space-y-0.5">
                  <div className="font-bold">
                    {preflight.checking
                      ? 'Memeriksa koneksi Google Drive & SPECTRA Bot...'
                      : preflight.ready
                      ? 'Google Drive & SPECTRA Bot Siap (Backup Snapshot Terotorisasi)'
                      : `Koneksi Google Drive Belum Siap (${preflight.category || 'BOT_ERROR'})`}
                  </div>
                  {!preflight.checking && preflight.message && (
                    <div className="text-[10.5px] leading-snug">{preflight.message}</div>
                  )}
                  {!preflight.checking && !preflight.ready && preflight.remediation && (
                    <div className="text-[10.5px] font-semibold text-amber-950 pt-0.5">
                      Tindakan: {preflight.remediation}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Tombol Cadangan Pra-Reset */}
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Database className="w-3.5 h-3.5 text-blue-600" />
                  <span>Cadangkan Data Sebelum Reset</span>
                </div>
                <div className="text-[10.5px] text-slate-500">
                  Unduh snapshot JSON ({transactions.length} transaksi) sebagai arsip lokal.
                </div>
              </div>
              <button
                type="button"
                onClick={handleDownloadBackup}
                disabled={isSubmitting}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition flex items-center gap-1.5 cursor-pointer ${
                  backupDownloaded
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                    : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
                }`}
              >
                <Download className="w-3.5 h-3.5" />
                <span>{backupDownloaded ? 'Tercadangkan' : 'Unduh JSON'}</span>
              </button>
            </div>

            {/* Opsi Google Drive (Hanya pada Mode Production) */}
            {!isDemoMode && (
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2.5">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={preserveDrive}
                    disabled={isSubmitting}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setPreserveDrive(next);
                      if (next) setDriveDeleteConfirmed(false);
                    }}
                    className="mt-0.5 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                  />
                  <div className="text-xs">
                    <span className="font-bold text-slate-800 block">Pertahankan berkas di Google Drive (Direkomendasikan)</span>
                    <span className="text-[11px] text-slate-500 block">
                      Data transaksi di Spreadsheet dikosongkan (A6:K), namun dokumen nota asli di Google Drive tetap tersimpan aman.
                    </span>
                  </div>
                </label>

                {!preserveDrive && (
                  <label className="flex items-start gap-2.5 p-2 rounded bg-rose-50 border border-rose-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={driveDeleteConfirmed}
                      disabled={isSubmitting}
                      onChange={(e) => setDriveDeleteConfirmed(e.target.checked)}
                      className="mt-0.5 rounded border-rose-400 text-rose-600 focus:ring-rose-500"
                    />
                    <span className="text-[11px] font-semibold text-rose-800">
                      Konfirmasi tambahan: Pindahkan berkas bukti transaksi di folder Google Drive ke Sampah (folder backup &amp; aset web tetap aman).
                    </span>
                  </label>
                )}
              </div>
            )}

            {/* Input PIN & Konfirmasi Teks */}
            <div className="space-y-3">
              {!isDemoMode && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">1. Masukkan PIN Otorisasi Reset:</label>
                  <div className="relative">
                    <input
                      type={showPin ? 'text' : 'password'}
                      required={!isDemoMode}
                      disabled={isSubmitting}
                      maxLength={16}
                      value={pin}
                      onChange={(e) => setPin(e.target.value)}
                      placeholder="Masukkan PIN Keamanan"
                      className="w-full text-center tracking-widest text-base font-mono border-2 border-slate-300 rounded-lg px-3 py-2 text-slate-900 focus:border-rose-600 focus:outline-none focus:ring-1 focus:ring-rose-600 bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPin(!showPin)}
                      aria-label={showPin ? 'Sembunyikan PIN' : 'Tampilkan PIN'}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {isDemoMode ? 'Konfirmasi Teks' : '2. Konfirmasi Teks'} (Ketik{' '}
                  <code className="bg-rose-100 text-rose-800 px-1 py-0.5 rounded font-mono font-bold">RESET-SPECTRA</code>):
                </label>
                <input
                  type="text"
                  required
                  disabled={isSubmitting}
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  placeholder="Ketik RESET-SPECTRA di sini"
                  className="w-full min-h-[42px] text-center font-mono font-bold uppercase text-xs border border-slate-300 rounded-lg px-3 py-2 text-slate-900 focus:border-rose-600 focus:outline-none focus:ring-1 focus:ring-rose-600 bg-white"
                />
              </div>

              {/* Progres 7 Tahap Saat Eksekusi */}
              {isSubmitting && (
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1.5 text-[11px]">
                  <div className="font-bold text-slate-700 mb-1">Progres Reset Pembukuan:</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                    {RESET_STAGES.map((st) => {
                      const done = activeStage > st.id;
                      const current = activeStage === st.id;
                      return (
                        <div key={st.id} className="flex items-center gap-1.5">
                          {done ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          ) : current ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-600 shrink-0" />
                          ) : (
                            <span className="w-3.5 h-3.5 rounded-full border border-slate-300 shrink-0 inline-block" />
                          )}
                          <span className={done ? 'text-emerald-700 font-semibold' : current ? 'text-rose-700 font-bold' : 'text-slate-400'}>
                            {st.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {errorMsg && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-[11px] text-rose-700 space-y-1">
                  <div className="font-semibold flex items-start space-x-1.5">
                    <XCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                  {errorRemediation && (
                    <div className="text-[10.5px] text-rose-900 font-medium pl-5">
                      <b>Langkah Perbaikan:</b> {errorRemediation}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleClose}
                className="w-full sm:w-auto min-h-[42px] px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-lg border border-slate-300 transition cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSubmitting || confirmText.trim() !== 'RESET-SPECTRA' || requiresExtraDriveConfirm}
                className="w-full sm:w-auto min-h-[42px] px-5 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg shadow-xs flex items-center justify-center space-x-1.5 transition cursor-pointer disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Mengeksekusi Reset...</span>
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Verifikasi &amp; Eksekusi RESET</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
