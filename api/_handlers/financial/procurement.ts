import { authenticateFinancialRequest } from '../../_lib/financialAuth.js';

export type ServerBusinessRole =
  | 'CEO'
  | 'CFO'
  | 'CTO'
  | 'COO'
  | 'APU'
  | 'FDS'
  | 'PTM'
  | 'INTERNAL_AUDITOR'
  | 'WAREHOUSE_MANAGER'
  | 'WAREHOUSE_STAFF'
  | 'SYSTEM_ADMIN';

/**
 * Menurunkan hak bisnis modul Procurement di server (Least Privilege):
 * - Role teknis `admin` HANYA mendapat `SYSTEM_ADMIN`, TIDAK otomatis mendapat kewenangan CEO/CFO.
 * - Mencegah pengguna biasa atau admin teknis melakukan approval pembelian CEO (`A.3`) via manipulasi request frontend.
 */
export function resolveServerBusinessRoles(dbUser: {
  role?: string;
  position?: string;
  isAuthority?: boolean;
}): ServerBusinessRole[] {
  const roles = new Set<ServerBusinessRole>();
  const pos = (dbUser.position || '').toLowerCase();

  if (dbUser.role === 'admin') roles.add('SYSTEM_ADMIN');
  if (pos.includes('ceo') || pos.includes('direktur utama') || pos.includes('president director')) roles.add('CEO');
  if (pos.includes('cfo') || pos.includes('direktur keuangan') || pos.includes('finance director')) roles.add('CFO');
  if (pos.includes('cto') || pos.includes('direktur teknik') || pos.includes('engineering')) roles.add('CTO');
  if (pos.includes('coo') || pos.includes('direktur operasional') || pos.includes('operation')) roles.add('COO');
  if (pos.includes('apu') || pos.includes('akuntan pajak') || pos.includes('tax accountant')) roles.add('APU');
  if (pos.includes('fds') || pos.includes('sekretariat') || pos.includes('billing')) roles.add('FDS');
  if (pos.includes('ptm') || pos.includes('pembelian') || pos.includes('procurement') || pos.includes('purchasing')) roles.add('PTM');
  if (pos.includes('auditor') || pos.includes('audit')) roles.add('INTERNAL_AUDITOR');
  if (pos.includes('manajer gudang') || pos.includes('warehouse manager')) roles.add('WAREHOUSE_MANAGER');
  else if (pos.includes('gudang') || pos.includes('warehouse') || pos.includes('logistik')) roles.add('WAREHOUSE_STAFF');

  if (dbUser.isAuthority && !roles.has('CFO') && !roles.has('CEO')) {
    roles.add('INTERNAL_AUDITOR');
  }
  return Array.from(roles);
}

export function authorizeProcurementAction(
  roles: ServerBusinessRole[],
  action: string
): { allowed: boolean; reason?: string } {
  const has = (...allowed: ServerBusinessRole[]) => allowed.some(r => roles.includes(r));

  switch (action) {
    case 'APPROVE_PURCHASE_CEO':
      return has('CEO')
        ? { allowed: true }
        : { allowed: false, reason: 'Otorisasi ditolak: hanya Direktur Utama (CEO) yang berwenang menyetujui/menolak pembelian final (SOP Sec 3.0 & 5.3). Administrator teknis tidak otomatis menjadi CEO.' };
    case 'REVIEW_FINANCE_CFO':
    case 'APPROVE_ADDITIONAL_COST':
    case 'APPROVE_TAX_ACTIVATION':
    case 'REVISE_FINANCE_A3':
    case 'ESCALATE_45D_CEO':
      return has('CFO')
        ? { allowed: true }
        : { allowed: false, reason: 'Otorisasi ditolak: tindakan ini memerlukan peran Direktur Keuangan (CFO).' };
    case 'REVISE_BOARD_A2':
      return has('CEO', 'CFO', 'CTO', 'COO')
        ? { allowed: true }
        : { allowed: false, reason: 'Otorisasi ditolak: revisi kesalahan non-keuangan kembali ke A.2 memerlukan persetujuan Direksi (CEO/CTO/COO/CFO).' };
    case 'EXECUTE_PURCHASE_PO':
      return has('PTM', 'CFO')
        ? { allowed: true }
        : { allowed: false, reason: 'Otorisasi ditolak: eksekusi PO dilakukan Tim Pembelian (PTm) atau CFO.' };
    case 'MANAGE_WAREHOUSE':
      return has('WAREHOUSE_MANAGER', 'COO', 'SYSTEM_ADMIN')
        ? { allowed: true }
        : { allowed: false, reason: 'Otorisasi ditolak: manajemen master gudang hanya untuk Manajer Gudang, COO, atau Admin Sistem.' };
    case 'DISPATCH_TRANSFER':
    case 'RECEIVE_TRANSFER':
      return has('WAREHOUSE_MANAGER', 'WAREHOUSE_STAFF', 'COO')
        ? { allowed: true }
        : { allowed: false, reason: 'Otorisasi ditolak: operasional transfer stok hanya untuk petugas/manajer gudang atau COO.' };
    case 'ISSUE_INVOICE_B6':
      return has('FDS', 'CFO')
        ? { allowed: true }
        : { allowed: false, reason: 'Otorisasi ditolak: penerbitan faktur penagihan (FORM 004) hanya untuk Fds atau CFO.' };
    case 'ISSUE_HANDOVER_B7':
      return has('PTM', 'CFO')
        ? { allowed: true }
        : { allowed: false, reason: 'Otorisasi ditolak: penerbitan serah terima tanggungjawab (FORM 005) hanya untuk PTm atau CFO.' };
    case 'UPSERT_PROJECT':
    case 'REGISTER_SOURCE_LINK':
      return has('CTO', 'COO', 'CFO', 'CEO', 'APU', 'FDS', 'PTM', 'SYSTEM_ADMIN')
        ? { allowed: true }
        : { allowed: false, reason: 'Otorisasi ditolak: pengguna tidak memiliki peran pengadaan yang terdaftar.' };
    default:
      return { allowed: false, reason: `Aksi procurement "${action}" tidak dikenal.` };
  }
}

export function validateBackendStageTransition(params: {
  fromStage: string;
  toStage: string;
  hasValidCeoApproval: boolean;
  errorSource?: 'FINANCE_DIVISION' | 'OTHER_DIVISION';
  reason?: string;
}): { valid: boolean; error?: string } {
  if (params.toStage === 'A.4' && !params.hasValidCeoApproval) {
    return {
      valid: false,
      error: 'SOP Sec 5.3/5.4: Pengadaan tidak dapat masuk tahap Pembelian (A.4) sebelum mendapat persetujuan CEO (YA) yang masih berlaku pada A.3.'
    };
  }
  if (params.errorSource === 'FINANCE_DIVISION' && params.toStage !== 'A.3') {
    return {
      valid: false,
      error: 'SOP Sec 5.4b: Revisi kesalahan divisi keuangan wajib kembali ke tahap A.3.'
    };
  }
  if (params.errorSource === 'OTHER_DIVISION' && params.toStage !== 'A.2') {
    return {
      valid: false,
      error: 'SOP Sec 5.4c: Revisi kesalahan divisi lain wajib kembali ke tahap A.2.'
    };
  }
  if (params.errorSource && !params.reason?.trim()) {
    return { valid: false, error: 'Alasan revisi wajib dicatat pada riwayat audit.' };
  }
  return { valid: true };
}

function isMissingSchemaError(errMsg: string): boolean {
  const m = (errMsg || '').toLowerCase();
  return m.includes('does not exist') || m.includes('could not find the table') || m.includes('schema cache');
}

export default async function handler(req: any, res: any) {
  const auth = await authenticateFinancialRequest(req, res);
  if (!auth) return;

  const { supabase, dbUser } = auth;
  const roles = resolveServerBusinessRoles(dbUser);
  const method = req.method?.toUpperCase();

  if (method === 'GET') {
    try {
      const [whRes, prjRes, stkRes, trRes, linkRes] = await Promise.all([
        supabase.from('procurement_warehouses').select('*').order('code'),
        supabase.from('procurement_projects').select('*').order('updated_at', { ascending: false }),
        supabase.from('procurement_warehouse_stocks').select('*'),
        supabase.from('procurement_transfers').select('*').order('dispatched_at', { ascending: false }).limit(200),
        supabase.from('procurement_source_links').select('*')
      ]);

      const err = whRes.error || prjRes.error || stkRes.error || trRes.error || linkRes.error;
      if (err) {
        if (isMissingSchemaError(err.message)) {
          return res.status(503).json({
            success: false,
            errorCode: 'PROCUREMENT_SCHEMA_NOT_READY',
            error: 'Tabel modul Procurement (Migrasi 013) belum terpasang di database Production.'
          });
        }
        throw new Error(err.message);
      }

      return res.status(200).json({
        success: true,
        businessRoles: roles,
        warehouses: whRes.data || [],
        projects: prjRes.data || [],
        warehouseStocks: stkRes.data || [],
        transfers: trRes.data || [],
        sourceLinks: linkRes.data || []
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Gagal memuat workspace procurement.' });
    }
  }

  if (method === 'POST') {
    const body = req.body || {};
    const action = String(body.action || '');
    const authCheck = authorizeProcurementAction(roles, action);
    if (!authCheck.allowed) {
      return res.status(403).json({
        success: false,
        errorCode: 'PROCUREMENT_FORBIDDEN',
        error: authCheck.reason
      });
    }

    try {
      if (action === 'DISPATCH_TRANSFER') {
        const { data, error } = await supabase.rpc('dispatch_warehouse_transfer_atomic', {
          p_transfer_id: body.transferId,
          p_transfer_no: body.transferNo,
          p_project_id: body.projectId || null,
          p_from_warehouse_id: body.fromWarehouseId,
          p_to_warehouse_id: body.toWarehouseId,
          p_sku: body.sku,
          p_item_name: body.itemName,
          p_qty: Number(body.qty),
          p_actor: dbUser.username,
          p_evidence_ref: body.evidenceRef || '',
          p_notes: body.notes || ''
        });
        if (error) {
          const status = isMissingSchemaError(error.message) ? 503 : 409;
          return res.status(status).json({ success: false, error: error.message });
        }
        return res.status(200).json({ success: true, result: data });
      }

      if (action === 'RECEIVE_TRANSFER') {
        const { data, error } = await supabase.rpc('receive_warehouse_transfer_atomic', {
          p_transfer_id: body.transferId,
          p_qty_received: Number(body.qtyReceived),
          p_actor: dbUser.username,
          p_notes: body.notes || ''
        });
        if (error) {
          const status = isMissingSchemaError(error.message) ? 503 : 409;
          return res.status(status).json({ success: false, error: error.message });
        }
        return res.status(200).json({ success: true, result: data });
      }

      if (action === 'UPSERT_PROJECT' || action === 'APPROVE_PURCHASE_CEO' || action === 'REVISE_FINANCE_A3' || action === 'REVISE_BOARD_A2') {
        const project = body.project;
        if (!project || !project.id || !project.projectNumber) {
          return res.status(400).json({ success: false, error: 'Payload proyek tidak lengkap.' });
        }
        const transitionCheck = validateBackendStageTransition({
          fromStage: body.fromStage || project.currentStage,
          toStage: project.currentStage,
          hasValidCeoApproval: Array.isArray(project.approvals)
            ? project.approvals.some((a: any) => a.role === 'CEO' && a.decision === 'APPROVED' && a.isValid)
            : false,
          errorSource: body.errorSource,
          reason: body.reason
        });
        if (!transitionCheck.valid) {
          return res.status(409).json({ success: false, error: transitionCheck.error });
        }

        const { error } = await supabase.from('procurement_projects').upsert({
          id: project.id,
          project_code: project.projectNumber,
          title: project.title,
          stage: project.currentStage,
          approval_status: project.approvals?.some((a: any) => a.role === 'CEO' && a.decision === 'APPROVED' && a.isValid)
            ? 'CEO_APPROVED'
            : 'PENDING',
          customer_name: project.customerName || '',
          supplier_name: project.supplierName || '',
          import_scheme: project.purchaseScope || 'DOMESTIC',
          currency: project.currency || 'IDR',
          exchange_rate: Number(project.exchangeRateIdr) || 1,
          data_json: project,
          updated_at: new Date().toISOString()
        });
        if (error) {
          const status = isMissingSchemaError(error.message) ? 503 : 400;
          return res.status(status).json({ success: false, error: error.message });
        }
        return res.status(200).json({ success: true, projectId: project.id });
      }

      if (action === 'MANAGE_WAREHOUSE') {
        const w = body.warehouse;
        if (!w || !w.id || !w.code || !w.name) {
          return res.status(400).json({ success: false, error: 'Data gudang tidak lengkap.' });
        }
        const { error } = await supabase.from('procurement_warehouses').upsert({
          id: w.id,
          code: w.code,
          name: w.name,
          address: w.address || '',
          pic_name: w.picName || '',
          contact_info: w.contactInfo || '',
          ownership_type: w.ownershipType || 'company_owned',
          storage_notes: w.storageNotes || '',
          is_active: w.isActive !== false,
          has_transaction_history: Boolean(w.hasTransactionHistory),
          updated_at: new Date().toISOString()
        });
        if (error) {
          const status = isMissingSchemaError(error.message) ? 503 : 400;
          return res.status(status).json({ success: false, error: error.message });
        }
        return res.status(200).json({ success: true, warehouseId: w.id });
      }

      if (action === 'REGISTER_SOURCE_LINK') {
        const { fingerprint, projectId, transactionId, refNumber } = body;
        if (!fingerprint || !projectId || !transactionId) {
          return res.status(400).json({ success: false, error: 'Parameter source_link tidak lengkap.' });
        }
        const { error } = await supabase.from('procurement_source_links').insert({
          id: `link-${Date.now()}`,
          source_fingerprint: String(fingerprint).trim(),
          project_id: projectId,
          transaction_id: transactionId,
          document_ref: refNumber || '',
          linked_by: dbUser.username
        });
        if (error) {
          const status = error.message.toLowerCase().includes('unique') ? 409 : 400;
          return res.status(status).json({ success: false, error: error.message });
        }
        return res.status(200).json({ success: true });
      }

      return res.status(400).json({ success: false, error: 'Aksi belum diimplementasikan di handler.' });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Gagal memproses permintaan procurement.' });
    }
  }

  res.setHeader('Allow', 'GET, POST');
  return res.status(405).json({ success: false, error: 'Method Not Allowed' });
}
