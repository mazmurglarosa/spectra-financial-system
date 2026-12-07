import React, { useEffect, useMemo, useState } from 'react';
import {
  Package,
  Plus,
  CheckCircle2,
  Truck,
  BookOpen,
  AlertTriangle,
  FileSpreadsheet,
  ClipboardList,
  Trash2,
  RotateCcw,
  FileCheck2,
  Send,
  Download,
  ShieldAlert
} from 'lucide-react';
import { useAccounting } from '../context/AccountingContext';
import { formatRupiah } from '../utils/accountingCalculations';
import { triggerSafeBlobDownload } from '../utils/fileSecurity';
import {
  AccountingEventType,
  applyGoodsReceiptToInventory,
  applyStageRevision,
  buildBalancedPurchaseTransactionFromPo,
  buildProcurementEventJournalLines,
  compareSupplierQuotes,
  computePoTotals,
  computeProjectProfitability,
  findDuplicateTransactionMatch,
  InventoryItem,
  IssuedFormSnapshot,
  issueImmutableFormSnapshot,
  loadProcurementWorkspace,
  parseSimulatedQuotationText,
  ProcurementProject,
  ProcurementWorkspaceState,
  ProjectAdditionalCostItem,
  PurchaseOrderLine,
  PurchaseOrderRecord,
  pushProcurementActionToServer,
  saveProcurementWorkspace,
  SupplierQuoteInput,
  syncProcurementFromServer
} from '../services/procurementService';
import {
  BUSINESS_ROLE_LABELS,
  BusinessRoleCode,
  hasProcurementPermission,
  OFFICIAL_FORMS,
  resolveBusinessPermissions
} from '../services/sopComplianceCatalog';
import { setPendingJournalDraft } from '../services/autoRecordService';
import { downloadOfficialFormHtml, downloadOfficialFormXlsx } from '../utils/procurementFormsGenerator';
import { ActiveTab } from '../components/layout/Sidebar';
import { emitTrainingError, emitTrainingEvent } from '../context/TrainingContext';

type ProcSubTab = 'projects' | 'costs-claims' | 'forms' | 'orders' | 'inventory' | 'quotation';

interface ProcurementInventoryViewProps {
  setActiveTab?: (tab: ActiveTab) => void;
}

export const ProcurementInventoryView: React.FC<ProcurementInventoryViewProps> = ({ setActiveTab }) => {
  const { accounts, contacts, transactions, settings, currentUser, addTransaction, logActivity, isDemoMode } = useAccounting();
  const [subTab, setSubTab] = useState<ProcSubTab>('projects');
  const [workspace, setWorkspace] = useState<ProcurementWorkspaceState>(() =>
    loadProcurementWorkspace(isDemoMode)
  );
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [postingPoId, setPostingPoId] = useState<string | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<string>(workspace.projects[0]?.id || '');

  // Di Mode Demo terisolasi saja, pemilik dapat menguji sudut pandang peran SOP berbeda
  const [demoRoleOverride, setDemoRoleOverride] = useState<BusinessRoleCode>('CEO');

  useEffect(() => {
    const nextWs = loadProcurementWorkspace(isDemoMode);
    setWorkspace(nextWs);
    setSelectedProjectId(prev => (nextWs.projects.some(p => p.id === prev) ? prev : nextWs.projects[0]?.id || ''));
    if (!isDemoMode) {
      syncProcurementFromServer(false).then(res => {
        if (res.serverSynced) {
          setWorkspace(res.workspace);
          setSelectedProjectId(prev => (res.workspace.projects.some(p => p.id === prev) ? prev : res.workspace.projects[0]?.id || ''));
        }
      });
    }
  }, [isDemoMode]);

  useEffect(() => {
    const handleResetEvt = () => {
      setWorkspace(loadProcurementWorkspace(isDemoMode));
    };
    window.addEventListener('spectra:reset-auto-record', handleResetEvt);
    return () => window.removeEventListener('spectra:reset-auto-record', handleResetEvt);
  }, [isDemoMode]);

  const persistWorkspace = (next: ProcurementWorkspaceState) => {
    setWorkspace(next);
    saveProcurementWorkspace(next, isDemoMode);
    emitTrainingEvent('procurement_updated', {});
  };

  useEffect(() => {
    if (statusMsg?.type === 'err' && statusMsg.text) {
      emitTrainingError(statusMsg.text);
    }
  }, [statusMsg]);

  const activePermissions = useMemo(
    () =>
      resolveBusinessPermissions({
        role: currentUser?.role,
        position: currentUser?.position,
        isAuthority: currentUser?.isAuthority,
        isDemoMode,
        explicitDemoRole: isDemoMode ? demoRoleOverride : undefined
      }),
    [currentUser, isDemoMode, demoRoleOverride]
  );

  const selectedProject =
    workspace.projects.find(p => p.id === selectedProjectId) || workspace.projects[0] || null;
  const projectProf = useMemo(
    () => (selectedProject ? computeProjectProfitability(selectedProject) : null),
    [selectedProject]
  );

  // Create New Project State
  const [newProjTitle, setNewProjTitle] = useState('');
  const [newProjCustomer, setNewProjCustomer] = useState('');
  const [newProjSupplier, setNewProjSupplier] = useState('');
  const [newProjContract, setNewProjContract] = useState('100000000');
  const [newProjBuyEst, setNewProjBuyEst] = useState('75000000');

  // Revision Loop Form State
  const [revSource, setRevSource] = useState<'FINANCE_DIVISION' | 'OTHER_DIVISION'>('FINANCE_DIVISION');
  const [revReason, setRevReason] = useState('');

  // Additional Costs & Claims Form State (FORM 002)
  const [costCategory, setCostCategory] = useState<ProjectAdditionalCostItem['category']>('ADDITIONAL_FREIGHT');
  const [costDesc, setCostDesc] = useState('');
  const [costReason, setCostReason] = useState('');
  const [costProposed, setCostProposed] = useState('');
  const [costActual, setCostActual] = useState('');
  const [claimProposed, setClaimProposed] = useState('0');
  const [claimApproved, setClaimApproved] = useState('0');
  const [claimReceived, setClaimReceived] = useState('0');
  const [costToHpp, setCostToHpp] = useState(true);

  // Duplicate Payment Proof Check State
  const [dupProofRef, setDupProofRef] = useState('');
  const [eventType, setEventType] = useState<AccountingEventType>('ADVANCE_PURCHASE');
  const [eventAmount, setEventAmount] = useState('50000000');

  // Existing PO & Inventory Master Form States
  const [newSku, setNewSku] = useState('');
  const [newItemName, setNewItemName] = useState('');
  const [newCategory, setNewCategory] = useState<InventoryItem['category']>('Material');
  const [newUnit, setNewUnit] = useState('pcs');
  const [newReorder, setNewReorder] = useState('10');
  const [newCoaCode, setNewCoaCode] = useState('10002');
  const [poVendor, setPoVendor] = useState('');
  const [poDate, setPoDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [poPayment, setPoPayment] = useState<'cash' | 'credit'>('credit');
  const [poPpn, setPoPpn] = useState('11');
  const [selectedItemId, setSelectedItemId] = useState('');
  const [lineQty, setLineQty] = useState('1');
  const [lineCost, setLineCost] = useState('0');
  const [draftLines, setDraftLines] = useState<PurchaseOrderLine[]>([]);
  const [quotationText, setQuotationText] = useState('');
  const [parsedQuotation, setParsedQuotation] = useState<{ itemName: string; qty: number; unitPrice: number; lineTotal: number }[]>([]);
  const [quotesToCompare, setQuotesToCompare] = useState<SupplierQuoteInput[]>([
    { id: 'sq-1', supplierName: 'Supplier Domestik A', originCountry: 'Indonesia', unitPriceIdr: 2800000, qty: 10, freightAndClearanceIdr: 850000, estimatedDutyAndTaxIdr: 3080000, leadTimeDays: 5, paymentTerms: 'Net 30' },
    { id: 'sq-2', supplierName: 'Supplier Impor B', originCountry: 'China', unitPriceIdr: 2400000, qty: 10, freightAndClearanceIdr: 3200000, estimatedDutyAndTaxIdr: 1200000, leadTimeDays: 18, paymentTerms: 'TT Advance' }
  ]);
  const comparedSuppliers = useMemo(() => compareSupplierQuotes(quotesToCompare), [quotesToCompare]);

  const inventoryValue = useMemo(
    () => workspace.items.reduce((sum, it) => sum + Math.max(0, it.stockQty) * Math.max(0, it.movingAvgCost), 0),
    [workspace.items]
  );
  const lowStockItems = useMemo(() => workspace.items.filter(it => it.stockQty <= it.reorderPoint), [workspace.items]);
  const inventoryAccountOptions = useMemo(() => {
    const preferred = accounts.filter(a => !a.isHeader && (a.code.startsWith('1000') || a.code.startsWith('1100') || a.code === '40004'));
    return preferred.length > 0 ? preferred : accounts.filter(a => !a.isHeader).slice(0, 12);
  }, [accounts]);
  const vendorOptions = useMemo(() => contacts.filter(c => c.type === 'vendor'), [contacts]);

  const updateProjectInWorkspace = (updated: ProcurementProject, actionName = 'UPSERT_PROJECT') => {
    persistWorkspace({
      ...workspace,
      projects: workspace.projects.map(p => (p.id === updated.id ? updated : p))
    });
    if (!isDemoMode) {
      void pushProcurementActionToServer(actionName, { project: updated }, false);
    }
  };

  const handleCreateProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjTitle.trim() || !newProjCustomer.trim()) {
      setStatusMsg({ type: 'err', text: 'Judul proyek pengadaan dan pelanggan wajib diisi.' });
      return;
    }
    const nowIso = new Date().toISOString();
    const prjNo = `PRJ-${nowIso.slice(0, 7).replace('-', '')}-${String(workspace.projects.length + 1).padStart(3, '0')}`;
    const contractVal = Math.max(0, Number(newProjContract) || 0);
    const buyEst = Math.max(0, Number(newProjBuyEst) || 0);
    const created: ProcurementProject = {
      id: `prj-${Date.now()}`,
      projectNumber: prjNo,
      title: newProjTitle.trim(),
      currentStage: 'A.2',
      purchaseScope: 'DOMESTIC',
      customerName: newProjCustomer.trim(),
      customerType: 'PRIVATE',
      customerAddress: '-',
      supplierName: newProjSupplier.trim() || 'Supplier Akan Ditentukan',
      originCountry: 'Indonesia',
      supplierCountry: 'Indonesia',
      currency: 'IDR',
      exchangeRateIdr: 1,
      items: [
        {
          id: `pit-${Date.now()}`,
          sku: `SKU-${workspace.projects.length + 1}`,
          itemName: newProjTitle.trim(),
          specification: 'Sesuai permintaan teknis A.2',
          hsCode: 'LOCAL-PKP',
          qty: 1,
          unit: 'lot',
          unitPriceForeign: buyEst,
          unitPriceIdr: buyEst,
          sellingUnitPriceIdr: contractVal
        }
      ],
      estimatedContractExclPpnIdr: contractVal,
      estimatedPurchaseIdr: buyEst,
      estimatedFreightInsuranceIdr: 0,
      estimatedDutyIdr: 0,
      estimatedTaxesIdr: Math.round(buyEst * 0.11),
      estimatedCreditableTaxIdr: Math.round(buyEst * 0.11),
      estimatedCapitalNeedIdr: Math.round(buyEst * 1.11),
      estimatedHppIdr: buyEst,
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
    persistWorkspace({ ...workspace, projects: [created, ...workspace.projects] });
    if (!isDemoMode) {
      void pushProcurementActionToServer('UPSERT_PROJECT', { project: created }, false);
    }
    setSelectedProjectId(created.id);
    setNewProjTitle('');
    setNewProjCustomer('');
    setNewProjSupplier('');
    logActivity('Buat Proyek Pengadaan Baru', `${prjNo} — ${created.title}`);
    setStatusMsg({ type: 'ok', text: `Single Project ID ${prjNo} dibuat pada tahap A.2 (Preliminary Planning).` });
  };

  const handleStageApproval = (decision: 'APPROVED' | 'REJECTED_ON_HOLD', roleNeeded: 'CFO' | 'CEO') => {
    if (!selectedProject) return;
    if (roleNeeded === 'CFO' && !hasProcurementPermission(activePermissions, 'FINANCE_REVIEW')) {
      setStatusMsg({ type: 'err', text: 'Ditolak (Least Privilege): hanya peran CFO yang berwenang melakukan review finansial A.3.' });
      return;
    }
    if (roleNeeded === 'CEO' && !hasProcurementPermission(activePermissions, 'PURCHASE_FINAL_APPROVE')) {
      setStatusMsg({
        type: 'err',
        text: 'Ditolak (SOP Sec 3.0 & 5.3): keputusan akhir pembelian YA/TIDAK hanya oleh CEO. Administrator Teknis tidak otomatis berwenang menyetujui sebagai CEO.'
      });
      return;
    }
    const actor = isDemoMode ? `${currentUser?.fullName || 'Demo'} (${demoRoleOverride})` : currentUser?.fullName || roleNeeded;
    const entry = {
      id: `apr-${Date.now()}`,
      stageCode: 'A.3' as const,
      role: roleNeeded,
      decision,
      actorName: actor,
      timestamp: new Date().toISOString(),
      notes: decision === 'APPROVED' ? `Disetujui ${roleNeeded}` : 'Ditangguhkan (Hold) sebagai arsip opsi masa depan (SOP 5.3.2b).',
      isValid: true
    };
    const nextApprovals = [...selectedProject.approvals, entry];
    const hasCfo = nextApprovals.some(a => a.role === 'CFO' && a.decision === 'APPROVED' && a.isValid);
    const hasCeo = nextApprovals.some(a => a.role === 'CEO' && a.decision === 'APPROVED' && a.isValid);
    const nextStage =
      decision === 'REJECTED_ON_HOLD'
        ? 'ON_HOLD'
        : hasCfo && hasCeo
        ? 'A.4'
        : 'A.3';

    updateProjectInWorkspace({
      ...selectedProject,
      approvals: nextApprovals,
      currentStage: nextStage,
      estimatedLockedAt: hasCeo && !selectedProject.estimatedLockedAt ? new Date().toISOString() : selectedProject.estimatedLockedAt,
      updatedAt: new Date().toISOString()
    });
    logActivity(`Persetujuan ${roleNeeded} Proyek`, `${selectedProject.projectNumber}: ${decision}`);
    setStatusMsg({
      type: 'ok',
      text:
        nextStage === 'A.4'
          ? `Persetujuan lengkap (CFO + CEO YA). Proyek ${selectedProject.projectNumber} masuk ke A.4 Pembelian & estimasi awal dikunci.`
          : nextStage === 'ON_HOLD'
          ? 'Proyek ditandai TIDAK DISETUJUI / DITANGGUHKAN sesuai SOP 5.3.2b.'
          : 'Review CFO tercatat; menunggu persetujuan final CEO.'
    });
  };

  const handleRevisionLoop = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject) return;
    try {
      const revised = applyStageRevision({
        project: selectedProject,
        errorSource: revSource,
        reason: revReason,
        actorName: currentUser?.fullName || 'Reviewer',
        userContext: {
          role: currentUser?.role,
          position: currentUser?.position,
          isAuthority: currentUser?.isAuthority,
          isDemoMode,
          explicitDemoRole: isDemoMode ? demoRoleOverride : undefined
        }
      });
      updateProjectInWorkspace(revised);
      setRevReason('');
      logActivity('Revisi Tahap Pengadaan SOP', `${revised.projectNumber} -> ${revised.currentStage}`);
      setStatusMsg({
        type: 'ok',
        text: `Revisi tercatat: proyek dikembalikan ke ${revised.currentStage}. Persetujuan lama ditandai invalid (tidak dihapus dari histori).`
      });
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'Revisi ditolak.' });
    }
  };

  const handleAddAdditionalCost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject) return;
    if (!costDesc.trim() || !costReason.trim()) {
      setStatusMsg({ type: 'err', text: 'Deskripsi dan alasan variasi/biaya tambahan wajib diisi.' });
      return;
    }
    const item: ProjectAdditionalCostItem = {
      id: `ac-${Date.now()}`,
      category: costCategory,
      description: costDesc.trim(),
      reason: costReason.trim(),
      currency: 'IDR',
      date: new Date().toISOString().slice(0, 10),
      evidenceRef: 'DOC-PENDING',
      isCapitalizableToHpp: costToHpp,
      proposedAmountIdr: Math.max(0, Number(costProposed) || 0),
      approvedAmountIdr: hasProcurementPermission(activePermissions, 'ADDITIONAL_COST_APPROVE') ? Math.max(0, Number(costProposed) || 0) : 0,
      actualIncurredIdr: Math.max(0, Number(costActual) || 0),
      claimProposedIdr: Math.max(0, Number(claimProposed) || 0),
      claimApprovedIdr: Math.max(0, Number(claimApproved) || 0),
      compensationReceivedIdr: Math.max(0, Number(claimReceived) || 0),
      approvalStatus: hasProcurementPermission(activePermissions, 'ADDITIONAL_COST_APPROVE') ? 'APPROVED' : 'PENDING_INVESTIGATION',
      settlementStatus: (Number(claimReceived) || 0) > 0 ? 'SETTLED' : 'OPEN',
      investigatedBy: currentUser?.fullName || 'PTm'
    };
    updateProjectInWorkspace({
      ...selectedProject,
      additionalCosts: [...selectedProject.additionalCosts, item],
      currentStage: selectedProject.currentStage === 'A.4' ? 'B.5' : selectedProject.currentStage,
      updatedAt: new Date().toISOString()
    });
    setCostDesc('');
    setCostReason('');
    setCostProposed('');
    setCostActual('');
    setStatusMsg({ type: 'ok', text: 'Catatan B.5 Biaya Tambahan / Klaim ditambahkan ke proyek.' });
  };

  const handleIssueFormSnapshot = (formCode: IssuedFormSnapshot['formCode']) => {
    if (!selectedProject) return;
    const updated = issueImmutableFormSnapshot({
      project: selectedProject,
      formCode,
      companyName: settings.companyName,
      actorName: currentUser?.fullName || 'Fds / Otoritas'
    });
    updateProjectInWorkspace(updated);
    logActivity('Terbitkan Snapshot Formulir SOP', `${formCode} untuk ${updated.projectNumber}`);
    setStatusMsg({
      type: 'ok',
      text: `Snapshot immutable ${formCode} diterbitkan (perubahan master data setelah ini tidak mengubah dokumen historis).`
    });
  };

  const handleCheckDuplicateAndCreateEventDraft = () => {
    if (!selectedProject) return;
    if (dupProofRef.trim()) {
      const dupTx = findDuplicateTransactionMatch(
        {
          refNumberOrDoc: dupProofRef.trim(),
          amountIdr: Number(eventAmount) || 0,
          partnerName: selectedProject.supplierName
        },
        transactions,
        workspace.sourceLinks
      );
      if (dupTx) {
        persistWorkspace({
          ...workspace,
          projects: workspace.projects.map(p =>
            p.id === selectedProject.id && !p.linkedJournalTransactionIds.includes(dupTx.id)
              ? {
                  ...p,
                  linkedJournalTransactionIds: [...p.linkedJournalTransactionIds, dupTx.id],
                  sourceDocumentFingerprints: [...p.sourceDocumentFingerprints, dupProofRef.trim()]
                }
              : p
          ),
          sourceLinks: [
            ...workspace.sourceLinks,
            {
              fingerprint: dupProofRef.trim(),
              projectId: selectedProject.id,
              transactionId: dupTx.id,
              refNumber: dupTx.refNumber,
              linkedAt: new Date().toISOString(),
              linkedBy: currentUser?.username || 'user'
            }
          ]
        });
        setStatusMsg({
          type: 'err',
          text: `DUPLIKASI DICEGAH: Bukti "${dupProofRef.trim()}" sudah tercatat pada transaksi ${dupTx.refNumber} (${dupTx.date}). Sistem menautkannya ke proyek ini tanpa membuat jurnal kedua.`
        });
        return;
      }
    }

    const built = buildProcurementEventJournalLines({
      eventType,
      amountIdr: Math.max(0, Number(eventAmount) || 0),
      projectNumber: selectedProject.projectNumber,
      description: dupProofRef.trim() || selectedProject.title,
      accounts
    });
    setPendingJournalDraft({
      nomorBerkas: dupProofRef.trim() || selectedProject.projectNumber,
      posCode: 'A',
      date: new Date().toISOString().slice(0, 10),
      keterangan: `[Procurement ${eventType}] ${selectedProject.projectNumber}`,
      extractedItems: [
        {
          id: 'evt-proc-1',
          name: `${selectedProject.projectNumber} — ${eventType}`,
          quantity: 1,
          unitPrice: Math.max(0, Number(eventAmount) || 0),
          totalPrice: Math.max(0, Number(eventAmount) || 0)
        }
      ],
      grandTotal: Math.max(0, Number(eventAmount) || 0),
      presetJournalLines: built.lines
    });
    if (setActiveTab) {
      setActiveTab('auto-journal');
    } else {
      setStatusMsg({ type: 'ok', text: `Draft jurnal ${eventType} siap ditinjau pada Jurnal Otomatis.` });
    }
  };

  // Existing PO / GRN Handlers (preserved intact)
  const handleAddInventoryItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSku.trim() || !newItemName.trim()) {
      setStatusMsg({ type: 'err', text: 'SKU dan nama barang wajib diisi.' });
      return;
    }
    if (workspace.items.some(i => i.sku.toLowerCase() === newSku.trim().toLowerCase())) {
      setStatusMsg({ type: 'err', text: `SKU "${newSku.trim()}" sudah terdaftar.` });
      return;
    }
    const created: InventoryItem = {
      id: `inv-${Date.now()}`,
      sku: newSku.trim().toUpperCase(),
      name: newItemName.trim(),
      category: newCategory,
      unit: newUnit.trim() || 'pcs',
      stockQty: 0,
      reorderPoint: Math.max(0, Number(newReorder) || 0),
      movingAvgCost: 0,
      inventoryAccountCode: newCoaCode || '10002',
      updatedAt: new Date().toISOString()
    };
    persistWorkspace({ ...workspace, items: [...workspace.items, created] });
    setNewSku('');
    setNewItemName('');
    setStatusMsg({ type: 'ok', text: `Item ${created.sku} ditambahkan ke master inventori.` });
  };

  const handleAddPoLine = () => {
    const inv = workspace.items.find(i => i.id === selectedItemId) || workspace.items[0];
    if (!inv) {
      setStatusMsg({ type: 'err', text: 'Tambahkan minimal 1 SKU di tab Master SKU lebih dulu.' });
      return;
    }
    const qty = Math.max(1, Number(lineQty) || 1);
    const unitCost = Math.max(0, Number(lineCost) || 0);
    setDraftLines(prev => [
      ...prev,
      {
        id: `pol-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        itemId: inv.id,
        sku: inv.sku,
        itemName: inv.name,
        unit: inv.unit,
        qty,
        unitCost,
        lineTotal: Math.round(qty * unitCost)
      }
    ]);
  };

  const handleCreatePo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!poVendor.trim() || draftLines.length === 0) {
      setStatusMsg({ type: 'err', text: 'Nama supplier dan minimal 1 item PO wajib diisi.' });
      return;
    }
    if (selectedProject && !selectedProject.approvals.some(a => a.role === 'CEO' && a.decision === 'APPROVED' && a.isValid)) {
      setStatusMsg({ type: 'err', text: `DITOLAK (SOP 5.3): Proyek ${selectedProject.projectNumber} belum mendapat persetujuan final CEO.` });
      return;
    }
    const ppnRate = Math.max(0, Number(poPpn) || 0);
    const totals = computePoTotals(draftLines, ppnRate);
    const poNum = `PO-${poDate.slice(2, 7).replace('-', '')}-${String(workspace.orders.length + 1).padStart(3, '0')}`;
    const newOrder: PurchaseOrderRecord = {
      id: `po-${Date.now()}`,
      poNumber: poNum,
      projectId: selectedProject?.id,
      date: poDate,
      vendorName: poVendor.trim(),
      paymentMethod: poPayment,
      ppnRatePercent: ppnRate,
      lines: draftLines,
      ...totals,
      status: 'APPROVED',
      createdAt: new Date().toISOString()
    };
    persistWorkspace({ ...workspace, orders: [newOrder, ...workspace.orders] });
    setDraftLines([]);
    setPoVendor('');
    logActivity('Buat Purchase Order', `${poNum} — ${newOrder.vendorName}`);
    setStatusMsg({ type: 'ok', text: `PO ${poNum} diterbitkan.` });
  };

  const handleReceiveGrn = (order: PurchaseOrderRecord) => {
    try {
      const { updatedItems, updatedOrder } = applyGoodsReceiptToInventory(workspace.items, order);
      persistWorkspace({
        ...workspace,
        items: updatedItems,
        orders: workspace.orders.map(o => (o.id === order.id ? updatedOrder : o))
      });
      logActivity('Penerimaan Barang GRN', `${order.poNumber} (${order.lines.length} SKU)`);
      setStatusMsg({ type: 'ok', text: `GRN untuk ${order.poNumber} berhasil memperbarui stok & Moving Avg.` });
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'Gagal menerima GRN.' });
    }
  };

  const handlePostPoToJournal = async (order: PurchaseOrderRecord) => {
    if (order.postedTransactionId || postingPoId === order.id) return;
    setPostingPoId(order.id);
    try {
      const tx = buildBalancedPurchaseTransactionFromPo(order, workspace.items, accounts);
      const saved = await addTransaction(tx);
      if (!saved) {
        setStatusMsg({ type: 'err', text: 'Posting ke Jurnal dibatalkan atau gagal.' });
        return;
      }
      persistWorkspace({
        ...workspace,
        orders: workspace.orders.map(o =>
          o.id === order.id ? { ...o, status: 'POSTED', postedTransactionId: tx.id, postedRefNumber: tx.refNumber } : o
        )
      });
      logActivity('Posting Jurnal Pembelian PO', `${order.poNumber} -> ${tx.refNumber}`);
      setStatusMsg({ type: 'ok', text: `Jurnal seimbang ${tx.refNumber} diposting ke pembukuan SPECTRA.` });
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'Gagal memposting jurnal PO.' });
    } finally {
      setPostingPoId(null);
    }
  };

  const handleExportInventoryCsv = () => {
    const header = 'SKU,Nama Barang,Kategori,Satuan,Stok Tersedia,Reorder Point,HPP Rata-Rata,Nilai Persediaan,Akun COA\n';
    const body = workspace.items
      .map(
        it =>
          `"${it.sku}","${it.name.replace(/"/g, '""')}","${it.category}","${it.unit}",${it.stockQty},${it.reorderPoint},${it.movingAvgCost},${it.stockQty * it.movingAvgCost},"${it.inventoryAccountCode}"`
      )
      .join('\n');
    triggerSafeBlobDownload('\uFEFF' + header + body, 'text/csv;charset=utf-8;', `spectra_stok_${new Date().toISOString().slice(0, 10)}.csv`);
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-5">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
              <Package className="w-3.5 h-3.5" />
              <span>PENGADAAN BARANG (SINGLE PROJECT ID &amp; SOP A.1–B.7)</span>
            </span>
            <span className="text-[11px] font-semibold text-slate-500">
              Nilai Stok: <strong className="text-slate-900">{formatRupiah(inventoryValue)}</strong> · Stok Minimum:{' '}
              <strong className={lowStockItems.length > 0 ? 'text-amber-700' : 'text-emerald-700'}>{lowStockItems.length} SKU</strong>
            </span>
          </div>
          <h1 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
            Manajemen Proyek Pengadaan, Revisi SOP, 5 Formulir, Klaim &amp; PO
          </h1>
          <p className="text-xs text-slate-500">{activePermissions.note}</p>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 w-full sm:w-auto min-w-0">
          {isDemoMode && (
            <div data-tour="proc-role-selector" className="flex flex-col sm:flex-row sm:items-center gap-1.5 w-full sm:w-auto min-w-0 bg-amber-50 border border-amber-200 px-3 py-2 rounded-lg text-[11px]">
              <span className="font-semibold text-amber-900 shrink-0">Uji Peran Demo:</span>
              <select
                aria-label="Pilih peran simulasi demo pengadaan"
                value={demoRoleOverride}
                onChange={e => {
                  const val = e.target.value as BusinessRoleCode;
                  setDemoRoleOverride(val);
                  emitTrainingEvent('demo_role_changed', { role: val });
                }}
                className="w-full sm:w-auto min-w-0 min-h-[36px] bg-white border border-amber-300 rounded-md px-2.5 py-1 font-semibold text-xs text-slate-900"
              >
                {(Object.keys(BUSINESS_ROLE_LABELS) as BusinessRoleCode[]).map(rc => (
                  <option key={rc} value={rc}>{BUSINESS_ROLE_LABELS[rc]}</option>
                ))}
              </select>
            </div>
          )}
          <button
            type="button"
            onClick={handleExportInventoryCsv}
            className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Ekspor CSV Stok</span>
          </button>
        </div>
      </div>

      {/* Project Selector */}
      <div className="bg-white rounded-xl border border-slate-200 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5 text-xs">
        <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2 min-w-0 w-full sm:w-auto">
          <span className="font-semibold text-slate-600 shrink-0">Proyek Aktif:</span>
          <select
            value={selectedProject?.id || ''}
            onChange={e => setSelectedProjectId(e.target.value)}
            aria-label="Pilih Single Project ID Aktif"
            className="w-full sm:w-auto sm:max-w-md min-w-0 min-h-[40px] px-3 py-2 rounded-lg border border-sky-300 bg-sky-50/50 font-semibold text-slate-900 truncate"
          >
            {workspace.projects.length === 0 && <option value="">Belum ada proyek</option>}
            {workspace.projects.map(p => (
              <option key={p.id} value={p.id}>
                {p.projectNumber} [{p.currentStage}] — {p.title}
              </option>
            ))}
          </select>
        </div>
        {selectedProject && projectProf && (
          <div className="flex flex-wrap gap-3 text-[11px]">
            <span>Kontrak Pre-PPN: <strong>{formatRupiah(projectProf.contractValueExclPpn)}</strong></span>
            <span>Est. HPP: <strong>{formatRupiah(projectProf.estimatedHpp)}</strong></span>
            <span>Margin: <strong className="text-emerald-700">{projectProf.estimatedMarginPercent ?? 0}%</strong></span>
          </div>
        )}
      </div>

      {statusMsg && (
        <div className={`p-3 rounded-xl border text-xs font-medium flex items-center gap-2 ${statusMsg.type === 'ok' ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-900'}`}>
          {statusMsg.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* Contextual Tabs (Tidak menambah submenu sidebar!) */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'projects', label: 'Proyek SOP A.1–B.7 & Revisi', tour: 'proc-tab-projects' },
          { id: 'costs-claims', label: 'Biaya Tambahan, QC & Klaim (FORM 002)', tour: 'proc-tab-costs' },
          { id: 'forms', label: '5 Formulir Resmi & Snapshot', tour: 'proc-tab-forms' },
          { id: 'orders', label: `PO & Penerimaan GRN (${workspace.orders.length})`, tour: 'proc-tab-orders' },
          { id: 'inventory', label: `Master SKU (${workspace.items.length})`, tour: 'proc-tab-inventory' },
          { id: 'quotation', label: 'Impor Quotation Non-AI', tour: 'proc-tab-quotation' }
        ].map(t => (
          <button
            key={t.id}
            type="button"
            data-tour={t.tour}
            onClick={() => {
              setSubTab(t.id as ProcSubTab);
              emitTrainingEvent('proc_subtab_changed', { subTab: t.id });
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition ${
              subTab === t.id
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: PROJECTS, APPROVALS, REVISION LOOP & EVENT JOURNALS */}
      {subTab === 'projects' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 space-y-4">
            <form onSubmit={handleCreateProject} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2.5 text-xs">
              <h2 className="text-sm font-black text-slate-900">Buat Single Project ID Baru (A.2)</h2>
              <input value={newProjTitle} onChange={e => setNewProjTitle(e.target.value)} placeholder="Judul Pengadaan / Kontrak" className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              <div className="grid grid-cols-2 gap-2">
                <input value={newProjCustomer} onChange={e => setNewProjCustomer(e.target.value)} placeholder="Nama Pelanggan" className="px-3 py-2 rounded-xl border border-slate-200" />
                <input value={newProjSupplier} onChange={e => setNewProjSupplier(e.target.value)} placeholder="Supplier Utama" className="px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-slate-500">Kontrak Pre-PPN (IDR)</label>
                  <input type="number" value={newProjContract} onChange={e => setNewProjContract(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-500">Est. Beli / HPP (IDR)</label>
                  <input type="number" value={newProjBuyEst} onChange={e => setNewProjBuyEst(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                </div>
              </div>
              <button type="submit" data-tour="proc-create-project-btn" className="w-full min-h-[42px] py-2.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white font-semibold cursor-pointer transition-colors">
                + Buat Proyek Pengadaan
              </button>
            </form>

            {/* Anti-Duplikasi & Jurnal Berbasis Kejadian */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-2.5 text-xs">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Send className="w-4 h-4 text-sky-600" />
                <span>Integrasi Jurnal Otomatis &amp; Anti-Duplikasi</span>
              </h2>
              <p className="text-[11px] text-slate-500">
                Masukkan nomor bukti pembayaran (mis. dari Auto Record) untuk mendeteksi duplikasi lintas-modul sebelum membuat draft jurnal.
              </p>
              <input value={dupProofRef} onChange={e => setDupProofRef(e.target.value)} placeholder="No. Bukti / Ref Pembayaran (mis. BT/0001/26X26)" className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-200" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select value={eventType} onChange={e => setEventType(e.target.value as AccountingEventType)} className="w-full min-h-[40px] px-2.5 py-2 rounded-lg border border-slate-200">
                  <option value="ADVANCE_PURCHASE">Uang Muka Pembelian</option>
                  <option value="GOODS_IN_TRANSIT">Barang Dalam Perjalanan</option>
                  <option value="IMPORT_DUTY_CAPITALIZE">Kapitalisasi Bea Masuk</option>
                  <option value="CREDITABLE_PPN_IMPORT">PPN Impor Kreditabel</option>
                  <option value="PREPAID_PPH22">PPh 22 Dibayar Dimuka</option>
                  <option value="GOODS_RECEIVED">Barang Diterima</option>
                  <option value="COGS_RECOGNITION">Pengakuan HPP</option>
                </select>
                <input type="number" value={eventAmount} onChange={e => setEventAmount(e.target.value)} className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-200 font-mono tabular-nums" />
              </div>
              <button type="button" onClick={handleCheckDuplicateAndCreateEventDraft} className="w-full min-h-[40px] py-2 rounded-lg bg-sky-700 hover:bg-sky-800 text-white font-semibold cursor-pointer transition-colors">
                Cek Duplikasi &amp; Kirim Draft ke Jurnal Otomatis
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4 min-w-0">
            {selectedProject && (
              <>
                <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-mono font-bold text-sky-700">{selectedProject.projectNumber}</span>
                      <h3 className="text-base font-bold text-slate-900">{selectedProject.title}</h3>
                    </div>
                    <span className="px-2.5 py-1 rounded-md bg-sky-50 border border-sky-200 text-sky-900 font-semibold shrink-0">Tahap: {selectedProject.currentStage}</span>
                  </div>

                  {/* A.3 Approval Gate (CFO Review & Sole CEO Approval) */}
                  <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2.5">
                    <div className="font-bold text-slate-900 flex items-center gap-1.5">
                      <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>Otorisasi Tahap A.3 (`0001-FORM-FNC-003-IX-2026` — Least Privilege)</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => handleStageApproval('APPROVED', 'CFO')} className="min-h-[38px] px-3 py-1.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white font-semibold cursor-pointer transition-colors">
                        Review &amp; Setujui Finansial (CFO)
                      </button>
                      <button type="button" data-tour="proc-ceo-approve-btn" onClick={() => handleStageApproval('APPROVED', 'CEO')} className="min-h-[38px] px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold cursor-pointer transition-colors">
                        Persetujuan Final CEO (YA)
                      </button>
                      <button type="button" onClick={() => handleStageApproval('REJECTED_ON_HOLD', 'CEO')} className="min-h-[38px] px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold cursor-pointer transition-colors">
                        Tolak / Tangguhkan (CEO — TIDAK)
                      </button>
                    </div>
                    <div className="space-y-1 max-h-28 overflow-y-auto">
                      {selectedProject.approvals.map(a => (
                        <div key={a.id} className={`text-[11px] flex justify-between px-2 py-1 rounded ${a.isValid ? 'bg-white' : 'bg-rose-50 line-through text-rose-700'}`}>
                          <span><strong>{a.role}</strong> — {a.decision} ({a.actorName})</span>
                          <span>{a.isValid ? a.timestamp.slice(0, 16) : `Invalidated (${a.invalidatedByRevisionId})`}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Workflow Revision Loop SOP Sec 5.4b & 5.4c */}
                  <form onSubmit={handleRevisionLoop} className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
                    <div className="font-bold text-amber-950 flex items-center gap-1.5">
                      <RotateCcw className="w-4 h-4" />
                      <span>Workflow Revision &amp; Approval Loop (SOP Sec 5.4b / 5.4c)</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <select value={revSource} onChange={e => setRevSource(e.target.value as any)} className="px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white">
                        <option value="FINANCE_DIVISION">Kesalahan Divisi Keuangan -&gt; Kembali ke A.3 (Izin CFO)</option>
                        <option value="OTHER_DIVISION">Kesalahan Divisi Lain -&gt; Kembali ke A.2 (Izin Direksi)</option>
                      </select>
                      <input value={revReason} onChange={e => setRevReason(e.target.value)} placeholder="Alasan revisi spesifikasi / finansial" className="px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white" />
                    </div>
                    <button type="submit" className="px-3 py-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-bold cursor-pointer">
                      Ajukan Revisi Teraudit (Batalkan Approval Terdampak Tanpa Hapus Histori)
                    </button>
                    {selectedProject.revisions.length > 0 && (
                      <div className="text-[11px] text-amber-900 space-y-1 pt-1">
                        {selectedProject.revisions.map(rv => (
                          <div key={rv.id}>• {rv.fromStage} -&gt; {rv.toStage}: "{rv.reason}" ({rv.approvedBy})</div>
                        ))}
                      </div>
                    )}
                  </form>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: ADDITIONAL COSTS, QC & CLAIMS (FORM 002) */}
      {subTab === 'costs-claims' && selectedProject && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
          <form onSubmit={handleAddAdditionalCost} className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-2.5">
            <h2 className="text-sm font-black text-slate-900">Pengajuan Biaya Tambahan &amp; Klaim (B.5 / FORM 002)</h2>
            <select value={costCategory} onChange={e => setCostCategory(e.target.value as any)} className="w-full px-3 py-2 rounded-xl border border-slate-200">
              <option value="ADDITIONAL_FREIGHT">Biaya Pengiriman Tambahan</option>
              <option value="HANDLING">Biaya Handling</option>
              <option value="STORAGE">Biaya Penyimpanan / Demurrage</option>
              <option value="CLEARANCE">Biaya Clearance</option>
              <option value="REPAIR">Biaya Perbaikan</option>
              <option value="DAMAGE">Kerusakan Barang</option>
              <option value="SHORTAGE">Kekurangan Kuantitas</option>
              <option value="RETURN_SUPPLIER">Retur ke Supplier</option>
              <option value="WARRANTY">Garansi</option>
              <option value="INSURANCE_CLAIM">Klaim Asuransi</option>
              <option value="SUPPLIER_COMPENSATION">Kompensasi Supplier</option>
              <option value="OTHER">Biaya Tambahan Terbukti Lainnya</option>
            </select>
            <input value={costDesc} onChange={e => setCostDesc(e.target.value)} placeholder="Deskripsi Biaya / Kejadian QC" className="w-full px-3 py-2 rounded-xl border border-slate-200" />
            <input value={costReason} onChange={e => setCostReason(e.target.value)} placeholder="Alasan & Nomor Bukti Pendukung" className="w-full px-3 py-2 rounded-xl border border-slate-200" />
            <div className="grid grid-cols-2 gap-2">
              <input type="number" min="0" value={costProposed} onChange={e => setCostProposed(e.target.value)} placeholder="Biaya Diajukan (IDR)" className="px-3 py-2 rounded-xl border border-slate-200" />
              <input type="number" min="0" value={costActual} onChange={e => setCostActual(e.target.value)} placeholder="Biaya Terealisasi (IDR)" className="px-3 py-2 rounded-xl border border-slate-200" />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input type="number" min="0" value={claimProposed} onChange={e => setClaimProposed(e.target.value)} placeholder="Klaim Diajukan" className="px-2.5 py-2 rounded-xl border border-slate-200" />
              <input type="number" min="0" value={claimApproved} onChange={e => setClaimApproved(e.target.value)} placeholder="Klaim Disetujui" className="px-2.5 py-2 rounded-xl border border-slate-200" />
              <input type="number" min="0" value={claimReceived} onChange={e => setClaimReceived(e.target.value)} placeholder="Kompensasi Diterima" className="px-2.5 py-2 rounded-xl border border-slate-200" />
            </div>
            <label className="flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
              <input type="checkbox" checked={costToHpp} onChange={e => setCostToHpp(e.target.checked)} />
              <span>Memenuhi syarat kapitalisasi ke HPP (jika tidak, dicatat sebagai beban operasional/klaim terpisah)</span>
            </label>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer">
              + Simpan Catatan B.5
            </button>
          </form>

          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="text-sm font-black text-slate-900">Daftar Biaya Tambahan &amp; Pemisahan Status Klaim</h2>
            <p className="text-[11px] text-slate-500">Klaim yang disetujui tidak dihitung sebagai penerimaan kas sampai nominal kompensasi benar-benar diterima.</p>
            <div className="space-y-2">
              {selectedProject.additionalCosts.length === 0 ? (
                <div className="p-6 text-center text-slate-400 border border-dashed rounded-xl">
                  Nihil — sesuai SOP Sec 5.5c, FORM 002 wajib dikosongkan bila tidak ada kasus.
                </div>
              ) : (
                selectedProject.additionalCosts.map(c => (
                  <div key={c.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                    <div className="flex justify-between font-bold text-slate-900">
                      <span>[{c.category}] {c.description}</span>
                      <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[10px]">{c.approvalStatus}</span>
                    </div>
                    <div className="text-[11px] text-slate-600">
                      Diajukan: {formatRupiah(c.proposedAmountIdr)} · Disetujui: {formatRupiah(c.approvedAmountIdr)} · Terealisasi: <strong>{formatRupiah(c.actualIncurredIdr)}</strong>
                    </div>
                    <div className="text-[11px] text-emerald-800">
                      Klaim Diajukan: {formatRupiah(c.claimProposedIdr)} · Klaim Disetujui: {formatRupiah(c.claimApprovedIdr)} · <strong>Kompensasi Diterima: {formatRupiah(c.compensationReceivedIdr)}</strong>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: FIVE OFFICIAL COMPANY FORMS & IMMUTABLE SNAPSHOTS */}
      {subTab === 'forms' && selectedProject && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 text-xs">
          <div>
            <h2 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
              <FileCheck2 className="w-4 h-4 text-indigo-600" />
              <span>Digitalisasi 5 Formulir Resmi Perusahaan (`One Input, Multiple Outputs`)</span>
            </h2>
            <p className="text-[11px] text-slate-500">
              Seluruh formulir mengambil data dari proyek {selectedProject.projectNumber}. Menerbitkan snapshot membekukan versi historis sehingga perubahan master data tidak mengubah dokumen yang sudah terbit.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {OFFICIAL_FORMS.map(frm => {
              const latestSnap = [...selectedProject.issuedForms]
                .reverse()
                .find(f => f.formCode === frm.formNo);
              return (
                <div key={frm.formNo} className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between space-y-3">
                  <div>
                    <div className="font-mono text-[10px] font-bold text-indigo-700">{frm.formNo}</div>
                    <div className="font-black text-slate-900 mt-0.5">{frm.titleId}</div>
                    <div className="text-[11px] text-slate-500">{frm.titleEn} · Tahap {frm.stageCode}</div>
                    <div className="text-[10px] text-slate-600 mt-1">Penanggung Jawab: {frm.custodian}</div>
                    {latestSnap ? (
                      <div className="mt-2 px-2 py-1 rounded bg-emerald-100 text-emerald-900 text-[10px] font-bold">
                        Snapshot Terbit V{latestSnap.version}: {latestSnap.documentNumber}
                      </div>
                    ) : (
                      <div className="mt-2 px-2 py-1 rounded bg-amber-50 text-amber-800 text-[10px]">
                        Belum diterbitkan (mode pratinjau)
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleIssueFormSnapshot(frm.formNo as any)}
                      className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[10px] cursor-pointer"
                    >
                      Terbitkan Snapshot
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadOfficialFormHtml({
                          formCode: frm.formNo as any,
                          project: selectedProject,
                          companyName: settings.companyName,
                          snapshot: latestSnap
                        })
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3 h-3" /> HTML
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadOfficialFormXlsx({
                          formCode: frm.formNo as any,
                          project: selectedProject,
                          companyName: settings.companyName,
                          snapshot: latestSnap
                        })
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-800 font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3 h-3" /> XLSX
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 4: PURCHASE ORDERS & GRN (EXISTING FEATURE PRESERVED) */}
      {subTab === 'orders' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handleCreatePo} className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3 text-xs">
            <h2 className="text-sm font-bold text-slate-900">Buat Purchase Order (A.4 — Wajib Approval CEO)</h2>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Supplier / Vendor</label>
              <input type="text" list="procurement-vendors-list" value={poVendor} onChange={e => setPoVendor(e.target.value)} placeholder="Nama supplier..." className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              <datalist id="procurement-vendors-list">
                {vendorOptions.map(v => <option key={v.id} value={v.name} />)}
              </datalist>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input type="date" value={poDate} onChange={e => setPoDate(e.target.value)} className="px-2.5 py-2 rounded-xl border border-slate-200" />
              <select value={poPayment} onChange={e => setPoPayment(e.target.value as 'cash' | 'credit')} className="px-2 py-2 rounded-xl border border-slate-200 bg-white">
                <option value="credit">Utang (20001)</option>
                <option value="cash">Kas (10001)</option>
              </select>
              <input type="number" min="0" value={poPpn} onChange={e => setPoPpn(e.target.value)} className="px-2.5 py-2 rounded-xl border border-slate-200" />
            </div>
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
              <select value={selectedItemId || workspace.items[0]?.id || ''} onChange={e => setSelectedItemId(e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white">
                {workspace.items.length === 0 ? <option value="">Belum ada SKU</option> : workspace.items.map(it => <option key={it.id} value={it.id}>{it.sku} — {it.name}</option>)}
              </select>
              <div className="grid grid-cols-3 gap-2">
                <input type="number" min="1" value={lineQty} onChange={e => setLineQty(e.target.value)} placeholder="Qty" className="px-2.5 py-1.5 rounded-lg border border-slate-200" />
                <input type="number" min="0" value={lineCost} onChange={e => setLineCost(e.target.value)} placeholder="Harga/Unit" className="px-2.5 py-1.5 rounded-lg border border-slate-200" />
                <button type="button" onClick={handleAddPoLine} className="px-2.5 py-1.5 bg-indigo-50 text-indigo-700 font-bold rounded-lg border border-indigo-200 cursor-pointer">+ Baris</button>
              </div>
              {draftLines.map(dl => (
                <div key={dl.id} className="flex items-center justify-between bg-white px-2.5 py-1.5 rounded-lg border border-slate-200">
                  <span>{dl.sku} ({dl.qty} × {formatRupiah(dl.unitCost)})</span>
                  <button type="button" onClick={() => setDraftLines(p => p.filter(x => x.id !== dl.id))} className="text-rose-500 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              ))}
            </div>
            <button type="submit" data-tour="proc-po-submit-btn" className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl cursor-pointer">Terbitkan Purchase Order</button>
          </form>

          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Daftar Purchase Order &amp; Penerimaan GRN</h2>
            <div className="space-y-2.5">
              {workspace.orders.map(order => (
                <div key={order.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-bold text-slate-900">{order.poNumber}</span>
                      <span className="text-slate-500 ml-2">{order.vendorName}</span>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">{order.status}</span>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <div className="font-mono font-bold text-slate-900">Total: {formatRupiah(order.grandTotal)}</div>
                    <div className="flex flex-wrap gap-2">
                      {order.status === 'APPROVED' && (
                        <button type="button" onClick={() => handleReceiveGrn(order)} className="px-3 py-1.5 bg-sky-600 hover:bg-sky-700 text-white font-bold rounded-lg inline-flex items-center gap-1 cursor-pointer">
                          <Truck className="w-3.5 h-3.5" /> Terima Barang (GRN)
                        </button>
                      )}
                      {order.status === 'RECEIVED' && !order.postedTransactionId && (
                        <button type="button" disabled={postingPoId === order.id} onClick={() => handlePostPoToJournal(order)} className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg inline-flex items-center gap-1 cursor-pointer">
                          <BookOpen className="w-3.5 h-3.5" /> Posting ke Jurnal
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: MASTER SKU */}
      {subTab === 'inventory' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handleAddInventoryItem} className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3 text-xs">
            <h2 className="text-sm font-bold text-slate-900">Tambah SKU Barang / Material</h2>
            <input value={newSku} onChange={e => setNewSku(e.target.value)} placeholder="Kode SKU" className="w-full px-3 py-2 rounded-xl border border-slate-200" />
            <input value={newItemName} onChange={e => setNewItemName(e.target.value)} placeholder="Nama Barang" className="w-full px-3 py-2 rounded-xl border border-slate-200" />
            <div className="grid grid-cols-2 gap-2">
              <select value={newCategory} onChange={e => setNewCategory(e.target.value as any)} className="px-2.5 py-2 rounded-xl border border-slate-200">
                <option value="Material">Material</option>
                <option value="Sparepart">Sparepart</option>
                <option value="Perlengkapan">Perlengkapan</option>
                <option value="Barang Dagang">Barang Dagang</option>
              </select>
              <input value={newUnit} onChange={e => setNewUnit(e.target.value)} placeholder="Satuan" className="px-3 py-2 rounded-xl border border-slate-200" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input type="number" value={newReorder} onChange={e => setNewReorder(e.target.value)} placeholder="Batas Minimum" className="px-3 py-2 rounded-xl border border-slate-200" />
              <select value={newCoaCode} onChange={e => setNewCoaCode(e.target.value)} className="px-2.5 py-2 rounded-xl border border-slate-200">
                {inventoryAccountOptions.map(a => <option key={a.code} value={a.code}>{a.code} - {a.name}</option>)}
              </select>
            </div>
            <button type="submit" className="w-full py-2.5 bg-indigo-600 text-white font-bold rounded-xl cursor-pointer inline-flex items-center justify-center gap-1.5">
              <Plus className="w-4 h-4" /> Simpan Master SKU
            </button>
          </form>
          <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-5 overflow-x-auto text-xs">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-600 font-bold">
                  <th className="py-2 pr-3">SKU &amp; Nama</th>
                  <th className="py-2 pr-3">Akun COA</th>
                  <th className="py-2 pr-3 text-right">Stok</th>
                  <th className="py-2 pr-3 text-right">Moving Avg</th>
                  <th className="py-2 text-right">Nilai Aset</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {workspace.items.map(it => (
                  <tr key={it.id}>
                    <td className="py-2.5 pr-3"><strong>{it.sku}</strong> · {it.name}</td>
                    <td className="py-2.5 pr-3 font-mono">{it.inventoryAccountCode}</td>
                    <td className="py-2.5 pr-3 text-right font-bold">{it.stockQty} {it.unit}</td>
                    <td className="py-2.5 pr-3 text-right">{formatRupiah(it.movingAvgCost)}</td>
                    <td className="py-2.5 text-right font-bold text-emerald-700">{formatRupiah(it.stockQty * it.movingAvgCost)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 6: NON-AI QUOTATION PARSER & SUPPLIER COMPARISON */}
      {subTab === 'quotation' && (
        <div className="space-y-5 text-xs">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
            <h2 className="text-sm font-black text-slate-900">Perbandingan Penawaran Supplier (Cost &amp; Lead Time Benchmark)</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 font-bold">
                    <th className="py-2 px-3">Peringkat</th>
                    <th className="py-2 px-3">Supplier &amp; Negara Asal</th>
                    <th className="py-2 px-3 text-right">Harga/Unit (IDR)</th>
                    <th className="py-2 px-3 text-right">Logistik + Pajak Non-Kredit</th>
                    <th className="py-2 px-3 text-right">Total Landed Cost</th>
                    <th className="py-2 px-3 text-right">HPP/Unit</th>
                    <th className="py-2 px-3">Lead Time &amp; Terms</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {comparedSuppliers.map(q => (
                    <tr key={q.id} className={q.rank === 1 ? 'bg-emerald-50/50' : ''}>
                      <td className="py-2 px-3 font-black">{q.rank === 1 ? '#1 (Terhemat)' : `#${q.rank}`}</td>
                      <td className="py-2 px-3">
                        <input
                          value={q.supplierName}
                          onChange={e => setQuotesToCompare(prev => prev.map(x => x.id === q.id ? { ...x, supplierName: e.target.value } : x))}
                          className="font-bold bg-transparent border-b border-slate-200 focus:outline-hidden"
                        />
                        <div className="text-[10px] text-slate-500">{q.originCountry} · {q.qty} unit</div>
                      </td>
                      <td className="py-2 px-3 text-right font-mono">
                        <input
                          type="number"
                          value={q.unitPriceIdr}
                          onChange={e => setQuotesToCompare(prev => prev.map(x => x.id === q.id ? { ...x, unitPriceIdr: Number(e.target.value) || 0 } : x))}
                          className="w-24 text-right font-mono bg-white border border-slate-200 rounded px-1.5 py-0.5"
                        />
                      </td>
                      <td className="py-2 px-3 text-right font-mono">{formatRupiah(q.freightAndClearanceIdr + q.estimatedDutyAndTaxIdr)}</td>
                      <td className="py-2 px-3 text-right font-mono font-bold">{formatRupiah(q.totalLandedCostIdr)}</td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-emerald-700">{formatRupiah(q.landedUnitCostIdr)}</td>
                      <td className="py-2 px-3">{q.leadTimeDays} hari · {q.paymentTerms}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
            <div className="flex items-start gap-2.5">
              <ClipboardList className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-bold text-slate-900">Parser Quotation Supplier Terstruktur (Non-AI — 0 Kuota Groq)</h2>
                <p className="text-[11px] text-slate-500">Tempel teks penawaran format <code>Nama Barang, Qty, Harga Satuan</code>.</p>
              </div>
            </div>
            <textarea
              rows={3}
              value={quotationText}
              onChange={e => setQuotationText(e.target.value)}
              placeholder="Baut M12 Baja, 50, 15000&#10;Kabel NYM 3x2.5mm, 10, 420000"
              className="w-full p-3 rounded-xl border border-slate-200 font-mono text-xs"
            />
            <button type="button" onClick={() => setParsedQuotation(parseSimulatedQuotationText(quotationText))} className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl cursor-pointer">
              Analisis Baris Quotation
            </button>
            {parsedQuotation.length > 0 && (
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 font-bold">
                      <th className="py-2 px-3">Item</th>
                      <th className="py-2 px-3 text-right">Qty</th>
                      <th className="py-2 px-3 text-right">Harga</th>
                      <th className="py-2 px-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {parsedQuotation.map((row, idx) => (
                      <tr key={idx}>
                        <td className="py-2 px-3 font-semibold">{row.itemName}</td>
                        <td className="py-2 px-3 text-right font-mono">{row.qty}</td>
                        <td className="py-2 px-3 text-right font-mono">{formatRupiah(row.unitPrice)}</td>
                        <td className="py-2 px-3 text-right font-mono font-bold">{formatRupiah(row.lineTotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
