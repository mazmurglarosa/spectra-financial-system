import React, { useEffect, useMemo, useState } from 'react';
import {
  Truck,
  Warehouse,
  ArrowLeftRight,
  Plus,
  CheckCircle2,
  AlertTriangle,
  Power,
  MapPin
} from 'lucide-react';
import { useAccounting } from '../context/AccountingContext';
import {
  dispatchWarehouseTransfer,
  getWarehouseTotalInventory,
  loadProcurementWorkspace,
  ProcurementWorkspaceState,
  pushProcurementActionToServer,
  receiveWarehouseTransfer,
  saveProcurementWorkspace,
  SHIPMENT_MILESTONES,
  ShipmentMilestoneStatus,
  syncProcurementFromServer,
  WarehouseOwnershipType
} from '../services/procurementService';
import { hasProcurementPermission, resolveBusinessPermissions } from '../services/sopComplianceCatalog';
import { emitTrainingError, emitTrainingEvent } from '../context/TrainingContext';

export const ProcurementTrackingView: React.FC = () => {
  const { currentUser, isDemoMode, logActivity } = useAccounting();
  const [workspace, setWorkspace] = useState<ProcurementWorkspaceState>(() =>
    loadProcurementWorkspace(isDemoMode)
  );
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
        explicitDemoRole: isDemoMode ? 'WAREHOUSE_MANAGER' : undefined
      }),
    [currentUser, isDemoMode]
  );

  const persist = (next: ProcurementWorkspaceState) => {
    setWorkspace(next);
    saveProcurementWorkspace(next, isDemoMode);
    emitTrainingEvent('procurement_updated', {});
  };

  // Master Gudang Dinamis Form (Zero hardcode limit)
  const [whCode, setWhCode] = useState('');
  const [whName, setWhName] = useState('');
  const [whAddress, setWhAddress] = useState('');
  const [whPic, setWhPic] = useState('');
  const [whContact, setWhContact] = useState('');
  const [whOwner, setWhOwner] = useState<WarehouseOwnershipType>('company_owned');

  // Transfer 2-Tahap Form (Dispatch -> In Transit -> Receive)
  const [fromWhId, setFromWhId] = useState(workspace.warehouses[0]?.id || '');
  const [toWhId, setToWhId] = useState(workspace.warehouses[3]?.id || workspace.warehouses[1]?.id || '');
  const [sku, setSku] = useState(workspace.warehouseStocks[0]?.sku || 'MAT-B12');
  const [transferQty, setTransferQty] = useState('100');
  const [transferNote, setTransferNote] = useState('');

  // Project Shipment Milestone Form
  const [selectedProjId, setSelectedProjId] = useState(workspace.projects[0]?.id || '');
  const [milestoneStatus, setMilestoneStatus] = useState<ShipmentMilestoneStatus>('Dalam perjalanan');
  const [batchNo, setBatchNo] = useState('LOT-2612-A');
  const [confirmedLocation, setConfirmedLocation] = useState('');
  const [docRef, setDocRef] = useState('');

  const stockSummary = useMemo(() => getWarehouseTotalInventory(workspace, sku), [workspace, sku]);

  const handleAddWarehouse = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasProcurementPermission(userPerms, 'WAREHOUSE_MANAGE') && !hasProcurementPermission(userPerms, 'SYS_CONFIG')) {
      setStatusMsg({ type: 'err', text: 'Ditolak: diperlukan kewenangan Manajer Gudang / COO / Admin Sistem.' });
      return;
    }
    const cleanCode = whCode.trim().toUpperCase();
    const cleanName = whName.trim();
    if (!cleanCode || !cleanName) {
      setStatusMsg({ type: 'err', text: 'Kode gudang dan nama gudang wajib diisi.' });
      return;
    }
    if (workspace.warehouses.some(w => w.code.toUpperCase() === cleanCode)) {
      setStatusMsg({ type: 'err', text: `Kode gudang ${cleanCode} sudah ada.` });
      return;
    }
    const newWh = {
      id: `wh-${Date.now()}`,
      code: cleanCode,
      name: cleanName,
      address: whAddress.trim(),
      picName: whPic.trim() || '-',
      contactInfo: whContact.trim() || '-',
      ownershipType: whOwner,
      storageNotes: '',
      isActive: true,
      hasTransactionHistory: false,
      createdAt: new Date().toISOString()
    };
    persist({ ...workspace, warehouses: [...workspace.warehouses, newWh] });
    void pushProcurementActionToServer('MANAGE_WAREHOUSE', { warehouse: newWh }, isDemoMode);
    setWhCode('');
    setWhName('');
    setWhAddress('');
    setWhPic('');
    setWhContact('');
    logActivity('Tambah Gudang Dinamis', `${cleanCode} — ${cleanName}`);
    setStatusMsg({ type: 'ok', text: `Gudang ${cleanName} berhasil ditambahkan (Master Gudang Dinamis tanpa batas jumlah).` });
  };

  const handleToggleWarehouseActive = (whId: string) => {
    const target = workspace.warehouses.find(w => w.id === whId);
    if (!target) return;
    if (target.isActive && target.hasTransactionHistory) {
      // Sesuai Sec 09: gudang berhistori dinonaktifkan (bukan dihapus)
    }
    const nextWh = workspace.warehouses.map(w => (w.id === whId ? { ...w, isActive: !w.isActive } : w));
    persist({ ...workspace, warehouses: nextWh });
    setStatusMsg({
      type: 'ok',
      text: `Gudang ${target.name} ${target.isActive ? 'dinonaktifkan (histori transaksi tetap terjaga aman)' : 'diaktifkan kembali'}.`
    });
  };

  const handleDispatchTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasProcurementPermission(userPerms, 'WAREHOUSE_TRANSFER_DISPATCH')) {
      setStatusMsg({ type: 'err', text: 'Ditolak: diperlukan peran Gudang / COO untuk dispatch transfer.' });
      return;
    }
    try {
      const next = dispatchWarehouseTransfer(workspace, {
        transferNo: `TRF-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${String(workspace.transfers.length + 1).padStart(3, '0')}`,
        fromWarehouseId: fromWhId,
        toWarehouseId: toWhId,
        sku,
        qty: Number(transferQty) || 0,
        actorName: currentUser?.fullName || 'Petugas Gudang',
        notes: transferNote
      });
      persist(next);
      const createdTr = next.transfers[0];
      if (!isDemoMode && createdTr) {
        void pushProcurementActionToServer('DISPATCH_TRANSFER', {
          transferId: createdTr.id,
          transferNo: createdTr.transferNo,
          fromWarehouseId: createdTr.fromWarehouseId,
          toWarehouseId: createdTr.toWarehouseId,
          sku: createdTr.sku,
          itemName: createdTr.itemName,
          qty: createdTr.qtyDispatched,
          notes: createdTr.notes
        }, false);
      }
      logActivity('Transfer Stok Dispatch', `${sku} qty ${transferQty} dari ${fromWhId} ke ${toWhId} (In Transit)`);
      setStatusMsg({
        type: 'ok',
        text: `Tahap 1 (Dispatch) berhasil: ${transferQty} unit masuk status In Transit. Stok gudang tujuan belum bertambah sampai konfirmasi penerimaan.`
      });
    } catch (err: any) {
      const msg = err?.message || 'Gagal melakukan dispatch.';
      emitTrainingError(msg);
      setStatusMsg({ type: 'err', text: msg });
    }
  };

  const handleReceiveTransfer = (transferId: string, dispatchedQty: number) => {
    if (!hasProcurementPermission(userPerms, 'WAREHOUSE_TRANSFER_RECEIVE')) {
      setStatusMsg({ type: 'err', text: 'Ditolak: diperlukan otorisasi penerimaan gudang tujuan.' });
      return;
    }
    const inputStr = prompt(`Konfirmasi jumlah unit yang benar-benar diterima di gudang tujuan (Dikirim: ${dispatchedQty}):`, String(dispatchedQty));
    if (inputStr === null) return;
    try {
      const next = receiveWarehouseTransfer(workspace, {
        transferId,
        qtyReceived: Number(inputStr),
        actorName: currentUser?.fullName || 'Gudang Tujuan'
      });
      persist(next);
      if (!isDemoMode) {
        void pushProcurementActionToServer('RECEIVE_TRANSFER', {
          transferId,
          qtyReceived: Number(inputStr)
        }, false);
      }
      logActivity('Transfer Stok Receive', `Konfirmasi terima ${inputStr}/${dispatchedQty} unit untuk transfer ${transferId}`);
      setStatusMsg({ type: 'ok', text: `Tahap 2 (Receive) selesai: ${inputStr} unit masuk stok gudang tujuan (total persediaan perusahaan tetap konsisten).` });
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'Gagal konfirmasi terima transfer.' });
    }
  };

  const handleAddMilestone = (e: React.FormEvent) => {
    e.preventDefault();
    const prj = workspace.projects.find(p => p.id === selectedProjId);
    if (!prj) {
      setStatusMsg({ type: 'err', text: 'Pilih proyek pengadaan terlebih dahulu.' });
      return;
    }
    if (!confirmedLocation.trim()) {
      setStatusMsg({ type: 'err', text: 'Lokasi terakhir yang terkonfirmasi petugas wajib diisi (sistem tidak mengarang lokasi GPS/real-time).' });
      return;
    }
    const ev = {
      id: `shp-${Date.now()}`,
      shipmentNo: `SHP-${prj.shipments.length + 1}`,
      batchOrLot: batchNo.trim() || 'BATCH-STD',
      itemName: prj.items[0]?.itemName || prj.title,
      qty: prj.items.reduce((s, it) => s + it.qty, 0),
      locationConfirmed: confirmedLocation.trim(),
      status: milestoneStatus,
      updatedBy: currentUser?.fullName || 'Petugas Logistik',
      timestamp: new Date().toISOString(),
      documentRef: docRef.trim() || '-'
    };
    const nextProjects = workspace.projects.map(p =>
      p.id === prj.id ? { ...p, shipments: [ev, ...p.shipments], updatedAt: new Date().toISOString() } : p
    );
    persist({ ...workspace, projects: nextProjects });
    setConfirmedLocation('');
    setDocRef('');
    setStatusMsg({ type: 'ok', text: `Milestone "${milestoneStatus}" dicatat untuk proyek ${prj.projectNumber}.` });
  };

  const selectedProject = workspace.projects.find(p => p.id === selectedProjId) || null;

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-50 text-sky-700 border border-sky-200">
            <Warehouse className="w-3.5 h-3.5" />
            <span>TRACKING &amp; GUDANG DINAMIS</span>
          </span>
          <h1 className="text-lg sm:text-xl font-black text-slate-900 mt-1">
            Master Gudang Dinamis, Transfer In-Transit 2 Tahap &amp; Milestone Pengiriman
          </h1>
          <p className="text-xs text-slate-500">
            Jumlah gudang tidak dibatasi hardcode; transfer antar-gudang memakai status In Transit (tidak menambah/mengurangi total aset perusahaan); tracking diperbarui petugas (bukan GPS/portal publik).
          </p>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2 text-right">
          <div className="text-[10px] font-bold text-slate-500 uppercase">Total Konsolidasi SKU {sku}</div>
          <div className="text-sm font-black text-slate-900">
            {stockSummary.totalAvailable.toLocaleString('id-ID')} Tersedia + {stockSummary.totalInTransit.toLocaleString('id-ID')} In Transit ={' '}
            <span className="text-indigo-700">{stockSummary.grandTotalInventory.toLocaleString('id-ID')} Unit</span>
          </div>
        </div>
      </div>

      {statusMsg && (
        <div
          className={`p-3 rounded-xl border text-xs font-medium flex items-center gap-2 ${
            statusMsg.type === 'ok' ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          {statusMsg.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* Bagian 1: Transfer 2 Tahap & Saldo Per Gudang */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <form onSubmit={handleDispatchTransfer} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <h2 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
            <ArrowLeftRight className="w-4 h-4 text-indigo-600" />
            <span>Tahap 1 — Dispatch Transfer Gudang</span>
          </h2>
          <div>
            <label className="text-[11px] font-bold text-slate-600 block mb-1">SKU Barang</label>
            <input value={sku} onChange={e => setSku(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">Dari Gudang</label>
              <select value={fromWhId} onChange={e => setFromWhId(e.target.value)} className="w-full px-2.5 py-2 text-xs rounded-xl border border-slate-200">
                {workspace.warehouses.filter(w => w.isActive).map(w => (
                  <option key={w.id} value={w.id}>{w.code} — {w.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">Ke Gudang Tujuan</label>
              <select value={toWhId} onChange={e => setToWhId(e.target.value)} className="w-full px-2.5 py-2 text-xs rounded-xl border border-slate-200">
                {workspace.warehouses.filter(w => w.isActive).map(w => (
                  <option key={w.id} value={w.id}>{w.code} — {w.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">Qty Kirim</label>
              <input type="number" min="1" value={transferQty} onChange={e => setTransferQty(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200" />
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">Catatan Surat Jalan</label>
              <input value={transferNote} onChange={e => setTransferNote(e.target.value)} placeholder="Opsional" className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200" />
            </div>
          </div>
          <button type="submit" data-tour="wh-dispatch-btn" className="w-full py-2.5 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-semibold cursor-pointer">
            Dispatch -&gt; Status In Transit
          </button>
        </form>

        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <h2 className="text-sm font-black text-slate-900">Saldo Stok Per Gudang &amp; Antrean Konfirmasi Penerimaan (Tahap 2)</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {workspace.warehouses.map(wh => {
              const st = workspace.warehouseStocks.find(s => s.warehouseId === wh.id && s.sku === sku);
              return (
                <div key={wh.id} className={`p-3 rounded-xl border ${wh.isActive ? 'bg-slate-50 border-slate-200' : 'bg-slate-100 border-slate-300 opacity-70'}`}>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-bold text-indigo-700">{wh.code}</span>
                    <span className="text-[10px] font-semibold text-slate-500">{wh.ownershipType}</span>
                  </div>
                  <div className="text-xs font-bold text-slate-900 truncate mt-0.5">{wh.name}</div>
                  <div className="text-lg font-bold tabular-nums text-slate-900 mt-1">{(st?.availableQty ?? 0).toLocaleString('id-ID')} <span className="text-[11px] font-normal text-slate-500">avail</span></div>
                  {(st?.inTransitOutQty ?? 0) > 0 && (
                    <div className="text-[11px] font-semibold text-amber-700">Keluar In-Transit: {st?.inTransitOutQty}</div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="overflow-x-auto touch-scroll-x">
            <table className="w-full min-w-[600px] text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 text-left">
                  <th className="py-2 pr-2">No. Transfer</th>
                  <th className="py-2 pr-2">Rute Gudang</th>
                  <th className="py-2 pr-2 text-right">Kirim</th>
                  <th className="py-2 pr-2 text-right">Diterima</th>
                  <th className="py-2 pr-2">Status</th>
                  <th className="py-2 text-right">Aksi Tahap 2</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {workspace.transfers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-4 text-center text-slate-400">Belum ada transfer antar-gudang.</td>
                  </tr>
                ) : (
                  workspace.transfers.map(tr => (
                    <tr key={tr.id}>
                      <td className="py-2 pr-2 font-mono font-bold">{tr.transferNo}</td>
                      <td className="py-2 pr-2">{tr.fromWarehouseId} -&gt; {tr.toWarehouseId} ({tr.sku})</td>
                      <td className="py-2 pr-2 text-right font-semibold tabular-nums">{tr.qtyDispatched}</td>
                      <td className="py-2 pr-2 text-right tabular-nums">{tr.qtyReceived}{tr.qtyDiscrepancy > 0 ? ` (Selisih ${tr.qtyDiscrepancy})` : ''}</td>
                      <td className="py-2 pr-2">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          tr.status === 'IN_TRANSIT' ? 'bg-amber-100 text-amber-900' :
                          tr.status === 'DISCREPANCY_REVIEW' ? 'bg-rose-100 text-rose-800' :
                          'bg-emerald-100 text-emerald-800'
                        }`}>
                          {tr.status}
                        </span>
                      </td>
                      <td className="py-2 text-right">
                        {tr.status === 'IN_TRANSIT' ? (
                          <button
                            type="button"
                            data-tour="wh-receive-btn"
                            onClick={() => handleReceiveTransfer(tr.id, tr.qtyDispatched)}
                            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                          >
                            Konfirmasi Receive
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-500">Selesai ({tr.receivedBy})</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Bagian 2: Master Gudang Dinamis & Project Tracking */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-3 min-w-0">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <Plus className="w-4 h-4 text-sky-600 shrink-0" />
            <span>Kelola Master Gudang Dinamis</span>
          </h3>
          <form onSubmit={handleAddWarehouse} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input value={whCode} onChange={e => setWhCode(e.target.value)} placeholder="Kode (mis. WH-E)" className="min-h-[40px] px-3 py-2 text-xs rounded-lg border border-slate-200" />
            <input value={whName} onChange={e => setWhName(e.target.value)} placeholder="Nama Gudang" className="min-h-[40px] px-3 py-2 text-xs rounded-lg border border-slate-200" />
            <input value={whAddress} onChange={e => setWhAddress(e.target.value)} placeholder="Alamat Lengkap" className="sm:col-span-2 min-h-[40px] px-3 py-2 text-xs rounded-lg border border-slate-200" />
            <input value={whPic} onChange={e => setWhPic(e.target.value)} placeholder="Penanggung Jawab" className="min-h-[40px] px-3 py-2 text-xs rounded-lg border border-slate-200" />
            <input value={whContact} onChange={e => setWhContact(e.target.value)} placeholder="Kontak PIC" className="min-h-[40px] px-3 py-2 text-xs rounded-lg border border-slate-200" />
            <select value={whOwner} onChange={e => setWhOwner(e.target.value as WarehouseOwnershipType)} className="min-h-[40px] px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white">
              <option value="company_owned">Milik Perusahaan</option>
              <option value="leased">Gudang Sewa</option>
              <option value="third_party">Gudang Pihak Ketiga (3PL)</option>
            </select>
            <button type="submit" className="min-h-[40px] px-3 py-2 rounded-lg bg-sky-700 hover:bg-sky-800 text-white text-xs font-semibold cursor-pointer">
              + Tambah Gudang
            </button>
          </form>

          <div className="space-y-1.5 max-h-48 overflow-y-auto">
            {workspace.warehouses.map(w => (
              <div key={w.id} className="flex items-center justify-between p-2 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                <div>
                  <span className="font-mono font-bold text-indigo-700">{w.code}</span> · <span className="font-bold">{w.name}</span>
                  <div className="text-[10px] text-slate-500">PIC: {w.picName} · {w.address || '-'}</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleWarehouseActive(w.id)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-300 bg-white text-[10px] font-bold cursor-pointer"
                >
                  <Power className="w-3 h-3" />
                  <span>{w.isActive ? 'Nonaktifkan' : 'Aktifkan'}</span>
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <h3 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
            <Truck className="w-4 h-4 text-emerald-600" />
            <span>Tracking Pengiriman &amp; Batch Per Proyek (Diperbarui Petugas)</span>
          </h3>
          <form onSubmit={handleAddMilestone} className="grid grid-cols-2 gap-2">
            <select value={selectedProjId} onChange={e => setSelectedProjId(e.target.value)} className="px-3 py-2 text-xs rounded-xl border border-slate-200">
              {workspace.projects.map(p => (
                <option key={p.id} value={p.id}>{p.projectNumber} — {p.title}</option>
              ))}
            </select>
            <select value={milestoneStatus} onChange={e => setMilestoneStatus(e.target.value as ShipmentMilestoneStatus)} className="px-3 py-2 text-xs rounded-xl border border-slate-200">
              {SHIPMENT_MILESTONES.map(ms => (
                <option key={ms} value={ms}>{ms}</option>
              ))}
            </select>
            <input value={batchNo} onChange={e => setBatchNo(e.target.value)} placeholder="Batch / Lot" className="px-3 py-2 text-xs rounded-xl border border-slate-200" />
            <input value={docRef} onChange={e => setDocRef(e.target.value)} placeholder="Ref Dokumen / Resi / BAPP" className="px-3 py-2 text-xs rounded-xl border border-slate-200" />
            <input value={confirmedLocation} onChange={e => setConfirmedLocation(e.target.value)} placeholder="Lokasi terakhir terkonfirmasi petugas" className="col-span-2 px-3 py-2 text-xs rounded-xl border border-slate-200" />
            <button type="submit" className="col-span-2 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer">
              Catat Milestone Pengiriman (Tanpa Klaim GPS Real-Time)
            </button>
          </form>

          <div className="space-y-1.5 max-h-48 overflow-y-auto">
            {!selectedProject || selectedProject.shipments.length === 0 ? (
              <div className="text-xs text-slate-400 text-center py-4">Belum ada riwayat pengiriman proyek terpilih.</div>
            ) : (
              selectedProject.shipments.map(ev => (
                <div key={ev.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                  <div className="flex items-center justify-between font-bold text-slate-900">
                    <span>{ev.status} · {ev.batchOrLot}</span>
                    <span className="text-[10px] text-slate-500">{ev.timestamp.slice(0, 16).replace('T', ' ')}</span>
                  </div>
                  <div className="text-[11px] text-slate-600 flex items-center gap-1 mt-0.5">
                    <MapPin className="w-3 h-3 text-sky-600" />
                    <span>{ev.locationConfirmed} · Ref: {ev.documentRef} · Petugas: {ev.updatedBy}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
