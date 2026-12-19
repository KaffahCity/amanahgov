import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import {
  BlockchainBlock,
  BlockchainTransaction,
  Complaint,
  PillarType,
  TransactionType,
} from '../types';
import { VerificationResult, runAutomatedAudit, sha256 } from '../services/blockchain';
import {
  CryptographicSignatureRecord,
  DEPARTMENT_HEAD_PRESETS,
  signDocumentDigest,
} from './cryptographicSignature';

export interface OfficialCombinedReportOptions {
  agencyName: string;
  unitName: string;
  agencyAddress: string;
  cityName: string;
  documentNumberPrefix: string;
  periodLabel: string;
  signerName: string;
  signerRole: string;
  signerNip: string;
  includeComplaints: boolean;
  includeStatsBreakdown: boolean;
  includeBlockAudit: boolean;
  includeAllTransactions: boolean;
  includeQrCode: boolean;
  includeDigitalSignature: boolean;
  enableCryptoSignature: boolean;
  departmentHeadKey: string;
  departmentHeadUnit: string;
  departmentHeadName: string;
  departmentHeadRole: string;
  departmentHeadNip: string;
}

const DEFAULT_DEPT_HEAD = DEPARTMENT_HEAD_PRESETS[0];

export const DEFAULT_OFFICIAL_REPORT_OPTIONS: OfficialCombinedReportOptions = {
  agencyName: 'PEMERINTAH KOTA MADINAH MADANI',
  unitName: 'INSPEKTORAT DAERAH & KOMITE AUDIT AMANAHGOV',
  agencyAddress: 'Jl. Balai Kota Amanah No. 1, Pusat Pemerintahan Terpadu • Telp. (021) 500-458',
  cityName: 'Kota Madani',
  documentNumberPrefix: 'LHA-GAB/AGV',
  periodLabel: `Periode s.d. ${new Date().toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })}`,
  signerName: 'Drs. H. Ahmad Fauzi, M.Si., CGCAE',
  signerRole: 'Inspektur Utama & Ketua Dewan Pengawas Integritas',
  signerNip: '19740812 199903 1 004',
  includeComplaints: true,
  includeStatsBreakdown: true,
  includeBlockAudit: true,
  includeAllTransactions: true,
  includeQrCode: true,
  includeDigitalSignature: true,
  enableCryptoSignature: true,
  departmentHeadKey: DEFAULT_DEPT_HEAD.key,
  departmentHeadUnit: DEFAULT_DEPT_HEAD.departmentName,
  departmentHeadName: DEFAULT_DEPT_HEAD.headName,
  departmentHeadRole: DEFAULT_DEPT_HEAD.headRole,
  departmentHeadNip: DEFAULT_DEPT_HEAD.headNip,
};

export interface OfficialCombinedReportResult {
  filename: string;
  documentId: string;
  documentNumber: string;
  checksum: string;
  totalPages: number;
  totalComplaints: number;
  totalBlocks: number;
  totalTransactions: number;
  totalPublicFunds: number;
  isChainValid: boolean;
  printedAt: string;
  cryptoSignature?: CryptographicSignatureRecord;
}

function safeText(input: string | undefined | null): string {
  if (!input) return '-';
  return String(input)
    .replace(/[^\x20-\x7E\u00A0-\u00FF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatRupiah(val?: number): string {
  if (!val || val === 0) return 'Rp 0 (Gratis)';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(val);
}

function formatShortDate(iso?: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return safeText(iso).slice(0, 16);
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatShortDateTime(iso?: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return safeText(iso).slice(0, 16);
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatTxType(type: TransactionType): string {
  switch (type) {
    case 'PENYALURAN_BANSOS':
      return 'Bantuan Sosial';
    case 'PENGADAAN_MEDIS':
      return 'Pengadaan Medis';
    case 'PERIZINAN_USAHA':
      return 'Perizinan UMKM';
    case 'PENGADUAN_WARGA':
      return 'Aduan Publik';
    case 'AUDIT_INTEGRITAS':
      return 'Audit Integritas';
    default:
      return safeText(type);
  }
}

function formatComplaintStatus(status: string): string {
  switch (status) {
    case 'Diajukan':
      return 'Diajukan';
    case 'Diverifikasi_Shiddiq':
      return 'Verifikasi Shiddiq';
    case 'Disposisi_Amanah':
      return 'Disposisi Amanah';
    case 'Pengerjaan_Khidmat':
      return 'Pengerjaan';
    case 'Audit_Validasi':
      return 'Audit Validasi';
    case 'Selesai_Teruji':
      return 'Selesai Teruji';
    default:
      return safeText(status.replace(/_/g, ' '));
  }
}

function truncateHash(hash: string | undefined, head = 8, tail = 6): string {
  if (!hash) return '-';
  const clean = hash.replace(/^0x/, '');
  if (clean.length <= head + tail + 3) return `0x${clean}`;
  return `0x${clean.slice(0, head)}...${clean.slice(-tail)}`;
}

function getRomanMonth(monthZeroIndexed: number): string {
  const romans = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  return romans[monthZeroIndexed] || 'I';
}

export async function generateOfficialCombinedReportPdf(
  complaints: Complaint[],
  transactions: BlockchainTransaction[],
  blocks: BlockchainBlock[],
  lastAuditResult: VerificationResult | null,
  isTampered: boolean,
  customOptions?: Partial<OfficialCombinedReportOptions>
): Promise<OfficialCombinedReportResult> {
  const options: OfficialCombinedReportOptions = {
    ...DEFAULT_OFFICIAL_REPORT_OPTIONS,
    ...customOptions,
  };

  // Run fresh automated cryptographic audit if needed
  const auditResult = lastAuditResult || (await runAutomatedAudit(blocks));
  const isChainValid = auditResult.isValid && !isTampered;

  // Consolidate transactions from blocks and ledger prop without duplicates
  const txMap = new Map<string, BlockchainTransaction>();
  blocks.forEach((b) => {
    b.transactions.forEach((tx) => {
      txMap.set(tx.txId, tx);
    });
  });
  transactions.forEach((tx) => {
    if (!txMap.has(tx.txId)) {
      txMap.set(tx.txId, tx);
    }
  });
  const allTransactions = Array.from(txMap.values()).sort((a, b) => {
    const tA = new Date(a.timestamp).getTime() || 0;
    const tB = new Date(b.timestamp).getTime() || 0;
    return tB - tA;
  });

  // Compute summary metrics
  const totalComplaints = complaints.length;
  const resolvedComplaints = complaints.filter((c) => c.status === 'Selesai_Teruji').length;
  const onTimeComplaints = complaints.filter((c) => c.elapsedHours <= c.slaTargetHours).length;
  const resolutionRate =
    totalComplaints > 0 ? Math.round((resolvedComplaints / totalComplaints) * 100) : 0;
  const slaComplianceRate =
    totalComplaints > 0 ? Math.round((onTimeComplaints / totalComplaints) * 100) : 100;
  const totalPublicFunds = allTransactions.reduce((sum, tx) => sum + (tx.amount || 0), 0);
  const zeroCostTxCount = allTransactions.filter((tx) => !tx.amount || tx.amount === 0).length;

  // Document ID, number & deterministic SHA-256 checksum
  const now = new Date();
  const dateStamp = now.toISOString().slice(0, 10);
  const printedAt = now.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const blockDigestSource = blocks
    .map((b) => `${b.blockHeight}:${b.blockHash}:${b.merkleRoot}`)
    .join('|');
  const complaintDigestSource = complaints
    .map((c) => `${c.id}:${c.status}:${c.elapsedHours}:${c.blockHeight}`)
    .join('|');
  const txDigestSource = allTransactions
    .map((t) => `${t.txId}:${t.amount || 0}:${t.status}:${t.txHash}`)
    .join('|');

  const checksum = await sha256(
    `${options.agencyName}|${options.unitName}|${dateStamp}|${blockDigestSource}|${complaintDigestSource}|${txDigestSource}|${isChainValid}`
  );
  const shortDocHash = checksum.slice(0, 8).toUpperCase();
  const documentId = `AGV-LHA-${dateStamp.replace(/-/g, '')}-${shortDocHash}`;
  const documentNumber = `${safeText(options.documentNumberPrefix)}/${getRomanMonth(
    now.getMonth()
  )}/${now.getFullYear()}/${shortDocHash.slice(0, 4)}`;

  // Real ECDSA P-256 / SHA-256 cryptographic signature by the selected department head
  let cryptoSignature: CryptographicSignatureRecord | undefined;
  if (options.enableCryptoSignature) {
    const matchedPreset = DEPARTMENT_HEAD_PRESETS.find(
      (p) => p.key === options.departmentHeadKey
    );
    cryptoSignature = await signDocumentDigest({
      documentChecksumHex: checksum,
      documentId,
      documentNumber,
      agencyName: safeText(options.agencyName),
      departmentName: safeText(options.departmentHeadUnit || options.unitName),
      signerName: safeText(options.departmentHeadName || options.signerName),
      signerRole: safeText(options.departmentHeadRole || 'Kepala Dinas Terkait'),
      signerNip: safeText(options.departmentHeadNip || '-'),
      certCode: matchedPreset?.certCode || 'OPD',
    });
  }

  // Initialize A4 Portrait jsPDF (210 x 297 mm)
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 210
  const pageHeight = doc.internal.pageSize.getHeight(); // 297
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2; // 182
  const bottomLimit = pageHeight - 18;

  // Color palette (formal agency slate + emerald)
  const SLATE_900: [number, number, number] = [15, 23, 42];
  const SLATE_700: [number, number, number] = [51, 65, 85];
  const SLATE_500: [number, number, number] = [100, 116, 139];
  const SLATE_200: [number, number, number] = [226, 232, 240];
  const SLATE_100: [number, number, number] = [241, 245, 249];
  const SLATE_50: [number, number, number] = [248, 250, 252];
  const EMERALD_700: [number, number, number] = [4, 120, 87];
  const EMERALD_600: [number, number, number] = [5, 150, 105];
  const EMERALD_100: [number, number, number] = [209, 250, 229];
  const EMERALD_50: [number, number, number] = [236, 253, 245];
  const ROSE_700: [number, number, number] = [190, 18, 60];
  const ROSE_100: [number, number, number] = [255, 228, 230];
  const ROSE_50: [number, number, number] = [255, 241, 242];
  const AMBER_700: [number, number, number] = [180, 83, 9];
  const WHITE: [number, number, number] = [255, 255, 255];

  let y = 14;
  let sectionCounter = 0;

  const drawRunningHeader = () => {
    doc.setFillColor(...SLATE_900);
    doc.rect(0, 0, pageWidth, 10, 'F');
    doc.setFillColor(...EMERALD_600);
    doc.rect(0, 10, pageWidth, 0.8, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(...WHITE);
    doc.text(safeText(options.agencyName), marginX, 6.4);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(203, 213, 225);
    doc.text(`No. ${documentNumber}  |  ID: ${documentId}`, pageWidth - marginX, 6.4, {
      align: 'right',
    });

    y = 17;
  };

  const ensureSpace = (neededMm: number, onNewPage?: () => void) => {
    if (y + neededMm > bottomLimit) {
      doc.addPage();
      drawRunningHeader();
      if (onNewPage) onNewPage();
      return true;
    }
    return false;
  };

  const drawSectionHeading = (title: string, subtitle?: string) => {
    sectionCounter += 1;
    const roman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][sectionCounter - 1] || `${sectionCounter}`;
    ensureSpace(16);

    doc.setFillColor(...SLATE_900);
    doc.rect(marginX, y, 2.2, subtitle ? 9.2 : 6.2, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...SLATE_900);
    doc.text(`${roman}. ${title.toUpperCase()}`, marginX + 4.5, y + 4.3);

    if (subtitle) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.2);
      doc.setTextColor(...SLATE_500);
      doc.text(subtitle, marginX + 4.5, y + 8.1);
      y += 12;
    } else {
      y += 8.8;
    }
  };

  // =========================================================================
  // PAGE 1: OFFICIAL LETTERHEAD (KOP SURAT RESMI INSTANSI)
  // =========================================================================
  doc.setFillColor(...SLATE_900);
  doc.rect(0, 0, pageWidth, 34, 'F');
  doc.setFillColor(...EMERALD_600);
  doc.rect(0, 34, pageWidth, 2, 'F');

  // Geometric emblem badge (left)
  doc.setDrawColor(...EMERALD_600);
  doc.setLineWidth(0.6);
  doc.setFillColor(24, 38, 62);
  doc.roundedRect(marginX, 7, 19, 20, 2.5, 2.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(52, 211, 153);
  doc.text('AGV', marginX + 9.5, 16, { align: 'center' });
  doc.setFontSize(5.5);
  doc.setTextColor(203, 213, 225);
  doc.text('AMANAHGOV', marginX + 9.5, 21, { align: 'center' });
  doc.text('OFFICIAL', marginX + 9.5, 24, { align: 'center' });

  // Kop Surat text
  const headerTextX = marginX + 24;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(...WHITE);
  doc.text(safeText(options.agencyName).toUpperCase(), headerTextX, 12.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(110, 231, 183);
  doc.text(safeText(options.unitName).toUpperCase(), headerTextX, 17.8);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(203, 213, 225);
  doc.text(safeText(options.agencyAddress), headerTextX, 23);
  doc.setTextColor(148, 163, 184);
  doc.text(
    'Platform Transparansi Pelayanan Publik & Audit Kriptografi Mandiri (Shiddiq • Amanah • Tabligh • Fathanah)',
    headerTextX,
    27.5
  );

  // Double hairline official rule
  doc.setDrawColor(...SLATE_900);
  doc.setLineWidth(0.5);
  doc.line(marginX, 40.5, pageWidth - marginX, 40.5);
  doc.setLineWidth(0.18);
  doc.line(marginX, 41.5, pageWidth - marginX, 41.5);

  y = 47;

  // Document Title Block
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(...SLATE_900);
  doc.text(
    'LAPORAN RESMI REKAPITULASI PENGADUAN WARGA',
    pageWidth / 2,
    y,
    { align: 'center' }
  );
  y += 5;
  doc.text(
    'DAN AUDIT INTEGRITAS TRANSAKSI BLOCKCHAIN',
    pageWidth / 2,
    y,
    { align: 'center' }
  );
  y += 5.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...SLATE_700);
  doc.text(
    `Nomor Dokumen: ${documentNumber}   |   ${safeText(options.periodLabel)}`,
    pageWidth / 2,
    y,
    { align: 'center' }
  );
  y += 6;

  // Metadata Box (2 columns)
  doc.setFillColor(...SLATE_50);
  doc.setDrawColor(...SLATE_200);
  doc.setLineWidth(0.25);
  doc.roundedRect(marginX, y, contentWidth, 21, 1.5, 1.5, 'FD');

  const metaLeftX = marginX + 3.5;
  const metaRightX = marginX + contentWidth / 2 + 3.5;
  const metaItemsLeft = [
    ['ID Registrasi', documentId],
    ['Tanggal Penerbitan', printedAt],
    ['Dasar Hukum', 'UU No. 14/2008 (KIP) & UU No. 25/2009'],
  ];
  const metaItemsRight = [
    ['Klasifikasi Arsip', 'TERBUKA UNTUK PUBLIK (AKUNTABILITAS)'],
    ['Algoritma Integritas', 'SHA-256 + Merkle Tree Consensus'],
    ['Cakupan Laporan', `${totalComplaints} Aduan • ${blocks.length} Blok • ${allTransactions.length} Tx`],
  ];

  metaItemsLeft.forEach(([label, value], i) => {
    const ry = y + 5.5 + i * 5.6;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(...SLATE_500);
    doc.text(`${label}:`, metaLeftX, ry);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...SLATE_900);
    doc.text(safeText(value), metaLeftX + 27, ry);
  });

  metaItemsRight.forEach(([label, value], i) => {
    const ry = y + 5.5 + i * 5.6;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(...SLATE_500);
    doc.text(`${label}:`, metaRightX, ry);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...SLATE_900);
    doc.text(safeText(value), metaRightX + 28, ry);
  });

  y += 26;

  // Integrity Verdict Banner
  if (isChainValid) {
    doc.setFillColor(...EMERALD_50);
    doc.setDrawColor(...EMERALD_600);
  } else {
    doc.setFillColor(...ROSE_50);
    doc.setDrawColor(...ROSE_700);
  }
  doc.setLineWidth(0.35);
  doc.roundedRect(marginX, y, contentWidth, 16, 1.5, 1.5, 'FD');

  // Badge label
  doc.setFillColor(...(isChainValid ? EMERALD_700 : ROSE_700));
  doc.roundedRect(marginX + 3.5, y + 3.5, 36, 9, 1, 1, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(...WHITE);
  doc.text(
    isChainValid ? 'STATUS: SAH & UTUH' : 'STATUS: ANOMALI',
    marginX + 21.5,
    y + 9.2,
    { align: 'center' }
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...(isChainValid ? EMERALD_700 : ROSE_700));
  doc.text(
    isChainValid
      ? 'SELURUH RANTAI BLOK & TRANSAKSI TERVERIFIKASI OTENTIK'
      : `TERDETEKSI ${auditResult.tamperedBlocksCount || 1} BLOK DENGAN KETIDAKSESUAIAN INTEGRITAS`,
    marginX + 43,
    y + 7.2
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(...SLATE_700);
  const verdictDetail = isChainValid
    ? 'Verifikasi kriptografi SHA-256 dan Merkle Root mengonfirmasi tidak ada manipulasi pada catatan aduan maupun transaksi kas publik.'
    : 'Peringatan audit: ditemukan modifikasi data ilegal tanpa konsensus. Dokumen ini dapat dijadikan alat bukti pemeriksaan forensik Inspektorat.';
  doc.text(doc.splitTextToSize(verdictDetail, contentWidth - 46), marginX + 43, y + 11.2);

  y += 21;

  // Executive Summary 4-Column KPI Strip
  const kpiGap = 3;
  const kpiWidth = (contentWidth - kpiGap * 3) / 4;
  const kpiCards = [
    {
      label: 'TOTAL PENGADUAN',
      value: `${totalComplaints} Tiket`,
      sub: `${resolvedComplaints} tuntas (${resolutionRate}%) • SLA ${slaComplianceRate}%`,
      accent: EMERALD_700,
    },
    {
      label: 'INTEGRITAS RANTAI',
      value: `${blocks.length - (isChainValid ? 0 : Math.max(1, auditResult.tamperedBlocksCount))}/${blocks.length} Blok`,
      sub: isChainValid ? '100% hash & Merkle valid' : 'Anomali hash terdeteksi',
      accent: isChainValid ? EMERALD_700 : ROSE_700,
    },
    {
      label: 'TRANSAKSI ON-CHAIN',
      value: `${allTransactions.length} Entri`,
      sub: `${zeroCostTxCount} layanan Rp 0 (bebas pungli)`,
      accent: SLATE_900,
    },
    {
      label: 'DANA PUBLIK DIAUDIT',
      value:
        totalPublicFunds >= 1_000_000_000
          ? `Rp ${(totalPublicFunds / 1_000_000_000).toFixed(2)} M`
          : totalPublicFunds >= 1_000_000
          ? `Rp ${(totalPublicFunds / 1_000_000).toFixed(1)} Jt`
          : formatRupiah(totalPublicFunds),
      sub: 'Tercatat terbuka di buku besar',
      accent: EMERALD_700,
    },
  ];

  kpiCards.forEach((card, idx) => {
    const cx = marginX + idx * (kpiWidth + kpiGap);
    doc.setFillColor(...WHITE);
    doc.setDrawColor(...SLATE_200);
    doc.setLineWidth(0.25);
    doc.roundedRect(cx, y, kpiWidth, 20, 1.5, 1.5, 'FD');

    doc.setFillColor(...card.accent);
    doc.rect(cx, y, kpiWidth, 1.4, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.2);
    doc.setTextColor(...SLATE_500);
    doc.text(card.label, cx + 3, y + 6);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...card.accent);
    doc.text(card.value, cx + 3, y + 12.2);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.2);
    doc.setTextColor(...SLATE_700);
    doc.text(card.sub, cx + 3, y + 17);
  });

  y += 26;

  // =========================================================================
  // SECTION: REKAPITULASI PENANGANAN PENGADUAN WARGA
  // =========================================================================
  if (options.includeComplaints) {
    drawSectionHeading(
      'Rekapitulasi Penanganan Pengaduan Warga',
      `Seluruh daftar pengaduan masyarakat (${totalComplaints} tiket) beserta capaian SLA dan referensi blok blockchain. NIK pelapor disamarkan sesuai UU PDP.`
    );

    const colWidths = [20, 27, 46, 26, 23, 21, 19]; // sum = 182
    const headers = [
      'ID Tiket',
      'Pelapor / NIK',
      'Judul & Kategori Aduan',
      'OPD Penanggung',
      'SLA (Akt/Tgt)',
      'Status',
      'Blok / Hash',
    ];

    const drawComplaintsTableHeader = () => {
      doc.setFillColor(...SLATE_900);
      doc.rect(marginX, y, contentWidth, 6.8, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.4);
      doc.setTextColor(...WHITE);
      let cx = marginX;
      headers.forEach((h, i) => {
        doc.text(h, cx + 1.8, y + 4.5);
        cx += colWidths[i];
      });
      y += 6.8;
    };

    drawComplaintsTableHeader();

    if (complaints.length === 0) {
      doc.setFillColor(...SLATE_50);
      doc.rect(marginX, y, contentWidth, 8, 'F');
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(7.2);
      doc.setTextColor(...SLATE_500);
      doc.text('Belum ada data pengaduan yang tercatat pada periode ini.', marginX + 3, y + 5);
      y += 10;
    } else {
      complaints.forEach((c, idx) => {
        const titleLines = doc.splitTextToSize(safeText(c.title), colWidths[2] - 3).slice(0, 2);
        const opdLines = doc.splitTextToSize(safeText(c.assignedDepartment), colWidths[3] - 3).slice(0, 2);
        const rowHeight = Math.max(9.6, Math.max(titleLines.length, opdLines.length) * 3.3 + 4.2);

        ensureSpace(rowHeight, drawComplaintsTableHeader);

        doc.setFillColor(...(idx % 2 === 0 ? WHITE : SLATE_50));
        doc.rect(marginX, y, contentWidth, rowHeight, 'F');
        doc.setDrawColor(...SLATE_200);
        doc.setLineWidth(0.15);
        doc.line(marginX, y + rowHeight, marginX + contentWidth, y + rowHeight);

        let cx = marginX;

        // ID Tiket
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.3);
        doc.setTextColor(...SLATE_900);
        doc.text(safeText(c.id), cx + 1.8, y + 4.1);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(5.5);
        doc.setTextColor(...SLATE_500);
        doc.text(formatShortDate(c.createdAt), cx + 1.8, y + 7.2);
        cx += colWidths[0];

        // Pelapor / NIK
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.1);
        doc.setTextColor(...SLATE_900);
        doc.text(safeText(c.citizenName).slice(0, 18), cx + 1.8, y + 4.1);
        doc.setFont('courier', 'normal');
        doc.setFontSize(5.3);
        doc.setTextColor(...SLATE_500);
        doc.text(safeText(c.citizenNikMasked).slice(0, 18), cx + 1.8, y + 7.2);
        cx += colWidths[1];

        // Judul & Kategori
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.1);
        doc.setTextColor(...SLATE_900);
        doc.text(titleLines, cx + 1.8, y + 3.9);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(5.3);
        doc.setTextColor(...EMERALD_700);
        doc.text(
          safeText(`${c.category} • Urgensi: ${c.urgency}`).slice(0, 36),
          cx + 1.8,
          y + rowHeight - 1.6
        );
        cx += colWidths[2];

        // OPD
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(5.9);
        doc.setTextColor(...SLATE_700);
        doc.text(opdLines, cx + 1.8, y + 3.9);
        cx += colWidths[3];

        // SLA
        const slaOk = c.elapsedHours <= c.slaTargetHours;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.1);
        doc.setTextColor(...(slaOk ? EMERALD_700 : ROSE_700));
        doc.text(`${c.elapsedHours}j / ${c.slaTargetHours}j`, cx + 1.8, y + 4.1);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(5.3);
        doc.text(slaOk ? 'Sesuai SLA' : 'Melebihi SLA', cx + 1.8, y + 7.2);
        cx += colWidths[4];

        // Status
        const isDone = c.status === 'Selesai_Teruji';
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(5.8);
        doc.setTextColor(...(isDone ? EMERALD_700 : AMBER_700));
        doc.text(
          doc.splitTextToSize(formatComplaintStatus(c.status), colWidths[5] - 2.5).slice(0, 2),
          cx + 1.8,
          y + 4.1
        );
        cx += colWidths[5];

        // Blok / Hash
        doc.setFont('courier', 'normal');
        doc.setFontSize(5.5);
        doc.setTextColor(...SLATE_900);
        doc.text(`Blok #${c.blockHeight}`, cx + 1.8, y + 4.1);
        doc.setTextColor(...SLATE_500);
        doc.text(truncateHash(c.txHash, 4, 4), cx + 1.8, y + 7.2);

        y += rowHeight;
      });
    }

    y += 6;
  }

  // =========================================================================
  // SECTION: STATISTIK PER KATEGORI ADUAN & PILAR PROFETIK
  // =========================================================================
  if (options.includeStatsBreakdown) {
    drawSectionHeading(
      'Statistik Ringkas per Kategori Aduan & Pilar Profetik',
      'Distribusi kinerja penanganan pengaduan berdasarkan kategori layanan dan pemetaan nilai transaksi publik terhadap empat pilar kepemimpinan kenabian.'
    );

    const categoryMap = new Map<
      string,
      { total: number; done: number; onTime: number; sumHours: number }
    >();
    complaints.forEach((c) => {
      const curr = categoryMap.get(c.category) || {
        total: 0,
        done: 0,
        onTime: 0,
        sumHours: 0,
      };
      curr.total += 1;
      if (c.status === 'Selesai_Teruji') curr.done += 1;
      if (c.elapsedHours <= c.slaTargetHours) curr.onTime += 1;
      curr.sumHours += c.elapsedHours;
      categoryMap.set(c.category, curr);
    });

    const pillarOrder: PillarType[] = ['Shiddiq', 'Amanah', 'Tabligh', 'Fathanah'];
    const pillarMap = new Map<PillarType, { count: number; amount: number }>();
    pillarOrder.forEach((p) => pillarMap.set(p, { count: 0, amount: 0 }));
    allTransactions.forEach((tx) => {
      const curr = pillarMap.get(tx.pilar) || { count: 0, amount: 0 };
      curr.count += 1;
      curr.amount += tx.amount || 0;
      pillarMap.set(tx.pilar, curr);
    });

    const catRows = Array.from(categoryMap.entries());
    const estimatedHeight = Math.max(catRows.length, pillarOrder.length) * 6.5 + 16;
    ensureSpace(estimatedHeight);

    const tableGap = 5;
    const leftW = 104;
    const rightW = contentWidth - leftW - tableGap; // 73
    const rightX = marginX + leftW + tableGap;
    const startY = y;

    // Left Table: Kategori Aduan
    doc.setFillColor(...SLATE_900);
    doc.rect(marginX, startY, leftW, 6.4, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.2);
    doc.setTextColor(...WHITE);
    doc.text('Kategori Pengaduan', marginX + 2, startY + 4.2);
    doc.text('Total', marginX + 60, startY + 4.2);
    doc.text('Selesai', marginX + 72, startY + 4.2);
    doc.text('SLA', marginX + 86, startY + 4.2);

    let ly = startY + 6.4;
    catRows.forEach(([cat, stat], i) => {
      const slaPct = stat.total > 0 ? Math.round((stat.onTime / stat.total) * 100) : 0;
      doc.setFillColor(...(i % 2 === 0 ? WHITE : SLATE_50));
      doc.rect(marginX, ly, leftW, 6.2, 'F');
      doc.setDrawColor(...SLATE_200);
      doc.setLineWidth(0.15);
      doc.line(marginX, ly + 6.2, marginX + leftW, ly + 6.2);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6);
      doc.setTextColor(...SLATE_900);
      doc.text(safeText(cat).slice(0, 32), marginX + 2, ly + 4.1);
      doc.setFont('helvetica', 'bold');
      doc.text(`${stat.total}`, marginX + 61.5, ly + 4.1);
      doc.setTextColor(...EMERALD_700);
      doc.text(`${stat.done}`, marginX + 74, ly + 4.1);
      doc.setTextColor(...(slaPct >= 80 ? EMERALD_700 : AMBER_700));
      doc.text(`${slaPct}%`, marginX + 86, ly + 4.1);
      ly += 6.2;
    });

    // Right Table: Pilar Profetik
    doc.setFillColor(...EMERALD_700);
    doc.rect(rightX, startY, rightW, 6.4, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.2);
    doc.setTextColor(...WHITE);
    doc.text('Pilar Profetik', rightX + 2, startY + 4.2);
    doc.text('Tx', rightX + 28, startY + 4.2);
    doc.text('Nominal Diaudit', rightX + 38, startY + 4.2);

    let ry = startY + 6.4;
    pillarOrder.forEach((pillar, i) => {
      const stat = pillarMap.get(pillar) || { count: 0, amount: 0 };
      doc.setFillColor(...(i % 2 === 0 ? WHITE : SLATE_50));
      doc.rect(rightX, ry, rightW, 6.2, 'F');
      doc.setDrawColor(...SLATE_200);
      doc.setLineWidth(0.15);
      doc.line(rightX, ry + 6.2, rightX + rightW, ry + 6.2);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6);
      doc.setTextColor(...SLATE_900);
      doc.text(pillar, rightX + 2, ry + 4.1);
      doc.setFont('helvetica', 'normal');
      doc.text(`${stat.count}`, rightX + 28.5, ry + 4.1);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...EMERALD_700);
      doc.text(formatRupiah(stat.amount).slice(0, 22), rightX + 38, ry + 4.1);
      ry += 6.2;
    });

    // Footer summary bar under Pillar table
    doc.setFillColor(...SLATE_100);
    doc.rect(rightX, ry, rightW, 6.2, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6);
    doc.setTextColor(...SLATE_900);
    doc.text('TOTAL', rightX + 2, ry + 4.1);
    doc.text(`${allTransactions.length}`, rightX + 28.5, ry + 4.1);
    doc.text(formatRupiah(totalPublicFunds).slice(0, 22), rightX + 38, ry + 4.1);
    ry += 6.2;

    y = Math.max(ly, ry) + 7;
  }

  // =========================================================================
  // SECTION: AUDIT INTEGRITAS KRIPTOGRAFI RANTAI BLOK
  // =========================================================================
  if (options.includeBlockAudit) {
    drawSectionHeading(
      'Audit Integritas Kriptografi Rantai Blok',
      `Verifikasi blok demi blok (${blocks.length} blok aktif) meliputi kontinuitas previous hash, recompute SHA-256 block header, dan kecocokan Merkle Root.`
    );

    const bColW = [14, 38, 17, 45, 42, 26]; // sum = 182
    const bHeaders = [
      'Blok',
      'Waktu & Node Validator',
      'Tx / Nonce',
      'Hash Blok (SHA-256)',
      'Merkle Root Status',
      'Verifikasi',
    ];

    const drawBlockHeader = () => {
      doc.setFillColor(...SLATE_900);
      doc.rect(marginX, y, contentWidth, 6.8, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.3);
      doc.setTextColor(...WHITE);
      let cx = marginX;
      bHeaders.forEach((h, i) => {
        doc.text(h, cx + 1.8, y + 4.5);
        cx += bColW[i];
      });
      y += 6.8;
    };

    drawBlockHeader();

    blocks.forEach((block, idx) => {
      const verification = auditResult.blockVerifications.find(
        (v) => v.blockHeight === block.blockHeight
      );
      const isBlockOk = verification
        ? verification.isValid
        : block.integrityStatus === 'VALID';
      const merkleOk = verification ? verification.merkleStatus === 'MATCH' : isBlockOk;
      const reasonText =
        !isBlockOk && verification?.reason ? safeText(verification.reason) : '';
      const rowHeight = reasonText ? 12.2 : 8.8;

      ensureSpace(rowHeight, drawBlockHeader);

      doc.setFillColor(...(!isBlockOk ? ROSE_50 : idx % 2 === 0 ? WHITE : SLATE_50));
      doc.rect(marginX, y, contentWidth, rowHeight, 'F');
      doc.setDrawColor(...(!isBlockOk ? ROSE_700 : SLATE_200));
      doc.setLineWidth(0.15);
      doc.line(marginX, y + rowHeight, marginX + contentWidth, y + rowHeight);

      let cx = marginX;

      doc.setFont('courier', 'bold');
      doc.setFontSize(6.8);
      doc.setTextColor(...(isBlockOk ? SLATE_900 : ROSE_700));
      doc.text(`#${block.blockHeight}`, cx + 1.8, y + 5);
      cx += bColW[0];

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(5.9);
      doc.setTextColor(...SLATE_900);
      doc.text(safeText(block.validatorNode).slice(0, 24), cx + 1.8, y + 3.8);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5.3);
      doc.setTextColor(...SLATE_500);
      doc.text(formatShortDateTime(block.timestamp), cx + 1.8, y + 6.9);
      cx += bColW[1];

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5.9);
      doc.setTextColor(...SLATE_900);
      doc.text(`${block.transactions.length} Tx`, cx + 1.8, y + 3.8);
      doc.setFont('courier', 'normal');
      doc.setFontSize(5.3);
      doc.setTextColor(...SLATE_500);
      doc.text(`N:${block.nonce}`, cx + 1.8, y + 6.9);
      cx += bColW[2];

      doc.setFont('courier', 'normal');
      doc.setFontSize(5.6);
      doc.setTextColor(...SLATE_900);
      doc.text(truncateHash(block.blockHash, 11, 8), cx + 1.8, y + 3.8);
      doc.setTextColor(...SLATE_500);
      doc.text(`Prev: ${truncateHash(block.previousHash, 7, 5)}`, cx + 1.8, y + 6.9);
      cx += bColW[3];

      doc.setFont('courier', 'normal');
      doc.setFontSize(5.6);
      doc.setTextColor(...(merkleOk ? EMERALD_700 : ROSE_700));
      doc.text(truncateHash(block.merkleRoot, 9, 7), cx + 1.8, y + 3.8);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(5.3);
      doc.text(merkleOk ? 'Merkle MATCH' : 'Merkle MISMATCH', cx + 1.8, y + 6.9);
      cx += bColW[4];

      // Status pill
      doc.setFillColor(...(isBlockOk ? EMERALD_100 : ROSE_100));
      doc.roundedRect(cx + 1.8, y + 2.1, 20, 4.6, 0.8, 0.8, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(5.7);
      doc.setTextColor(...(isBlockOk ? EMERALD_700 : ROSE_700));
      doc.text(isBlockOk ? 'SAH / VALID' : 'RUSAK', cx + 11.8, y + 5.2, { align: 'center' });

      if (reasonText) {
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(5.3);
        doc.setTextColor(...ROSE_700);
        doc.text(`Anomali: ${reasonText.slice(0, 120)}`, marginX + 16, y + 10.6);
      }

      y += rowHeight;
    });

    y += 6;
  }

  // =========================================================================
  // SECTION: REKAPITULASI AUDIT SELURUH TRANSAKSI PUBLIK ON-CHAIN
  // =========================================================================
  if (options.includeAllTransactions) {
    drawSectionHeading(
      'Rekapitulasi Audit Transaksi Publik On-Chain',
      `Daftar lengkap seluruh ${allTransactions.length} transaksi publik yang tercatat pada buku besar tanpa pemotongan sampel, lengkap dengan nominal dan jejak hash kriptografi.`
    );

    const tColW = [22, 46, 17, 35, 25, 21, 16]; // sum = 182
    const tHeaders = [
      'ID Tx / Waktu',
      'Judul & Jenis Transaksi',
      'Pilar',
      'Instansi / Pejabat',
      'Nominal Dana',
      'Hash Transaksi',
      'Status',
    ];

    const drawTxHeader = () => {
      doc.setFillColor(...SLATE_900);
      doc.rect(marginX, y, contentWidth, 6.8, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.2);
      doc.setTextColor(...WHITE);
      let cx = marginX;
      tHeaders.forEach((h, i) => {
        doc.text(h, cx + 1.5, y + 4.5);
        cx += tColW[i];
      });
      y += 6.8;
    };

    drawTxHeader();

    allTransactions.forEach((tx, idx) => {
      const titleLines = doc.splitTextToSize(safeText(tx.title), tColW[1] - 2.5).slice(0, 2);
      const agencyLines = doc.splitTextToSize(safeText(tx.agency), tColW[3] - 2.5).slice(0, 1);
      const rowHeight = Math.max(9.2, titleLines.length * 3.1 + 4.4);

      ensureSpace(rowHeight, drawTxHeader);

      const isBadTx = Boolean(tx.isTampered) || tx.status === 'DITOLAK_AUDIT';
      doc.setFillColor(...(isBadTx ? ROSE_50 : idx % 2 === 0 ? WHITE : SLATE_50));
      doc.rect(marginX, y, contentWidth, rowHeight, 'F');
      doc.setDrawColor(...SLATE_200);
      doc.setLineWidth(0.15);
      doc.line(marginX, y + rowHeight, marginX + contentWidth, y + rowHeight);

      let cx = marginX;

      // TX ID / Time
      doc.setFont('courier', 'bold');
      doc.setFontSize(5.7);
      doc.setTextColor(...SLATE_900);
      doc.text(safeText(tx.txId).slice(0, 14), cx + 1.5, y + 3.9);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5.2);
      doc.setTextColor(...SLATE_500);
      doc.text(formatShortDate(tx.timestamp), cx + 1.5, y + 7);
      cx += tColW[0];

      // Title & Type
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(5.9);
      doc.setTextColor(...SLATE_900);
      doc.text(titleLines, cx + 1.5, y + 3.7);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5.2);
      doc.setTextColor(...EMERALD_700);
      doc.text(`${formatTxType(tx.type)} • Blok #${tx.blockHeight}`, cx + 1.5, y + rowHeight - 1.5);
      cx += tColW[1];

      // Pillar
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(5.8);
      doc.setTextColor(...SLATE_700);
      doc.text(tx.pilar, cx + 1.5, y + 4.1);
      cx += tColW[2];

      // Agency / Officer
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5.6);
      doc.setTextColor(...SLATE_900);
      doc.text(agencyLines, cx + 1.5, y + 3.9);
      doc.setTextColor(...SLATE_500);
      doc.setFontSize(5.1);
      doc.text(safeText(tx.officer).slice(0, 22), cx + 1.5, y + 7);
      cx += tColW[3];

      // Amount
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(5.9);
      doc.setTextColor(...(tx.amount && tx.amount > 0 ? EMERALD_700 : SLATE_500));
      doc.text(formatRupiah(tx.amount).slice(0, 18), cx + 1.5, y + 4.1);
      cx += tColW[4];

      // Hash
      doc.setFont('courier', 'normal');
      doc.setFontSize(5.2);
      doc.setTextColor(...SLATE_700);
      doc.text(truncateHash(tx.txHash, 5, 5), cx + 1.5, y + 4.1);
      cx += tColW[5];

      // Status
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(5.1);
      doc.setTextColor(...(isBadTx ? ROSE_700 : EMERALD_700));
      doc.text(
        isBadTx ? 'ANOMALI' : tx.status === 'TERTUNDA' ? 'TERTUNDA' : 'SAH',
        cx + 1.5,
        y + 4.1
      );

      y += rowHeight;
    });

    // Total row
    ensureSpace(8);
    doc.setFillColor(...SLATE_100);
    doc.rect(marginX, y, contentWidth, 6.8, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.6);
    doc.setTextColor(...SLATE_900);
    doc.text(
      `TOTAL KESELURUHAN (${allTransactions.length} TRANSAKSI ON-CHAIN)`,
      marginX + 2,
      y + 4.5
    );
    doc.setTextColor(...EMERALD_700);
    doc.text(formatRupiah(totalPublicFunds), marginX + 120, y + 4.5);
    y += 12;
  }

  // =========================================================================
  // SECTION: PERNYATAAN KEABSAHAN HUKUM, QR CODE VERIFIKASI & TANDA TANGAN
  // =========================================================================
  drawSectionHeading(
    'Pernyataan Keabsahan, Checksum & Pengesahan Resmi',
    'Validasi autentikasi dokumen elektronik menggunakan sidik jari SHA-256 dan kode QR verifikasi resmi instansi.'
  );

  ensureSpace(64);

  // Legal attestation box
  doc.setFillColor(...SLATE_50);
  doc.setDrawColor(...SLATE_200);
  doc.setLineWidth(0.25);
  doc.roundedRect(marginX, y, contentWidth, 17, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  doc.setTextColor(...SLATE_700);
  const legalText =
    'Dokumen ini diterbitkan secara otomatis oleh Sistem Akuntabilitas AmanahGov berdasarkan prinsip keterbukaan informasi publik (UU No. 14 Tahun 2008), standar pelayanan publik (UU No. 25 Tahun 2009), dan keamanan informasi elektronik (UU ITE). Setiap perubahan satu karakter pada dokumen atau catatan blockchain akan mengubah nilai checksum SHA-256 di bawah ini.';
  doc.text(doc.splitTextToSize(legalText, contentWidth - 7), marginX + 3.5, y + 5.2);
  y += 20;

  // SHA-256 Document Checksum box
  doc.setFillColor(...SLATE_900);
  doc.roundedRect(marginX, y, contentWidth, 11.5, 1.5, 1.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.1);
  doc.setTextColor(110, 231, 183);
  doc.text('CHECKSUM SHA-256 DOKUMEN RESMI (BUKTI INTEGRITAS ELEKTRONIK):', marginX + 3.5, y + 4.3);
  doc.setFont('courier', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(...WHITE);
  doc.text(`0x${checksum}`, marginX + 3.5, y + 8.6);
  y += 16;

  // Optional ECDSA P-256 Cryptographic Digital Signature Certificate (Kepala Dinas)
  if (cryptoSignature) {
    ensureSpace(34);
    doc.setFillColor(...EMERALD_50);
    doc.setDrawColor(...EMERALD_600);
    doc.setLineWidth(0.35);
    doc.roundedRect(marginX, y, contentWidth, 29, 1.5, 1.5, 'FD');

    doc.setFillColor(...EMERALD_700);
    doc.rect(marginX, y, contentWidth, 6.2, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(...WHITE);
    doc.text(
      'SERTIFIKAT TANDA TANGAN DIGITAL KRIPTOGRAFIS KEPALA DINAS TERKAIT',
      marginX + 3.5,
      y + 4.1
    );
    doc.setFont('courier', 'bold');
    doc.setFontSize(6);
    doc.text(cryptoSignature.algorithm, pageWidth - marginX - 3.5, y + 4.1, {
      align: 'right',
    });

    const sigLeftX = marginX + 3.5;
    const sigRightX = marginX + contentWidth / 2 + 2;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.1);
    doc.setTextColor(...SLATE_500);
    doc.text('Pejabat Penandatangan:', sigLeftX, y + 10.6);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...SLATE_900);
    doc.text(safeText(cryptoSignature.signerName), sigLeftX + 29, y + 10.6);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...SLATE_500);
    doc.text('Jabatan / OPD:', sigLeftX, y + 14.8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...SLATE_900);
    doc.text(
      safeText(`${cryptoSignature.signerRole} (${cryptoSignature.departmentName})`).slice(0, 52),
      sigLeftX + 29,
      y + 14.8
    );

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...SLATE_500);
    doc.text('NIP Pejabat:', sigLeftX, y + 19);
    doc.setFont('courier', 'normal');
    doc.setTextColor(...SLATE_900);
    doc.text(safeText(cryptoSignature.signerNip), sigLeftX + 29, y + 19);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.1);
    doc.setTextColor(...SLATE_500);
    doc.text('No. Seri Sertifikat:', sigRightX, y + 10.6);
    doc.setFont('courier', 'bold');
    doc.setTextColor(...EMERALD_700);
    doc.text(cryptoSignature.certificateSerial, sigRightX + 25, y + 10.6);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...SLATE_500);
    doc.text('Sidik Jari Kunci Publik:', sigRightX, y + 14.8);
    doc.setFont('courier', 'normal');
    doc.setFontSize(5.5);
    doc.setTextColor(...SLATE_900);
    doc.text(cryptoSignature.publicKeyFingerprint, sigRightX + 25, y + 14.8);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.1);
    doc.setTextColor(...SLATE_500);
    doc.text('Waktu Penandatanganan:', sigRightX, y + 19);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...SLATE_900);
    doc.text(safeText(cryptoSignature.signedAtLabel), sigRightX + 25, y + 19);

    doc.setDrawColor(...EMERALD_600);
    doc.setLineWidth(0.15);
    doc.line(marginX + 3.5, y + 21.5, pageWidth - marginX - 3.5, y + 21.5);

    doc.setFont('courier', 'normal');
    doc.setFontSize(5.2);
    doc.setTextColor(...SLATE_700);
    doc.text(
      `SIG-B64: ${cryptoSignature.signatureBase64.slice(0, 96)}...`,
      sigLeftX,
      y + 25.5
    );
    y += 33.5;
  }

  ensureSpace(40);

  // QR Code + Official Signatory Block
  const qrPayload = JSON.stringify({
    docId: documentId,
    no: documentNumber,
    agency: safeText(options.agencyName),
    valid: isChainValid,
    complaints: totalComplaints,
    blocks: blocks.length,
    txs: allTransactions.length,
    checksum: checksum.slice(0, 24),
    ...(cryptoSignature
      ? {
          sigAlg: cryptoSignature.algorithm,
          certSerial: cryptoSignature.certificateSerial,
          keyFp: cryptoSignature.publicKeyFingerprint.slice(0, 19),
        }
      : {}),
  });

  if (options.includeQrCode) {
    try {
      const qrDataUrl = await QRCode.toDataURL(qrPayload, {
        width: 220,
        margin: 1,
        color: {
          dark: '#0f172a',
          light: '#ffffff',
        },
        errorCorrectionLevel: 'M',
      });

      doc.setFillColor(...WHITE);
      doc.setDrawColor(...SLATE_200);
      doc.setLineWidth(0.25);
      doc.roundedRect(marginX, y, 31, 31, 1.5, 1.5, 'FD');
      doc.addImage(qrDataUrl, 'PNG', marginX + 2, y + 2, 27, 27);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.6);
      doc.setTextColor(...SLATE_900);
      doc.text('VERIFIKASI DIGITAL QR', marginX + 35, y + 6.5);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.2);
      doc.setTextColor(...SLATE_700);
      const qrNote =
        'Pindai kode QR untuk memeriksa keaslian nomor registrasi dokumen, jumlah entri pengaduan & transaksi, status integritas rantai blok, dan sidik jari SHA-256.';
      doc.text(doc.splitTextToSize(qrNote, 62), marginX + 35, y + 11.2);

      doc.setFont('courier', 'normal');
      doc.setFontSize(5.7);
      doc.setTextColor(...EMERALD_700);
      doc.text(`ID: ${documentId}`, marginX + 35, y + 24.5);
      doc.text(`No: ${documentNumber}`, marginX + 35, y + 28.2);
    } catch {
      // If QR generation unexpectedly fails, keep layout clean without crashing PDF export
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(6.5);
      doc.setTextColor(...SLATE_500);
      doc.text(`ID Verifikasi: ${documentId} (Checksum: ${checksum.slice(0, 16)}...)`, marginX, y + 10);
    }
  }

  if (options.includeDigitalSignature) {
    const signX = pageWidth - marginX - 72;
    const signDateStr = now.toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...SLATE_700);
    doc.text(`${safeText(options.cityName)}, ${signDateStr}`, signX, y + 4);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...SLATE_900);
    doc.text(
      doc.splitTextToSize(safeText(options.signerRole), 72).slice(0, 2),
      signX,
      y + 8.5
    );

    // Subtle electronic signature stamp
    doc.setDrawColor(...EMERALD_600);
    doc.setFillColor(...EMERALD_50);
    doc.setLineWidth(0.25);
    doc.roundedRect(signX, y + 14.5, 48, 8.5, 1, 1, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.6);
    doc.setTextColor(...EMERALD_700);
    doc.text('DITANDATANGANI SECARA ELEKTRONIK', signX + 2.5, y + 18.1);
    doc.setFont('courier', 'normal');
    doc.setFontSize(5.2);
    doc.setTextColor(...SLATE_700);
    doc.text(`SIG-${shortDocHash} • BSrE/AGV`, signX + 2.5, y + 21.4);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.4);
    doc.setTextColor(...SLATE_900);
    doc.text(safeText(options.signerName), signX, y + 28.5);
    doc.setDrawColor(...SLATE_900);
    doc.setLineWidth(0.25);
    doc.line(signX, y + 29.6, signX + 66, y + 29.6);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.4);
    doc.setTextColor(...SLATE_700);
    doc.text(`NIP. ${safeText(options.signerNip)}`, signX, y + 33.4);
  }

  // =========================================================================
  // RUNNING FOOTERS ACROSS ALL PAGES
  // =========================================================================
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(...SLATE_200);
    doc.setLineWidth(0.25);
    doc.line(marginX, pageHeight - 12, pageWidth - marginX, pageHeight - 12);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.2);
    doc.setTextColor(...SLATE_500);
    doc.text(
      `Dokumen Resmi ${safeText(options.agencyName)} • Checksum: 0x${checksum.slice(0, 14)}... • Dicetak: ${printedAt}`,
      marginX,
      pageHeight - 7.8
    );

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...SLATE_900);
    doc.text(`Halaman ${p} dari ${totalPages}`, pageWidth - marginX, pageHeight - 7.8, {
      align: 'right',
    });
  }

  // Save PDF file
  const statusSlug = isChainValid ? 'SAH' : 'ANOMALI';
  const filename = `Laporan_Resmi_Pengaduan_Audit_Blockchain_${statusSlug}_${dateStamp}_${shortDocHash}.pdf`;
  doc.save(filename);

  return {
    filename,
    documentId,
    documentNumber,
    checksum,
    totalPages,
    totalComplaints,
    totalBlocks: blocks.length,
    totalTransactions: allTransactions.length,
    totalPublicFunds,
    isChainValid,
    printedAt,
    cryptoSignature,
  };
}
