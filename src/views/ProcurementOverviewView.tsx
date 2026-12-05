import React, { useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  Package,
  AlertTriangle,
  ShieldCheck,
  TrendingUp,
  ArrowRight,
  Clock,
  FileCheck2
} from 'lucide-react';
import { useAccounting } from '../context/AccountingContext';
import { formatRupiah } from '../utils/accountingCalculations';
import {
  computeProjectProfitability,
  evaluateInvoiceReceivable,
  getWarehouseTotalInventory,
  loadProcurementWorkspace,
  ProcurementWorkspaceState,
  syncProcurementFromServer
} from '../services/procurementService';
import { SOP_DISCREPANCY_LOG, SOP_STAGES } from '../services/sopComplianceCatalog';
import { loadTaxEngineState } from '../services/taxEngineService';
import { ActiveTab } from '../components/layout/Sidebar';

interface ProcurementOverviewViewProps {
  setActiveTab: (tab: ActiveTab) => void;
}

export const ProcurementOverviewView: React.FC<ProcurementOverviewViewProps> = ({ setActiveTab }) => {
  const { settings, isDemoMode } = useAccounting();
  const [workspace, setWorkspace] = useState<ProcurementWorkspaceState>(() =>
    loadProcurementWorkspace(isDemoMode)
  );
  const taxState = useMemo(() => loadTaxEngineState(isDemoMode, settings), [isDemoMode, settings]);

  useEffect(() => {
    setWorkspace(loadProcurementWorkspace(isDemoMode));
    if (!isDemoMode) {
      syncProcurementFromServer(false).then(res => {
        if (res.serverSynced) setWorkspace(res.workspace);
      });
    }
  }, [isDemoMode]);

  const stockTotals = useMemo(() => getWarehouseTotalInventory(workspace), [workspace]);

  const billingAlerts = useMemo(
    () =>
      workspace.projects
        .map(p => ({ project: p, recv: evaluateInvoiceReceivable(p.invoice) }))
        .filter(x => x.recv.requires45DayEscalation),
    [workspace.projects]
  );

  const projectProfits = useMemo(
    () => workspace.projects.map(p => ({ project: p, prof: computeProjectProfitability(p) })),
    [workspace.projects]
  );

  const pendingTaxDrafts = taxState.references.filter(r => r.referenceStatus === 'PENDING_CFO_APPROVAL' || r.referenceStatus === 'UNVERIFIED').length;

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-5">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
              <Briefcase className="w-3.5 h-3.5" />
              <span>PROCUREMENT &amp; INVENTORY OVERVIEW</span>
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
              {isDemoMode ? 'SANDBOX MODE DEMO TERISOLASI' : '0001-SOP-FNC-CFO-IX-2026 REV.1'}
            </span>
          </div>
          <h1 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
            Kontrol Pengadaan, Profitabilitas Proyek &amp; Stok Terpadu
          </h1>
          <p className="text-xs text-slate-500">
            Menghubungkan proyek tunggal (Single Project ID) dari tahap A.1–B.7, 5 formulir resmi perusahaan, profitabilitas, gudang dinamis, piutang 45 hari, hingga Tax Engine.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('procurement-inventory')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
          >
            <span>Buka Pengadaan Barang</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('landed-cost')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold cursor-pointer"
          >
            <span>Kalkulator Harga &amp; Pajak</span>
          </button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 uppercase">
            <span>Proyek Pengadaan</span>
            <Briefcase className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-1">{workspace.projects.length} Proyek</div>
          <div className="text-[11px] text-slate-500 mt-1">
            {workspace.warehouses.filter(w => w.isActive).length} gudang aktif · {workspace.orders.length} PO operasional
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 uppercase">
            <span>Total Persediaan Gudang</span>
            <Package className="w-4 h-4 text-sky-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-1">
            {stockTotals.grandTotalInventory.toLocaleString('id-ID')} Unit
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Tersedia: {stockTotals.totalAvailable.toLocaleString('id-ID')} · In Transit: {stockTotals.totalInTransit.toLocaleString('id-ID')}
          </div>
        </div>

        <div className={`rounded-2xl border p-4 ${billingAlerts.length > 0 ? 'bg-rose-50 border-rose-200' : 'bg-white border-slate-200'}`}>
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-600 uppercase">
            <span>Eskalasi Piutang &gt;45 Hari</span>
            <Clock className={`w-4 h-4 ${billingAlerts.length > 0 ? 'text-rose-600' : 'text-emerald-600'}`} />
          </div>
          <div className={`text-2xl font-black mt-1 ${billingAlerts.length > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
            {billingAlerts.length} Kasus
          </div>
          <div className="text-[11px] text-slate-600 mt-1">
            {billingAlerts.length > 0
              ? 'SOP Rev.1 5.6e: CFO wajib eskalasi piutang macet ke CEO.'
              : 'Tidak ada piutang >45 hari pasca barang diterima.'}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 uppercase">
            <span>Kalibrasi Tax Engine</span>
            <ShieldCheck className="w-4 h-4 text-sky-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-1">
            {taxState.references.filter(r => r.referenceStatus === 'VERIFIED_ACTIVE').length} Tarif Aktif
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {pendingTaxDrafts} draft menunggu ApU/CFO · Kurs KMK: {formatRupiah(taxState.scheduler.weeklyTaxFxRateUsdIdr)}
          </div>
        </div>
      </div>

      {/* Profitabilitas & Kontrol Modal (Sec 17) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-emerald-600" />
              <span>Profitabilitas Proyek &amp; Perbandingan Estimasi vs Realisasi</span>
            </h2>
            <p className="text-[11px] text-slate-500">
              Pendapatan dicatat sebelum PPN Keluaran; PPN/PPh 22 kreditabel dipisahkan dari HPP; klaim disetujui tidak dianggap kas sampai diterima.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('procurement-billing')}
            className="text-xs font-bold text-indigo-700 hover:underline cursor-pointer"
          >
            Kelola Penagihan &amp; Serah Terima →
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 text-left">
                <th className="py-2 pr-3">Project ID</th>
                <th className="py-2 pr-3">Tahap SOP</th>
                <th className="py-2 pr-3 text-right">Kontrak (Pre-PPN)</th>
                <th className="py-2 pr-3 text-right">Est. HPP Awal</th>
                <th className="py-2 pr-3 text-right">Realisasi HPP Net</th>
                <th className="py-2 pr-3 text-right">Selisih Biaya</th>
                <th className="py-2 pr-3 text-right">Laba Kotor (Margin)</th>
                <th className="py-2 text-right">Kredit Pajak</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {projectProfits.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-6 text-center text-slate-400">
                    Belum ada proyek pengadaan. Buat proyek baru melalui Pengadaan Barang atau Kalkulator Harga &amp; Pajak.
                  </td>
                </tr>
              ) : (
                projectProfits.map(({ project, prof }) => (
                  <tr key={project.id} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-3">
                      <div className="font-mono font-bold text-indigo-700">{project.projectNumber}</div>
                      <div className="text-[11px] text-slate-600">{project.title}</div>
                    </td>
                    <td className="py-2.5 pr-3 font-bold text-slate-700">{project.currentStage}</td>
                    <td className="py-2.5 pr-3 text-right font-semibold">{formatRupiah(prof.contractValueExclPpn)}</td>
                    <td className="py-2.5 pr-3 text-right">{formatRupiah(prof.estimatedHpp)}</td>
                    <td className="py-2.5 pr-3 text-right font-semibold">{formatRupiah(prof.actualHppNet)}</td>
                    <td className={`py-2.5 pr-3 text-right font-bold ${prof.hppVarianceIdr > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                      {prof.hppVarianceIdr > 0 ? `+${formatRupiah(prof.hppVarianceIdr)}` : formatRupiah(prof.hppVarianceIdr)}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-bold text-emerald-700">
                      {formatRupiah(prof.estimatedGrossProfit)} ({prof.estimatedMarginPercent ?? 0}%)
                    </td>
                    <td className="py-2.5 text-right text-sky-700 font-semibold">
                      {formatRupiah(prof.creditableTaxReceivable)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Peta Tahapan SOP A.1-B.7 & Audit Ketidakkonsistenan Sumber */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <h3 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
            <FileCheck2 className="w-4 h-4 text-indigo-600" />
            <span>Peta Alur SOP Perusahaan (A.1 – B.7)</span>
          </h3>
          <div className="space-y-2">
            {SOP_STAGES.map(st => (
              <div key={st.code} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-black text-slate-900">
                    {st.code} — {st.title}
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700">
                    {st.responsibleRoles.join(', ')}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 mt-1">{st.description}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <h3 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            <span>Catatan Verifikasi Sumber &amp; Ketidakkonsistenan SOP</span>
          </h3>
          <div className="space-y-2.5">
            {SOP_DISCREPANCY_LOG.map(disc => (
              <div
                key={disc.id}
                className={`p-3 rounded-xl border text-xs ${
                  disc.status === 'REQUIRES_CONFIRMATION'
                    ? 'bg-amber-50/70 border-amber-200'
                    : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900">{disc.topic}</span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                      disc.status === 'REQUIRES_CONFIRMATION'
                        ? 'bg-amber-100 text-amber-900'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {disc.status === 'REQUIRES_CONFIRMATION' ? 'PERLU KONFIRMASI' : 'TERSELESAIKAN (REV.1)'}
                  </span>
                </div>
                <div className="text-[11px] text-slate-600 mt-1">{disc.discrepancyNote}</div>
                <div className="text-[11px] font-semibold text-slate-800 mt-1">
                  Sikap Sistem: {disc.spectraResolution}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
