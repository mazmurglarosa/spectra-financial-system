/**
 * SPECTRA Official Five Procurement Forms Digital Generator (SOP 0001-SOP-FNC-CFO-IX-2026 Rev.1)
 *
 * Menghasilkan dokumen siap cetak (HTML/Print-PDF) & Excel (.xlsx) dari snapshot proyek tunggal
 * (`IssuedFormSnapshot` immutable atau preview proyek) dengan ketentuan mutlak:
 * - Memakai identitas resmi perusahaan dari `CompanySettings` + penomoran baku `0001-FORM-FNC-001..005-IX-2026`.
 * - Menggunakan mekanisme download aman (`triggerSafeBlobDownload`) yang sudah ada di SPECTRA.
 * - TIDAK PERNAH membuat tanda tangan / persetujuan pejabat secara otomatis!
 *   Kolom tanda tangan tampil kosong (atau mencatat status otorisasi riwayat manual yang diverifikasi).
 */

import { IssuedFormSnapshot, ProcurementProject } from '../services/procurementService';
import { triggerSafeBlobDownload } from './fileSecurity';

function escapeHtml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtIdr(val: number): string {
  return `Rp ${Math.round(Number(val) || 0).toLocaleString('id-ID')}`;
}

export function buildOfficialFormHtml(params: {
  formCode: IssuedFormSnapshot['formCode'];
  project: ProcurementProject;
  companyName: string;
  snapshot?: IssuedFormSnapshot;
}): string {
  const { formCode, project, companyName, snapshot } = params;
  const payload = snapshot?.frozenPayload || {};
  const entityName = payload.companyName || companyName || 'PT Nirwana Bhumi Energi';
  const docNo = snapshot?.documentNumber || `${formCode} (DRAFT PREVIEW)`;
  const dateStr = snapshot ? snapshot.issuedAt.slice(0, 10) : new Date().toISOString().slice(0, 10);
  const items: any[] = payload.items || project.items || [];
  const costs: any[] = payload.additionalCosts || project.additionalCosts || [];
  const inv = payload.invoice || project.invoice;
  const handover = payload.handoverDetails || project.handoverDetails;
  const est = payload.estimatedFinancials || {};
  const approvals: any[] = payload.approvalsAtIssue || project.approvals.filter(a => a.isValid);

  const formTitles: Record<IssuedFormSnapshot['formCode'], { id: string; en: string }> = {
    '0001-FORM-FNC-001-IX-2026': { id: 'FORMULIR PERENCANAAN AWAL', en: 'PRELIMINARY PLANNING FORM' },
    '0001-FORM-FNC-002-IX-2026': { id: 'FORMULIR PERSETUJUAN BIAYA TAMBAHAN', en: 'ADDITIONAL COSTS APPROVAL FORM' },
    '0001-FORM-FNC-003-IX-2026': { id: 'FORMULIR PERSETUJUAN PEMBELIAN', en: 'PURCHASING APPROVAL FORM' },
    '0001-FORM-FNC-004-IX-2026': { id: 'FAKTUR PENAGIHAN', en: 'INVOICE' },
    '0001-FORM-FNC-005-IX-2026': { id: 'SURAT PEMINDAHTANGANAN TANGGUNGJAWAB', en: 'LETTER OF TRANSFER OF RESPONSIBILITY' }
  };

  const statusTag = snapshot
    ? `<span style="background:#ecfdf5;color:#065f46;border:1px solid #a7f3d0;padding:2px 8px;border-radius:4px;font-size:11px;font-weight:700;">SNAPSHOT IMMUTABLE V${snapshot.version} (${escapeHtml(snapshot.issuedAt)})</span>`
    : `<span style="background:#fef3c7;color:#92400e;border:1px solid #fde68a;padding:2px 8px;border-radius:4px;font-size:11px;font-weight:700;">PRATINJAU DRAFT — BELUM DITERBITKAN</span>`;

  let bodyHtml = '';

  if (formCode === '0001-FORM-FNC-001-IX-2026') {
    bodyHtml = `
      <table class="meta-table">
        <tr><td><strong>Project ID:</strong> ${escapeHtml(payload.projectNumber || project.projectNumber)}</td><td><strong>Customer:</strong> ${escapeHtml(payload.customerName || project.customerName || '-')}</td></tr>
        <tr><td><strong>Supplier:</strong> ${escapeHtml(payload.supplierName || project.supplierName || '-')}</td><td><strong>Skema / Kurs:</strong> ${escapeHtml(payload.purchaseScope || project.purchaseScope)} | ${escapeHtml(payload.currency || project.currency)} = ${fmtIdr(payload.exchangeRateIdr || project.exchangeRateIdr)}</td></tr>
      </table>
      <table class="data-table">
        <thead><tr><th>No</th><th>Item / Spesifikasi &amp; HS Code</th><th>Qty</th><th>Unit Price (Asal)</th><th>Total (IDR)</th><th>Est. Harga Jual/Unit</th></tr></thead>
        <tbody>
          ${items.map((it, idx) => `<tr>
            <td style="text-align:center;">${idx + 1}</td>
            <td><strong>${escapeHtml(it.itemName)}</strong><br><small>${escapeHtml(it.specification || '')} | HS: ${escapeHtml(it.hsCode || '-')}</small></td>
            <td style="text-align:right;">${it.qty} ${escapeHtml(it.unit)}</td>
            <td style="text-align:right;">${it.unitPriceForeign}</td>
            <td style="text-align:right;">${fmtIdr((it.qty || 0) * (it.unitPriceIdr || 0))}</td>
            <td style="text-align:right;">${fmtIdr(it.sellingUnitPriceIdr || 0)}</td>
          </tr>`).join('')}
        </tbody>
      </table>
      <table class="meta-table" style="margin-top:12px;">
        <tr><td><strong>Nilai Kontrak (Pre-PPN):</strong> ${fmtIdr(est.contractValueExclPpn ?? project.estimatedContractExclPpnIdr)}</td><td><strong>Estimasi HPP Total:</strong> ${fmtIdr(est.estimatedHpp ?? project.estimatedHppIdr)}</td></tr>
        <tr><td><strong>Estimasi Kebutuhan Modal:</strong> ${fmtIdr(est.capitalNeedEstimate ?? project.estimatedCapitalNeedIdr)}</td><td><strong>Estimasi Laba Kotor:</strong> ${fmtIdr(est.estimatedGrossProfit ?? (project.estimatedContractExclPpnIdr - project.estimatedHppIdr))} (${est.estimatedMarginPercent ?? 0}%)</td></tr>
      </table>
      <table class="sig-table">
        <tr><th>Diajukan (CTO / COO)</th><th>Ditinjau Pajak (ApU / CTO)</th><th>Disetujui Keuangan (CFO)</th></tr>
        <tr><td class="sig-box"></td><td class="sig-box"></td><td class="sig-box"></td></tr>
        <tr><td>Tanggal: ..........................</td><td>Tanggal: ..........................</td><td>Tanggal: ..........................</td></tr>
      </table>`;
  } else if (formCode === '0001-FORM-FNC-002-IX-2026') {
    const isBlank = costs.length === 0;
    bodyHtml = `
      <table class="meta-table">
        <tr><td><strong>Original Project / PO:</strong> ${escapeHtml(project.projectNumber)}</td><td><strong>Tanggal:</strong> ${dateStr}</td></tr>
        <tr><td><strong>Status SOP Sec 5.5c:</strong> ${isBlank ? 'NIHIL — Wajib Dikosongkan karena tidak ada biaya tambahan/kerusakan' : `${costs.length} Item Penyesuaian / Klaim`}</td><td><strong>Audit Internal:</strong> Di bawah pengawasan Auditor Internal</td></tr>
      </table>
      <table class="data-table">
        <thead><tr><th>No</th><th>Kategori &amp; Deskripsi</th><th>Alasan Variasi</th><th>Diajukan (IDR)</th><th>Disetujui (IDR)</th><th>Klaim Disetujui</th><th>Kompensasi Diterima</th><th>Status</th></tr></thead>
        <tbody>
          ${isBlank
            ? '<tr><td colspan="8" style="text-align:center;padding:24px;color:#64748b;">— FORMULIR DIKOSONGKAN SESUAI SOP SEC 5.5c (TIDAK ADA KASUS BIAYA TAMBAHAN / KLAIM) —</td></tr>'
            : costs.map((c, idx) => `<tr>
              <td style="text-align:center;">${idx + 1}</td>
              <td><strong>${escapeHtml(c.category)}</strong><br><small>${escapeHtml(c.description)}</small></td>
              <td>${escapeHtml(c.reason)}</td>
              <td style="text-align:right;">${fmtIdr(c.proposedAmountIdr)}</td>
              <td style="text-align:right;">${fmtIdr(c.approvedAmountIdr)}</td>
              <td style="text-align:right;">${fmtIdr(c.claimApprovedIdr)}</td>
              <td style="text-align:right;">${fmtIdr(c.compensationReceivedIdr)}</td>
              <td>${escapeHtml(c.approvalStatus)}</td>
            </tr>`).join('')}
        </tbody>
      </table>
      <table class="sig-table">
        <tr><th>Project Manager (COO)</th><th>Corrector (CTO) &amp; PTm</th><th>Director Approval (CFO) &amp; Internal Auditor</th></tr>
        <tr><td class="sig-box"></td><td class="sig-box"></td><td class="sig-box"></td></tr>
        <tr><td>Tanggal: ..........................</td><td>Tanggal: ..........................</td><td>Tanggal: ..........................</td></tr>
      </table>`;
  } else if (formCode === '0001-FORM-FNC-003-IX-2026') {
    const ceoApproved = approvals.find(a => a.role === 'CEO');
    bodyHtml = `
      <table class="meta-table">
        <tr><td><strong>PR / Project Reference:</strong> ${escapeHtml(project.projectNumber)}</td><td><strong>Supplier:</strong> ${escapeHtml(payload.supplierName || project.supplierName)}</td></tr>
        <tr><td><strong>Review Finansial CFO:</strong> ${approvals.some(a => a.role === 'CFO' && a.decision === 'APPROVED') ? 'TERCATAT DI SISTEM' : 'MENUNGGU'}</td><td><strong>Keputusan Eksekutif CEO:</strong> ${ceoApproved ? ceoApproved.decision : 'MENUNGGU OTORISASI CEO'}</td></tr>
      </table>
      <table class="data-table">
        <thead><tr><th>No</th><th>Deskripsi Item</th><th>Qty</th><th>UoM</th><th>Harga Unit (IDR)</th><th>Subtotal (IDR)</th></tr></thead>
        <tbody>
          ${items.map((it, idx) => `<tr>
            <td style="text-align:center;">${idx + 1}</td>
            <td>${escapeHtml(it.itemName)}</td>
            <td style="text-align:right;">${it.qty}</td>
            <td style="text-align:center;">${escapeHtml(it.unit)}</td>
            <td style="text-align:right;">${fmtIdr(it.unitPriceIdr)}</td>
            <td style="text-align:right;">${fmtIdr((it.qty || 0) * (it.unitPriceIdr || 0))}</td>
          </tr>`).join('')}
        </tbody>
      </table>
      <p style="font-size:12px;margin-top:8px;"><strong>Ringkasan Kelayakan:</strong> Kontrak ${fmtIdr(project.estimatedContractExclPpnIdr)} | Est. HPP ${fmtIdr(project.estimatedHppIdr)} | Kebutuhan Dana ${fmtIdr(project.estimatedCapitalNeedIdr)}</p>
      <table class="sig-table">
        <tr><th>Goods Controller (COO)</th><th>Procurement Controller (CTO)</th><th>Finance Controller (CFO)</th><th>Executive Approval (CEO) — YA / TIDAK</th></tr>
        <tr><td class="sig-box"></td><td class="sig-box"></td><td class="sig-box"></td><td class="sig-box"></td></tr>
        <tr><td>Tanggal: .............</td><td>Tanggal: .............</td><td>Tanggal: .............</td><td>Tanggal: .............</td></tr>
      </table>`;
  } else if (formCode === '0001-FORM-FNC-004-IX-2026') {
    const subtotal = inv?.subtotalExclPpnIdr ?? project.estimatedContractExclPpnIdr;
    const tax = inv?.ppnOutputIdr ?? Math.round(subtotal * 0.11);
    const total = inv?.totalReceivableIdr ?? subtotal + tax;
    bodyHtml = `
      <table class="meta-table">
        <tr><td><strong>Bill To:</strong><br>${escapeHtml(payload.customerName || project.customerName)}<br><small>${escapeHtml(payload.customerAddress || project.customerAddress || '-')}</small></td>
        <td><strong>Invoice No:</strong> ${escapeHtml(inv?.invoiceNo || `INV-${project.projectNumber}`)}<br><strong>Ref. Proyek:</strong> ${escapeHtml(project.projectNumber)}<br><strong>Jatuh Tempo:</strong> ${escapeHtml(inv?.dueDate || '-')}</td></tr>
      </table>
      <table class="data-table">
        <thead><tr><th>No</th><th>Deskripsi Barang / Penyerahan</th><th>Qty</th><th>Subtotal (Pre-PPN)</th><th>PPN (${inv?.ppnRatePercent ?? 11}%)</th><th>Total Tagihan</th></tr></thead>
        <tbody>
          ${items.map((it, idx) => {
            const lineAmt = (it.qty || 0) * (it.sellingUnitPriceIdr || 0);
            const lineTax = Math.round(lineAmt * ((inv?.ppnRatePercent ?? 11) / 100));
            return `<tr>
              <td style="text-align:center;">${idx + 1}</td>
              <td>${escapeHtml(it.itemName)}</td>
              <td style="text-align:right;">${it.qty} ${escapeHtml(it.unit)}</td>
              <td style="text-align:right;">${fmtIdr(lineAmt)}</td>
              <td style="text-align:right;">${fmtIdr(lineTax)}</td>
              <td style="text-align:right;">${fmtIdr(lineAmt + lineTax)}</td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
      <div style="text-align:right;margin-top:12px;font-size:13px;">
        <div>Subtotal (Pendapatan Sebelum PPN): <strong>${fmtIdr(subtotal)}</strong></div>
        <div>PPN Keluaran: <strong>${fmtIdr(tax)}</strong></div>
        <div style="font-size:16px;margin-top:4px;">TOTAL DUE: <strong>${fmtIdr(total)}</strong></div>
      </div>
      <table class="sig-table">
        <tr><th>Diterbitkan Oleh (Fds)</th><th>Disetujui (CFO)</th></tr>
        <tr><td class="sig-box"></td><td class="sig-box"></td></tr>
      </table>`;
  } else {
    bodyHtml = `
      <p style="font-size:12px;">Dokumen ini merupakan konfirmasi resmi pemindahtanganan barang, dokumen kelengkapan, serta tanggung jawab operasional dan pemeliharaan untuk proyek <strong>${escapeHtml(project.projectNumber)}</strong>.</p>
      <table class="meta-table">
        <tr><td><strong>Referensi Proyek / Kontrak:</strong> ${escapeHtml(project.projectNumber)}</td><td><strong>Tanggal Serah Terima:</strong> ${escapeHtml(handover?.transferDate || dateStr)}</td></tr>
        <tr><td><strong>Diserahkan Oleh (Sender):</strong> ${escapeHtml(handover?.senderName || entityName)}</td><td><strong>Diterima Oleh (Receiver):</strong> ${escapeHtml(handover?.receiverName || project.customerName || '-')}</td></tr>
        <tr><td colspan="2"><strong>Lokasi Penyerahan:</strong> ${escapeHtml(handover?.location || project.customerAddress || '-')}</td></tr>
      </table>
      <table class="data-table">
        <thead><tr><th>No</th><th>Item / Deliverables</th><th>Qty</th><th>Kondisi</th><th>Keterangan</th></tr></thead>
        <tbody>
          ${items.map((it, idx) => `<tr>
            <td style="text-align:center;">${idx + 1}</td>
            <td>${escapeHtml(it.itemName)} (${escapeHtml(it.sku)})</td>
            <td style="text-align:right;">${it.qty} ${escapeHtml(it.unit)}</td>
            <td>${escapeHtml(handover?.itemCondition || 'BAIK / SESUAI SPESIFIKASI')}</td>
            <td>Disertai dokumen BAST &amp; garansi sesuai kontrak</td>
          </tr>`).join('')}
        </tbody>
      </table>
      <p style="font-size:11px;color:#334155;margin-top:12px;">Dengan menandatangani dokumen ini secara sah, Penerima mengonfirmasi barang/dokumen di atas telah diterima sesuai kondisi tercantum dan bertanggung jawab penuh atas pengoperasian dan pemeliharaan selanjutnya.</p>
      <table class="sig-table">
        <tr><th>Handed Over By (${escapeHtml(entityName)} — PTm / CFO)</th><th>Received By (${escapeHtml(project.customerName || 'Pelanggan')})</th></tr>
        <tr><td class="sig-box"></td><td class="sig-box"></td></tr>
        <tr><td>Nama &amp; Tanggal: ....................................</td><td>Nama &amp; Tanggal: ....................................</td></tr>
      </table>`;
  }

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(formCode)} — ${escapeHtml(project.projectNumber)}</title>
<style>
  body { font-family: Arial, Helvetica, sans-serif; margin: 24px; color: #0f172a; font-size: 12px; }
  .header { border: 2px solid #0f172a; padding: 12px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; }
  .meta-table, .data-table, .sig-table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  .meta-table td { border: 1px solid #cbd5e1; padding: 6px 8px; font-size: 11px; }
  .data-table th, .data-table td { border: 1px solid #334155; padding: 6px 8px; font-size: 11px; }
  .data-table th { background: #f1f5f9; text-align: left; }
  .sig-table { margin-top: 22px; }
  .sig-table th, .sig-table td { border: 1px solid #94a3b8; padding: 6px; font-size: 11px; text-align: center; }
  .sig-box { height: 64px; }
  .note { margin-top: 14px; font-size: 10px; color: #475569; border-top: 1px dashed #cbd5e1; padding-top: 6px; }
</style>
</head>
<body>
  <div class="header">
    <div>
      <div style="font-size:10px;font-weight:700;color:#475569;letter-spacing:1px;">${escapeHtml(entityName)} — DIVISI KEUANGAN</div>
      <div style="font-size:15px;font-weight:900;">${formTitles[formCode].id}</div>
      <div style="font-size:11px;color:#475569;">${formTitles[formCode].en}</div>
    </div>
    <div style="text-align:right;">
      <div><strong>No. Dokumen:</strong> ${escapeHtml(docNo)}</div>
      <div><strong>Kode SOP:</strong> ${escapeHtml(formCode)}</div>
      <div><strong>Tanggal:</strong> ${escapeHtml(dateStr)}</div>
      <div style="margin-top:4px;">${statusTag}</div>
    </div>
  </div>
  ${bodyHtml}
  <div class="note">Dokumen digital dihasilkan dari Single Project ID <strong>${escapeHtml(project.projectNumber)}</strong> (0001-SOP-FNC-CFO-IX-2026 Rev.1). Kolom tanda tangan sengaja dibiarkan kosong hingga ditandatangani/disetujui pejabat berwenang secara sah.</div>
</body>
</html>`;
}

export function downloadOfficialFormHtml(params: {
  formCode: IssuedFormSnapshot['formCode'];
  project: ProcurementProject;
  companyName: string;
  snapshot?: IssuedFormSnapshot;
}): void {
  const html = buildOfficialFormHtml(params);
  const safeProj = params.project.projectNumber.replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeForm = params.formCode.replace(/[^a-zA-Z0-9_-]/g, '_');
  triggerSafeBlobDownload(html, 'text/html;charset=utf-8;', `${safeForm}_${safeProj}.html`);
}

export async function downloadOfficialFormXlsx(params: {
  formCode: IssuedFormSnapshot['formCode'];
  project: ProcurementProject;
  companyName: string;
  snapshot?: IssuedFormSnapshot;
}): Promise<void> {
  const ExcelMod: any = await import('exceljs');
  const ExcelLib = ExcelMod.default || ExcelMod;
  const wb = new ExcelLib.Workbook();
  const ws = wb.addWorksheet(params.formCode.slice(0, 31));
  const payload = params.snapshot?.frozenPayload || {};
  const entityName = payload.companyName || params.companyName;
  const items: any[] = payload.items || params.project.items || [];

  ws.addRow([entityName, 'FINANCE DIVISION PROCEDURE FORM', 'Doc. No:', params.snapshot?.documentNumber || params.formCode]);
  ws.addRow(['Project ID:', params.project.projectNumber, 'Date:', params.snapshot?.issuedAt?.slice(0, 10) || new Date().toISOString().slice(0, 10)]);
  ws.addRow(['Customer:', payload.customerName || params.project.customerName, 'Supplier:', payload.supplierName || params.project.supplierName]);
  ws.addRow([]);

  if (params.formCode === '0001-FORM-FNC-002-IX-2026') {
    ws.addRow(['No.', 'Kategori', 'Deskripsi', 'Alasan', 'Diajukan', 'Disetujui', 'Terealisasi', 'Klaim Diajukan', 'Klaim Disetujui', 'Kompensasi Diterima']);
    const costs: any[] = payload.additionalCosts || params.project.additionalCosts || [];
    if (costs.length === 0) {
      ws.addRow(['-', 'NIHIL sesuai SOP Sec 5.5c (Formulir Wajib Dikosongkan)', '-', 0, 0, 0, 0, 0, 0, 0]);
    } else {
      costs.forEach((c, idx) =>
        ws.addRow([
          idx + 1,
          c.category,
          c.description,
          c.reason,
          c.proposedAmountIdr,
          c.approvedAmountIdr,
          c.actualIncurredIdr,
          c.claimProposedIdr,
          c.claimApprovedIdr,
          c.compensationReceivedIdr
        ])
      );
    }
  } else {
    ws.addRow(['No.', 'SKU', 'Item / Description', 'HS Code', 'Qty', 'Unit', 'Unit Price (IDR)', 'Line Cost Total (IDR)']);
    items.forEach((it, idx) =>
      ws.addRow([idx + 1, it.sku, it.itemName, it.hsCode, it.qty, it.unit, it.unitPriceIdr, (it.qty || 0) * (it.unitPriceIdr || 0)])
    );
  }

  ws.addRow([]);
  ws.addRow(['Catatan Otorisasi:', 'Kolom tanda tangan pejabat tidak dibuat otomatis oleh sistem; cetak untuk pengesahan sah sesuai SOP.']);

  const buf = await wb.xlsx.writeBuffer();
  const safeProj = params.project.projectNumber.replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeForm = params.formCode.replace(/[^a-zA-Z0-9_-]/g, '_');
  triggerSafeBlobDownload(
    buf as ArrayBuffer,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    `${safeForm}_${safeProj}.xlsx`
  );
}
