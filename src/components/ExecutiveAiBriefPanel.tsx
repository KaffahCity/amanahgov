import React, { useMemo, useState } from 'react';
import {
  Sparkles,
  Loader2,
  AlertOctagon,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Copy,
  Check,
  FileDown,
  RefreshCw,
  ArrowUpRight,
  Building2,
  Printer,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { BlockchainBlock, BlockchainTransaction, Complaint } from '../types';
import { VerificationResult } from '../services/blockchain';
import { buildAmanahLiveContext } from '../services/tanyaAmanahGovService';
import { playNotificationTone } from '../services/audioNotification';

export interface ExecutiveBriefRisk {
  title: string;
  severity: 'TINGGI' | 'SEDANG' | 'RENDAH';
  evidence: string;
  impactedTickets: string[];
}

export interface ExecutiveBriefDecision {
  priority: 'P1' | 'P2' | 'P3';
  action: string;
  owner: string;
  targetWindow: string;
  expectedImpact: string;
}

export interface ExecutiveBriefData {
  headline: string;
  statusLevel: 'AMAN' | 'WASPADA' | 'KRITIS';
  executiveSummary: string;
  criticalRisks: ExecutiveBriefRisk[];
  priorityDecisions: ExecutiveBriefDecision[];
  budgetAndIntegrityNote: string;
  sdgsAndAmanahAlignment: string;
}

interface ExecutiveAiBriefPanelProps {
  complaints: Complaint[];
  transactions?: BlockchainTransaction[];
  blocks?: BlockchainBlock[];
  lastAuditResult?: VerificationResult | null;
  isTampered?: boolean;
  onSelectComplaint?: (complaintId: string) => void;
  onOpenOfficialPdfModal?: () => void;
}

const SCOPE_OPTIONS = [
  'Seluruh Pemerintah Daerah',
  'Dinas Bina Marga & Penataan Ruang',
  'Dinas Sosial',
  'Dinas Kesehatan',
  'DPMPTSP',
  'Disdukcapil',
  'Inspektorat Daerah',
];

export const ExecutiveAiBriefPanel: React.FC<ExecutiveAiBriefPanelProps> = ({
  complaints,
  transactions = [],
  blocks = [],
  lastAuditResult = null,
  isTampered = false,
  onSelectComplaint,
  onOpenOfficialPdfModal,
}) => {
  const [departmentScope, setDepartmentScope] = useState<string>(SCOPE_OPTIONS[0]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [brief, setBrief] = useState<ExecutiveBriefData | null>(null);
  const [generatedAt, setGeneratedAt] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const scopedData = useMemo(() => {
    const isAll = departmentScope === SCOPE_OPTIONS[0];
    const scopeLower = departmentScope.toLowerCase();

    const filteredComplaints = isAll
      ? complaints
      : complaints.filter((c) => {
          const opd = c.assignedDepartment.toLowerCase();
          return (
            opd.includes(scopeLower.split(' ')[0]) &&
            (scopeLower.includes('bina')
              ? opd.includes('bina') || opd.includes('pekerjaan umum')
              : scopeLower.includes('sosial')
              ? opd.includes('sosial')
              : scopeLower.includes('kesehatan')
              ? opd.includes('kesehatan')
              : scopeLower.includes('dpmptsp')
              ? opd.includes('ptsp') || opd.includes('penanaman')
              : scopeLower.includes('dukcapil')
              ? opd.includes('dukcapil') || opd.includes('kependudukan')
              : scopeLower.includes('inspektorat')
              ? opd.includes('inspektorat') || opd.includes('satgas')
              : true)
          );
        });

    const targetComplaints = filteredComplaints.length > 0 ? filteredComplaints : complaints;
    const onTimeCount = targetComplaints.filter((c) => c.elapsedHours <= c.slaTargetHours).length;
    const slaPct =
      targetComplaints.length > 0
        ? Math.round((onTimeCount / targetComplaints.length) * 100)
        : 100;
    const urgentCount = targetComplaints.filter((c) => c.urgency === 'Darurat').length;
    const totalFunds = transactions.reduce((sum, t) => sum + (t.amount || 0), 0);
    const isChainValid = (lastAuditResult ? lastAuditResult.isValid : true) && !isTampered;

    return {
      complaints: targetComplaints,
      slaPct,
      urgentCount,
      totalFunds,
      isChainValid,
      isFallbackAll: !isAll && filteredComplaints.length === 0,
    };
  }, [departmentScope, complaints, transactions, lastAuditResult, isTampered]);

  const formatRupiah = (val: number) => {
    if (val >= 1_000_000_000) return `Rp ${(val / 1_000_000_000).toFixed(2)} M`;
    if (val >= 1_000_000) return `Rp ${(val / 1_000_000).toFixed(1)} Jt`;
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(val);
  };

  const handleGenerateBrief = async () => {
    setErrorMessage(null);
    setIsLoading(true);
    try {
      const liveContext = buildAmanahLiveContext(
        scopedData.complaints,
        transactions,
        blocks,
        lastAuditResult,
        isTampered
      );

      const response = await fetch('/api/executive-brief', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          departmentScope,
          context: liveContext,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data?.brief) {
        throw new Error(
          data?.error || `Gagal menyusun ringkasan eksekutif (status ${response.status}).`
        );
      }

      setBrief(data.brief as ExecutiveBriefData);
      setGeneratedAt(
        new Date(data.generatedAt || Date.now()).toLocaleString('id-ID', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      );
      playNotificationTone('success');
    } catch (err: any) {
      setErrorMessage(
        err?.message || 'Terjadi kendala saat menghubungi layanan ringkasan eksekutif AI.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopyBrief = () => {
    if (!brief) return;
    const text = [
      `RINGKASAN EKSEKUTIF INSTANSI (${departmentScope})`,
      `Status: ${brief.statusLevel}`,
      `Tajuk: ${brief.headline}`,
      '',
      brief.executiveSummary,
      '',
      'RISIKO KRITIS:',
      ...brief.criticalRisks.map(
        (r) => `- [${r.severity}] ${r.title}: ${r.evidence} (${r.impactedTickets.join(', ')})`
      ),
      '',
      'REKOMENDASI KEPUTUSAN CEPAT:',
      ...brief.priorityDecisions.map(
        (d) => `- [${d.priority}] ${d.action} | PIC: ${d.owner} | Target: ${d.targetWindow}`
      ),
      '',
      `Anggaran & Integritas: ${brief.budgetAndIntegrityNote}`,
      `SDGs & Nilai Amanah: ${brief.sdgsAndAmanahAlignment}`,
    ].join('\n');

    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  const handleDownloadExecutiveMemoPdf = () => {
    if (!brief) return;
    const safe = (str: string) =>
      String(str || '-')
        .replace(/[^\x20-\x7E\u00A0-\u00FF]/g, '')
        .replace(/\s+/g, ' ')
        .trim();

    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pw = doc.internal.pageSize.getWidth();
    const margin = 14;
    const cw = pw - margin * 2;
    let y = 16;

    // Header
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, pw, 26, 'F');
    doc.setFillColor(5, 150, 105);
    doc.rect(0, 26, pw, 1.5, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(255, 255, 255);
    doc.text('MEMO RINGKASAN EKSEKUTIF INSTANSI (AI DECISION BRIEF)', margin, 11.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(203, 213, 225);
    doc.text(
      safe(`Cakupan: ${departmentScope}  |  Diperbarui: ${generatedAt || new Date().toLocaleString('id-ID')}`),
      margin,
      18.5
    );

    y = 35;

    // Status & Headline
    const statusColor: [number, number, number] =
      brief.statusLevel === 'KRITIS'
        ? [190, 18, 60]
        : brief.statusLevel === 'WASPADA'
        ? [180, 83, 9]
        : [4, 120, 87];
    doc.setFillColor(...statusColor);
    doc.roundedRect(margin, y, 36, 7, 1, 1, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(255, 255, 255);
    doc.text(`STATUS: ${brief.statusLevel}`, margin + 18, y + 4.8, { align: 'center' });
    y += 11;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    const headlineLines = doc.splitTextToSize(safe(brief.headline), cw);
    doc.text(headlineLines, margin, y);
    y += headlineLines.length * 5.2 + 2;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    const sumLines = doc.splitTextToSize(safe(brief.executiveSummary), cw);
    doc.text(sumLines, margin, y);
    y += sumLines.length * 4.4 + 6;

    // Risks
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text('I. RISIKO & HAMBATAN PRIORITAS', margin, y);
    y += 5;

    brief.criticalRisks.forEach((risk) => {
      const evLines = doc.splitTextToSize(safe(risk.evidence), cw - 6);
      const boxH = 9 + evLines.length * 3.8 + (risk.impactedTickets.length ? 4 : 0);
      if (y + boxH > 275) {
        doc.addPage();
        y = 18;
      }
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(margin, y, cw, boxH, 1.2, 1.2, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(15, 23, 42);
      doc.text(safe(`[${risk.severity}] ${risk.title}`), margin + 3, y + 4.8);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(71, 85, 105);
      doc.text(evLines, margin + 3, y + 9);
      if (risk.impactedTickets.length) {
        doc.setFont('courier', 'bold');
        doc.setFontSize(7);
        doc.setTextColor(4, 120, 87);
        doc.text(`Tiket Terdampak: ${risk.impactedTickets.join(', ')}`, margin + 3, y + boxH - 2.5);
      }
      y += boxH + 3;
    });

    y += 4;
    if (y > 240) {
      doc.addPage();
      y = 18;
    }

    // Priority Decisions
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text('II. REKOMENDASI KEPUTUSAN CEPAT', margin, y);
    y += 5;

    brief.priorityDecisions.forEach((d) => {
      const actLines = doc.splitTextToSize(safe(`[${d.priority}] ${d.action}`), cw - 6);
      const impLines = doc.splitTextToSize(safe(`Dampak: ${d.expectedImpact}`), cw - 6);
      const boxH = 8 + actLines.length * 4 + impLines.length * 3.6;
      if (y + boxH > 275) {
        doc.addPage();
        y = 18;
      }
      doc.setFillColor(236, 253, 245);
      doc.setDrawColor(167, 243, 208);
      doc.roundedRect(margin, y, cw, boxH, 1.2, 1.2, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(6, 78, 59);
      doc.text(actLines, margin + 3, y + 4.8);
      const metaY = y + 4.8 + actLines.length * 3.8;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.2);
      doc.setTextColor(51, 65, 85);
      doc.text(safe(`PIC: ${d.owner}  |  Target: ${d.targetWindow}`), margin + 3, metaY);
      doc.text(impLines, margin + 3, metaY + 4);
      y += boxH + 3;
    });

    y += 4;
    if (y > 250) {
      doc.addPage();
      y = 18;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text('III. ANGGARAN, INTEGRITAS & SDGs', margin, y);
    y += 4.8;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(51, 65, 85);
    const budgetLines = doc.splitTextToSize(safe(brief.budgetAndIntegrityNote), cw);
    doc.text(budgetLines, margin, y);
    y += budgetLines.length * 4 + 3;
    const sdgLines = doc.splitTextToSize(safe(brief.sdgsAndAmanahAlignment), cw);
    doc.text(sdgLines, margin, y);

    const slug = departmentScope.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 28);
    const dateStamp = new Date().toISOString().slice(0, 10);
    doc.save(`Memo_Eksekutif_AI_${slug}_${dateStamp}.pdf`);
    playNotificationTone('success');
  };

  const getStatusStyle = (level: ExecutiveBriefData['statusLevel']) => {
    if (level === 'KRITIS') {
      return 'bg-rose-950/60 text-rose-300 border-rose-700/70';
    }
    if (level === 'WASPADA') {
      return 'bg-amber-950/60 text-amber-300 border-amber-700/70';
    }
    return 'bg-emerald-950/60 text-emerald-300 border-emerald-700/70';
  };

  const getSeverityText = (severity: ExecutiveBriefRisk['severity']) => {
    if (severity === 'TINGGI') return 'text-rose-400';
    if (severity === 'SEDANG') return 'text-amber-400';
    return 'text-emerald-400';
  };

  const getPriorityBadge = (priority: ExecutiveBriefDecision['priority']) => {
    if (priority === 'P1') return 'bg-rose-950/80 text-rose-300 border-rose-700/70';
    if (priority === 'P2') return 'bg-amber-950/80 text-amber-300 border-amber-700/70';
    return 'bg-sky-950/80 text-sky-300 border-sky-700/70';
  };

  return (
    <section
      className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5"
      id="panel-executive-ai-brief"
    >
      {/* Header Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Ringkasan Eksekutif AI · Pengambilan Keputusan Cepat</span>
          </p>
          <h3 className="text-base sm:text-lg font-bold text-white tracking-tight">
            Sintesis Kinerja &amp; Rekomendasi Prioritas untuk Kepala Dinas
          </h3>
          <p className="text-xs text-slate-400">
            Menganalisis data live pengaduan, kepatuhan SLA, dana publik, dan integritas blockchain menjadi arahan keputusan yang siap dieksekusi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="relative flex items-center">
            <Building2 className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
            <select
              value={departmentScope}
              onChange={(e) => setDepartmentScope(e.target.value)}
              aria-label="Pilih cakupan instansi atau dinas"
              className="bg-slate-800 border border-slate-700 rounded-xl pl-8 pr-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
            >
              {SCOPE_OPTIONS.map((scope) => (
                <option key={scope} value={scope}>
                  {scope}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleGenerateBrief}
            disabled={isLoading}
            id="btn-generate-executive-brief"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Menganalisis Data...</span>
              </>
            ) : brief ? (
              <>
                <RefreshCw className="w-4 h-4" />
                <span>Perbarui Analisis</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Susun Ringkasan AI</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Unboxed Live Input Context Strip */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-300 pt-3 border-t border-slate-800 tabular-nums">
        <span>
          <strong className="text-white">{scopedData.complaints.length}</strong> tiket dianalisis
        </span>
        <span className="text-slate-600">·</span>
        <span>
          SLA tepat waktu: <strong className="text-emerald-400">{scopedData.slaPct}%</strong>
        </span>
        <span className="text-slate-600">·</span>
        <span>
          Darurat: <strong className="text-rose-400">{scopedData.urgentCount} tiket</strong>
        </span>
        <span className="text-slate-600">·</span>
        <span>
          Dana terbuka: <strong className="text-white">{formatRupiah(scopedData.totalFunds)}</strong>
        </span>
        <span className="text-slate-600">·</span>
        <span>
          Rantai blok:{' '}
          <strong className={scopedData.isChainValid ? 'text-emerald-400' : 'text-rose-400'}>
            {scopedData.isChainValid ? 'SAH & UTUH' : 'ANOMALI'}
          </strong>
        </span>
        {scopedData.isFallbackAll && (
          <span className="text-[11px] text-amber-300">
            (Belum ada tiket khusus dinas ini; menampilkan seluruh data daerah)
          </span>
        )}
      </div>

      {/* Error Message */}
      {errorMessage && (
        <div className="rounded-xl bg-rose-950/50 border border-rose-700/70 px-4 py-3 text-xs text-rose-200 flex items-center gap-2.5">
          <AlertOctagon className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Generated Executive Brief */}
      {brief && (
        <div className="space-y-4 pt-2 animate-in fade-in duration-200">
          {/* Status & Headline Banner */}
          <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span
                  className={`px-2.5 py-0.5 rounded-md border text-[11px] font-bold tracking-wide ${getStatusStyle(
                    brief.statusLevel
                  )}`}
                >
                  STATUS: {brief.statusLevel}
                </span>
                <span className="text-[11px] text-slate-400">{departmentScope}</span>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-slate-400">
                {generatedAt && <span className="tabular-nums">Diperbarui: {generatedAt}</span>}
                <button
                  type="button"
                  onClick={handleCopyBrief}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" />
                      <span>Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Salin</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadExecutiveMemoPdf}
                  id="btn-download-exec-brief-pdf"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-slate-700 transition-colors cursor-pointer"
                >
                  <Printer className="w-3 h-3" />
                  <span>Memo PDF</span>
                </button>
                {onOpenOfficialPdfModal && (
                  <button
                    type="button"
                    onClick={onOpenOfficialPdfModal}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white transition-colors cursor-pointer"
                  >
                    <FileDown className="w-3 h-3" />
                    <span>PDF Lengkap</span>
                  </button>
                )}
              </div>
            </div>

            <h4 className="text-sm sm:text-base font-bold text-white leading-snug">
              {brief.headline}
            </h4>
            <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
              {brief.executiveSummary}
            </p>
          </div>

          {/* 2-Column Risks & Decisions */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Risks */}
            <div className="rounded-xl bg-slate-800/40 border border-slate-800 p-4 space-y-3">
              <h5 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                Risiko &amp; Hambatan Prioritas
              </h5>
              <div className="space-y-2.5">
                {brief.criticalRisks.map((risk, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-slate-900/90 border border-slate-700/70 space-y-1.5 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-bold text-white leading-snug">{risk.title}</p>
                      <span
                        className={`text-[10px] font-bold shrink-0 ${getSeverityText(risk.severity)}`}
                      >
                        {risk.severity}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300 leading-relaxed">{risk.evidence}</p>
                    {risk.impactedTickets?.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        {risk.impactedTickets.map((ticketId) => (
                          <button
                            key={ticketId}
                            type="button"
                            onClick={() => onSelectComplaint?.(ticketId)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-emerald-300 font-mono text-[10px] border border-slate-700 cursor-pointer"
                          >
                            <span>{ticketId}</span>
                            <ArrowUpRight className="w-2.5 h-2.5" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Priority Decisions */}
            <div className="rounded-xl bg-slate-800/40 border border-slate-800 p-4 space-y-3">
              <h5 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                Rekomendasi Keputusan Cepat
              </h5>
              <div className="space-y-2.5">
                {brief.priorityDecisions.map((decision, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-slate-900/90 border border-slate-700/70 space-y-1.5 text-xs"
                  >
                    <div className="flex items-start gap-2">
                      <span
                        className={`px-1.5 py-0.5 rounded border font-mono text-[10px] font-bold shrink-0 ${getPriorityBadge(
                          decision.priority
                        )}`}
                      >
                        {decision.priority}
                      </span>
                      <p className="font-bold text-white leading-snug">{decision.action}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
                      <span>PIC: {decision.owner}</span>
                      <span className="inline-flex items-center gap-1 text-emerald-300">
                        <Clock className="w-3 h-3" />
                        {decision.targetWindow}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300 leading-relaxed flex items-start gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{decision.expectedImpact}</span>
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Budget, Integrity & SDGs Note */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-semibold text-white">Anggaran &amp; Integritas Blockchain</p>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  {brief.budgetAndIntegrityNote}
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-semibold text-white">Keselarasan SDGs &amp; Amanah</p>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  {brief.sdgsAndAmanahAlignment}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
