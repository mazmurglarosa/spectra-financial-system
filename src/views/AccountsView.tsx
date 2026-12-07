import React, { useState, useMemo, useRef } from 'react';
import { Search, Plus, Edit2, Trash2, Filter, Download, Upload, CheckCircle } from 'lucide-react';
import { useAccounting } from '../context/AccountingContext';
import { Account, AccountCategory } from '../types/accounting';
import { formatRupiah, calculateAccountBalance, exportTableToExcel } from '../utils/accountingCalculations';
import { validateUploadFile } from '../utils/fileSecurity';
import { AccountModal } from '../components/modals/AccountModal';
import { emitTrainingEvent } from '../context/TrainingContext';
import * as XLSX from 'xlsx';

export const AccountsView: React.FC = () => {
  const { accounts, transactions, deleteAccount, batchUpdateAccounts } = useAccounting();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [uploadMsg, setUploadMsg] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const categories: { key: string; label: string }[] = [
    { key: 'ALL', label: 'Semua Akun' },
    { key: 'HARTA_LANCAR', label: 'Harta Lancar' },
    { key: 'HARTA_TETAP', label: 'Harta Tetap' },
    { key: 'UTANG_LANCAR', label: 'Utang Lancar' },
    { key: 'UTANG_JANGKA_PANJANG', label: 'Utang Jk. Panjang' },
    { key: 'EKUITAS', label: 'Ekuitas / Modal' },
    { key: 'PENDAPATAN_OPERASIONAL', label: 'Pendapatan Usaha' },
    { key: 'PENDAPATAN_NON_OPERASIONAL', label: 'Pendapatan Lain' },
    { key: 'BEBAN_OPERASIONAL', label: 'Beban Usaha' },
  ];

  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  const filteredAccounts = useMemo(() => {
    return accounts
      .filter(acc => {
        const matchSearch = acc.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
                            acc.name.toLowerCase().includes(searchQuery.toLowerCase());
        const matchCat = selectedCategory === 'ALL' || acc.category === selectedCategory;
        return matchSearch && matchCat;
      })
      .sort((a, b) => {
        const diff = a.code.localeCompare(b.code, undefined, { numeric: true });
        return sortOrder === 'asc' ? diff : -diff;
      });
  }, [accounts, searchQuery, selectedCategory, sortOrder]);

  const handleEdit = (acc: Account) => {
    setEditingAccount(acc);
    setIsModalOpen(true);
  };

  const handleDelete = (acc: Account) => {
    if (confirm(`Yakin ingin menghapus akun ${acc.code} - ${acc.name}?`)) {
      const result = deleteAccount(acc.id);
      if (!result.success) {
        alert(result.message);
      }
    }
  };

  const handleExport = () => {
    const data: any[][] = [
      ['KODE', 'NAMA AKUN', 'KELOMPOK', 'POS LAPORAN', 'SALDO NORMAL', 'SALDO AWAL DEBET', 'SALDO AWAL KREDIT', 'SALDO AKHIR']
    ];

    filteredAccounts.forEach(acc => {
      const { endingBalance } = calculateAccountBalance(acc, transactions);
      data.push([
        acc.code,
        acc.name,
        acc.categoryName,
        acc.pos === 'Nrc' ? 'Neraca' : 'Laba Rugi',
        acc.sn === 'Db' ? 'Debit' : 'Kredit',
        acc.debetAwal,
        acc.kreditAwal,
        endingBalance
      ]);
    });

    exportTableToExcel(data, `Daftar_Akun_COA_SPECTRA_${new Date().toISOString().split('T')[0]}`, 'Bagan Akun');
  };

  const handleImportExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const check = validateUploadFile(file, {
      allowedExtensions: ['.xlsx', '.xls', '.csv'],
      allowedMimes: [
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.ms-excel',
        'text/csv',
        'application/csv',
        'text/plain'
      ],
      maxBytes: 10 * 1024 * 1024,
      label: 'Berkas Excel/CSV COA'
    });
    if (!check.valid) {
      alert(check.error || 'Berkas Excel/CSV tidak valid.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    try {
      setIsUploading(true);
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data, { type: 'array' });
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows: any[][] = XLSX.utils.sheet_to_json(firstSheet, { header: 1 });

      if (rows.length < 2) {
        alert('File Excel kosong atau tidak memiliki baris data.');
        return;
      }

      // Find header indices
      const headerRow = rows[0].map((h: any) => String(h || '').toLowerCase().trim());
      let codeIdx = headerRow.findIndex(h => h.includes('kode') || h.includes('code'));
      let debetIdx = headerRow.findIndex(h => h.includes('debet') || h.includes('debit'));
      let kreditIdx = headerRow.findIndex(h => h.includes('kredit') || h.includes('credit'));

      if (codeIdx === -1) codeIdx = 0;
      if (debetIdx === -1) debetIdx = 5;
      if (kreditIdx === -1) kreditIdx = 6;

      let updatedCount = 0;
      const updatedAccounts = accounts.map(acc => {
        const matchingRow = rows.slice(1).find(r => String(r[codeIdx] || '').trim() === acc.code);
        if (matchingRow) {
          const rawDebet = matchingRow[debetIdx];
          const rawKredit = matchingRow[kreditIdx];
          const debetAwal = Number(String(rawDebet || 0).replace(/[^0-9.-]+/g, '')) || 0;
          const kreditAwal = Number(String(rawKredit || 0).replace(/[^0-9.-]+/g, '')) || 0;
          updatedCount++;
          return {
            ...acc,
            debetAwal,
            kreditAwal
          };
        }
        return acc;
      });

      if (updatedCount > 0) {
        await batchUpdateAccounts(updatedAccounts);
        setUploadMsg(`Berhasil mengunggah saldo untuk ${updatedCount} akun! Otomatis tersimpan ke Cloud.`);
        setTimeout(() => setUploadMsg(''), 5000);
      } else {
        alert('Tidak ditemukan kode akun yang cocok pada file Excel. Pastikan kolom Kode Akun sesuai (contoh: 10001, 10002).');
      }
    } catch (err: any) {
      alert('Gagal membaca file Excel: ' + (err.message || err));
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="p-3 sm:p-6 lg:p-8 flex flex-col gap-4 sm:gap-6 w-full max-w-7xl mx-auto">
      {/* Top Filter and Action Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 sm:gap-4">
        {/* Search Input & Status Badge */}
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div data-tour="coa-search" className="relative w-full sm:w-72">
            <Search size={16} color="var(--text-muted)" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
            <input 
              type="text" 
              placeholder="Cari kode atau nama akun..." 
              value={searchQuery} 
              onChange={e => {
                setSearchQuery(e.target.value);
                emitTrainingEvent('coa_filtered', { q: e.target.value });
              }}
              className="w-full text-xs"
              style={{ paddingLeft: '38px' }}
            />
          </div>
        </div>

        {/* Buttons */}
        <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
          <input 
            type="file" 
            ref={fileInputRef} 
            accept=".xlsx, .xls, .csv" 
            onChange={handleImportExcel} 
            style={{ display: 'none' }} 
          />
          <button 
            type="button"
            onClick={() => fileInputRef.current?.click()} 
            disabled={isUploading}
            className="flex-1 sm:flex-none min-h-[40px] px-3.5 py-2 rounded-lg border border-sky-600 bg-white hover:bg-sky-50 text-sky-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            title="Unggah berkas Excel berisi saldo awal akun"
          >
            <Upload size={15} />
            <span>{isUploading ? 'Memproses Excel...' : 'Upload Saldo Excel'}</span>
          </button>
          <button 
            type="button"
            onClick={handleExport} 
            className="flex-1 sm:flex-none min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Download size={15} />
            <span>Export Excel</span>
          </button>
          <button 
            type="button"
            onClick={() => { setEditingAccount(null); setIsModalOpen(true); }}
            className="w-full sm:w-auto min-h-[40px] px-4 py-2 rounded-lg bg-sky-700 hover:bg-sky-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shadow-xs transition-colors cursor-pointer"
          >
            <Plus size={15} />
            <span>Tambah Akun Baru</span>
          </button>
        </div>
      </div>

      {/* Upload Feedback Banner */}
      {uploadMsg && (
        <div style={{
          padding: '10px 16px',
          borderRadius: '10px',
          backgroundColor: '#ecfdf5',
          border: '1px solid #10b981',
          color: '#065f46',
          fontSize: '0.8rem',
          fontWeight: 600,
          display: 'flex',
          alignItems: 'center',
          gap: '8px'
        }}>
          <CheckCircle size={16} color="#059669" />
          <span>{uploadMsg}</span>
        </div>
      )}

      {/* Category Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 pb-1">
        {categories.map(c => {
          const isActive = selectedCategory === c.key;
          return (
            <button
              type="button"
              key={c.key}
              onClick={() => {
                setSelectedCategory(c.key);
                emitTrainingEvent('coa_filtered', { category: c.key });
              }}
              className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs whitespace-nowrap transition-colors cursor-pointer border ${
                isActive
                  ? 'bg-sky-700 text-white border-sky-700 font-semibold'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50 font-medium'
              }`}
            >
              {c.label}
            </button>
          );
        })}
      </div>

      {/* Mobile & Tablet Card List (<1024px) */}
      <div className="lg:hidden space-y-2">
        {filteredAccounts.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-xs text-slate-500">
            Tidak ada akun yang sesuai dengan pencarian.
          </div>
        ) : (
          filteredAccounts.map(acc => {
            const { endingBalance } = calculateAccountBalance(acc, transactions);
            const isHeader = acc.isHeader;
            const openingVal = acc.sn === 'Db' ? acc.debetAwal : acc.kreditAwal;
            return (
              <div
                key={`m-${acc.id}`}
                className={`rounded-xl border p-3.5 space-y-2 ${
                  isHeader ? 'bg-slate-50 border-slate-300' : 'bg-white border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center flex-wrap gap-1.5">
                      <span className={`font-mono font-bold text-xs ${isHeader ? 'text-sky-700' : 'text-slate-900'}`}>
                        {acc.code}
                      </span>
                      {isHeader && (
                        <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-sky-100 text-sky-800">
                          Header
                        </span>
                      )}
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                        {acc.categoryName}
                      </span>
                      <span className="text-[10px] font-mono font-semibold text-slate-500">
                        {acc.pos} · {acc.sn}
                      </span>
                    </div>
                    <p className={`text-xs mt-1 ${isHeader ? 'font-bold text-slate-900' : 'font-medium text-slate-800'}`}>
                      {acc.name}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleEdit(acc)}
                      aria-label={`Edit akun ${acc.code}`}
                      title="Edit Akun"
                      className="w-9 h-9 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-sky-700 hover:bg-sky-50 transition-colors cursor-pointer"
                    >
                      <Edit2 size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(acc)}
                      aria-label={`Hapus akun ${acc.code}`}
                      title="Hapus Akun"
                      className="w-9 h-9 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-rose-500 hover:bg-rose-50 transition-colors cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-[11px]">
                  <div>
                    <span className="text-slate-500 block">Saldo Awal</span>
                    <span className="font-mono tabular-nums font-medium text-slate-700">{formatRupiah(openingVal)}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-slate-500 block">Saldo Berjalan</span>
                    <span className={`font-mono tabular-nums font-bold ${endingBalance < 0 ? 'text-rose-600' : 'text-slate-900'}`}>
                      {formatRupiah(endingBalance)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Desktop Accounts Table (>=1024px) */}
      <div className="hidden lg:block card" style={{ padding: '0', overflow: 'hidden' }}>
        <div className="table-container touch-scroll-x" style={{ border: 'none', borderRadius: 0, overflowX: 'auto' }}>
          <table style={{ minWidth: '700px' }}>
            <thead>
              <tr>
                <th 
                  onClick={() => setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc')} 
                  style={{ width: '12%', cursor: 'pointer', userSelect: 'none' }}
                  title="Klik untuk mengubah urutan kode akun"
                >
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <span>Kode</span>
                    <span style={{ 
                      fontSize: '0.65rem', 
                      padding: '1px 5px', 
                      borderRadius: '4px', 
                      backgroundColor: sortOrder === 'asc' ? '#e0f2fe' : '#fef3c7',
                      color: sortOrder === 'asc' ? '#0284c7' : '#d97706',
                      fontWeight: 700
                    }}>
                      {sortOrder === 'asc' ? '▲ 1 - 5' : '▼ 5 - 1'}
                    </span>
                  </div>
                </th>
                <th style={{ width: '28%' }}>Nama Akun</th>
                <th style={{ width: '18%' }}>Kelompok</th>
                <th style={{ width: '8%', textAlign: 'center' }}>Pos</th>
                <th style={{ width: '8%', textAlign: 'center' }}>SN</th>
                <th style={{ width: '14%', textAlign: 'right' }}>Saldo Awal</th>
                <th style={{ width: '14%', textAlign: 'right' }}>Saldo Berjalan</th>
                <th style={{ width: '8%', textAlign: 'center' }} className="no-print">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filteredAccounts.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
                    Tidak ada akun yang sesuai dengan pencarian.
                  </td>
                </tr>
              ) : (
                filteredAccounts.map(acc => {
                  const { endingBalance } = calculateAccountBalance(acc, transactions);
                  const isHeader = acc.isHeader;

                  return (
                    <tr key={acc.id} style={{
                      backgroundColor: isHeader ? '#f1f5f9' : 'transparent',
                      fontWeight: isHeader ? 700 : 400,
                      borderBottom: isHeader ? '2px solid #cbd5e1' : '1px solid #f1f5f9'
                    }}>
                      <td className="mono" style={{ 
                        fontWeight: 700, 
                        color: isHeader ? '#0369a1' : 'var(--text-main)',
                        fontSize: isHeader ? '0.875rem' : '0.8125rem'
                      }}>
                        {acc.code}
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ 
                            color: isHeader ? '#0f172a' : 'var(--text-main)',
                            fontWeight: isHeader ? 800 : 500,
                            fontSize: isHeader ? '0.875rem' : '0.8125rem',
                            letterSpacing: isHeader ? '0.01em' : 'normal'
                          }}>
                            {acc.name}
                          </span>
                          {isHeader && (
                            <span style={{
                              fontSize: '0.65rem',
                              fontWeight: 700,
                              textTransform: 'uppercase',
                              padding: '2px 7px',
                              borderRadius: '4px',
                              backgroundColor: '#e0f2fe',
                              color: '#0369a1',
                              letterSpacing: '0.05em'
                            }}>
                              Header Akun
                            </span>
                          )}
                        </div>
                        {acc.description && (
                          <div style={{ fontSize: '0.72rem', color: isHeader ? '#475569' : 'var(--text-muted)' }}>
                            {acc.description}
                          </div>
                        )}
                      </td>
                      <td>
                        <span className="badge badge-neutral" style={{ 
                          fontSize: '0.7rem',
                          fontWeight: isHeader ? 700 : 500,
                          backgroundColor: isHeader ? '#e2e8f0' : undefined,
                          color: isHeader ? '#0f172a' : undefined
                        }}>
                          {acc.categoryName}
                        </span>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <span className={`badge ${acc.pos === 'Nrc' ? 'badge-info' : 'badge-warning'}`} style={{ fontSize: '0.7rem' }}>
                          {acc.pos}
                        </span>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <span className="mono" style={{ fontSize: '0.75rem', fontWeight: 600 }}>
                          {acc.sn}
                        </span>
                      </td>
                      <td className="mono" style={{ textAlign: 'right' }}>
                        {acc.sn === 'Db' 
                          ? formatRupiah(acc.debetAwal) 
                          : formatRupiah(acc.kreditAwal)}
                      </td>
                      <td className="mono" style={{
                        textAlign: 'right',
                        fontWeight: 700,
                        color: endingBalance < 0 ? '#fb7185' : 'var(--text-main)'
                      }}>
                        {formatRupiah(endingBalance)}
                      </td>
                      <td style={{ textAlign: 'center' }} className="no-print">
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
                          <button 
                            type="button"
                            onClick={() => handleEdit(acc)}
                            className="btn-ghost w-8 h-8 inline-flex items-center justify-center rounded-lg"
                            title="Edit Akun"
                            aria-label={`Edit akun ${acc.code}`}
                          >
                            <Edit2 size={14} color="var(--primary)" />
                          </button>
                          <button 
                            type="button"
                            onClick={() => handleDelete(acc)}
                            className="btn-ghost w-8 h-8 inline-flex items-center justify-center rounded-lg"
                            title="Hapus Akun"
                            aria-label={`Hapus akun ${acc.code}`}
                          >
                            <Trash2 size={14} color="#f43f5e" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <AccountModal 
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        accountToEdit={editingAccount}
      />
    </div>
  );
};
