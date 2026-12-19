import React, { useMemo, useState } from 'react';
import {
  X,
  FileDown,
  ShieldCheck,
  AlertOctagon,
  Building2,
  CheckCircle2,
  Copy,
  Check,
  Loader2,
  FileText,
  Layers,
  Coins,
  QrCode,
  PenTool,
  BarChart3,
  KeyRound,
  Download,
} from 'lucide-react';
import { BlockchainBlock, BlockchainTransaction, Complaint } from '../types';
import { VerificationResult } from '../services/blockchain';
import { playNotificationTone } from '../services/audioNotification';
import {
  DEFAULT_OFFICIAL_REPORT_OPTIONS,
  OfficialCombinedReportOptions,
  OfficialCombinedReportResult,
  generateOfficialCombinedReportPdf,
} from '../utils/officialCombinedReportPdf';
import {
  DEPARTMENT_HEAD_PRESETS,
  downloadSignatureProofJson,
  verifyCryptographicSignature,
} from '../utils/cryptographicSignature';

interface OfficialCombinedReportPdfModalProps {
  isOpen: boolean;
  onClose: () => void;
  complaints: Complaint[];
  transactions: BlockchainTransaction[];
  blocks: BlockchainBlock[];
  lastAuditResult: VerificationResult | null;
  isTampered: boolean;
}

export const OfficialCombinedReportPdfModal: React.FC<OfficialCombinedReportPdfModalProps> = ({
  isOpen,
  onClose,
  complaints,
  transactions,
  blocks,
  lastAuditResult,
  isTampered,
}) => {
  const [options, setOptions] = useState<OfficialCombinedReportOptions>(
    DEFAULT_OFFICIAL_REPORT_OPTIONS
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [result, setResult] = useState<OfficialCombinedReportResult | null>(null);
  const [copiedChecksum, setCopiedChecksum] = useState(false);
  const [sigVerifyState, setSigVerifyState] = useState<'idle' | 'verifying' | 'valid' | 'invalid'>('idle');
  const [downloadedSigFile, setDownloadedSigFile] = useState<string | null>(null);

  const summary = useMemo(() => {
    const resolvedCount = complaints.filter((c) => c.status === 'Selesai_Teruji').length;
    const onTimeCount = complaints.filter((c) => c.elapsedHours <= c.slaTargetHours).length;
    const resolutionPct =
      complaints.length > 0 ? Math.round((resolvedCount / complaints.length) * 100) : 0;
    const slaPct =
      complaints.length > 0 ? Math.round((onTimeCount / complaints.length) * 100) : 100;

    const txIds = new Set<string>();
    let totalFunds = 0;
    blocks.forEach((b) => {
      b.transactions.forEach((t) => {
        if (!txIds.has(t.txId)) {
          txIds.add(t.txId);
          totalFunds += t.amount || 0;
        }
      });
    });
    transactions.forEach((t) => {
      if (!txIds.has(t.txId)) {
        txIds.add(t.txId);
        totalFunds += t.amount || 0;
      }
    });

    const isChainValid = (lastAuditResult ? lastAuditResult.isValid : true) && !isTampered;

    return {
      totalComplaints: complaints.length,
      resolvedCount,
      resolutionPct,
      slaPct,
      totalBlocks: blocks.length,
      totalTransactions: txIds.size,
      totalFunds,
      isChainValid,
    };
  }, [complaints, transactions, blocks, lastAuditResult, isTampered]);

  if (!isOpen) return null;

  const formatRupiah = (val: number) =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(val);

  const updateField = <K extends keyof OfficialCombinedReportOptions>(
    key: K,
    value: OfficialCombinedReportOptions[K]
  ) => {
    setOptions((prev) => ({ ...prev, [key]: value }));
  };

  const handleSelectDepartmentHead = (presetKey: string) => {
    const preset = DEPARTMENT_HEAD_PRESETS.find((p) => p.key === presetKey);
    if (!preset) {
      updateField('departmentHeadKey', 'custom');
      return;
    }
    setOptions((prev) => ({
      ...prev,
      departmentHeadKey: preset.key,
      departmentHeadUnit: preset.departmentName,
      departmentHeadName: preset.headName,
      departmentHeadRole: preset.headRole,
      departmentHeadNip: preset.headNip,
    }));
  };

  const hasAnyContentSection =
    options.includeComplaints ||
    options.includeStatsBreakdown ||
    options.includeBlockAudit ||
    options.includeAllTransactions;

  const handleGenerate = async () => {
    if (!hasAnyContentSection) {
      setErrorMessage('Pilih minimal satu bagian laporan untuk disertakan ke dalam dokumen PDF.');
      return;
    }

    setErrorMessage(null);
    setResult(null);
    setSigVerifyState('idle');
    setDownloadedSigFile(null);
    setIsGenerating(true);

    try {
      const reportResult = await generateOfficialCombinedReportPdf(
        complaints,
        transactions,
        blocks,
        lastAuditResult,
        isTampered,
        options
      );
      setResult(reportResult);
      if (reportResult.cryptoSignature) {
        setSigVerifyState('valid');
      }
      playNotificationTone('success');
    } catch (err) {
      console.error('Gagal menerbitkan laporan PDF resmi gabungan:', err);
      setErrorMessage(
        'Terjadi kendala saat menyusun atau menandatangani dokumen PDF. Silakan periksa data lalu coba kembali.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopyChecksum = () => {
    if (!result?.checksum) return;
    navigator.clipboard.writeText(`0x${result.checksum}`);
    setCopiedChecksum(true);
    setTimeout(() => setCopiedChecksum(false), 2200);
  };

  const handleVerifySignature = async () => {
    if (!result?.cryptoSignature) return;
    setSigVerifyState('verifying');
    const isValid = await verifyCryptographicSignature(result.cryptoSignature);
    setSigVerifyState(isValid ? 'valid' : 'invalid');
    if (isValid) {
      playNotificationTone('audit');
    }
  };

  const handleDownloadSigProof = () => {
    if (!result?.cryptoSignature) return;
    const file = downloadSignatureProofJson(
      result.cryptoSignature,
      result.documentId,
      result.documentNumber,
      result.filename
    );
    setDownloadedSigFile(file);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="official-combined-pdf-title"
    >
      <div className="w-full max-w-3xl max-h-[92vh] bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-slate-800 bg-slate-900/95">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
              Dokumen Resmi Instansi · Format A4 · Tanda Tangan Kriptografis
            </p>
            <h2
              id="official-combined-pdf-title"
              className="text-lg font-bold text-white tracking-tight"
            >
              Unduh Laporan Rekapitulasi Pengaduan &amp; Audit Blockchain
            </h2>
            <p className="text-xs text-slate-400">
              Dilengkapi kop surat, checksum SHA-256, QR Code verifikasi, serta opsi tanda tangan digital kriptografis ECDSA P-256 dari kepala dinas terkait.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            aria-label="Tutup jendela ekspor PDF"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto px-6 py-5 space-y-5">
          {/* Executive Preview Strip */}
          <div className="rounded-xl bg-slate-950/60 border border-slate-800 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-800">
              <div className="flex items-center gap-2 text-xs font-semibold">
                {summary.isChainValid ? (
                  <>
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    <span className="text-emerald-300">
                      Status Integritas Rantai Blok: Sah &amp; Terverifikasi
                    </span>
                  </>
                ) : (
                  <>
                    <AlertOctagon className="w-4 h-4 text-rose-400" />
                    <span className="text-rose-300">
                      Status Integritas Rantai Blok: Anomali Terdeteksi
                    </span>
                  </>
                )}
              </div>
              <span className="text-[11px] text-slate-400 font-mono">
                {options.enableCryptoSignature ? 'ECDSA-P256-SHA256 Aktif' : 'Tanpa TTD Kriptografis'}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <p className="text-[11px] text-slate-400">Rekap Pengaduan</p>
                <p className="text-base font-bold text-white tabular-nums">
                  {summary.totalComplaints} Tiket
                </p>
                <p className="text-[11px] text-emerald-400 tabular-nums">
                  {summary.resolutionPct}% tuntas · SLA {summary.slaPct}%
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-400">Rantai Blok</p>
                <p className="text-base font-bold text-white tabular-nums">
                  {summary.totalBlocks} Blok
                </p>
                <p
                  className={`text-[11px] ${
                    summary.isChainValid ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {summary.isChainValid ? 'Hash & Merkle cocok' : 'Perlu pemeriksaan'}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-400">Transaksi On-Chain</p>
                <p className="text-base font-bold text-white tabular-nums">
                  {summary.totalTransactions} Entri
                </p>
                <p className="text-[11px] text-slate-400">Seluruh baris dimuat</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-400">Dana Publik Diaudit</p>
                <p className="text-base font-bold text-emerald-300 tabular-nums">
                  {formatRupiah(summary.totalFunds)}
                </p>
                <p className="text-[11px] text-slate-400">Termasuk layanan Rp 0</p>
              </div>
            </div>
          </div>

          {/* Cryptographic Digital Signature Section (Kepala Dinas Terkait) */}
          <div className="rounded-xl bg-emerald-950/20 border border-emerald-800/50 p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-emerald-400 shrink-0" />
                <div>
                  <p className="text-xs font-bold text-white">
                    Tanda Tangan Digital Kriptografis Kepala Dinas
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Menerbitkan pasangan kunci ECDSA P-256 &amp; tanda tangan SHA-256 yang dapat diverifikasi ulang secara matematis.
                  </p>
                </div>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-300 cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={options.enableCryptoSignature}
                  onChange={(e) => updateField('enableCryptoSignature', e.target.checked)}
                  className="accent-emerald-500"
                  id="toggle-crypto-signature"
                />
                <span>Sertakan</span>
              </label>
            </div>

            {options.enableCryptoSignature && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-emerald-900/60">
                <label className="space-y-1 sm:col-span-2">
                  <span className="text-[11px] font-medium text-slate-300">
                    Pilih Kepala Dinas / OPD Terkait
                  </span>
                  <select
                    value={options.departmentHeadKey}
                    onChange={(e) => handleSelectDepartmentHead(e.target.value)}
                    id="select-department-head"
                    className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                  >
                    {DEPARTMENT_HEAD_PRESETS.map((preset) => (
                      <option key={preset.key} value={preset.key}>
                        {preset.departmentName} — {preset.headName}
                      </option>
                    ))}
                    <option value="custom">Kustom / Isi Manual</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] font-medium text-slate-300">Nama Kepala Dinas</span>
                  <input
                    type="text"
                    value={options.departmentHeadName}
                    onChange={(e) => updateField('departmentHeadName', e.target.value)}
                    className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-medium text-slate-300">NIP Kepala Dinas</span>
                  <input
                    type="text"
                    value={options.departmentHeadNip}
                    onChange={(e) => updateField('departmentHeadNip', e.target.value)}
                    className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-emerald-500"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-medium text-slate-300">Jabatan</span>
                  <input
                    type="text"
                    value={options.departmentHeadRole}
                    onChange={(e) => updateField('departmentHeadRole', e.target.value)}
                    className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-medium text-slate-300">Dinas / Unit Terkait</span>
                  <input
                    type="text"
                    value={options.departmentHeadUnit}
                    onChange={(e) => updateField('departmentHeadUnit', e.target.value)}
                    className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </label>
              </div>
            )}
          </div>

          {/* Official Letterhead & Signatory Form */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300">
              <Building2 className="w-4 h-4 text-emerald-400" />
              <span>Identitas Kop Surat &amp; Pejabat Pengesahan Inspektorat</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-[11px] font-medium text-slate-300">Nama Instansi</span>
                <input
                  type="text"
                  value={options.agencyName}
                  onChange={(e) => updateField('agencyName', e.target.value)}
                  className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-medium text-slate-300">Unit Pengawas</span>
                <input
                  type="text"
                  value={options.unitName}
                  onChange={(e) => updateField('unitName', e.target.value)}
                  className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="text-[11px] font-medium text-slate-300">Alamat Resmi Instansi</span>
                <input
                  type="text"
                  value={options.agencyAddress}
                  onChange={(e) => updateField('agencyAddress', e.target.value)}
                  className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-medium text-slate-300">Awalan Nomor Surat</span>
                <input
                  type="text"
                  value={options.documentNumberPrefix}
                  onChange={(e) => updateField('documentNumberPrefix', e.target.value)}
                  className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-emerald-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-medium text-slate-300">Periode Laporan</span>
                <input
                  type="text"
                  value={options.periodLabel}
                  onChange={(e) => updateField('periodLabel', e.target.value)}
                  className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-medium text-slate-300">Nama Pengesah</span>
                <input
                  type="text"
                  value={options.signerName}
                  onChange={(e) => updateField('signerName', e.target.value)}
                  className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-medium text-slate-300">NIP Pengesah</span>
                <input
                  type="text"
                  value={options.signerNip}
                  onChange={(e) => updateField('signerNip', e.target.value)}
                  className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-emerald-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-medium text-slate-300">Jabatan Pengesah</span>
                <input
                  type="text"
                  value={options.signerRole}
                  onChange={(e) => updateField('signerRole', e.target.value)}
                  className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-medium text-slate-300">Kota Penerbitan</span>
                <input
                  type="text"
                  value={options.cityName}
                  onChange={(e) => updateField('cityName', e.target.value)}
                  className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </label>
            </div>
          </div>

          {/* Section Toggles */}
          <div className="space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Cakupan Bagian Dokumen
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-800/60 border border-slate-700/70 hover:border-emerald-500/40 cursor-pointer transition-colors">
                <input
                  type="checkbox"
                  checked={options.includeComplaints}
                  onChange={(e) => updateField('includeComplaints', e.target.checked)}
                  className="mt-0.5 accent-emerald-500"
                />
                <div className="space-y-0.5">
                  <span className="font-semibold text-white flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-emerald-400" />
                    Rekapitulasi Pengaduan Warga
                  </span>
                  <p className="text-[11px] text-slate-400">
                    Tabel {summary.totalComplaints} tiket lengkap, SLA &amp; NIK tersamarkan.
                  </p>
                </div>
              </label>

              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-800/60 border border-slate-700/70 hover:border-emerald-500/40 cursor-pointer transition-colors">
                <input
                  type="checkbox"
                  checked={options.includeStatsBreakdown}
                  onChange={(e) => updateField('includeStatsBreakdown', e.target.checked)}
                  className="mt-0.5 accent-emerald-500"
                />
                <div className="space-y-0.5">
                  <span className="font-semibold text-white flex items-center gap-1.5">
                    <BarChart3 className="w-3.5 h-3.5 text-emerald-400" />
                    Statistik Kategori &amp; Pilar Profetik
                  </span>
                  <p className="text-[11px] text-slate-400">
                    Ringkasan kategori aduan &amp; pilar Shiddiq–Fathanah.
                  </p>
                </div>
              </label>

              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-800/60 border border-slate-700/70 hover:border-emerald-500/40 cursor-pointer transition-colors">
                <input
                  type="checkbox"
                  checked={options.includeBlockAudit}
                  onChange={(e) => updateField('includeBlockAudit', e.target.checked)}
                  className="mt-0.5 accent-emerald-500"
                />
                <div className="space-y-0.5">
                  <span className="font-semibold text-white flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-emerald-400" />
                    Audit Integritas Rantai Blok
                  </span>
                  <p className="text-[11px] text-slate-400">
                    Hash SHA-256, Merkle Root &amp; status {summary.totalBlocks} blok.
                  </p>
                </div>
              </label>

              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-800/60 border border-slate-700/70 hover:border-emerald-500/40 cursor-pointer transition-colors">
                <input
                  type="checkbox"
                  checked={options.includeAllTransactions}
                  onChange={(e) => updateField('includeAllTransactions', e.target.checked)}
                  className="mt-0.5 accent-emerald-500"
                />
                <div className="space-y-0.5">
                  <span className="font-semibold text-white flex items-center gap-1.5">
                    <Coins className="w-3.5 h-3.5 text-emerald-400" />
                    Seluruh Transaksi Publik On-Chain
                  </span>
                  <p className="text-[11px] text-slate-400">
                    Daftar utuh {summary.totalTransactions} transaksi tanpa pemotongan.
                  </p>
                </div>
              </label>

              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-800/60 border border-slate-700/70 hover:border-emerald-500/40 cursor-pointer transition-colors">
                <input
                  type="checkbox"
                  checked={options.includeQrCode}
                  onChange={(e) => updateField('includeQrCode', e.target.checked)}
                  className="mt-0.5 accent-emerald-500"
                />
                <div className="space-y-0.5">
                  <span className="font-semibold text-white flex items-center gap-1.5">
                    <QrCode className="w-3.5 h-3.5 text-emerald-400" />
                    QR Code Verifikasi Dokumen
                  </span>
                  <p className="text-[11px] text-slate-400">
                    Memuat ID, serial sertifikat &amp; fingerprint kunci publik.
                  </p>
                </div>
              </label>

              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-800/60 border border-slate-700/70 hover:border-emerald-500/40 cursor-pointer transition-colors">
                <input
                  type="checkbox"
                  checked={options.includeDigitalSignature}
                  onChange={(e) => updateField('includeDigitalSignature', e.target.checked)}
                  className="mt-0.5 accent-emerald-500"
                />
                <div className="space-y-0.5">
                  <span className="font-semibold text-white flex items-center gap-1.5">
                    <PenTool className="w-3.5 h-3.5 text-emerald-400" />
                    Blok Tanda Tangan Resmi
                  </span>
                  <p className="text-[11px] text-slate-400">
                    Kolom pengesahan elektronik lengkap dengan NIP.
                  </p>
                </div>
              </label>
            </div>
          </div>

          {/* Inline Error */}
          {errorMessage && (
            <div className="rounded-xl bg-rose-950/50 border border-rose-700/70 px-4 py-3 text-xs text-rose-200 flex items-center gap-2.5">
              <AlertOctagon className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Success Banner + Cryptographic Verification Controls */}
          {result && (
            <div className="rounded-xl bg-emerald-950/60 border border-emerald-600/70 p-4 space-y-3 text-xs">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="font-bold text-white">
                    Laporan PDF Resmi berhasil diterbitkan &amp; diunduh ({result.totalPages} halaman)
                  </p>
                  <p className="text-emerald-200 font-mono text-[11px] truncate">
                    {result.filename}
                  </p>
                  <p className="text-[11px] text-slate-300 tabular-nums">
                    No. {result.documentNumber} · {result.totalComplaints} aduan · {result.totalBlocks} blok · {result.totalTransactions} transaksi
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-emerald-800/70">
                <span className="font-mono text-[10px] text-emerald-300 truncate">
                  SHA-256: 0x{result.checksum}
                </span>
                <button
                  onClick={handleCopyChecksum}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-800/80 hover:bg-emerald-700 text-white text-[11px] font-medium transition-colors cursor-pointer shrink-0"
                >
                  {copiedChecksum ? (
                    <>
                      <Check className="w-3 h-3" />
                      <span>Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Salin Hash</span>
                    </>
                  )}
                </button>
              </div>

              {/* Cryptographic Signature Verification Panel */}
              {result.cryptoSignature && (
                <div className="rounded-lg bg-slate-950/70 border border-emerald-700/50 p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-emerald-300 flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5" />
                      Sertifikat {result.cryptoSignature.certificateSerial}
                    </span>
                    <span className="text-[10px] font-mono text-slate-300">
                      {result.cryptoSignature.algorithm}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300">
                    Ditandatangani oleh <strong className="text-white">{result.cryptoSignature.signerName}</strong> ({result.cryptoSignature.departmentName})
                  </p>
                  <p className="text-[10px] font-mono text-emerald-400 truncate">
                    Fingerprint: {result.cryptoSignature.publicKeyFingerprint}
                  </p>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleVerifySignature}
                      disabled={sigVerifyState === 'verifying'}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>
                        {sigVerifyState === 'verifying'
                          ? 'Memverifikasi...'
                          : sigVerifyState === 'valid'
                          ? 'Tanda Tangan Sah (Verifikasi Ulang)'
                          : sigVerifyState === 'invalid'
                          ? 'Verifikasi Gagal'
                          : 'Verifikasi Tanda Tangan'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={handleDownloadSigProof}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-[11px] font-semibold transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Unduh Bukti .SIG.JSON</span>
                    </button>
                  </div>

                  {downloadedSigFile && (
                    <p className="text-[10px] font-mono text-slate-400 truncate">
                      Bukti tersimpan: {downloadedSigFile}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-6 py-4 border-t border-slate-800 bg-slate-900/95">
          <p className="text-[11px] text-slate-400">
            Data NIK warga otomatis disamarkan demi perlindungan privasi (UU PDP).
          </p>
          <div className="flex items-center justify-end gap-2.5 shrink-0">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              Tutup
            </button>
            <button
              onClick={handleGenerate}
              disabled={isGenerating || !hasAnyContentSection}
              id="btn-confirm-download-official-pdf"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{options.enableCryptoSignature ? 'Menandatangani & Menyusun PDF...' : 'Menyusun PDF Resmi...'}</span>
                </>
              ) : (
                <>
                  <FileDown className="w-4 h-4" />
                  <span>Unduh Laporan PDF Resmi</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
