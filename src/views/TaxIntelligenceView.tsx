import React, { useEffect, useMemo, useState } from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Download,
  Landmark,
  FileCheck2,
  Info,
  ArrowRight,
  RefreshCw,
  BookMarked
} from 'lucide-react';
import { useAccounting } from '../context/AccountingContext';
import { formatRupiah } from '../utils/accountingCalculations';
import { formatPeriodDisplay } from '../utils/formatPeriod';
import { triggerSafeBlobDownload } from '../utils/fileSecurity';
import { analyzeTaxIntelligence } from '../services/taxIntelligenceService';
import {
  computeEffectivePpnPercent,
  loadTaxEngineState,
  saveTaxEngineState,
  TAX_TREATMENT_LABELS,
  TaxEngineWorkspaceState
} from '../services/taxEngineService';
import { hasProcurementPermission, resolveBusinessPermissions } from '../services/sopComplianceCatalog';
import { pushProcurementActionToServer, syncProcurementFromServer } from '../services/procurementService';
import { ActiveTab } from '../components/layout/Sidebar';
import { emitTrainingEvent } from '../context/TrainingContext';

interface TaxIntelligenceViewProps {
  setActiveTab: (tab: ActiveTab) => void;
}

export const TaxIntelligenceView: React.FC<TaxIntelligenceViewProps> = ({ setActiveTab }) => {
  const { accounts, transactions, settings, fiscalState, currentUser, isDemoMode, logActivity } = useAccounting();
  const [subTab, setSubTab] = useState<'compliance' | 'engine'>('compliance');
  const [taxEngine, setTaxEngine] = useState<TaxEngineWorkspaceState>(() =>
    loadTaxEngineState(isDemoMode, settings)
  );
  const [syncRuns, setSyncRuns] = useState<any[]>([]);
  const [syncLoading, setSyncLoading] = useState(false);
  const [engineMsg, setEngineMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    const baseState = loadTaxEngineState(isDemoMode, settings);
    setTaxEngine(baseState);
    if (!isDemoMode) {
      syncProcurementFromServer(false).then(res => {
        if (res.serverSynced) {
          if (Array.isArray(res.taxSyncRuns)) setSyncRuns(res.taxSyncRuns);
          if (Array.isArray(res.taxReferences) && res.taxReferences.length > 0) {
            const dbMapped = res.taxReferences.map((r: any) => ({
              id: r.id,
              hsCode: r.hs_code,
              itemCategory: r.description || r.hs_code,
              allowedScope: (r.import_scheme === 'DOMESTIC_LOCAL' ? 'DOMESTIC' : 'IMPORT') as any,
              importScheme: r.import_scheme || 'COMMERCIAL_MFN',
              originCountryScope: r.origin_country || 'ALL',
              requiresCertificateOfOrigin: String(r.import_scheme || '').includes('FTA'),
              beaMasukRatePercent: r.bea_masuk_rate === null ? 0 : Number(r.bea_masuk_rate),
              beaMasukStatus: (r.bea_masuk_rate === null ? 'UNVERIFIED' : r.ref_status === 'VERIFIED_ACTIVE' ? 'TAXABLE' : 'UNVERIFIED') as any,
              ppnLegalRatePercent: r.ppn_legal_rate === null ? 0 : Number(r.ppn_legal_rate),
              ppnDppFactor: Number(r.ppn_dpp_factor) || 1,
              ppnEffectiveRatePercent: computeEffectivePpnPercent(Number(r.ppn_legal_rate) || 0, Number(r.ppn_dpp_factor) || 1),
              ppnStatus: (r.ppn_legal_rate === null ? 'UNVERIFIED' : r.ref_status === 'VERIFIED_ACTIVE' ? 'TAXABLE' : 'UNVERIFIED') as any,
              pph22WithApiRatePercent: r.pph22_api_rate === null ? 0 : Number(r.pph22_api_rate),
              pph22NonApiRatePercent: r.pph22_non_api_rate === null ? 0 : Number(r.pph22_non_api_rate),
              pph22Status: (r.pph22_api_rate === null ? 'UNVERIFIED' : r.ref_status === 'VERIFIED_ACTIVE' ? 'TAXABLE' : 'UNVERIFIED') as any,
              ppnbmRatePercent: r.ppnbm_rate === null ? 0 : Number(r.ppnbm_rate),
              lartasRequirement: r.lartas_note || '',
              legalBasis: r.legal_basis || '',
              articleOrAppendix: 'Database Production 013',
              effectiveFrom: r.effective_from || new Date().toISOString().slice(0, 10),
              effectiveUntil: r.effective_until || null,
              referenceStatus: r.ref_status || 'UNVERIFIED',
              verifiedByApu: r.verified_by_apu || undefined,
              approvedByCfo: r.approved_by_cfo || undefined,
              version: Number(r.version) || 1
            }));
            const mergedMap = new Map(baseState.references.map(x => [x.id, x]));
            dbMapped.forEach(m => mergedMap.set(m.id, m));
            persistEngine({ ...baseState, references: Array.from(mergedMap.values()) });
          }
        }
      });
    } else {
      setSyncRuns([]);
    }
  }, [isDemoMode, settings]);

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

  const report = useMemo(() => {
    try {
      return analyzeTaxIntelligence({
        accounts,
        transactions,
        settings,
        overrides: fiscalState.overrides,
        customAdjustments: fiscalState.customAdjustments,
        regime: fiscalState.regime,
        lossCarryForward: fiscalState.lossCarryForward,
        prepaidTaxCredits: fiscalState.prepaidTaxCredits
      });
    } catch (err) {
      console.warn('[TaxIntelligence] Fallback safe report:', err);
      return null;
    }
  }, [accounts, transactions, settings, fiscalState]);

  const periodText = formatPeriodDisplay(settings.fiscalPeriod, settings.fiscalYear);

  const persistEngine = (next: TaxEngineWorkspaceState) => {
    setTaxEngine(next);
    saveTaxEngineState(next, isDemoMode);
  };

  const handleRunSchedulerCheck = async () => {
    const now = new Date();
    const next14 = new Date(now.getTime() + 14 * 86400000);
    const next7 = new Date(now.getTime() + 7 * 86400000);

    if (!isDemoMode) {
      setSyncLoading(true);
      try {
        const res = await pushProcurementActionToServer('RUN_OFFICIAL_TAX_SYNC', { runType: 'WEEKLY_TAX_FX' }, false);
        const resReg = await pushProcurementActionToServer('RUN_OFFICIAL_TAX_SYNC', { runType: 'BIWEEKLY_REGULATION' }, false);
        const fxPayload = res.data?.result?.extractedPayload;
        const kmkNo = res.data?.result?.kmkOrRefNumber || '-';
        const usdLive = fxPayload?.ratesIdr?.USD;
        persistEngine({
          ...taxEngine,
          scheduler: {
            ...taxEngine.scheduler,
            lastRegulationCheckAt: now.toISOString(),
            nextRegulationCheckDueAt: next14.toISOString(),
            lastTaxFxCheckAt: now.toISOString(),
            nextTaxFxCheckDueAt: next7.toISOString(),
            weeklyTaxFxRateUsdIdr: usdLive || taxEngine.scheduler.weeklyTaxFxRateUsdIdr,
            weeklyTaxFxSourceNote: usdLive
              ? `Sumber Resmi Kemenkeu (${kmkNo}) diperiksa ${now.toISOString().slice(0, 10)} — Pending Approval ApU/CFO`
              : `Pemeriksaan sumber resmi gagal (${res.data?.result?.errorDetail || res.error || 'tidak terjangkau'}); kurs lama tetap ditahan`
          }
        });
        const fresh = await syncProcurementFromServer(false);
        if (fresh.serverSynced) setSyncRuns(fresh.taxSyncRuns);
        logActivity('Kalibrasi Sumber Resmi Kemenkeu Tax Engine', `KMK ${kmkNo} | USD ${usdLive || 'N/A'}`);
        setEngineMsg({
          type: usdLive || resReg.success ? 'ok' : 'err',
          text: usdLive
            ? `Kurs Pajak Resmi Kemenkeu (${kmkNo}) terbaca: USD = Rp ${Number(usdLive).toLocaleString('id-ID')}. Disimpan sebagai draft pending verifikasi ApU & persetujuan CFO.`
            : `Pemeriksaan ke sumber resmi Kemenkeu tercatat gagal/terblokir (${res.data?.result?.errorDetail || res.error || 'ERR'}). Sistem tidak mengarang kurs/tarif dummy.`
        });
      } finally {
        setSyncLoading(false);
      }
      return;
    }

    persistEngine({
      ...taxEngine,
      scheduler: {
        ...taxEngine.scheduler,
        lastRegulationCheckAt: now.toISOString(),
        nextRegulationCheckDueAt: next14.toISOString(),
        lastTaxFxCheckAt: now.toISOString(),
        nextTaxFxCheckDueAt: next7.toISOString()
      }
    });
    logActivity('Simulasi Kalibrasi Tax Engine (14 Hari & Kurs Mingguan)', 'Mode Demo Terisolasi');
    setEngineMsg({
      type: 'ok',
      text: '[SIMULASI DEMO] Pemeriksaan jadwal regulasi 14 hari & kurs pajak mingguan diperbarui (0 panggilan server resmi).'
    });
  };

  const handleVerifyOrApproveRef = (refId: string, step: 'APU' | 'CFO') => {
    if (step === 'APU' && !hasProcurementPermission(userPerms, 'TAX_VERIFY_APU') && !hasProcurementPermission(userPerms, 'TAX_APPROVE_ACTIVATE')) {
      setEngineMsg({ type: 'err', text: 'Ditolak (SOP A.1): verifikasi tarif hanya untuk Akuntan Pajak Utama (ApU).' });
      return;
    }
    if (step === 'CFO' && !hasProcurementPermission(userPerms, 'TAX_APPROVE_ACTIVATE')) {
      setEngineMsg({ type: 'err', text: 'Ditolak (SOP): aktivasi tarif regulasi wajib persetujuan Direktur Keuangan (CFO).' });
      return;
    }
    const nowIso = new Date().toISOString();
    const actor = currentUser?.fullName || step;
    const nextRefs = taxEngine.references.map(r => {
      if (r.id !== refId) return r;
      if (step === 'APU') {
        return { ...r, verifiedByApu: actor, verifiedAt: nowIso };
      }
      return {
        ...r,
        referenceStatus: 'VERIFIED_ACTIVE' as const,
        beaMasukStatus: 'TAXABLE' as const,
        ppnStatus: 'TAXABLE' as const,
        pph22Status: 'TAXABLE' as const,
        ppnEffectiveRatePercent: computeEffectivePpnPercent(r.ppnLegalRatePercent, r.ppnDppFactor),
        approvedByCfo: actor,
        approvedAt: nowIso,
        version: r.version + 1
      };
    });
    persistEngine({ ...taxEngine, references: nextRefs });
    const targetRef = nextRefs.find(r => r.id === refId);
    if (!isDemoMode && targetRef) {
      void pushProcurementActionToServer('UPSERT_TAX_REFERENCE', { reference: targetRef }, false);
    }
    setEngineMsg({
      type: 'ok',
      text: step === 'APU' ? 'Tarif diverifikasi oleh ApU; menunggu aktivasi final CFO.' : 'Referensi tarif diaktifkan oleh CFO (proyek historis tetap mengunci snapshot versinya).'
    });
  };

  const handleExportSummary = () => {
    if (!report) return;
    triggerSafeBlobDownload(
      JSON.stringify(
        {
          company: settings.companyName,
          period: periodText,
          mode: isDemoMode ? 'DEMO_ISOLATED' : 'PRODUCTION',
          analyzedAt: report.analyzedAt,
          totalTransactionsScanned: report.totalTransactionsScanned,
          commercialRevenue: report.commercialRevenue,
          fiscalNetProfit: report.fiscalSummary.fiscalNetProfit,
          estimatedCorporateTax: report.corporateTax.totalIncomeTax,
          estimatedPpnNetPayable: report.estimatedPpnNetPayable,
          withholdingSignals: report.withholdingSignals,
          readinessScore: report.readinessScore,
          taxEngineReferencesCount: taxEngine.references.length,
          companyTaxProfile: taxEngine.profile
        },
        null,
        2
      ),
      'application/json',
      `spectra_tax_intelligence_${settings.fiscalYear || '2026'}.json`
    );
  };

  if (!report) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <div className="bg-white rounded-2xl border border-amber-300 p-6 text-xs text-amber-900">
          Automated Tax Intelligence sementara tidak dapat membaca data fiskal. Fitur akuntansi lain tetap berjalan normal.
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-5">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-50 text-sky-700 border border-sky-200">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>AUTOMATED TAX INTELLIGENCE &amp; TAX ENGINE</span>
            </span>
            <span className="text-[11px] font-semibold text-slate-500">
              Periode {periodText} • {isDemoMode ? 'Mode Demo Terisolasi' : 'Pembukuan Aktif'}
            </span>
          </div>
          <h1 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
            Intelijen Pajak, Kalibrasi Regulasi A.1 &amp; Deteksi Kepatuhan Fiskal
          </h1>
          <p className="text-xs text-slate-500">
            Pemindaian deterministik read-only atas transaksi SPECTRA + Tax Engine berpresisi HS Code (tarif hukum × faktor DPP, profil PKP/API tanpa asumsi sepihak, jadwal 14-harian).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('fiscal-reconciliation')}
            className="px-3.5 py-2 bg-sky-50 hover:bg-sky-100 text-sky-800 text-xs font-bold rounded-xl border border-sky-200 inline-flex items-center gap-1.5 cursor-pointer transition"
          >
            <Landmark className="w-3.5 h-3.5" />
            <span>Koreksi Fiskal 1771</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('fiscal-reports')}
            className="px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold rounded-xl border border-emerald-200 inline-flex items-center gap-1.5 cursor-pointer transition"
          >
            <FileCheck2 className="w-3.5 h-3.5" />
            <span>Lap. Keuangan Fiskal</span>
          </button>
          <button
            type="button"
            onClick={handleExportSummary}
            className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl inline-flex items-center gap-1.5 cursor-pointer transition"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor Ringkasan</span>
          </button>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSubTab('compliance')}
          className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
            subTab === 'compliance'
              ? 'bg-sky-600 text-white shadow-xs'
              : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          Pemindai Kepatuhan Pembukuan SPECTRA
        </button>
        <button
          type="button"
          data-tour="tax-engine-tab-btn"
          onClick={() => {
            setSubTab('engine');
            emitTrainingEvent('tax_tab_changed', { subTab: 'tax-engine' });
          }}
          className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
            subTab === 'engine'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          Tax Engine Regulasi, HS Code, Kurs &amp; Profil Pajak (SOP A.1)
        </button>
      </div>

      {subTab === 'compliance' ? (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-1">
              <div className="text-[11px] font-bold text-slate-400 uppercase">Estimasi PPh Badan ({fiscalState.regime})</div>
              <div className="text-lg font-black text-slate-900 tabular-nums">
                {formatRupiah(report.corporateTax.totalIncomeTax)}
              </div>
              <div className="text-[11px] text-slate-500">
                Laba Fiskal: <span className="font-semibold text-slate-700">{formatRupiah(report.fiscalSummary.fiscalNetProfit)}</span>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-1">
              <div className="text-[11px] font-bold text-slate-400 uppercase">Estimasi PPN Kurang/(Lebih) Bayar</div>
              <div className="text-lg font-black text-slate-900 tabular-nums">
                {formatRupiah(report.estimatedPpnNetPayable)}
              </div>
              <div className="text-[11px] text-slate-500">
                Tarif acuan {settings.taxRatePercent || 11}% • PKP {report.pkpThresholdRatioPercent}% dari Rp 4,8M
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-1">
              <div className="text-[11px] font-bold text-slate-400 uppercase">Potensi PPh Pot/Put Terdeteksi</div>
              <div className="text-lg font-black text-amber-700 tabular-nums">
                {formatRupiah(report.totalPotentialWithholding)}
              </div>
              <div className="text-[11px] text-slate-500">
                {report.withholdingSignals.length} transaksi relevan dari {report.totalTransactionsScanned} entri
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-1">
              <div className="text-[11px] font-bold text-slate-400 uppercase">Skor Kepatuhan Awal</div>
              <div className="text-lg font-black text-emerald-700 tabular-nums">
                {report.readinessScore === null ? 'N/A' : `${report.readinessScore}%`}
              </div>
              <div className="text-[11px] text-slate-500">
                {report.readinessScore === null ? 'Menunggu transaksi aktif' : 'Audit kepatuhan deterministik'}
              </div>
            </div>
          </div>

          {/* Compliance Alerts */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Sinyal &amp; Rekomendasi Kepatuhan Pajak</h2>
            <div className="space-y-2">
              {report.alerts.map(alert => (
                <div
                  key={alert.id}
                  className={`p-3.5 rounded-xl border text-xs flex items-start gap-2.5 ${
                    alert.severity === 'warning'
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : alert.severity === 'ok'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-sky-50 border-sky-200 text-sky-900'
                  }`}
                >
                  {alert.severity === 'warning' ? (
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  ) : alert.severity === 'ok' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <Info className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="font-bold">{alert.title}</div>
                    <div className="opacity-90 mt-0.5">{alert.detail}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Withholding Scanner Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Pemindai Transaksi Objek PPh 21 / 23 / 4(2)</h2>
                <p className="text-[11px] text-slate-500">
                  Meninjau otomatis transaksi jasa, sewa, dan gaji dari Jurnal Umum &amp; Auto Record.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('journals')}
                className="text-xs font-bold text-sky-700 hover:text-sky-800 inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Lihat Jurnal Umum</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {report.withholdingSignals.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Belum ada objek pajak pemotongan PPh 21/23/4(2) yang terdeteksi pada pembukuan saat ini.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                      <th className="py-2.5 px-4">Tanggal &amp; Bukti</th>
                      <th className="py-2.5 px-4">Keterangan Transaksi</th>
                      <th className="py-2.5 px-4">Pasal</th>
                      <th className="py-2.5 px-4 text-right">DPP / Nominal</th>
                      <th className="py-2.5 px-4 text-right">Est. Pajak</th>
                      <th className="py-2.5 px-4 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {report.withholdingSignals.map(sig => (
                      <tr key={`${sig.transactionId}-${sig.taxArticle}`} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4 whitespace-nowrap font-mono text-[11px]">
                          <div className="font-bold text-slate-800">{sig.refNumber}</div>
                          <div className="text-slate-400">{sig.date}</div>
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="font-semibold text-slate-800">{sig.description}</div>
                          <div className="text-[11px] text-slate-500">{sig.reason}</div>
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-800 border border-indigo-200 font-bold text-[11px]">
                            {sig.taxArticle} ({sig.estimatedRatePercent}%)
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums">{formatRupiah(sig.baseAmount)}</td>
                        <td className="py-2.5 px-4 text-right font-mono font-bold text-amber-700 tabular-nums">
                          {sig.estimatedTaxAmount > 0 ? formatRupiah(sig.estimatedTaxAmount) : 'Sesuai TER'}
                        </td>
                        <td className="py-2.5 px-4 text-center whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              sig.status === 'TAX_RECORDED'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                          >
                            {sig.status === 'TAX_RECORDED' ? 'Tercatat' : 'Perlu Cek Bukti Potong'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="space-y-5">
          {engineMsg && (
            <div className={`p-3 rounded-xl border text-xs font-medium flex items-center gap-2 ${engineMsg.type === 'ok' ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-900'}`}>
              {engineMsg.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
              <span>{engineMsg.text}</span>
            </div>
          )}

          {/* Profil Pajak Perusahaan & Jadwal Kalibrasi A.1 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2.5 text-xs">
              <h2 className="text-sm font-black text-slate-900">Profil Perpajakan Importir &amp; Pelanggan</h2>
              <p className="text-[11px] text-slate-600">{taxEngine.profile.confirmationNote}</p>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] text-slate-500 block">Status PKP</span>
                  <strong className={taxEngine.profile.pkpStatus === 'UNCONFIRMED' ? 'text-amber-700' : 'text-emerald-700'}>
                    {taxEngine.profile.pkpStatus}
                  </strong>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] text-slate-500 block">Izin API (PPh 22)</span>
                  <strong className={taxEngine.profile.apiStatus === 'UNCONFIRMED' ? 'text-amber-700' : 'text-emerald-700'}>
                    {taxEngine.profile.apiStatus}
                  </strong>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-black text-slate-900">Jadwal Pembaruan 14 Hari &amp; Kurs Pajak Mingguan</h2>
                <button
                  type="button"
                  disabled={syncLoading}
                  onClick={handleRunSchedulerCheck}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-[11px] cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncLoading ? 'animate-spin' : ''}`} />
                  <span>{syncLoading ? 'Memeriksa Sumber Resmi...' : 'Jalankan Kalibrasi Sekarang'}</span>
                </button>
              </div>
              <div className="text-[11px] text-slate-600">
                Cek regulasi terakhir: <strong>{taxEngine.scheduler.lastRegulationCheckAt.slice(0, 10)}</strong> · Berikutnya:{' '}
                <strong>{taxEngine.scheduler.nextRegulationCheckDueAt.slice(0, 10)}</strong> (14 hari).
              </div>
              <div className="text-[11px] text-slate-600">
                Kurs Pajak KMK USD/IDR: <strong>{formatRupiah(taxEngine.scheduler.weeklyTaxFxRateUsdIdr)}</strong> · Aktivasi Otomatis AI:{' '}
                <strong className="text-rose-700">DINONAKTIFKAN (Wajib ApU -&gt; CFO)</strong>
              </div>
              <div className="text-[10px] text-slate-500">{taxEngine.scheduler.weeklyTaxFxSourceNote}</div>
              {syncRuns.length > 0 && (
                <div className="pt-1 border-t border-slate-100 text-[10px] text-slate-600 space-y-0.5 max-h-24 overflow-y-auto">
                  {syncRuns.slice(0, 5).map(sr => (
                    <div key={sr.id}>
                      • [{sr.run_type}] <strong>{sr.status}</strong> — {sr.kmk_or_ref_number || '-'} ({sr.executed_by === 'vercel_cron_scheduler' ? 'Cron Terjadwal' : sr.executed_by || 'Manual'}, {String(sr.created_at).slice(0, 16)})
                      {sr.error_detail ? <span className="text-rose-600"> — {sr.error_detail}</span> : null}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Tabel Referensi Regulasi & HS Code */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
              <BookMarked className="w-4 h-4 text-indigo-600" />
              <span>Matriks Tarif Regulasi, HS Code (incl. Uji 8517.13.00) &amp; Faktor DPP</span>
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 text-left">
                    <th className="py-2 pr-3">HS Code &amp; Kategori</th>
                    <th className="py-2 pr-3">Skema &amp; Asal</th>
                    <th className="py-2 pr-3 text-right">BM</th>
                    <th className="py-2 pr-3 text-right">PPN (Hukum × Faktor DPP = Efektif)</th>
                    <th className="py-2 pr-3 text-right">PPh 22 (API / Non)</th>
                    <th className="py-2 pr-3">Status &amp; Dasar Hukum</th>
                    <th className="py-2 text-right">Otorisasi SOP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {taxEngine.references.map(ref => (
                    <tr key={ref.id} className="hover:bg-slate-50">
                      <td className="py-2.5 pr-3">
                        <div className="font-mono font-bold text-indigo-700">{ref.hsCode} (v{ref.version})</div>
                        <div className="font-semibold text-slate-800">{ref.itemCategory}</div>
                        <div className="text-[10px] text-slate-500">{ref.lartasRequirement}</div>
                      </td>
                      <td className="py-2.5 pr-3 text-[11px]">
                        <div>{ref.allowedScope} · {ref.importScheme}</div>
                        <div className="text-slate-500">{ref.originCountryScope}</div>
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono">
                        {ref.beaMasukStatus === 'UNVERIFIED' && ref.beaMasukRatePercent === 0 && ref.id.startsWith('jdih-')
                          ? 'N/A'
                          : `${ref.beaMasukRatePercent}%`}
                        <div className="text-[9px] text-slate-500">{TAX_TREATMENT_LABELS[ref.beaMasukStatus].split(' ')[0]}</div>
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono">
                        {ref.ppnStatus === 'UNVERIFIED' && ref.ppnLegalRatePercent === 0 && ref.id.startsWith('jdih-')
                          ? 'N/A (Belum diisi)'
                          : (
                            <>
                              {ref.ppnLegalRatePercent}% × {ref.ppnDppFactor === 1 ? '1' : '11/12'} ={' '}
                              <strong>{ref.ppnEffectiveRatePercent}%</strong>
                            </>
                          )}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono">
                        {ref.pph22Status === 'UNVERIFIED' && ref.pph22WithApiRatePercent === 0 && ref.id.startsWith('jdih-')
                          ? 'N/A'
                          : `${ref.pph22WithApiRatePercent}% / ${ref.pph22NonApiRatePercent}%`}
                      </td>
                      <td className="py-2.5 pr-3 text-[11px]">
                        <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${ref.referenceStatus === 'VERIFIED_ACTIVE' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'}`}>
                          {ref.referenceStatus}
                        </span>
                        <div className="text-[10px] text-slate-500 mt-0.5">{ref.legalBasis}</div>
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap space-x-1">
                        {ref.referenceStatus !== 'VERIFIED_ACTIVE' && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleVerifyOrApproveRef(ref.id, 'APU')}
                              className="px-2 py-1 rounded bg-sky-100 text-sky-800 text-[10px] font-bold cursor-pointer"
                            >
                              Verifikasi ApU
                            </button>
                            <button
                              type="button"
                              onClick={() => handleVerifyOrApproveRef(ref.id, 'CFO')}
                              className="px-2 py-1 rounded bg-emerald-600 text-white text-[10px] font-bold cursor-pointer"
                            >
                              Aktifkan (CFO)
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
