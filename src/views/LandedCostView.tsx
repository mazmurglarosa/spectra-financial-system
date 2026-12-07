import React, { useEffect, useMemo, useState } from 'react';
import { Calculator, Plus, Trash2, Download, ShieldCheck, AlertTriangle, ArrowRight } from 'lucide-react';
import { useAccounting } from '../context/AccountingContext';
import { formatRupiah } from '../utils/accountingCalculations';
import { triggerSafeBlobDownload } from '../utils/fileSecurity';
import {
  CalculatorInputMethod,
  CalculatorMode,
  CostAllocationMethod,
  LandedCostScenarioInput,
  Pph22ImportMode,
  SupportedCurrency,
  calculateLandedCost,
  createDefaultLandedCostScenario,
  loadLandedCostScenario,
  parseSmartProductLinkInput,
  saveLandedCostScenario
} from '../services/landedCostService';
import { loadTaxEngineState } from '../services/taxEngineService';
import {
  loadProcurementWorkspace,
  parseSimulatedQuotationText,
  ProcurementProject,
  saveProcurementWorkspace
} from '../services/procurementService';
import { ActiveTab } from '../components/layout/Sidebar';
import { emitTrainingError, emitTrainingEvent } from '../context/TrainingContext';

interface LandedCostViewProps {
  setActiveTab?: (tab: ActiveTab) => void;
}

export const LandedCostView: React.FC<LandedCostViewProps> = ({ setActiveTab }) => {
  const { settings, isDemoMode, logActivity } = useAccounting();
  const [scenario, setScenario] = useState<LandedCostScenarioInput>(() =>
    loadLandedCostScenario(isDemoMode)
  );
  const [smartLinkInput, setSmartLinkInput] = useState('');
  const [quoteInput, setQuoteInput] = useState('');
  const [handoffNotice, setHandoffNotice] = useState<string | null>(null);
  const taxState = useMemo(() => loadTaxEngineState(isDemoMode, settings), [isDemoMode, settings]);

  useEffect(() => {
    setScenario(loadLandedCostScenario(isDemoMode));
  }, [isDemoMode]);

  const updateScenario = (patch: Partial<LandedCostScenarioInput>) => {
    setScenario(prev => {
      const next = { ...prev, ...patch };
      saveLandedCostScenario(next, isDemoMode);
      emitTrainingEvent('lc_scenario_changed', { purchaseScope: next.purchaseScope });
      return next;
    });
  };

  const result = useMemo(
    () => calculateLandedCost(scenario, taxState.references),
    [scenario, taxState.references]
  );

  useEffect(() => {
    if (result.calculationBlocked && result.blockReason) {
      emitTrainingError(`HS Code belum terverifikasi: ${result.blockReason}`);
    }
  }, [result.calculationBlocked, result.blockReason]);

  const handleAddLine = () => {
    updateScenario({
      items: [
        ...scenario.items,
        {
          id: `lc-it-${Date.now()}`,
          sku: `SKU-${scenario.items.length + 1}`,
          name: scenario.purchaseScope === 'DOMESTIC' ? 'Barang Pengadaan Domestik' : 'Barang Impor Baru',
          qty: 10,
          weightKg: 25,
          fobUnitForeign: scenario.currency === 'IDR' ? 500000 : 50,
          targetSellingPriceIdr: 0
        }
      ]
    });
  };

  const handleApplySmartLink = () => {
    const parsed = parseSmartProductLinkInput(smartLinkInput);
    if (!parsed.suggestedName) return;
    updateScenario({
      currency: parsed.detectedCurrency || scenario.currency,
      items: [
        ...scenario.items,
        {
          id: `lc-lnk-${Date.now()}`,
          sku: `LNK-${scenario.items.length + 1}`,
          name: parsed.suggestedName,
          qty: parsed.detectedQty,
          weightKg: 10,
          fobUnitForeign: parsed.detectedPrice ?? 0,
          targetSellingPriceIdr: 0
        }
      ]
    });
    setHandoffNotice(parsed.note);
  };

  const handleApplyQuotationText = () => {
    const rows = parseSimulatedQuotationText(quoteInput);
    if (rows.length === 0) {
      setHandoffNotice('Format quotation tidak terbaca. Gunakan format baris: "Nama Barang, Qty, Harga Satuan".');
      return;
    }
    updateScenario({
      items: rows.map((r, idx) => ({
        id: `lc-qt-${Date.now()}-${idx}`,
        sku: `QT-${idx + 1}`,
        name: r.itemName,
        qty: r.qty,
        weightKg: 10,
        fobUnitForeign: r.unitPrice,
        targetSellingPriceIdr: 0
      }))
    });
    setHandoffNotice(`${rows.length} item dimuat dari AI/Quotation Parser lokal (0 panggilan kuota Groq).`);
  };

  const handleContinueToProcurement = () => {
    if (result.calculationBlocked) {
      setHandoffNotice('Kalkulasi sedang diblokir oleh Tax Engine karena tarif belum terverifikasi. Pilih referensi HS Code aktif terlebih dahulu.');
      return;
    }
    const ws = loadProcurementWorkspace(isDemoMode);
    const nowIso = new Date().toISOString();
    const prjNo = `PRJ-${nowIso.slice(0, 7).replace('-', '')}-${String(ws.projects.length + 1).padStart(3, '0')}`;
    const totalTargetRevenue = result.items.reduce((s, it) => s + it.qty * Math.max(0, it.targetSellingPriceIdr), 0);

    const newProject: ProcurementProject = {
      id: `prj-${Date.now()}`,
      projectNumber: prjNo,
      title: scenario.name || `Pengadaan dari Kalkulator (${scenario.purchaseScope})`,
      currentStage: 'A.2',
      purchaseScope: scenario.purchaseScope,
      customerName: 'Belum Dikonfirmasi (Isi di A.2)',
      customerType: 'PRIVATE',
      customerAddress: '-',
      supplierName: 'Belum Dikonfirmasi (Isi di A.2)',
      originCountry: scenario.purchaseScope === 'DOMESTIC' ? 'Indonesia' : 'Luar Negeri',
      supplierCountry: scenario.purchaseScope === 'DOMESTIC' ? 'Indonesia' : 'Luar Negeri',
      currency: scenario.currency,
      exchangeRateIdr: scenario.purchaseScope === 'DOMESTIC' && scenario.currency === 'IDR' ? 1 : scenario.exchangeRateToIdr,
      items: result.items.map((it, idx) => ({
        id: `pit-${idx}-${Date.now()}`,
        sku: it.sku,
        itemName: it.name,
        specification: scenario.selectedTaxRefIdOrHsCode || 'Sesuai penawaran',
        hsCode: scenario.selectedTaxRefIdOrHsCode || '-',
        qty: it.qty,
        unit: 'unit',
        unitPriceForeign: it.fobUnitForeign,
        unitPriceIdr: it.landedUnitCostIdr,
        sellingUnitPriceIdr: it.targetSellingPriceIdr
      })),
      estimatedContractExclPpnIdr: totalTargetRevenue,
      estimatedPurchaseIdr: result.totalFobIdr,
      estimatedFreightInsuranceIdr: result.totalFreightIdr + result.totalInsuranceIdr + result.localLogisticsIdr,
      estimatedDutyIdr: result.beaMasukIdr,
      estimatedTaxesIdr: result.ppnImporIdr + result.pph22ImporIdr,
      estimatedCreditableTaxIdr: result.creditableTaxesIdr,
      estimatedCapitalNeedIdr: result.totalCashOutlayIdr,
      estimatedHppIdr: result.totalInventoryCostIdr,
      actualPurchaseIdr: 0,
      actualFreightInsuranceIdr: 0,
      actualDutyIdr: 0,
      actualCreditableTaxIdr: 0,
      actualNonCreditableTaxIdr: 0,
      actualRevenueExclPpnIdr: 0,
      additionalCosts: [],
      shipments: [],
      invoice: null,
      handoverStatus: 'PENDING',
      approvals: [],
      revisions: [],
      issuedForms: [],
      linkedJournalTransactionIds: [],
      sourceDocumentFingerprints: [],
      createdAt: nowIso,
      updatedAt: nowIso
    };

    saveProcurementWorkspace({ ...ws, projects: [newProject, ...ws.projects] }, isDemoMode);
    logActivity('Draft Pengadaan dari Landed Cost', `${prjNo} (${scenario.purchaseScope})`);
    if (setActiveTab) {
      setActiveTab('procurement-inventory');
    } else {
      setHandoffNotice(`Draft proyek ${prjNo} (Tahap A.2) berhasil dibuat pada submenu Pengadaan Barang.`);
    }
  };

  const handleExportCsv = () => {
    const header =
      'SKU,Nama Barang,Qty,Berat(kg),Base IDR,Alokasi Bea Masuk,Alokasi Logistik,Total Landed HPP IDR,HPP Per Unit IDR,Harga Jual Target,Margin/Unit,Margin(%)\n';
    const body = result.items
      .map(
        it =>
          `"${it.sku}","${it.name.replace(/"/g, '""')}",${it.qty},${it.weightKg},${it.fobTotalIdr},${it.allocatedDutyIdr},${it.allocatedLogisticsIdr},${it.totalLandedCostInventoryIdr},${it.landedUnitCostIdr},${it.targetSellingPriceIdr},${it.unitGrossMarginIdr},${it.grossMarginPercent ?? 'N/A'}`
      )
      .join('\n');
    triggerSafeBlobDownload(
      '\uFEFF' + header + body,
      'text/csv;charset=utf-8;',
      `spectra_landed_cost_sim_${new Date().toISOString().slice(0, 10)}.csv`
    );
  };

  return (
    <div className="p-3 sm:p-6 max-w-7xl mx-auto space-y-4 sm:space-y-5">
      {/* Header */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
            <span className="inline-flex items-center gap-1 text-amber-700 uppercase tracking-wider font-bold">
              <Calculator className="w-3.5 h-3.5" />
              <span>Kalkulator Harga &amp; Pajak</span>
            </span>
            <span className="text-slate-300">•</span>
            <span className="inline-flex items-center gap-1 text-emerald-700">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Simulasi Independen (Non-Jurnal)</span>
            </span>
          </div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
            Simulasi Harga Domestik &amp; Impor (Smart Landed Cost)
          </h1>
          <p className="text-xs text-slate-500">
            Kalkulasi HPP pembelian lokal &amp; impor dengan tarif Tax Engine serta opsi lanjutkan ke Pengadaan (A.2).
          </p>
        </div>

        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              const resetScen = createDefaultLandedCostScenario(isDemoMode);
              setScenario(resetScen);
              saveLandedCostScenario(resetScen, isDemoMode);
            }}
            className="min-h-[38px] px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg cursor-pointer transition-colors"
          >
            Reset Contoh Simulasi
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="min-h-[38px] px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor CSV</span>
          </button>
          <button
            type="button"
            data-tour="lc-continue-proc-btn"
            onClick={handleContinueToProcurement}
            className="w-full sm:w-auto min-h-[40px] px-3.5 py-2 bg-sky-700 hover:bg-sky-800 text-white text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <span>Lanjutkan ke Pembelian</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Switch Kondisi, Mode & Metode Input */}
      <div className="bg-white rounded-xl border border-slate-200 p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-slate-500">Kondisi:</span>
          <button
            type="button"
            data-tour="lc-scope-domestic"
            onClick={() => updateScenario({ purchaseScope: 'DOMESTIC', currency: 'IDR', exchangeRateToIdr: 1, selectedTaxRefIdOrHsCode: 'LOCAL-PKP' })}
            className={`min-h-[38px] px-3 py-1.5 rounded-lg font-semibold cursor-pointer transition-colors ${scenario.purchaseScope === 'DOMESTIC' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
          >
            Pembelian Dalam Negeri (Lokal)
          </button>
          <button
            type="button"
            data-tour="lc-scope-import"
            onClick={() => updateScenario({ purchaseScope: 'IMPORT', currency: scenario.currency === 'IDR' ? 'USD' : scenario.currency, exchangeRateToIdr: scenario.currency === 'IDR' ? 16250 : scenario.exchangeRateToIdr, selectedTaxRefIdOrHsCode: '8481.80.99' })}
            className={`min-h-[38px] px-3 py-1.5 rounded-lg font-semibold cursor-pointer transition-colors ${scenario.purchaseScope === 'IMPORT' ? 'bg-sky-700 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
          >
            Pembelian Luar Negeri (Impor)
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-wrap items-center gap-2 min-w-0">
          <select
            aria-label="Mode kalkulasi harga dan pajak"
            value={scenario.calculationMode}
            onChange={e => updateScenario({ calculationMode: e.target.value as CalculatorMode })}
            className="w-full sm:w-auto min-w-0 min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-200 font-semibold text-slate-800 bg-white"
          >
            <option value="TOTAL_IMPORT_COST">Mode: Biaya Total Impor / HPP</option>
            <option value="PRICE_TAX">Mode: Cek Harga &amp; Pajak Saja</option>
          </select>
          <select
            aria-label="Metode input item kalkulator"
            value={scenario.inputMethod}
            onChange={e => updateScenario({ inputMethod: e.target.value as CalculatorInputMethod })}
            className="w-full sm:w-auto min-w-0 min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-200 font-semibold text-slate-800 bg-white"
          >
            <option value="MANUAL">Input: Manual</option>
            <option value="SMART_LINK">Input: Smart Product Link</option>
            <option value="AI_QUOTATION">Input: AI / Scan Quotation</option>
          </select>
        </div>
      </div>

      {handoffNotice && (
        <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-900 font-medium">
          {handoffNotice}
        </div>
      )}

      {scenario.inputMethod === 'SMART_LINK' && (
        <div className="bg-white rounded-xl border border-sky-200 p-3.5 sm:p-4 flex flex-col sm:flex-row gap-2 text-xs">
          <input
            value={smartLinkInput}
            onChange={e => setSmartLinkInput(e.target.value)}
            placeholder="Tempel tautan produk / marketplace / katalog (mis. https://supplier.example/industrial-valve?price=95&qty=10)"
            className="flex-1 min-w-0 min-h-[40px] px-3 py-2 rounded-lg border border-slate-200"
          />
          <button type="button" onClick={handleApplySmartLink} className="min-h-[40px] px-4 py-2 rounded-lg bg-sky-700 hover:bg-sky-800 text-white font-semibold cursor-pointer shrink-0">
            Ekstrak Hint Link
          </button>
        </div>
      )}

      {scenario.inputMethod === 'AI_QUOTATION' && (
        <div className="bg-white rounded-xl border border-amber-200 p-3.5 sm:p-4 space-y-2 text-xs">
          <textarea
            rows={2}
            value={quoteInput}
            onChange={e => setQuoteInput(e.target.value)}
            placeholder="Tempel daftar item quotation (baris: Nama Barang, Qty, Harga Satuan)"
            className="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono"
          />
          <button type="button" onClick={handleApplyQuotationText} className="min-h-[38px] px-4 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold cursor-pointer">
            Muat Quotation (0 Kuota Groq AI)
          </button>
        </div>
      )}

      {/* Parameter & Output Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3 text-xs min-w-0">
          <h2 className="text-sm font-bold text-slate-900">
            {scenario.purchaseScope === 'DOMESTIC' ? 'Parameter Pembelian Dalam Negeri' : 'Parameter Kurs, Bea & Logistik Impor'}
          </h2>

          {/* Tax Engine Lookup Integration */}
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <label className="flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(scenario.useTaxEngineLookup)}
                onChange={e => updateScenario({ useTaxEngineLookup: e.target.checked })}
              />
              <span>Gunakan Tarif Terverifikasi Tax Engine (HS Code)</span>
            </label>
            {scenario.useTaxEngineLookup && (
              <div className="space-y-2">
                <input
                  value={scenario.selectedTaxRefIdOrHsCode || ''}
                  onChange={e => updateScenario({ selectedTaxRefIdOrHsCode: e.target.value })}
                  placeholder="Ketik HS Code (mis. 8517.13.00, 8481.80.99, LOCAL-PKP)"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono"
                />
                <div className="flex flex-wrap gap-1">
                  {['LOCAL-PKP', '8517.13.00', '8481.80.99', '8481.80.99-ACFTA', '8504.40.90', 'UNKNOWN-HS'].map(code => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => updateScenario({ selectedTaxRefIdOrHsCode: code })}
                      className="px-2 py-0.5 rounded bg-white border border-slate-300 text-[10px] font-mono hover:bg-indigo-50 cursor-pointer"
                    >
                      {code}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {scenario.purchaseScope === 'DOMESTIC' ? (
            <>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={scenario.supplierIsPkp !== false}
                    onChange={e => updateScenario({ supplierIsPkp: e.target.checked })}
                  />
                  <span>Supplier PKP (Kena PPN)</span>
                </label>
                <label className="flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(scenario.priceIncludesTax)}
                    onChange={e => updateScenario({ priceIncludesTax: e.target.checked })}
                  />
                  <span>Harga Sudah Termasuk PPN</span>
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Tarif PPN Lokal (%)</label>
                  <input
                    type="number"
                    min="0"
                    value={scenario.ppnImporRatePercent}
                    onChange={e => updateScenario({ ppnImporRatePercent: Number(e.target.value) || 0 })}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Diskon Pembelian (IDR)</label>
                  <input
                    type="number"
                    min="0"
                    value={scenario.domesticDiscountIdr || 0}
                    onChange={e => updateScenario({ domesticDiscountIdr: Number(e.target.value) || 0 })}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Ongkos Kirim / Handling Domestik (IDR)</label>
                <input
                  type="number"
                  min="0"
                  value={scenario.inlandDeliveryIdr}
                  onChange={e => updateScenario({ inlandDeliveryIdr: Number(e.target.value) || 0, portBrokerageIdr: 0 })}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200"
                />
              </div>
            </>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Mata Uang Asal</label>
                  <select
                    value={scenario.currency}
                    onChange={e =>
                      updateScenario({
                        currency: e.target.value as SupportedCurrency,
                        exchangeRateToIdr: e.target.value === 'IDR' ? 1 : scenario.exchangeRateToIdr
                      })
                    }
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="USD">USD</option>
                    <option value="SGD">SGD</option>
                    <option value="EUR">EUR</option>
                    <option value="CNY">CNY</option>
                    <option value="IDR">IDR</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Kurs ke IDR</label>
                  <input
                    type="number"
                    min="1"
                    disabled={scenario.currency === 'IDR'}
                    value={scenario.exchangeRateToIdr}
                    onChange={e => updateScenario({ exchangeRateToIdr: Number(e.target.value) || 1 })}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              {scenario.calculationMode === 'TOTAL_IMPORT_COST' && (
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Freight ({scenario.currency})</label>
                    <input
                      type="number"
                      min="0"
                      value={scenario.freightForeign}
                      onChange={e => updateScenario({ freightForeign: Number(e.target.value) || 0 })}
                      className="w-full px-2.5 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Asuransi ({scenario.currency})</label>
                    <input
                      type="number"
                      min="0"
                      value={scenario.insuranceForeign}
                      onChange={e => updateScenario({ insuranceForeign: Number(e.target.value) || 0 })}
                      className="w-full px-2.5 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Bea Masuk (%)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    disabled={Boolean(scenario.useTaxEngineLookup)}
                    value={scenario.beaMasukRatePercent}
                    onChange={e => updateScenario({ beaMasukRatePercent: Number(e.target.value) || 0 })}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">PPN Impor (%)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    disabled={Boolean(scenario.useTaxEngineLookup)}
                    value={scenario.ppnImporRatePercent}
                    onChange={e => updateScenario({ ppnImporRatePercent: Number(e.target.value) || 0 })}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">PPh 22 Impor</label>
                  <select
                    value={scenario.pph22Mode}
                    onChange={e => updateScenario({ pph22Mode: e.target.value as Pph22ImportMode })}
                    className="w-full px-2 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="API_2_5">2.5% (API)</option>
                    <option value="NON_API_7_5">7.5% (Non-API)</option>
                    <option value="EXEMPT_0">0% (SKB/Fasilitas)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">PPJK / Port Handling (IDR)</label>
                  <input
                    type="number"
                    min="0"
                    value={scenario.portBrokerageIdr}
                    onChange={e => updateScenario({ portBrokerageIdr: Number(e.target.value) || 0 })}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Angkut Gudang Lokal (IDR)</label>
                  <input
                    type="number"
                    min="0"
                    value={scenario.inlandDeliveryIdr}
                    onChange={e => updateScenario({ inlandDeliveryIdr: Number(e.target.value) || 0 })}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>
            </>
          )}

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Metode Alokasi Biaya</label>
              <select
                value={scenario.allocationMethod}
                onChange={e => updateScenario({ allocationMethod: e.target.value as CostAllocationMethod })}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white"
              >
                <option value="value">Proporsional Nilai</option>
                <option value="weight">Proporsional Berat (Kg)</option>
                <option value="qty">Proporsional Kuantitas (Qty)</option>
              </select>
            </div>
            <label className="flex items-center gap-2 pt-5 font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={scenario.isCreditableTaxExcluded}
                onChange={e => updateScenario({ isCreditableTaxExcluded: e.target.checked })}
                className="rounded border-slate-300"
              />
              <span>Keluarkan PPN &amp; PPh 22 dari HPP</span>
            </label>
          </div>
        </div>

        {/* Summary Output */}
        <div data-tour="lc-summary-card" className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
          {result.calculationBlocked ? (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 space-y-1">
              <div className="font-black flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-rose-600" />
                <span>KALKULASI PAJAK DIBLOKIR (FAIL-CLOSED — BUKAN RP 0)</span>
              </div>
              <p>{result.blockReason}</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <div className="text-[10px] font-bold text-slate-400 uppercase">
                  {scenario.purchaseScope === 'DOMESTIC' ? 'DPP Nilai Barang (IDR)' : 'Total CIF / Pabean (IDR)'}
                </div>
                <div className="font-mono font-black text-sm text-slate-900 mt-0.5">{formatRupiah(result.cifIdr)}</div>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <div className="text-[10px] font-bold text-slate-400 uppercase">Bea Masuk</div>
                <div className="font-mono font-black text-sm text-slate-900 mt-0.5">{formatRupiah(result.beaMasukIdr)}</div>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <div className="text-[10px] font-bold text-slate-400 uppercase">Pajak Kreditabel (PPN/PPh22)</div>
                <div className="font-mono font-black text-sm text-amber-700 mt-0.5">{formatRupiah(result.creditableTaxesIdr)}</div>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <div className="text-[10px] font-bold text-slate-400 uppercase">Logistik Lokal</div>
                <div className="font-mono font-black text-sm text-slate-900 mt-0.5">{formatRupiah(result.localLogisticsIdr)}</div>
              </div>
              <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200">
                <div className="text-[10px] font-bold text-emerald-700 uppercase">HPP Persediaan Total</div>
                <div className="font-mono font-black text-sm text-emerald-900 mt-0.5">{formatRupiah(result.totalInventoryCostIdr)}</div>
              </div>
              <div className="p-3 bg-indigo-50 rounded-xl border border-indigo-200">
                <div className="text-[10px] font-bold text-indigo-700 uppercase">Total Cash Outlay</div>
                <div className="font-mono font-black text-sm text-indigo-900 mt-0.5">{formatRupiah(result.totalCashOutlayIdr)}</div>
              </div>
            </div>
          )}

          {/* Items Table */}
          <div className="flex items-center justify-between pt-2">
            <h3 className="text-xs font-bold text-slate-800">Rincian HPP Per Unit &amp; Target Jual Opsional</h3>
            <button
              type="button"
              onClick={handleAddLine}
              className="px-2.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-[11px] rounded-lg border border-blue-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah SKU</span>
            </button>
          </div>

          {/* Mobile & Tablet SKU Card List (<1024px) */}
          <div className="lg:hidden space-y-2.5">
            {(result.calculationBlocked ? scenario.items.map(it => ({ ...it, landedUnitCostIdr: 0, unitGrossMarginIdr: 0, grossMarginPercent: null })) : result.items).map((row, idx) => (
              <div key={`m-sku-${row.id}`} className="border border-slate-200 rounded-xl p-3 space-y-2 bg-slate-50/40">
                <div className="flex items-start justify-between gap-2">
                  <input
                    type="text"
                    aria-label={`Nama SKU baris ${idx + 1}`}
                    value={row.name}
                    onChange={e => {
                      const next = [...scenario.items];
                      next[idx] = { ...next[idx], name: e.target.value };
                      updateScenario({ items: next });
                    }}
                    className="flex-1 min-w-0 font-semibold text-xs text-slate-900 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5"
                  />
                  {scenario.items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => updateScenario({ items: scenario.items.filter(x => x.id !== row.id) })}
                      aria-label={`Hapus baris item ${row.name || row.sku || row.id}`}
                      title="Hapus Baris Item"
                      className="w-9 h-9 min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-2 text-[11px]">
                  <div>
                    <label className="text-slate-500 block mb-0.5">Qty</label>
                    <input
                      type="number"
                      min="1"
                      aria-label={`Qty baris ${idx + 1}`}
                      value={row.qty}
                      onChange={e => {
                        const next = [...scenario.items];
                        next[idx] = { ...next[idx], qty: Number(e.target.value) || 1 };
                        updateScenario({ items: next });
                      }}
                      className="w-full text-right font-mono bg-white rounded-md px-2 py-1 border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="text-slate-500 block mb-0.5">Harga ({scenario.currency})</label>
                    <input
                      type="number"
                      min="0"
                      aria-label={`Harga satuan baris ${idx + 1}`}
                      value={row.fobUnitForeign}
                      onChange={e => {
                        const next = [...scenario.items];
                        next[idx] = { ...next[idx], fobUnitForeign: Number(e.target.value) || 0 };
                        updateScenario({ items: next });
                      }}
                      className="w-full text-right font-mono bg-white rounded-md px-2 py-1 border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="text-slate-500 block mb-0.5">Target Jual (IDR)</label>
                    <input
                      type="number"
                      min="0"
                      aria-label={`Target jual baris ${idx + 1}`}
                      value={row.targetSellingPriceIdr}
                      onChange={e => {
                        const next = [...scenario.items];
                        next[idx] = { ...next[idx], targetSellingPriceIdr: Number(e.target.value) || 0 };
                        updateScenario({ items: next });
                      }}
                      className="w-full text-right font-mono bg-white rounded-md px-2 py-1 border border-slate-200"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-200/70 text-[11px]">
                  <div>
                    <span className="text-slate-500">HPP / Unit: </span>
                    <span className="font-mono font-bold text-emerald-700 tabular-nums">
                      {result.calculationBlocked ? 'BLOCKED' : formatRupiah(row.landedUnitCostIdr)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Margin: </span>
                    <span className={`font-mono font-bold tabular-nums ${row.unitGrossMarginIdr >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                      {row.grossMarginPercent === null ? 'N/A' : `${row.grossMarginPercent}%`}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop SKU Table (>=1024px) */}
          <div className="hidden lg:block overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                  <th className="py-2 px-2">SKU &amp; Nama</th>
                  <th className="py-2 px-1.5 text-right w-14">Qty</th>
                  <th className="py-2 px-1.5 text-right w-20">Harga ({scenario.currency})</th>
                  <th className="py-2 px-2 text-right">HPP / Unit</th>
                  <th className="py-2 px-1.5 text-right w-24">Target Jual</th>
                  <th className="py-2 px-2 text-right">Margin</th>
                  <th className="py-2 px-1.5 w-10"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(result.calculationBlocked ? scenario.items.map(it => ({ ...it, landedUnitCostIdr: 0, unitGrossMarginIdr: 0, grossMarginPercent: null })) : result.items).map((row, idx) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="py-2 px-2 min-w-[130px]">
                      <input
                        type="text"
                        value={row.name}
                        onChange={e => {
                          const next = [...scenario.items];
                          next[idx] = { ...next[idx], name: e.target.value };
                          updateScenario({ items: next });
                        }}
                        className="w-full min-w-0 font-semibold text-slate-800 bg-transparent border-b border-transparent focus:border-slate-300 focus:outline-hidden"
                      />
                    </td>
                    <td className="py-2 px-1.5 text-right">
                      <input
                        type="number"
                        min="1"
                        value={row.qty}
                        onChange={e => {
                          const next = [...scenario.items];
                          next[idx] = { ...next[idx], qty: Number(e.target.value) || 1 };
                          updateScenario({ items: next });
                        }}
                        className="w-12 text-right font-mono bg-slate-50 rounded px-1 py-0.5 border border-slate-200"
                      />
                    </td>
                    <td className="py-2 px-1.5 text-right">
                      <input
                        type="number"
                        min="0"
                        value={row.fobUnitForeign}
                        onChange={e => {
                          const next = [...scenario.items];
                          next[idx] = { ...next[idx], fobUnitForeign: Number(e.target.value) || 0 };
                          updateScenario({ items: next });
                        }}
                        className="w-16 text-right font-mono bg-slate-50 rounded px-1 py-0.5 border border-slate-200"
                      />
                    </td>
                    <td className="py-2 px-2 text-right font-mono font-bold text-emerald-700 tabular-nums whitespace-nowrap">
                      {result.calculationBlocked ? 'BLOCKED' : formatRupiah(row.landedUnitCostIdr)}
                    </td>
                    <td className="py-2 px-1.5 text-right">
                      <input
                        type="number"
                        min="0"
                        value={row.targetSellingPriceIdr}
                        onChange={e => {
                          const next = [...scenario.items];
                          next[idx] = { ...next[idx], targetSellingPriceIdr: Number(e.target.value) || 0 };
                          updateScenario({ items: next });
                        }}
                        className="w-20 text-right font-mono bg-slate-50 rounded px-1 py-0.5 border border-slate-200"
                      />
                    </td>
                    <td className="py-2 px-2 text-right font-mono font-bold tabular-nums whitespace-nowrap">
                      <span className={row.unitGrossMarginIdr >= 0 ? 'text-emerald-700' : 'text-rose-600'}>
                        {row.grossMarginPercent === null ? 'N/A' : `${row.grossMarginPercent}%`}
                      </span>
                    </td>
                    <td className="py-2 px-1 text-center">
                      {scenario.items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => updateScenario({ items: scenario.items.filter(x => x.id !== row.id) })}
                          aria-label={`Hapus baris item ${row.name || row.sku || row.id}`}
                          title="Hapus Baris Item"
                          className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
