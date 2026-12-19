import React, { useMemo, useState } from 'react';
import {
  X,
  FileSpreadsheet,
  Download,
  CheckCircle2,
  Layers,
  FileText,
  Coins,
  BarChart3,
  Package,
} from 'lucide-react';
import { BlockchainBlock, BlockchainTransaction, Complaint } from '../types';
import { VerificationResult } from '../services/blockchain';
import { playNotificationTone } from '../services/audioNotification';
import {
  CsvDatasetType,
  CsvDelimiter,
  CsvExportResult,
  consolidateTransactions,
  exportDatasetToCsv,
} from '../utils/csvExportGenerator';

interface DataCsvExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  complaints: Complaint[];
  transactions: BlockchainTransaction[];
  blocks: BlockchainBlock[];
  lastAuditResult: VerificationResult | null;
  isTampered: boolean;
  initialDataset?: CsvDatasetType;
}

export const DataCsvExportModal: React.FC<DataCsvExportModalProps> = ({
  isOpen,
  onClose,
  complaints,
  transactions,
  blocks,
  lastAuditResult,
  isTampered,
  initialDataset = 'combined',
}) => {
  const [datasetType, setDatasetType] = useState<CsvDatasetType>(initialDataset);
  const [delimiter, setDelimiter] = useState<CsvDelimiter>(';');
  const [includeBom, setIncludeBom] = useState(true);
  const [includeHeader, setIncludeHeader] = useState(true);
  const [results, setResults] = useState<CsvExportResult[]>([]);

  const stats = useMemo(() => {
    const allTxs = consolidateTransactions(transactions, blocks);
    const totalFunds = allTxs.reduce((sum, tx) => sum + (tx.amount || 0), 0);
    return {
      complaintCount: complaints.length,
      txCount: allTxs.length,
      combinedCount: complaints.length + allTxs.length,
      totalFunds,
      blockCount: blocks.length,
    };
  }, [complaints, transactions, blocks]);

  if (!isOpen) return null;

  const formatRupiah = (val: number) =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(val);

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    return `${(bytes / 1024).toFixed(1)} KB`;
  };

  const datasetOptions: Array<{
    id: CsvDatasetType;
    title: string;
    desc: string;
    rowsLabel: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'combined',
      title: 'Gabungan Lengkap (Pengaduan + Transaksi)',
      desc: 'Satu tabel datar terstandar untuk pivot table, Power BI, atau analisis silang.',
      rowsLabel: `${stats.combinedCount} baris · 19 kolom`,
      icon: <Layers className="w-4 h-4 text-emerald-400" />,
    },
    {
      id: 'complaints',
      title: 'Rekapitulasi Pengaduan Warga',
      desc: 'Detail tiket, koordinat GPS, SLA jam, kepatuhan, rating, dan NIK tersamarkan.',
      rowsLabel: `${stats.complaintCount} baris · 27 kolom`,
      icon: <FileText className="w-4 h-4 text-sky-400" />,
    },
    {
      id: 'transactions',
      title: 'Audit Transaksi Publik On-Chain',
      desc: 'Seluruh transaksi buku besar, nominal IDR, pilar profetik, hash & status blok.',
      rowsLabel: `${stats.txCount} baris · 19 kolom`,
      icon: <Coins className="w-4 h-4 text-amber-400" />,
    },
    {
      id: 'summary',
      title: 'Ringkasan Agregasi (Kategori & Pilar)',
      desc: 'KPI eksekutif, capaian per kategori aduan, dan rekap per pilar Shiddiq–Fathanah.',
      rowsLabel: 'Agregasi siap dasbor · 8 kolom',
      icon: <BarChart3 className="w-4 h-4 text-teal-400" />,
    },
  ];

  const handleDownloadSelected = () => {
    const res = exportDatasetToCsv(
      complaints,
      transactions,
      blocks,
      lastAuditResult,
      isTampered,
      { datasetType, delimiter, includeBom, includeHeader }
    );
    setResults([res]);
    playNotificationTone('success');
  };

  const handleDownloadBundle = () => {
    const types: CsvDatasetType[] = ['complaints', 'transactions', 'summary'];
    const exported: CsvExportResult[] = types.map((t) =>
      exportDatasetToCsv(complaints, transactions, blocks, lastAuditResult, isTampered, {
        datasetType: t,
        delimiter,
        includeBom,
        includeHeader,
      })
    );
    setResults(exported);
    playNotificationTone('success');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="csv-export-modal-title"
    >
      <div className="w-full max-w-2xl max-h-[92vh] bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-slate-800">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Ekspor Data Mentah · Excel, Sheets &amp; BI</span>
            </p>
            <h2 id="csv-export-modal-title" className="text-lg font-bold text-white tracking-tight">
              Ekspor Rekapitulasi Pengaduan &amp; Transaksi (.CSV)
            </h2>
            <p className="text-xs text-slate-400">
              Pilih struktur dataset dan pemisah kolom untuk analisis mendalam. NIK warga otomatis disamarkan demi perlindungan privasi.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            aria-label="Tutup modal ekspor CSV"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto px-6 py-5 space-y-5">
          {/* Quick Summary Strip */}
          <div className="grid grid-cols-3 gap-3 bg-slate-950/60 border border-slate-800 rounded-xl p-3.5 text-xs">
            <div>
              <p className="text-[11px] text-slate-400">Pengaduan</p>
              <p className="text-base font-bold text-white tabular-nums">
                {stats.complaintCount} Tiket
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-400">Transaksi On-Chain</p>
              <p className="text-base font-bold text-white tabular-nums">
                {stats.txCount} Entri
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-400">Dana Publik Terdata</p>
              <p className="text-base font-bold text-emerald-300 tabular-nums">
                {formatRupiah(stats.totalFunds)}
              </p>
            </div>
          </div>

          {/* Dataset Selector */}
          <div className="space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Pilih Struktur Dataset CSV
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {datasetOptions.map((opt) => {
                const isSelected = datasetType === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDatasetType(opt.id)}
                    className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer space-y-1.5 ${
                      isSelected
                        ? 'bg-emerald-950/35 border-emerald-500 ring-1 ring-emerald-500/40'
                        : 'bg-slate-800/50 border-slate-700/70 hover:border-slate-500'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <div className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 shrink-0">
                        {opt.icon}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white leading-snug">{opt.title}</p>
                        <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">{opt.desc}</p>
                      </div>
                    </div>
                    <p className="text-[10px] font-mono text-emerald-300 pl-9 tabular-nums">
                      {opt.rowsLabel}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Format Options */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-200">Pemisah Kolom (Delimiter)</p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDelimiter(';')}
                  className={`flex-1 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                    delimiter === ';'
                      ? 'bg-emerald-600 text-white border-emerald-500'
                      : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                  }`}
                >
                  Titik Koma (;) Excel ID
                </button>
                <button
                  type="button"
                  onClick={() => setDelimiter(',')}
                  className={`flex-1 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                    delimiter === ','
                      ? 'bg-emerald-600 text-white border-emerald-500'
                      : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                  }`}
                >
                  Koma (,) Sheets / BI
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-200">Kompatibilitas Berkas</p>
              <div className="space-y-1.5 text-xs text-slate-300">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeHeader}
                    onChange={(e) => setIncludeHeader(e.target.checked)}
                    className="accent-emerald-500"
                  />
                  <span>Sertakan baris header nama kolom</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeBom}
                    onChange={(e) => setIncludeBom(e.target.checked)}
                    className="accent-emerald-500"
                  />
                  <span>Encoding UTF-8 BOM (disarankan untuk Excel)</span>
                </label>
              </div>
            </div>
          </div>

          {/* Success Banner */}
          {results.length > 0 && (
            <div className="rounded-xl bg-emerald-950/60 border border-emerald-600/70 p-4 space-y-2 text-xs">
              <div className="flex items-center gap-2 font-bold text-white">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  {results.length > 1
                    ? `${results.length} berkas paket CSV berhasil diunduh`
                    : 'Berkas CSV berhasil diunduh'}
                </span>
              </div>
              <div className="space-y-1">
                {results.map((r) => (
                  <div
                    key={r.filename}
                    className="flex items-center justify-between gap-2 text-[11px] font-mono text-emerald-200"
                  >
                    <span className="truncate">{r.filename}</span>
                    <span className="text-slate-300 shrink-0 tabular-nums">
                      {r.rowCount} baris · {formatBytes(r.byteSize)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-6 py-4 border-t border-slate-800 bg-slate-900">
          <button
            type="button"
            onClick={handleDownloadBundle}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Package className="w-4 h-4 text-emerald-400" />
            <span>Unduh Paket Lengkap (3 CSV)</span>
          </button>

          <div className="flex items-center justify-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold transition-colors cursor-pointer"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={handleDownloadSelected}
              id="btn-confirm-download-csv"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>Unduh CSV Terpilih</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
