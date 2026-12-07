import React, { useEffect, useMemo, useState } from 'react';
import {
  FileText,
  AlertTriangle,
  CheckCircle2,
  Download,
  Send,
  ShieldCheck,
  Clock
} from 'lucide-react';
import { useAccounting } from '../context/AccountingContext';
import { formatRupiah } from '../utils/accountingCalculations';
import {
  buildProcurementEventJournalLines,
  evaluateInvoiceReceivable,
  issueImmutableFormSnapshot,
  loadProcurementWorkspace,
  ProcurementProject,
  ProcurementWorkspaceState,
  pushProcurementActionToServer,
  saveProcurementWorkspace,
  syncProcurementFromServer
} from '../services/procurementService';
import { hasProcurementPermission, resolveBusinessPermissions } from '../services/sopComplianceCatalog';
import { setPendingJournalDraft } from '../services/autoRecordService';
import { downloadOfficialFormHtml, downloadOfficialFormXlsx } from '../utils/procurementFormsGenerator';
import { ActiveTab } from '../components/layout/Sidebar';

interface ProcurementBillingViewProps {
  setActiveTab: (tab: ActiveTab) => void;
}

export const ProcurementBillingView: React.FC<ProcurementBillingViewProps> = ({ setActiveTab }) => {
  const { accounts, settings, currentUser, isDemoMode, logActivity } = useAccounting();
  const [workspace, setWorkspace] = useState<ProcurementWorkspaceState>(() =>
    loadProcurementWorkspace(isDemoMode)
  );
  const [selectedId, setSelectedId] = useState<string>(workspace.projects[0]?.id || '');
  const [payAmount, setPayAmount] = useState('');
  const [payRef, setPayRef] = useState('');
  const [receiverName, setReceiverName] = useState('');
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setWorkspace(loadProcurementWorkspace(isDemoMode));
    if (!isDemoMode) {
      syncProcurementFromServer(false).then(res => {
        if (res.serverSynced) setWorkspace(res.workspace);
      });
    }
  }, [isDemoMode]);

  const userPerms = useMemo(
    () =>
      resolveBusinessPermissions({
        role: currentUser?.role,
        position: currentUser?.position,
        isAuthority: currentUser?.isAuthority,
        isDemoMode,
        explicitDemoRole: isDemoMode ? 'CFO' : undefined
      }),
    [currentUser, isDemoMode]
  );

  const project = workspace.projects.find(p => p.id === selectedId) || workspace.projects[0] || null;
  const recvStatus = useMemo(() => evaluateInvoiceReceivable(project?.invoice || null), [project]);

  const updateProject = (nextProj: ProcurementProject) => {
    const nextState = {
      ...workspace,
      projects: workspace.projects.map(p => (p.id === nextProj.id ? nextProj : p))
    };
    setWorkspace(nextState);
    saveProcurementWorkspace(nextState, isDemoMode);
    if (!isDemoMode) {
      void pushProcurementActionToServer('UPSERT_PROJECT', { project: nextProj }, false);
    }
  };

  const handleIssueInvoice = () => {
    if (!project) return;
    if (!hasProcurementPermission(userPerms, 'BILLING_ISSUE_INVOICE')) {
      setStatusMsg({ type: 'err', text: 'Ditolak: penerbitan Invoice (FORM 004) hanya untuk Fds / CFO.' });
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    const due = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
    const sub = project.estimatedContractExclPpnIdr;
    const ppn = Math.round(sub * ((settings.taxRatePercent || 11) / 100));
    const withInv: ProcurementProject = {
      ...project,
      currentStage: 'B.6',
      invoice: {
        invoiceNo: `INV-${project.projectNumber}`,
        issuedDate: today,
        dueDate: due,
        deliveredToCustomerAt: today,
        paymentTerms: 'Net 30 Hari setelah diterima',
        subtotalExclPpnIdr: sub,
        ppnRatePercent: settings.taxRatePercent || 11,
        ppnOutputIdr: ppn,
        totalReceivableIdr: sub + ppn,
        payments: []
      }
    };
    const snapped = issueImmutableFormSnapshot({
      project: withInv,
      formCode: '0001-FORM-FNC-004-IX-2026',
      companyName: settings.companyName,
      actorName: currentUser?.fullName || 'Fds'
    });
    updateProject(snapped);
    logActivity('Terbitkan Invoice Proyek (FORM 004)', snapped.projectNumber);
    setStatusMsg({ type: 'ok', text: `Invoice ${withInv.invoice?.invoiceNo} & snapshot immutable 0001-FORM-FNC-004-IX-2026 diterbitkan.` });
  };

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!project || !project.invoice) return;
    const amt = Math.round(Number(payAmount) || 0);
    if (amt <= 0 || amt > recvStatus.remainingBalanceIdr) {
      setStatusMsg({ type: 'err', text: `Nominal pembayaran harus antara Rp 1 dan sisa piutang (${formatRupiah(recvStatus.remainingBalanceIdr)}).` });
      return;
    }
    const nextPayments = [
      ...project.invoice.payments,
      {
        id: `pay-${Date.now()}`,
        date: new Date().toISOString().slice(0, 10),
        amountIdr: amt,
        method: 'Transfer Bank',
        referenceNo: payRef.trim() || `PAY-${project.invoice.payments.length + 1}`,
        recordedBy: currentUser?.fullName || 'Fds'
      }
    ];
    updateProject({
      ...project,
      invoice: { ...project.invoice, payments: nextPayments }
    });
    setPayAmount('');
    setPayRef('');
    logActivity('Catat Pembayaran Piutang Proyek', `${project.projectNumber}: ${formatRupiah(amt)}`);
    setStatusMsg({ type: 'ok', text: `Pembayaran ${formatRupiah(amt)} dicatat. Saldo piutang berkurang secara proporsional.` });
  };

  const handleEscalate45Days = () => {
    if (!project || !project.invoice) return;
    if (!hasProcurementPermission(userPerms, 'BILLING_ESCALATE_45D')) {
      setStatusMsg({ type: 'err', text: 'Ditolak (SOP Rev.1 5.6e): hanya CFO yang menyerahkan eskalasi piutang >45 hari ke CEO.' });
      return;
    }
    updateProject({
      ...project,
      invoice: {
        ...project.invoice,
        escalatedToCeoAt: new Date().toISOString(),
        escalatedByCfo: currentUser?.fullName || 'CFO',
        escalationNotes: `Eskalasi internal CFO -> CEO: Piutang belum lunas ${recvStatus.daysSinceDelivered} hari setelah barang diterima (SOP 0001 Rev.1 Sec 5.6e).`
      }
    });
    logActivity('Eskalasi Piutang Macet >45 Hari ke CEO', project.projectNumber);
    setStatusMsg({ type: 'ok', text: 'Eskalasi internal CFO -> CEO dicatat di sistem (tanpa mengirim pesan eksternal otomatis).' });
  };

  const handleIssueForm005 = () => {
    if (!project) return;
    if (!hasProcurementPermission(userPerms, 'HANDOVER_ISSUE_FORM005')) {
      setStatusMsg({ type: 'err', text: 'Ditolak: FORM 005 diterbitkan oleh PTm / CFO.' });
      return;
    }
    const withHandover: ProcurementProject = {
      ...project,
      currentStage: 'B.7',
      handoverStatus: 'ISSUED_ARCHIVED',
      handoverDetails: {
        transferDate: new Date().toISOString().slice(0, 10),
        senderName: settings.companyName,
        receiverName: receiverName.trim() || project.customerName,
        location: project.customerAddress || '-',
        itemCondition: 'GOOD'
      }
    };
    const snapped = issueImmutableFormSnapshot({
      project: withHandover,
      formCode: '0001-FORM-FNC-005-IX-2026',
      companyName: settings.companyName,
      actorName: currentUser?.fullName || 'PTm'
    });
    updateProject(snapped);
    logActivity('Terbitkan FORM 005 Serah Terima', project.projectNumber);
    setStatusMsg({ type: 'ok', text: 'Snapshot immutable 0001-FORM-FNC-005-IX-2026 diterbitkan dan diarsipkan.' });
  };

  const sendEventToAutoJournal = (eventType: 'CREDIT_SALES' | 'CUSTOMER_SETTLEMENT') => {
    if (!project || !project.invoice) return;
    const isSales = eventType === 'CREDIT_SALES';
    const built = buildProcurementEventJournalLines({
      eventType,
      amountIdr: isSales ? project.invoice.subtotalExclPpnIdr : recvStatus.totalPaidIdr,
      secondaryTaxIdr: isSales ? project.invoice.ppnOutputIdr : 0,
      projectNumber: project.projectNumber,
      description: isSales ? `Invoice ${project.invoice.invoiceNo}` : `Pelunasan ${project.invoice.invoiceNo}`,
      accounts
    });
    setPendingJournalDraft({
      nomorBerkas: project.invoice.invoiceNo,
      posCode: 'A',
      date: new Date().toISOString().slice(0, 10),
      keterangan: `${isSales ? '[Penjualan Proyek]' : '[Pelunasan Piutang]'} ${project.projectNumber}`,
      extractedItems: [
        {
          id: 'evt-1',
          name: `${project.projectNumber} (${eventType})`,
          quantity: 1,
          unitPrice: isSales ? project.invoice.totalReceivableIdr : recvStatus.totalPaidIdr,
          totalPrice: isSales ? project.invoice.totalReceivableIdr : recvStatus.totalPaidIdr
        }
      ],
      grandTotal: isSales ? project.invoice.totalReceivableIdr : recvStatus.totalPaidIdr,
      presetJournalLines: built.lines
    });
    setActiveTab('auto-journal');
  };

  return (
    <div className="p-3 sm:p-6 max-w-7xl mx-auto space-y-4 sm:space-y-5">
      <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
            Penagihan (B.6) &amp; Serah Terima (B.7)
          </div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 mt-0.5">
            Invoice, Piutang Usaha, Eskalasi &gt;45 Hari &amp; BAST
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            SOP Rev.1 Sec 5.6e: eskalasi ke CEO dihitung jika piutang belum lunas &gt;45 hari setelah barang diterima pelanggan.
          </p>
        </div>

        <select
          aria-label="Pilih proyek penagihan dan serah terima"
          value={project?.id || ''}
          onChange={e => setSelectedId(e.target.value)}
          className="w-full md:w-auto md:max-w-xs min-w-0 min-h-[40px] px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-900 truncate"
        >
          {workspace.projects.map(p => (
            <option key={p.id} value={p.id}>{p.projectNumber} — {p.customerName}</option>
          ))}
        </select>
      </div>

      {statusMsg && (
        <div className={`p-3 rounded-xl border text-xs font-medium flex items-center gap-2 ${statusMsg.type === 'ok' ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-900'}`}>
          {statusMsg.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {!project ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
          Belum ada proyek pengadaan. Buat proyek di submenu Pengadaan Barang terlebih dahulu.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Penagihan & Piutang */}
          <div data-tour="billing-invoice-card" className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black text-slate-900">Faktur Penagihan (`0001-FORM-FNC-004-IX-2026`)</h2>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                recvStatus.requires45DayEscalation ? 'bg-rose-100 text-rose-800' :
                recvStatus.statusLabel === 'Lunas' ? 'bg-emerald-100 text-emerald-800' :
                'bg-amber-100 text-amber-900'
              }`}>
                {recvStatus.statusLabel}
              </span>
            </div>

            {!project.invoice ? (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-xs">
                <p className="text-slate-600">Invoice belum diterbitkan untuk proyek {project.projectNumber}.</p>
                <button
                  type="button"
                  onClick={handleIssueInvoice}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer"
                >
                  Terbitkan Invoice + Snapshot FORM 004
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                  <div><span className="text-slate-500 block text-[10px]">No. Invoice</span><strong>{project.invoice.invoiceNo}</strong></div>
                  <div><span className="text-slate-500 block text-[10px]">Barang Diterima Pelanggan</span><strong>{project.invoice.deliveredToCustomerAt || '-'} {recvStatus.daysSinceDelivered !== null ? `(${recvStatus.daysSinceDelivered} hari lalu)` : ''}</strong></div>
                  <div><span className="text-slate-500 block text-[10px]">Subtotal (Pendapatan Pre-PPN)</span><strong>{formatRupiah(project.invoice.subtotalExclPpnIdr)}</strong></div>
                  <div><span className="text-slate-500 block text-[10px]">PPN Keluaran + Total Tagihan</span><strong>{formatRupiah(project.invoice.totalReceivableIdr)}</strong></div>
                  <div><span className="text-slate-500 block text-[10px]">Sudah Dibayar</span><strong className="text-emerald-700">{formatRupiah(recvStatus.totalPaidIdr)}</strong></div>
                  <div><span className="text-slate-500 block text-[10px]">Sisa Piutang Usaha</span><strong className="text-rose-700">{formatRupiah(recvStatus.remainingBalanceIdr)}</strong></div>
                </div>

                {recvStatus.requires45DayEscalation && (
                  <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs space-y-2">
                    <div className="font-bold text-rose-900 flex items-center gap-1.5">
                      <Clock className="w-4 h-4" />
                      <span>Piutang Melewati 45 Hari Sejak Barang Diterima ({recvStatus.daysSinceDelivered} hari)</span>
                    </div>
                    {project.invoice.escalatedToCeoAt ? (
                      <div className="text-[11px] text-rose-800">
                        Telah dieskalasi oleh <strong>{project.invoice.escalatedByCfo}</strong> ke CEO pada {project.invoice.escalatedToCeoAt.slice(0, 16)}.
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={handleEscalate45Days}
                        className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-[11px] cursor-pointer"
                      >
                        Catat Eskalasi Resmi CFO -&gt; CEO (SOP 5.6e)
                      </button>
                    )}
                  </div>
                )}

                {recvStatus.remainingBalanceIdr > 0 && (
                  <form onSubmit={handleRecordPayment} className="grid grid-cols-3 gap-2">
                    <input type="number" min="1" value={payAmount} onChange={e => setPayAmount(e.target.value)} placeholder="Nominal Bayar (IDR)" className="px-3 py-2 text-xs rounded-xl border border-slate-200" />
                    <input value={payRef} onChange={e => setPayRef(e.target.value)} placeholder="No. Referensi Transfer" className="px-3 py-2 text-xs rounded-xl border border-slate-200" />
                    <button type="submit" className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer">
                      + Catat Pembayaran
                    </button>
                  </form>
                )}

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => downloadOfficialFormHtml({
                      formCode: '0001-FORM-FNC-004-IX-2026',
                      project,
                      companyName: settings.companyName,
                      snapshot: project.issuedForms.find(f => f.formCode === '0001-FORM-FNC-004-IX-2026')
                    })}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Unduh Invoice (HTML/PDF)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => sendEventToAutoJournal('CREDIT_SALES')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-bold cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Draft Jurnal Penjualan</span>
                  </button>
                  {recvStatus.totalPaidIdr > 0 && (
                    <button
                      type="button"
                      onClick={() => sendEventToAutoJournal('CUSTOMER_SETTLEMENT')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Draft Jurnal Pelunasan</span>
                    </button>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Serah Terima B.7 FORM 005 */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black text-slate-900">Serah Terima Tanggungjawab (`0001-FORM-FNC-005-IX-2026`)</h2>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                {project.handoverStatus}
              </span>
            </div>
            <p className="text-xs text-slate-600">
              Mengarsipkan pemindahtanganan barang, dokumen teknis, dan tanggung jawab pemeliharaan ke pelanggan tanpa tanda tangan otomatis palsu.
            </p>
            <input
              value={receiverName}
              onChange={e => setReceiverName(e.target.value)}
              placeholder={`Nama Penerima Sah (${project.customerName})`}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleIssueForm005}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Terbitkan &amp; Arsipkan FORM 005 (Immutable)</span>
              </button>
              <button
                type="button"
                onClick={() => downloadOfficialFormHtml({
                  formCode: '0001-FORM-FNC-005-IX-2026',
                  project,
                  companyName: settings.companyName,
                  snapshot: project.issuedForms.find(f => f.formCode === '0001-FORM-FNC-005-IX-2026')
                })}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>HTML/Cetak</span>
              </button>
              <button
                type="button"
                onClick={() => downloadOfficialFormXlsx({
                  formCode: '0001-FORM-FNC-005-IX-2026',
                  project,
                  companyName: settings.companyName,
                  snapshot: project.issuedForms.find(f => f.formCode === '0001-FORM-FNC-005-IX-2026')
                })}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Excel</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
