import React, { useState, useEffect } from 'react';
import { X, Plus, Trash2, CheckCircle2, AlertTriangle, FileText } from 'lucide-react';
import { useAccounting } from '../../context/AccountingContext';
import { Transaction, TransactionLine, TransactionType } from '../../types/accounting';
import { formatRupiah } from '../../utils/accountingCalculations';
import { emitTrainingError } from '../../context/TrainingContext';

interface TransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  transactionToEdit?: Transaction | null;
  presetType?: TransactionType;
}

export const TransactionModal: React.FC<TransactionModalProps> = ({ 
  isOpen, 
  onClose, 
  transactionToEdit,
  presetType = 'general'
}) => {
  const { accounts, addTransaction, updateTransaction, getNextRefNumber, settings } = useAccounting();

  // Filter out header accounts
  const selectableAccounts = accounts.filter(a => !a.isHeader);

  const getInitialDate = () => {
    const y = settings.fiscalYear || new Date().getFullYear();
    const monthMap: Record<string, string> = {
      januari: '01', februari: '02', maret: '03', april: '04', mei: '05', juni: '06',
      juli: '07', agustus: '08', september: '09', oktober: '10', november: '11', desember: '12'
    };
    let m = String(new Date().getMonth() + 1).padStart(2, '0');
    if (settings.fiscalPeriod) {
      const p = settings.fiscalPeriod.toLowerCase();
      for (const [k, v] of Object.entries(monthMap)) {
        if (p.includes(k)) {
          m = v;
          break;
        }
      }
    }
    const today = new Date().toISOString().slice(0, 10);
    if (today.startsWith(`${y}-${m}`)) {
      return today;
    }
    return `${y}-${m}-15`;
  };

  const [txType, setTxType] = useState<TransactionType>(presetType);
  const [date, setDate] = useState<string>(getInitialDate);
  const [refNumber, setRefNumber] = useState<string>('');
  const [contact, setContact] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [lines, setLines] = useState<TransactionLine[]>([]);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    if (transactionToEdit) {
      setTxType(transactionToEdit.type || 'general');
      setDate(transactionToEdit.date);
      setRefNumber(transactionToEdit.refNumber);
      setContact(transactionToEdit.partner || '');
      setDescription(transactionToEdit.description);
      setLines(transactionToEdit.lines.map(l => ({ ...l })));
    } else {
      const type = presetType || 'general';
      setTxType(type);
      setDate(getInitialDate());
      const generatedRef = getNextRefNumber(type);
      setRefNumber(generatedRef);
      setContact('');
      setDescription('');

      // Auto preset rows matching SIKEU
      if (type === 'cash_in') {
        const kas = selectableAccounts.find(a => a.code === '10001');
        const rev = selectableAccounts.find(a => a.code === '40001');
        setLines([
          { id: '1', accountId: kas?.id || '', accountCode: '10001', accountName: kas?.name || 'Kas', debit: 0, credit: 0, memo: 'Penerimaan Kas' },
          { id: '2', accountId: rev?.id || '', accountCode: '40001', accountName: rev?.name || 'Pendapatan Jasa / Penjualan', debit: 0, credit: 0, memo: 'Pendapatan' }
        ]);
        setDescription('Penerimaan kas pendapatan');
      } else if (type === 'cash_out') {
        const expense = selectableAccounts.find(a => a.code === '50006') || selectableAccounts.find(a => a.code.startsWith('5'));
        const kas = selectableAccounts.find(a => a.code === '10001');
        setLines([
          { id: '1', accountId: expense?.id || '', accountCode: expense?.code || '50006', accountName: expense?.name || 'Beban Operasional', debit: 0, credit: 0, memo: 'Beban / Pengeluaran' },
          { id: '2', accountId: kas?.id || '', accountCode: '10001', accountName: kas?.name || 'Kas', debit: 0, credit: 0, memo: 'Pembayaran Kas' }
        ]);
        setDescription('Pengeluaran kas operasional');
      } else if (type === 'sales') {
        const ar = selectableAccounts.find(a => a.code === '10003');
        const rev = selectableAccounts.find(a => a.code === '40001');
        setLines([
          { id: '1', accountId: ar?.id || '', accountCode: '10003', accountName: ar?.name || 'Piutang Usaha', debit: 0, credit: 0, memo: 'Piutang Penjualan' },
          { id: '2', accountId: rev?.id || '', accountCode: '40001', accountName: rev?.name || 'Pendapatan Jasa / Penjualan', debit: 0, credit: 0, memo: 'Penjualan Jasa' }
        ]);
        setDescription('Faktur Penjualan Barang / Jasa');
      } else if (type === 'purchase') {
        const purch = selectableAccounts.find(a => a.code === '40004');
        const ap = selectableAccounts.find(a => a.code === '20001');
        setLines([
          { id: '1', accountId: purch?.id || '', accountCode: '40004', accountName: purch?.name || 'Pembelian Barang Dagang', debit: 0, credit: 0, memo: 'Pembelian Barang' },
          { id: '2', accountId: ap?.id || '', accountCode: '20001', accountName: ap?.name || 'Utang Usaha/Dagang', debit: 0, credit: 0, memo: 'Utang Dagang' }
        ]);
        setDescription('Faktur Pembelian Barang Dagang');
      } else if (type === 'adjustment') {
        const expense = selectableAccounts.find(a => a.code.startsWith('5'));
        const asset = selectableAccounts.find(a => a.code.startsWith('1'));
        setLines([
          { id: '1', accountId: expense?.id || '', accountCode: expense?.code || '', accountName: expense?.name || '', debit: 0, credit: 0, memo: 'Beban Penyesuaian' },
          { id: '2', accountId: asset?.id || '', accountCode: asset?.code || '', accountName: asset?.name || '', debit: 0, credit: 0, memo: 'Penyesuaian Akun' }
        ]);
        setDescription('Penyesuaian akhir periode');
      } else {
        setLines([
          { id: '1', accountId: selectableAccounts[0]?.id || '', accountCode: selectableAccounts[0]?.code || '', accountName: selectableAccounts[0]?.name || '', debit: 0, credit: 0, memo: '' },
          { id: '2', accountId: selectableAccounts[1]?.id || '', accountCode: selectableAccounts[1]?.code || '', accountName: selectableAccounts[1]?.name || '', debit: 0, credit: 0, memo: '' }
        ]);
      }
    }
  }, [isOpen, transactionToEdit, presetType, getNextRefNumber]);

  if (!isOpen) return null;

  // Real-time calculations
  const totalDebit = lines.reduce((acc, l) => acc + (Number(l.debit) || 0), 0);
  const totalCredit = lines.reduce((acc, l) => acc + (Number(l.credit) || 0), 0);
  const diff = Math.abs(totalDebit - totalCredit);
  const isBalanced = diff < 0.01 && totalDebit > 0;

  const handleTypeChange = (newType: TransactionType) => {
    setTxType(newType);
    if (!transactionToEdit) {
      setRefNumber(getNextRefNumber(newType));
    }
  };

  const handleAccountChange = (index: number, accountCode: string) => {
    const acc = selectableAccounts.find(a => a.code === accountCode);
    if (!acc) return;
    setLines(prev => {
      const updated = [...prev];
      updated[index] = {
        ...updated[index],
        accountId: acc.id,
        accountCode: acc.code,
        accountName: acc.name
      };
      return updated;
    });
  };

  const handleAmountChange = (index: number, field: 'debit' | 'credit', value: string) => {
    const num = parseFloat(value) || 0;
    setLines(prev => {
      const updated = [...prev];
      updated[index] = {
        ...updated[index],
        [field]: num
      };
      return updated;
    });
  };

  const handleMemoChange = (index: number, memo: string) => {
    setLines(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], memo };
      return updated;
    });
  };

  const addRow = () => {
    setLines(prev => [
      ...prev,
      {
        id: String(Date.now() + Math.random()),
        accountId: '',
        accountCode: '',
        accountName: '',
        debit: 0,
        credit: 0,
        memo: ''
      }
    ]);
  };

  const removeRow = (index: number) => {
    if (lines.length <= 2) {
      alert('Transaksi harus memiliki minimal 2 baris akun (debit dan kredit).');
      return;
    }
    setLines(prev => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!isBalanced) {
      const msg = `Transaksi tidak seimbang! Total Debit (${formatRupiah(totalDebit)}) harus sama dengan Total Kredit (${formatRupiah(totalCredit)}).`;
      emitTrainingError(msg);
      alert(msg);
      return;
    }

    if (!description.trim()) {
      const msg = 'Keterangan transaksi wajib diisi!';
      emitTrainingError(msg);
      alert(msg);
      return;
    }

    // Check account selection
    const validLines = lines.filter(l => l.accountCode && (l.debit > 0 || l.credit > 0));
    if (validLines.length < 2) {
      const msg = 'Harap pilih minimal 2 baris akun dengan nominal debit dan kredit yang valid.';
      emitTrainingError(msg);
      alert(msg);
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      if (transactionToEdit) {
        const res = await updateTransaction(transactionToEdit.id, {
          date,
          refNumber,
          type: txType,
          description: description.trim(),
          partner: contact.trim() || undefined,
          lines: validLines,
          totalDebit,
          totalCredit
        });
        if (!res.success) {
          throw new Error(res.error || 'Gagal memperbarui transaksi');
        }
        alert(`Transaksi ${refNumber} berhasil diperbarui!`);
      } else {
        const res = await addTransaction({
          date,
          refNumber,
          type: txType,
          description: description.trim(),
          partner: contact.trim() || undefined,
          lines: validLines,
          totalDebit,
          totalCredit
        });
        if (!res.success) {
          throw new Error(res.error || 'Gagal menyimpan transaksi');
        }
        alert(`Transaksi ${refNumber} berhasil disimpan!`);
      }
      onClose();
    } catch (err: any) {
      setSubmitError(err?.message || 'Terjadi kesalahan saat menyimpan transaksi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 modal-backdrop z-50 flex items-center justify-center p-2 sm:p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full max-h-[96vh] sm:max-h-[92vh] flex flex-col overflow-hidden animate-fadeIn border border-slate-200">
        
        {/* Modal Header */}
        <div className="bg-slate-900 text-white px-4 sm:px-5 py-3 sm:py-3.5 flex justify-between items-center border-b border-slate-800 shrink-0">
          <div className="flex items-center space-x-2.5 min-w-0">
            <div className="p-1 bg-blue-500/20 text-blue-400 rounded shrink-0">
              <FileText className="w-5 h-5 text-blue-400" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-xs sm:text-sm tracking-wide text-white truncate">
                {transactionToEdit ? 'Edit Transaksi Jurnal (Accurate Voucher)' : 'Input Jurnal Transaksi (Accurate Voucher)'}
              </h3>
              <p className="text-[10px] sm:text-[11px] text-slate-400 truncate">Pencatatan voucher berpasangan standar sistem akuntansi Accurate</p>
            </div>
          </div>
          <button 
            type="button" 
            onClick={onClose} 
            className="text-slate-400 hover:text-white text-lg font-bold w-9 h-9 min-w-[36px] min-h-[36px] flex items-center justify-center rounded hover:bg-slate-800 transition cursor-pointer"
          >
            &times;
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-3 sm:p-5 overflow-y-auto flex-1 space-y-4">
          <form id="form-journal" onSubmit={handleSubmit} className="space-y-4">
            
            {/* Top Metadata Fields Card */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 bg-slate-50 p-3 sm:p-3.5 rounded-xl border border-slate-200 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Tipe Transaksi</label>
                <select 
                  value={txType} 
                  onChange={e => handleTypeChange(e.target.value as TransactionType)}
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-2 bg-white text-slate-900 focus:ring-1 focus:ring-blue-500 focus:outline-none font-medium text-xs"
                >
                  <option value="general">Jurnal Umum (JU)</option>
                  <option value="adjustment">Jurnal Penyesuaian (AJP / AP)</option>
                  <option value="cash_in">Penerimaan Kas (KM)</option>
                  <option value="cash_out">Pengeluaran Kas (KK)</option>
                  <option value="sales">Faktur Penjualan (FP)</option>
                  <option value="purchase">Faktur Pembelian (FB)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">No. Bukti / Referensi</label>
                <input 
                  type="text" 
                  required 
                  value={refNumber}
                  onChange={e => setRefNumber(e.target.value)}
                  placeholder="JU-001" 
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-2 focus:ring-1 focus:ring-blue-500 focus:outline-none font-mono text-slate-900 bg-white text-xs"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Tanggal Transaksi</label>
                <input 
                  type="date" 
                  required 
                  value={date}
                  onChange={e => setDate(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-2 focus:ring-1 focus:ring-blue-500 focus:outline-none text-slate-900 bg-white text-xs"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Pelanggan / Pemasok (Opsional)</label>
                <input 
                  type="text" 
                  value={contact}
                  onChange={e => setContact(e.target.value)}
                  placeholder="Toko / Rekanan / Customer..." 
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-2 focus:ring-1 focus:ring-blue-500 focus:outline-none text-slate-900 bg-white text-xs"
                />
              </div>

              <div className="sm:col-span-2 md:col-span-4">
                <label className="block font-semibold text-slate-700 mb-1">Keterangan Transaksi</label>
                <input 
                  type="text" 
                  required 
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="Penjelasan rincian transaksi..." 
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-2 focus:ring-1 focus:ring-blue-500 focus:outline-none text-slate-900 bg-white text-xs"
                />
              </div>
            </div>

            {/* Journal Items Table / Cards */}
            <div>
              <div className="flex justify-between items-center mb-2">
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Rincian Baris Akun Debit &amp; Kredit
                </h4>
                <button 
                  type="button" 
                  onClick={addRow} 
                  className="text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center space-x-1 p-1 rounded hover:bg-blue-50 transition cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>+ Tambah Baris</span>
                </button>
              </div>

              {/* Mobile Card View for Journal Lines (< 640px) */}
              <div className="sm:hidden space-y-3">
                {lines.map((line, idx) => (
                  <div key={line.id || idx} className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2.5 shadow-2xs">
                    <div className="flex items-center justify-between border-b border-slate-200/60 pb-1.5">
                      <span className="text-xs font-black text-slate-700">Baris #{idx + 1}</span>
                      {lines.length > 2 && (
                        <button 
                          type="button" 
                          onClick={() => removeRow(idx)}
                          className="text-rose-500 hover:text-rose-700 px-2 py-1 rounded hover:bg-rose-50 flex items-center gap-1 text-xs cursor-pointer"
                          title="Hapus baris ini"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Hapus</span>
                        </button>
                      )}
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Pilih Akun</label>
                      <select 
                        value={line.accountCode} 
                        onChange={e => handleAccountChange(idx, e.target.value)}
                        className="w-full text-xs border border-slate-300 rounded-lg p-2 bg-white text-slate-900 font-mono"
                      >
                        <option value="">-- Pilih Akun --</option>
                        {selectableAccounts.map(a => (
                          <option key={a.id} value={a.code}>
                            {a.code} - {a.name} ({a.sn})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-semibold text-emerald-700 mb-1">Debit (Rp)</label>
                        <input 
                          type="number" 
                          min="0"
                          placeholder="0"
                          value={line.debit || ''}
                          onChange={e => handleAmountChange(idx, 'debit', e.target.value)}
                          className="w-full text-xs border border-slate-300 rounded-lg p-2 text-right font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-rose-700 mb-1">Kredit (Rp)</label>
                        <input 
                          type="number" 
                          min="0"
                          placeholder="0"
                          value={line.credit || ''}
                          onChange={e => handleAmountChange(idx, 'credit', e.target.value)}
                          className="w-full text-xs border border-slate-300 rounded-lg p-2 text-right font-mono"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Memo Baris</label>
                      <input 
                        type="text" 
                        placeholder="Keterangan baris..."
                        value={line.memo || ''}
                        onChange={e => handleMemoChange(idx, e.target.value)}
                        className="w-full text-xs border border-slate-300 rounded-lg p-2 text-slate-900 bg-white"
                      />
                    </div>
                  </div>
                ))}

                {/* Mobile Total Summary Card */}
                <div className="p-3 bg-slate-100 rounded-xl border border-slate-200 space-y-1.5 text-xs font-mono">
                  <div className="flex justify-between">
                    <span className="text-slate-600 font-sans">Total Debit:</span>
                    <span className="font-bold text-emerald-700">{formatRupiah(totalDebit)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600 font-sans">Total Kredit:</span>
                    <span className="font-bold text-rose-700">{formatRupiah(totalCredit)}</span>
                  </div>
                  <div className={`flex justify-between pt-1 border-t border-slate-200 font-sans font-bold ${isBalanced ? 'text-emerald-700' : 'text-rose-700'}`}>
                    <span>Status:</span>
                    <span>{isBalanced ? 'Seimbang (Rp 0)' : `Selisih: ${formatRupiah(diff)}`}</span>
                  </div>
                </div>
              </div>

              {/* Desktop Table View (>= 640px) */}
              <div className="hidden sm:block border border-slate-200 rounded-lg overflow-hidden shadow-xs">
                <table className="w-full text-xs">
                  <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
                    <tr>
                      <th className="p-2 text-center w-10">No</th>
                      <th className="p-2 text-left">Pilih Akun</th>
                      <th className="p-2 text-right w-36">Debit (Rp)</th>
                      <th className="p-2 text-right w-36">Kredit (Rp)</th>
                      <th className="p-2 text-left">Memo Baris</th>
                      <th className="p-2 text-center w-12">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {lines.map((line, idx) => (
                      <tr key={line.id || idx}>
                        <td className="p-2 text-center text-slate-400 font-mono">
                          {idx + 1}
                        </td>
                        <td className="p-2">
                          <select 
                            value={line.accountCode} 
                            onChange={e => handleAccountChange(idx, e.target.value)}
                            className="w-full text-xs border border-slate-300 rounded px-2 py-1 bg-white text-slate-900 focus:ring-1 focus:ring-blue-500 font-mono"
                          >
                            <option value="">-- Pilih Akun --</option>
                            {selectableAccounts.map(a => (
                              <option key={a.id} value={a.code}>
                                {a.code} - {a.name} ({a.sn})
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="p-2">
                          <input 
                            type="number" 
                            min="0"
                            placeholder="0"
                            value={line.debit || ''}
                            onChange={e => handleAmountChange(idx, 'debit', e.target.value)}
                            className="w-full text-xs border border-slate-300 rounded px-2 py-1 text-right font-mono text-slate-900 focus:ring-1 focus:ring-blue-500"
                          />
                        </td>
                        <td className="p-2">
                          <input 
                            type="number" 
                            min="0"
                            placeholder="0"
                            value={line.credit || ''}
                            onChange={e => handleAmountChange(idx, 'credit', e.target.value)}
                            className="w-full text-xs border border-slate-300 rounded px-2 py-1 text-right font-mono text-slate-900 focus:ring-1 focus:ring-blue-500"
                          />
                        </td>
                        <td className="p-2">
                          <input 
                            type="text" 
                            placeholder="Keterangan baris..."
                            value={line.memo || ''}
                            onChange={e => handleMemoChange(idx, e.target.value)}
                            className="w-full text-xs border border-slate-300 rounded px-2 py-1 text-slate-900 focus:ring-1 focus:ring-blue-500"
                          />
                        </td>
                        <td className="p-2 text-center">
                          <button 
                            type="button" 
                            onClick={() => removeRow(idx)}
                            disabled={lines.length <= 2}
                            title="Hapus baris"
                            className={`p-1 rounded ${
                              lines.length > 2 
                                ? 'text-rose-500 hover:bg-rose-50 cursor-pointer' 
                                : 'text-slate-300 cursor-not-allowed'
                            }`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-slate-50 font-bold border-t border-slate-200">
                    <tr>
                      <td colSpan={2} className="p-2 text-right text-slate-700">TOTAL:</td>
                      <td className="p-2 text-right text-slate-900 num font-mono text-xs">
                        {formatRupiah(totalDebit)}
                      </td>
                      <td className="p-2 text-right text-slate-900 num font-mono text-xs">
                        {formatRupiah(totalCredit)}
                      </td>
                      <td colSpan={2} className={`p-2 text-left font-mono text-xs ${isBalanced ? 'text-emerald-700 font-bold' : 'text-rose-700 font-bold'}`}>
                        {isBalanced ? 'Seimbang (Rp 0)' : `Selisih: ${formatRupiah(diff)}`}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {/* Live Validation Alert Box */}
            {isBalanced ? (
              <div className="p-2.5 rounded-lg text-xs flex items-center space-x-2 bg-emerald-50 text-emerald-800 border border-emerald-200">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Total Debit dan Kredit Seimbang (Balance). Siap disimpan ke jurnal.</span>
              </div>
            ) : (
              <div className="p-2.5 rounded-lg text-xs flex items-center space-x-2 bg-rose-50 text-rose-800 border border-rose-200">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>Peringatan: Jurnal belum seimbang! Selisih {formatRupiah(diff)}. Debit dan kredit harus sama sebelum disimpan.</span>
              </div>
            )}

            {/* Submit Error Alert Box */}
            {submitError && (
              <div className="p-2.5 rounded-lg text-xs flex items-center space-x-2 bg-rose-50 text-rose-800 border border-rose-200">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>Gagal menyimpan: {submitError}</span>
              </div>
            )}

            {/* Modal Actions */}
            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-3 border-t border-slate-200">
              <button 
                type="button" 
                onClick={onClose} 
                disabled={isSubmitting}
                className="w-full sm:w-auto px-4 py-2.5 sm:py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg border border-slate-300 transition text-center cursor-pointer min-h-[44px] sm:min-h-0 flex items-center justify-center disabled:opacity-50"
              >
                Batal
              </button>
              <button 
                type="submit" 
                disabled={!isBalanced || isSubmitting}
                className={`w-full sm:w-auto px-5 py-2.5 sm:py-2 text-xs font-semibold text-white rounded-lg shadow-sm transition flex items-center justify-center space-x-1.5 min-h-[44px] sm:min-h-0 ${
                  isBalanced && !isSubmitting
                    ? 'bg-blue-600 hover:bg-blue-700 cursor-pointer active:scale-98' 
                    : 'bg-slate-400 opacity-50 cursor-not-allowed'
                }`}
              >
                {isSubmitting ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Menyimpan ke Cloud...</span>
                  </>
                ) : (
                  <span>Simpan Transaksi</span>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
