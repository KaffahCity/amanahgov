import { BlockchainBlock, BlockchainTransaction, Complaint, PillarType } from '../types';
import { VerificationResult } from '../services/blockchain';

export type CsvDatasetType = 'combined' | 'complaints' | 'transactions' | 'summary';
export type CsvDelimiter = ',' | ';';

export interface CsvExportOptions {
  datasetType: CsvDatasetType;
  delimiter: CsvDelimiter;
  includeBom: boolean;
  includeHeader: boolean;
}

export interface CsvExportResult {
  filename: string;
  rowCount: number;
  columnCount: number;
  byteSize: number;
  datasetType: CsvDatasetType;
}

/**
 * RFC 4180 CSV cell escaping with formula-injection protection
 * for safe opening in Microsoft Excel, Google Sheets, and BI tools.
 */
function escapeCsvCell(value: unknown, delimiter: CsvDelimiter): string {
  if (value === null || value === undefined) return '';
  let str = String(value);

  // Guard against spreadsheet formula injection (CWE-1236)
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }

  // Normalize line breaks inside cells
  str = str.replace(/\r?\n/g, ' ');

  const needsQuoting =
    str.includes(delimiter) || str.includes('"') || str.includes('\n') || str.includes('\r');

  if (needsQuoting) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildCsvString(
  headers: string[],
  rows: Array<Array<unknown>>,
  options: Pick<CsvExportOptions, 'delimiter' | 'includeBom' | 'includeHeader'>
): string {
  const lines: string[] = [];
  if (options.includeHeader) {
    lines.push(headers.map((h) => escapeCsvCell(h, options.delimiter)).join(options.delimiter));
  }
  for (const row of rows) {
    lines.push(row.map((cell) => escapeCsvCell(cell, options.delimiter)).join(options.delimiter));
  }
  const content = lines.join('\r\n');
  return options.includeBom ? `\uFEFF${content}` : content;
}

function triggerCsvDownload(filename: string, csvContent: string): number {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return blob.size;
}

export function consolidateTransactions(
  transactions: BlockchainTransaction[],
  blocks: BlockchainBlock[]
): BlockchainTransaction[] {
  const map = new Map<string, BlockchainTransaction>();
  blocks.forEach((block) => {
    block.transactions.forEach((tx) => {
      map.set(tx.txId, tx);
    });
  });
  transactions.forEach((tx) => {
    if (!map.has(tx.txId)) {
      map.set(tx.txId, tx);
    }
  });
  return Array.from(map.values()).sort((a, b) => {
    const tA = new Date(a.timestamp).getTime() || 0;
    const tB = new Date(b.timestamp).getTime() || 0;
    return tB - tA;
  });
}

function formatDateIsoSafe(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toISOString();
}

function formatDateLocal(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('id-ID', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function buildComplaintsCsvTable(complaints: Complaint[]) {
  const headers = [
    'ID_Tiket',
    'Tanggal_Dibuat_ISO',
    'Tanggal_Dibuat_Lokal',
    'Tanggal_Diperbarui_Lokal',
    'Nama_Pelapor',
    'NIK_Tersamarkan',
    'Kategori_Aduan',
    'Judul_Aduan',
    'Deskripsi',
    'Lokasi',
    'Kecamatan',
    'Latitude',
    'Longitude',
    'Urgensi',
    'Status_Penanganan',
    'OPD_Penanggung_Jawab',
    'Nama_Petugas',
    'Target_SLA_Jam',
    'Durasi_Aktual_Jam',
    'Selisih_SLA_Jam',
    'Rasio_SLA_Persen',
    'Kepatuhan_SLA',
    'Rating_Warga',
    'Ulasan_Warga',
    'Jumlah_Langkah_Timeline',
    'Tinggi_Blok',
    'Hash_Transaksi',
  ];

  const rows = complaints.map((c) => {
    const diffHours = Number((c.slaTargetHours - c.elapsedHours).toFixed(2));
    const ratioPct =
      c.slaTargetHours > 0 ? Math.round((c.elapsedHours / c.slaTargetHours) * 100) : 0;
    const isCompliant = c.elapsedHours <= c.slaTargetHours ? 'Sesuai SLA' : 'Melebihi SLA';

    return [
      c.id,
      formatDateIsoSafe(c.createdAt),
      formatDateLocal(c.createdAt),
      formatDateLocal(c.updatedAt),
      c.citizenName,
      c.citizenNikMasked,
      c.category,
      c.title,
      c.description,
      c.location,
      c.coordinates?.districtName || '',
      c.coordinates?.lat ?? '',
      c.coordinates?.lng ?? '',
      c.urgency,
      c.status.replace(/_/g, ' '),
      c.assignedDepartment,
      c.officerName,
      c.slaTargetHours,
      c.elapsedHours,
      diffHours,
      ratioPct,
      isCompliant,
      c.rating ?? '',
      c.feedback || '',
      c.timeline.length,
      c.blockHeight,
      c.txHash,
    ];
  });

  return { headers, rows };
}

export function buildTransactionsCsvTable(
  transactions: BlockchainTransaction[],
  blocks: BlockchainBlock[],
  lastAuditResult: VerificationResult | null,
  isTampered: boolean
) {
  const allTxs = consolidateTransactions(transactions, blocks);
  const blockMap = new Map<number, BlockchainBlock>();
  blocks.forEach((b) => blockMap.set(b.blockHeight, b));

  const headers = [
    'ID_Transaksi',
    'Waktu_ISO',
    'Waktu_Lokal',
    'Jenis_Transaksi',
    'Judul_Transaksi',
    'Nominal_IDR',
    'Bebas_Biaya_Rp0',
    'Penerima',
    'Petugas_Otorisasi',
    'Instansi',
    'Pilar_Profetik',
    'Status_Audit_Tx',
    'Terindikasi_Manipulasi',
    'Tinggi_Blok',
    'Node_Validator',
    'Hash_Blok',
    'Status_Integritas_Blok',
    'Hash_Transaksi',
    'Payload_JSON',
  ];

  const rows = allTxs.map((tx) => {
    const blk = blockMap.get(tx.blockHeight);
    const verification = lastAuditResult?.blockVerifications.find(
      (v) => v.blockHeight === tx.blockHeight
    );
    const blockStatus = verification
      ? verification.isValid
        ? 'VALID'
        : 'ANOMALI'
      : blk?.integrityStatus || (isTampered ? 'PERLU_CEK' : 'VALID');
    const amountNum = tx.amount ?? 0;

    return [
      tx.txId,
      formatDateIsoSafe(tx.timestamp),
      formatDateLocal(tx.timestamp),
      tx.type,
      tx.title,
      amountNum,
      amountNum === 0 ? 'Ya' : 'Tidak',
      tx.recipient,
      tx.officer,
      tx.agency,
      tx.pilar,
      tx.status,
      tx.isTampered ? 'Ya' : 'Tidak',
      tx.blockHeight,
      blk?.validatorNode || '',
      blk?.blockHash || '',
      blockStatus,
      tx.txHash,
      JSON.stringify(tx.dataPayload || {}),
    ];
  });

  return { headers, rows };
}

export function buildCombinedCsvTable(
  complaints: Complaint[],
  transactions: BlockchainTransaction[],
  blocks: BlockchainBlock[],
  lastAuditResult: VerificationResult | null,
  isTampered: boolean
) {
  const allTxs = consolidateTransactions(transactions, blocks);
  const blockMap = new Map<number, BlockchainBlock>();
  blocks.forEach((b) => blockMap.set(b.blockHeight, b));

  const headers = [
    'Jenis_Rekord',
    'ID_Rekord',
    'Waktu_ISO',
    'Waktu_Lokal',
    'Judul',
    'Kategori_Atau_Jenis',
    'Pihak_Terkait_Masked',
    'Instansi_OPD',
    'Petugas',
    'Urgensi_Atau_Pilar',
    'Status',
    'Target_SLA_Jam',
    'Durasi_Aktual_Jam',
    'Kepatuhan_SLA',
    'Nominal_IDR',
    'Rating_Warga',
    'Tinggi_Blok',
    'Status_Integritas_Blok',
    'Hash_Transaksi',
  ];

  const rows: Array<Array<unknown>> = [];

  for (const c of complaints) {
    const verification = lastAuditResult?.blockVerifications.find(
      (v) => v.blockHeight === c.blockHeight
    );
    const blkStatus = verification
      ? verification.isValid
        ? 'VALID'
        : 'ANOMALI'
      : isTampered
      ? 'PERLU_CEK'
      : 'VALID';

    rows.push([
      'PENGADUAN',
      c.id,
      formatDateIsoSafe(c.createdAt),
      formatDateLocal(c.createdAt),
      c.title,
      c.category,
      `${c.citizenName} (${c.citizenNikMasked})`,
      c.assignedDepartment,
      c.officerName,
      c.urgency,
      c.status.replace(/_/g, ' '),
      c.slaTargetHours,
      c.elapsedHours,
      c.elapsedHours <= c.slaTargetHours ? 'Sesuai SLA' : 'Melebihi SLA',
      0,
      c.rating ?? '',
      c.blockHeight,
      blkStatus,
      c.txHash,
    ]);
  }

  for (const tx of allTxs) {
    const blk = blockMap.get(tx.blockHeight);
    const verification = lastAuditResult?.blockVerifications.find(
      (v) => v.blockHeight === tx.blockHeight
    );
    const blkStatus = verification
      ? verification.isValid
        ? 'VALID'
        : 'ANOMALI'
      : blk?.integrityStatus || (isTampered ? 'PERLU_CEK' : 'VALID');

    rows.push([
      'TRANSAKSI_BLOCKCHAIN',
      tx.txId,
      formatDateIsoSafe(tx.timestamp),
      formatDateLocal(tx.timestamp),
      tx.title,
      tx.type,
      tx.recipient,
      tx.agency,
      tx.officer,
      tx.pilar,
      tx.status,
      '',
      '',
      '',
      tx.amount ?? 0,
      '',
      tx.blockHeight,
      blkStatus,
      tx.txHash,
    ]);
  }

  return { headers, rows };
}

export function buildSummaryCsvTable(
  complaints: Complaint[],
  transactions: BlockchainTransaction[],
  blocks: BlockchainBlock[],
  lastAuditResult: VerificationResult | null,
  isTampered: boolean
) {
  const allTxs = consolidateTransactions(transactions, blocks);
  const headers = [
    'Bagian',
    'Dimensi',
    'Jumlah_Entri',
    'Jumlah_Selesai_Atau_Valid',
    'Persen_SLA_Atau_Capaian',
    'Rata_Rata_Durasi_Jam',
    'Total_Nominal_IDR',
    'Keterangan',
  ];

  const rows: Array<Array<unknown>> = [];

  // Executive KPIs
  const resolved = complaints.filter((c) => c.status === 'Selesai_Teruji').length;
  const onTime = complaints.filter((c) => c.elapsedHours <= c.slaTargetHours).length;
  const totalFunds = allTxs.reduce((sum, t) => sum + (t.amount || 0), 0);
  const avgElapsed =
    complaints.length > 0
      ? Number(
          (complaints.reduce((sum, c) => sum + c.elapsedHours, 0) / complaints.length).toFixed(2)
        )
      : 0;
  const chainValid = (lastAuditResult ? lastAuditResult.isValid : true) && !isTampered;

  rows.push([
    'RINGKASAN_UTAMA',
    'Pengaduan Warga',
    complaints.length,
    resolved,
    complaints.length > 0 ? Math.round((onTime / complaints.length) * 100) : 100,
    avgElapsed,
    0,
    `${onTime} tiket sesuai SLA`,
  ]);
  rows.push([
    'RINGKASAN_UTAMA',
    'Transaksi On-Chain',
    allTxs.length,
    allTxs.filter((t) => t.status === 'TERVERIFIKASI').length,
    allTxs.length > 0
      ? Math.round(
          (allTxs.filter((t) => t.status === 'TERVERIFIKASI').length / allTxs.length) * 100
        )
      : 100,
    '',
    totalFunds,
    `${allTxs.filter((t) => !t.amount || t.amount === 0).length} layanan Rp 0`,
  ]);
  rows.push([
    'RINGKASAN_UTAMA',
    'Rantai Blok Audit',
    blocks.length,
    chainValid ? blocks.length : Math.max(0, blocks.length - (lastAuditResult?.tamperedBlocksCount || 1)),
    chainValid ? 100 : 0,
    '',
    0,
    chainValid ? 'SAH & UTUH' : 'ANOMALI TERDETEKSI',
  ]);

  // By Complaint Category
  const catMap = new Map<string, { total: number; done: number; onTime: number; sumH: number }>();
  complaints.forEach((c) => {
    const curr = catMap.get(c.category) || { total: 0, done: 0, onTime: 0, sumH: 0 };
    curr.total += 1;
    if (c.status === 'Selesai_Teruji') curr.done += 1;
    if (c.elapsedHours <= c.slaTargetHours) curr.onTime += 1;
    curr.sumH += c.elapsedHours;
    catMap.set(c.category, curr);
  });

  catMap.forEach((stat, cat) => {
    rows.push([
      'PER_KATEGORI_ADUAN',
      cat,
      stat.total,
      stat.done,
      stat.total > 0 ? Math.round((stat.onTime / stat.total) * 100) : 0,
      stat.total > 0 ? Number((stat.sumH / stat.total).toFixed(2)) : 0,
      0,
      `${stat.onTime}/${stat.total} sesuai SLA`,
    ]);
  });

  // By Prophetic Pillar
  const pillars: PillarType[] = ['Shiddiq', 'Amanah', 'Tabligh', 'Fathanah'];
  pillars.forEach((pillar) => {
    const pTxs = allTxs.filter((t) => t.pilar === pillar);
    const pValid = pTxs.filter((t) => t.status === 'TERVERIFIKASI').length;
    const pAmount = pTxs.reduce((sum, t) => sum + (t.amount || 0), 0);
    rows.push([
      'PER_PILAR_PROFETIK',
      pillar,
      pTxs.length,
      pValid,
      pTxs.length > 0 ? Math.round((pValid / pTxs.length) * 100) : 100,
      '',
      pAmount,
      `Transaksi pilar ${pillar}`,
    ]);
  });

  return { headers, rows };
}

export function exportDatasetToCsv(
  complaints: Complaint[],
  transactions: BlockchainTransaction[],
  blocks: BlockchainBlock[],
  lastAuditResult: VerificationResult | null,
  isTampered: boolean,
  options: CsvExportOptions
): CsvExportResult {
  const dateStamp = new Date().toISOString().slice(0, 10);
  let table: { headers: string[]; rows: Array<Array<unknown>> };
  let filename = '';

  switch (options.datasetType) {
    case 'complaints':
      table = buildComplaintsCsvTable(complaints);
      filename = `Rekap_Pengaduan_AmanahGov_${dateStamp}.csv`;
      break;
    case 'transactions':
      table = buildTransactionsCsvTable(transactions, blocks, lastAuditResult, isTampered);
      filename = `Audit_Transaksi_Blockchain_AmanahGov_${dateStamp}.csv`;
      break;
    case 'summary':
      table = buildSummaryCsvTable(complaints, transactions, blocks, lastAuditResult, isTampered);
      filename = `Ringkasan_Eksekutif_AmanahGov_${dateStamp}.csv`;
      break;
    case 'combined':
    default:
      table = buildCombinedCsvTable(
        complaints,
        transactions,
        blocks,
        lastAuditResult,
        isTampered
      );
      filename = `Rekap_Gabungan_Pengaduan_Transaksi_AmanahGov_${dateStamp}.csv`;
      break;
  }

  const csvString = buildCsvString(table.headers, table.rows, options);
  const byteSize = triggerCsvDownload(filename, csvString);

  return {
    filename,
    rowCount: table.rows.length,
    columnCount: table.headers.length,
    byteSize,
    datasetType: options.datasetType,
  };
}
