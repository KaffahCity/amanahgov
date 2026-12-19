import React, { useMemo, useState } from 'react';
import {
  Globe2,
  Search,
  ShieldCheck,
  AlertOctagon,
  FileDown,
  ArrowUpRight,
  Layers,
  Coins,
  FileText,
  Scale,
  CheckCircle2,
  X,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from 'recharts';
import { BlockchainBlock, BlockchainTransaction, Complaint, PillarType } from '../types';
import { VerificationResult } from '../services/blockchain';
import {
  SDG_GOALS,
  SDG_DIMENSION_COLORS,
  SdgDimension,
  SdgGoalItem,
} from '../data/sdgsData';

interface SdgsAmanahGovViewProps {
  complaints: Complaint[];
  transactions: BlockchainTransaction[];
  blocks: BlockchainBlock[];
  lastAuditResult: VerificationResult | null;
  isTampered: boolean;
  onNavigateToTab: (tab: string) => void;
  onSelectComplaint: (id: string) => void;
  onOpenOfficialPdfModal?: () => void;
}

interface ComputedSdg extends SdgGoalItem {
  liveScore: number;
  relatedComplaints: Complaint[];
  relatedTransactions: BlockchainTransaction[];
  resolvedCount: number;
  onTimeCount: number;
  totalFunds: number;
}

export const SdgsAmanahGovView: React.FC<SdgsAmanahGovViewProps> = ({
  complaints,
  transactions,
  blocks,
  lastAuditResult,
  isTampered,
  onNavigateToTab,
  onSelectComplaint,
  onOpenOfficialPdfModal,
}) => {
  const [selectedDimension, setSelectedDimension] = useState<'SEMUA' | SdgDimension>('SEMUA');
  const [selectedPillar, setSelectedPillar] = useState<'SEMUA' | PillarType>('SEMUA');
  const [onlyCorePriority, setOnlyCorePriority] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSdgNumber, setSelectedSdgNumber] = useState<number>(16);

  const isChainValid = (lastAuditResult ? lastAuditResult.isValid : true) && !isTampered;

  // Merge live complaints, transactions, and blockchain integrity into each SDG
  const computedSdgs = useMemo<ComputedSdg[]>(() => {
    const overallSlaPct =
      complaints.length > 0
        ? Math.round(
            (complaints.filter((c) => c.elapsedHours <= c.slaTargetHours).length /
              complaints.length) *
              100
          )
        : 100;

    return SDG_GOALS.map((goal) => {
      const relatedComplaints = complaints.filter((c) =>
        goal.linkedCategories.includes(c.category)
      );
      const relatedTransactions = transactions.filter((t) =>
        goal.linkedTransactionTypes.includes(t.type)
      );

      const resolvedCount = relatedComplaints.filter(
        (c) => c.status === 'Selesai_Teruji'
      ).length;
      const onTimeCount = relatedComplaints.filter(
        (c) => c.elapsedHours <= c.slaTargetHours
      ).length;
      const totalFunds = relatedTransactions.reduce((sum, tx) => sum + (tx.amount || 0), 0);

      // Dynamic score blending baseline with real live app metrics
      let liveScore = goal.baselineScore;
      if (goal.number === 16) {
        // SDG 16 directly tracks blockchain integrity + SLA accountability
        liveScore = isChainValid ? Math.min(100, Math.round((overallSlaPct * 0.35) + 65)) : 48;
      } else if (relatedComplaints.length > 0) {
        const localSlaPct = Math.round((onTimeCount / relatedComplaints.length) * 100);
        liveScore = Math.min(
          100,
          Math.max(40, Math.round(goal.baselineScore * 0.6 + localSlaPct * 0.4))
        );
      }

      return {
        ...goal,
        liveScore,
        relatedComplaints,
        relatedTransactions,
        resolvedCount,
        onTimeCount,
        totalFunds,
      };
    });
  }, [complaints, transactions, isChainValid]);

  const filteredSdgs = useMemo(() => {
    return computedSdgs.filter((g) => {
      if (selectedDimension !== 'SEMUA' && g.dimension !== selectedDimension) return false;
      if (selectedPillar !== 'SEMUA' && g.pilar !== selectedPillar) return false;
      if (onlyCorePriority && !g.isCorePriority) return false;
      if (searchQuery.trim() !== '') {
        const q = searchQuery.toLowerCase();
        return (
          g.code.toLowerCase().includes(q) ||
          g.title.toLowerCase().includes(q) ||
          g.englishTitle.toLowerCase().includes(q) ||
          g.description.toLowerCase().includes(q) ||
          g.amanahGovAction.toLowerCase().includes(q) ||
          g.maqashid.toLowerCase().includes(q) ||
          g.linkedModuleLabel.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [computedSdgs, selectedDimension, selectedPillar, onlyCorePriority, searchQuery]);

  const activeSdg = useMemo(() => {
    return (
      computedSdgs.find((g) => g.number === selectedSdgNumber) ||
      filteredSdgs[0] ||
      computedSdgs[15]
    );
  }, [computedSdgs, filteredSdgs, selectedSdgNumber]);

  // Dimension average scores for chart
  const dimensionChartData = useMemo(() => {
    const dims: SdgDimension[] = ['Hukum & Tata Kelola', 'Ekonomi', 'Sosial', 'Lingkungan'];
    return dims.map((dim) => {
      const items = computedSdgs.filter((g) => g.dimension === dim);
      const avg =
        items.length > 0
          ? Math.round(items.reduce((sum, g) => sum + g.liveScore, 0) / items.length)
          : 0;
      return {
        dimension: dim === 'Hukum & Tata Kelola' ? 'Tata Kelola' : dim,
        fullDimension: dim,
        score: avg,
        goalsCount: items.length,
        color: SDG_DIMENSION_COLORS[dim],
      };
    });
  }, [computedSdgs]);

  // Core SDGs live complaint mapping for chart
  const priorityLoadChartData = useMemo(() => {
    return computedSdgs
      .filter((g) => g.isCorePriority)
      .map((g) => ({
        name: g.code,
        title: g.shortTitle,
        aduan: g.relatedComplaints.length,
        transaksi: g.relatedTransactions.length,
        score: g.liveScore,
        color: g.color,
      }));
  }, [computedSdgs]);

  // Executive KPIs
  const avgSdgScore = useMemo(() => {
    if (computedSdgs.length === 0) return 0;
    return Math.round(
      computedSdgs.reduce((sum, g) => sum + g.liveScore, 0) / computedSdgs.length
    );
  }, [computedSdgs]);

  const coreCount = useMemo(
    () => computedSdgs.filter((g) => g.isCorePriority).length,
    [computedSdgs]
  );

  const totalFundsTracked = useMemo(
    () => transactions.reduce((sum, tx) => sum + (tx.amount || 0), 0),
    [transactions]
  );

  const formatRupiah = (val: number) => {
    if (val === 0) return 'Rp 0 (Gratis)';
    if (val >= 1_000_000_000) return `Rp ${(val / 1_000_000_000).toFixed(2)} M`;
    if (val >= 1_000_000) return `Rp ${(val / 1_000_000).toFixed(1)} Jt`;
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(val);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
              <Globe2 className="w-3.5 h-3.5" />
              <span>Agenda TPB / UN SDGs 2030 · Maqashid Syariah</span>
            </p>
            <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Pemetaan Tujuan Pembangunan Berkelanjutan (SDGs) AmanahGov
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Setiap pengaduan warga, penyaluran dana publik, aksi lingkungan RT/RW, dan audit integritas blockchain di AmanahGov dihubungkan langsung dengan 17 Tujuan Pembangunan Berkelanjutan (SDGs) agar kinerja pemerintahan terukur secara nyata dan transparan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {onOpenOfficialPdfModal && (
              <button
                onClick={onOpenOfficialPdfModal}
                id="btn-sdgs-export-official-pdf"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <FileDown className="w-4 h-4" />
                <span>Unduh Laporan PDF Resmi</span>
              </button>
            )}
            <button
              onClick={() => onNavigateToTab('blockchain')}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Layers className="w-4 h-4 text-emerald-400" />
              <span>Lihat Audit Blockchain</span>
            </button>
          </div>
        </div>

        {/* 4-Column Summary KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mt-6 pt-5 border-t border-slate-800">
          <div className="bg-slate-800/50 border border-slate-700/70 rounded-xl p-4">
            <p className="text-[11px] font-medium text-slate-400">Indeks Capaian SDGs</p>
            <p className="text-2xl font-bold text-white mt-1 tabular-nums">{avgSdgScore}%</p>
            <p className="text-[11px] text-emerald-400 mt-1 tabular-nums">
              Rata-rata 17 tujuan · {coreCount} prioritas inti
            </p>
          </div>

          <div className="bg-slate-800/50 border border-slate-700/70 rounded-xl p-4">
            <p className="text-[11px] font-medium text-slate-400">SDG 16 · Tata Kelola</p>
            <div className="flex items-center gap-2 mt-1">
              {isChainValid ? (
                <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
              ) : (
                <AlertOctagon className="w-5 h-5 text-rose-400 shrink-0" />
              )}
              <p
                className={`text-lg font-bold ${
                  isChainValid ? 'text-emerald-300' : 'text-rose-300'
                }`}
              >
                {isChainValid ? 'SAH & UTUH' : 'ANOMALI'}
              </p>
            </div>
            <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
              {blocks.length} blok audit SHA-256 aktif
            </p>
          </div>

          <div className="bg-slate-800/50 border border-slate-700/70 rounded-xl p-4">
            <p className="text-[11px] font-medium text-slate-400">Aduan Terpetakan</p>
            <p className="text-2xl font-bold text-white mt-1 tabular-nums">
              {complaints.length} Tiket
            </p>
            <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
              {complaints.filter((c) => c.status === 'Selesai_Teruji').length} tuntas teruji
            </p>
          </div>

          <div className="bg-slate-800/50 border border-slate-700/70 rounded-xl p-4">
            <p className="text-[11px] font-medium text-slate-400">Dana Publik Terlacak</p>
            <p className="text-2xl font-bold text-emerald-300 mt-1 tabular-nums">
              {formatRupiah(totalFundsTracked)}
            </p>
            <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
              {transactions.length} entri buku besar terbuka
            </p>
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Dimension Average Chart */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-sm font-bold text-white">
                Capaian Rata-rata per Dimensi Pembangunan
              </h2>
              <p className="text-[11px] text-slate-400">
                Agregasi skor live dari 4 pilar SDGs Indonesia (Sosial, Ekonomi, Lingkungan, Tata Kelola)
              </p>
            </div>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={dimensionChartData}
                margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                <XAxis
                  dataKey="dimension"
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  axisLine={{ stroke: '#334155' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${v}%`}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(148, 163, 184, 0.08)' }}
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '0.75rem',
                    fontSize: '12px',
                    color: '#f8fafc',
                  }}
                  formatter={(value) => [`${value}%`, 'Rata-rata Capaian']}
                />
                <Bar dataKey="score" radius={[6, 6, 0, 0]} maxBarSize={56}>
                  {dimensionChartData.map((entry) => (
                    <Cell key={entry.fullDimension} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Core SDGs Live Complaints & Transactions Mapping */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-sm font-bold text-white">
                Sebaran Aduan &amp; Transaksi pada SDG Prioritas
              </h2>
              <p className="text-[11px] text-slate-400">
                Pemetaan real-time dari daftar pengaduan aktif dan buku besar transaksi publik
              </p>
            </div>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={priorityLoadChartData}
                margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#94a3b8', fontSize: 10 }}
                  axisLine={{ stroke: '#334155' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(148, 163, 184, 0.08)' }}
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '0.75rem',
                    fontSize: '12px',
                    color: '#f8fafc',
                  }}
                />
                <Bar
                  dataKey="aduan"
                  name="Tiket Aduan"
                  fill="#10b981"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={22}
                />
                <Bar
                  dataKey="transaksi"
                  name="Transaksi On-Chain"
                  fill="#38bdf8"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={22}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari tujuan SDG, indikator, Maqashid, atau modul..."
            className="w-full bg-slate-800 border border-slate-700 rounded-lg pl-9 pr-8 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-2.5 text-slate-400 hover:text-white cursor-pointer"
              aria-label="Hapus pencarian SDG"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={selectedDimension}
            onChange={(e) => setSelectedDimension(e.target.value as 'SEMUA' | SdgDimension)}
            className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
            aria-label="Filter dimensi SDGs"
          >
            <option value="SEMUA">Semua Dimensi</option>
            <option value="Sosial">Dimensi Sosial</option>
            <option value="Ekonomi">Dimensi Ekonomi</option>
            <option value="Lingkungan">Dimensi Lingkungan</option>
            <option value="Hukum & Tata Kelola">Hukum &amp; Tata Kelola</option>
          </select>

          <select
            value={selectedPillar}
            onChange={(e) => setSelectedPillar(e.target.value as 'SEMUA' | PillarType)}
            className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
            aria-label="Filter pilar profetik"
          >
            <option value="SEMUA">Semua Pilar</option>
            <option value="Shiddiq">Pilar Shiddiq</option>
            <option value="Amanah">Pilar Amanah</option>
            <option value="Tabligh">Pilar Tabligh</option>
            <option value="Fathanah">Pilar Fathanah</option>
          </select>

          <button
            onClick={() => setOnlyCorePriority((prev) => !prev)}
            className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
              onlyCorePriority
                ? 'bg-emerald-600 text-white border-emerald-500'
                : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
            }`}
          >
            {onlyCorePriority ? 'Prioritas Inti Aktif' : 'Hanya Prioritas Inti'}
          </button>
        </div>
      </div>

      {/* Main Split: 17 SDG Cards Grid + Active SDG Detail Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Grid of SDG Cards */}
        <div className="xl:col-span-7 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          {filteredSdgs.map((sdg) => {
            const isSelected = activeSdg?.number === sdg.number;
            return (
              <button
                key={sdg.number}
                type="button"
                onClick={() => setSelectedSdgNumber(sdg.number)}
                className={`text-left rounded-xl bg-slate-900 border overflow-hidden transition-colors cursor-pointer flex flex-col justify-between ${
                  isSelected
                    ? 'border-emerald-500 ring-1 ring-emerald-500/40'
                    : 'border-slate-800 hover:border-slate-600'
                }`}
                id={`sdg-card-${sdg.number}`}
              >
                {/* Official UN SDG color accent bar on top */}
                <div className="h-1.5 w-full" style={{ backgroundColor: sdg.color }} />

                <div className="p-3.5 space-y-2.5 flex-1 flex flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className="w-9 h-9 rounded-lg flex items-center justify-center font-bold text-white text-sm shrink-0 tabular-nums"
                      style={{ backgroundColor: sdg.color }}
                    >
                      {sdg.number}
                    </div>
                    <span className="text-[11px] font-semibold text-slate-300 tabular-nums">
                      {sdg.liveScore}%
                    </span>
                  </div>

                  <div className="space-y-0.5 flex-1">
                    <h3 className="text-xs font-bold text-white leading-snug line-clamp-2">
                      {sdg.title}
                    </h3>
                    <p className="text-[10px] text-slate-400">
                      {sdg.dimension} · {sdg.pilar}
                    </p>
                  </div>

                  {/* Progress Bar */}
                  <div className="space-y-1.5 pt-1">
                    <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.min(100, sdg.liveScore)}%`,
                          backgroundColor: sdg.color,
                        }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-slate-400 tabular-nums">
                      <span>{sdg.relatedComplaints.length} aduan</span>
                      <span>{sdg.relatedTransactions.length} tx</span>
                    </div>
                  </div>
                </div>
              </button>
            );
          })}

          {filteredSdgs.length === 0 && (
            <div className="sm:col-span-2 md:col-span-3 bg-slate-900 border border-slate-800 rounded-xl p-8 text-center text-xs text-slate-400">
              Tidak ada tujuan SDGs yang sesuai dengan filter pencarian saat ini.
            </div>
          )}
        </div>

        {/* Detail Panel for Selected SDG */}
        {activeSdg && (
          <aside className="xl:col-span-5 xl:sticky xl:top-32 bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
            <div className="h-2 w-full" style={{ backgroundColor: activeSdg.color }} />

            <div className="p-5 space-y-5">
              {/* Header */}
              <div className="flex items-start gap-3.5">
                <div
                  className="w-14 h-14 rounded-xl flex flex-col items-center justify-center text-white shrink-0"
                  style={{ backgroundColor: activeSdg.color }}
                >
                  <span className="text-[9px] font-semibold uppercase tracking-wider leading-none opacity-90">
                    SDG
                  </span>
                  <span className="text-2xl font-extrabold leading-tight tabular-nums">
                    {activeSdg.number}
                  </span>
                </div>
                <div className="space-y-1 min-w-0">
                  <p className="text-[11px] font-medium text-slate-400">
                    {activeSdg.dimension} · Pilar {activeSdg.pilar}
                    {activeSdg.isCorePriority ? ' · Prioritas Inti' : ''}
                  </p>
                  <h2 className="text-base font-bold text-white leading-snug">
                    {activeSdg.title}
                  </h2>
                  <p className="text-[11px] text-slate-400 italic">{activeSdg.englishTitle}</p>
                </div>
              </div>

              {/* Score bar */}
              <div className="bg-slate-800/50 border border-slate-700/70 rounded-xl p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-200">Capaian Real-Time AmanahGov</span>
                  <span className="font-bold text-white tabular-nums">
                    {activeSdg.liveScore}% / Target {activeSdg.targetScore}%
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-900 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.min(100, activeSdg.liveScore)}%`,
                      backgroundColor: activeSdg.color,
                    }}
                  />
                </div>
              </div>

              {/* Description & Islamicity / Maqashid */}
              <div className="space-y-3 text-xs">
                <div>
                  <h3 className="font-semibold text-slate-200 mb-1">Fokus Pembangunan</h3>
                  <p className="text-slate-300 leading-relaxed">{activeSdg.description}</p>
                </div>

                <div>
                  <h3 className="font-semibold text-slate-200 mb-1">
                    Implementasi Nyata di AmanahGov
                  </h3>
                  <p className="text-slate-300 leading-relaxed">{activeSdg.amanahGovAction}</p>
                </div>

                <div className="flex items-start gap-2.5 p-3 rounded-xl bg-emerald-950/30 border border-emerald-800/40">
                  <Scale className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[11px] font-semibold text-emerald-300">
                      Selaras Maqashid Syariah ({activeSdg.pilar})
                    </p>
                    <p className="text-[11px] text-slate-300 mt-0.5">{activeSdg.maqashid}</p>
                  </div>
                </div>
              </div>

              {/* Key Indicators */}
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-slate-200">Indikator Terukur TPB</h3>
                <div className="space-y-2">
                  {activeSdg.indicators.map((ind) => (
                    <div
                      key={ind.code}
                      className="p-3 rounded-xl bg-slate-800/50 border border-slate-700/60 flex items-start justify-between gap-3 text-xs"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <p className="font-mono text-[10px] font-semibold text-emerald-400">
                          Indikator {ind.code} · {ind.unitLabel}
                        </p>
                        <p className="text-slate-200 leading-snug">{ind.label}</p>
                      </div>
                      <span className="text-[11px] font-semibold text-white whitespace-nowrap shrink-0 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        {ind.targetText}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Live Related Complaints */}
              {activeSdg.relatedComplaints.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <h3 className="font-semibold text-slate-200 flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Pengaduan Terkait ({activeSdg.relatedComplaints.length})</span>
                    </h3>
                    <span className="text-[11px] text-slate-400 tabular-nums">
                      {activeSdg.resolvedCount} tuntas
                    </span>
                  </div>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                    {activeSdg.relatedComplaints.slice(0, 4).map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => onSelectComplaint(c.id)}
                        className="w-full text-left p-2.5 rounded-lg bg-slate-800/60 hover:bg-slate-800 border border-slate-700/70 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="text-[11px] font-mono text-emerald-400">{c.id}</p>
                          <p className="text-xs text-white truncate">{c.title}</p>
                        </div>
                        <span className="text-[10px] text-slate-300 tabular-nums whitespace-nowrap shrink-0">
                          {c.elapsedHours}j / {c.slaTargetHours}j
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Live Related Transactions */}
              {activeSdg.relatedTransactions.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <h3 className="font-semibold text-slate-200 flex items-center gap-1.5">
                      <Coins className="w-3.5 h-3.5 text-sky-400" />
                      <span>Transaksi On-Chain ({activeSdg.relatedTransactions.length})</span>
                    </h3>
                    <span className="text-[11px] font-semibold text-emerald-300 tabular-nums">
                      {formatRupiah(activeSdg.totalFunds)}
                    </span>
                  </div>
                  <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                    {activeSdg.relatedTransactions.slice(0, 3).map((tx) => (
                      <div
                        key={tx.txId}
                        className="p-2.5 rounded-lg bg-slate-800/60 border border-slate-700/70 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="text-[10px] font-mono text-sky-400">{tx.txId}</p>
                          <p className="text-[11px] text-white truncate">{tx.title}</p>
                        </div>
                        <span className="text-[10px] font-semibold text-emerald-300 tabular-nums whitespace-nowrap shrink-0">
                          {formatRupiah(tx.amount || 0)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Navigate to linked module */}
              <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2">
                <button
                  onClick={() => onNavigateToTab(activeSdg.linkedModuleTab)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Buka {activeSdg.linkedModuleLabel}</span>
                  <ArrowUpRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};
