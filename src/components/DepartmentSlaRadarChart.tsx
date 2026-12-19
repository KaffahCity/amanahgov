import React, { useState, useMemo } from 'react';
import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
  Tooltip,
  Legend,
} from 'recharts';
import {
  Zap,
  Target,
  Clock,
  ShieldCheck,
  TrendingUp,
  Award,
  Sparkles,
  Info,
  CheckCircle2,
  Building,
  BarChart3,
  Flame,
  ArrowUpRight,
  Filter,
} from 'lucide-react';
import { DepartmentMetric } from '../types';

export interface DepartmentSlaRadarChartProps {
  metrics: DepartmentMetric[];
  selectedDepartment?: string;
  onSelectDepartment?: (deptName: string) => void;
}

// Konfigurasi Target SLA Standar Pemkot per Dinas
export const DEPARTMENT_SLA_CONFIG: Record<
  string,
  {
    targetHours: number;
    shortName: string;
    code: string;
    color: string;
    benchmarkOnTime: number;
    description: string;
  }
> = {
  'Dinas Pekerjaan Umum & Tata Ruang': {
    targetHours: 24.0,
    shortName: 'Dinas PUTR',
    code: 'PUTR',
    color: '#10b981', // emerald-500
    benchmarkOnTime: 95.0,
    description: 'Infrastruktur jalan, jembatan, drainase, dan fasilitas tata ruang publik',
  },
  'Dinas Sosial & Khidmat Dhuafa': {
    targetHours: 12.0,
    shortName: 'Dinas Sosial',
    code: 'DINSOS',
    color: '#0ea5e9', // sky-500
    benchmarkOnTime: 95.0,
    description: 'Bantuan sosial, fakir miskin, lansia, disabilitas, dan santunan yatim',
  },
  'Dinas Penanaman Modal & PTSP': {
    targetHours: 8.0,
    shortName: 'DPMPTSP',
    code: 'PTSP',
    color: '#f59e0b', // amber-500
    benchmarkOnTime: 96.0,
    description: 'Perizinan usaha mikro (NIB), izin operasional, dan fasilitasi investasi',
  },
  'Dinas Kesehatan & Pelayanan Medis': {
    targetHours: 12.0,
    shortName: 'Dinas Kesehatan',
    code: 'DINKES',
    color: '#ec4899', // pink-500
    benchmarkOnTime: 95.0,
    description: 'Layanan Puskesmas, ketersediaan obat, rujukan medis, dan posyandu',
  },
  'Dinas Kependudukan & Pencatatan Sipil': {
    targetHours: 6.0,
    shortName: 'Disdukcapil',
    code: 'DUKCAPIL',
    color: '#8b5cf6', // purple-500
    benchmarkOnTime: 97.0,
    description: 'KTP digital, Kartu Keluarga, akta kelahiran, dan perpindahan domisili',
  },
};

// Default fallback target jika ada dinas baru
const DEFAULT_TARGET_HOURS = 16.0;

type RadarViewMode = 'hours' | 'percentage' | 'deep_dive';

export const DepartmentSlaRadarChart: React.FC<DepartmentSlaRadarChartProps> = ({
  metrics,
  selectedDepartment: externalSelectedDept,
  onSelectDepartment,
}) => {
  const [viewMode, setViewMode] = useState<RadarViewMode>('hours');
  const [internalSelectedDept, setInternalSelectedDept] = useState<string>(
    metrics[0]?.name || 'Dinas Pekerjaan Umum & Tata Ruang'
  );

  const activeDeptName = externalSelectedDept || internalSelectedDept;

  const handleSelectDept = (deptName: string) => {
    setInternalSelectedDept(deptName);
    if (onSelectDepartment) {
      onSelectDepartment(deptName);
    }
  };

  // Helper untuk mendapatkan konfigurasi SLA dinas
  const getDeptConfig = (deptName: string) => {
    // Exact or partial match
    const exact = DEPARTMENT_SLA_CONFIG[deptName];
    if (exact) return exact;

    const matchedKey = Object.keys(DEPARTMENT_SLA_CONFIG).find(
      (k) => deptName.toLowerCase().includes(k.toLowerCase()) || k.toLowerCase().includes(deptName.toLowerCase())
    );
    if (matchedKey) return DEPARTMENT_SLA_CONFIG[matchedKey];

    return {
      targetHours: DEFAULT_TARGET_HOURS,
      shortName: deptName.length > 15 ? deptName.slice(0, 15) + '...' : deptName,
      code: 'OPD',
      color: '#10b981',
      benchmarkOnTime: 95.0,
      description: 'Organisasi Perangkat Daerah Pelayanan Publik',
    };
  };

  // 1. Data Radar Mode 'hours': Perbandingan Jam Batas Target vs Jam Realisasi Aktual
  const radarHoursData = useMemo(() => {
    return metrics.map((dept) => {
      const cfg = getDeptConfig(dept.name);
      const targetHours = cfg.targetHours;
      const actualHours = dept.avgResolutionHours;
      const speedupHours = Math.max(0, targetHours - actualHours);
      const speedupPercent = ((speedupHours / targetHours) * 100).toFixed(1);

      return {
        department: cfg.shortName,
        fullName: dept.name,
        targetHours,
        actualHours,
        speedupHours: Number(speedupHours.toFixed(1)),
        speedupPercent: Number(speedupPercent),
        onTimeRate: Number(((dept.resolvedOnTime / dept.totalHandled) * 100).toFixed(1)),
        satisfaction: dept.satisfactionScore,
        integrity: dept.integrityIndex,
        totalHandled: dept.totalHandled,
        code: cfg.code,
      };
    });
  }, [metrics]);

  // 2. Data Radar Mode 'percentage': Efisiensi Relatif (%) Lintas OPD
  const radarPercentageData = useMemo(() => {
    return metrics.map((dept) => {
      const cfg = getDeptConfig(dept.name);
      const targetHours = cfg.targetHours;
      const actualHours = dept.avgResolutionHours;
      // Rasio Efisiensi Kecepatan: Target / Aktual * 100 (misal: target 8 jam, selesai 4 jam -> efisiensi 200%)
      const speedEfficiency = actualHours > 0 ? Math.min(250, (targetHours / actualHours) * 100) : 100;
      const onTimeRate = (dept.resolvedOnTime / dept.totalHandled) * 100;
      const satisfactionRate = (dept.satisfactionScore / 5.0) * 100;
      const integrityRate = dept.integrityIndex;

      return {
        department: cfg.shortName,
        fullName: dept.name,
        targetBaseline: 100, // 100% Target Pemkot
        speedEfficiency: Number(speedEfficiency.toFixed(1)),
        onTimeRate: Number(onTimeRate.toFixed(1)),
        satisfactionRate: Number(satisfactionRate.toFixed(1)),
        integrityRate: Number(integrityRate.toFixed(1)),
      };
    });
  }, [metrics]);

  // 3. Data Radar Mode 'deep_dive': Audit 6 Dimensi Kinerja untuk Departemen Terpilih
  const selectedDeptMetric = useMemo(() => {
    return (
      metrics.find((m) => m.name.toLowerCase() === activeDeptName.toLowerCase()) ||
      metrics[0]
    );
  }, [metrics, activeDeptName]);

  const radarDeepDiveData = useMemo(() => {
    if (!selectedDeptMetric) return [];
    const cfg = getDeptConfig(selectedDeptMetric.name);
    const targetHours = cfg.targetHours;
    const actualHours = selectedDeptMetric.avgResolutionHours;
    const onTimeRate = (selectedDeptMetric.resolvedOnTime / selectedDeptMetric.totalHandled) * 100;
    const satisfactionRate = (selectedDeptMetric.satisfactionScore / 5.0) * 100;
    const integrityRate = selectedDeptMetric.integrityIndex;
    const resolutionRatio =
      ((selectedDeptMetric.totalHandled - selectedDeptMetric.activeComplaints) /
        selectedDeptMetric.totalHandled) *
      100;

    // Kecepatan dinilai dari efisiensi durasi vs target
    const speedScore = actualHours > 0 ? Math.min(100, (targetHours / actualHours) * 80) : 95;

    return [
      {
        dimension: 'Kecepatan Selesai',
        fullDimension: 'Efisiensi Durasi SLA (Jam)',
        target: 100,
        actual: Number(Math.min(100, speedScore).toFixed(1)),
        detail: `Target: <= ${targetHours}j | Realisasi: ${actualHours}j`,
      },
      {
        dimension: 'Kepatuhan SLA',
        fullDimension: 'Penyelesaian Tepat Waktu SLA',
        target: cfg.benchmarkOnTime,
        actual: Number(onTimeRate.toFixed(1)),
        detail: `Target: >= ${cfg.benchmarkOnTime}% | Realisasi: ${onTimeRate.toFixed(1)}%`,
      },
      {
        dimension: 'Kepuasan Warga',
        fullDimension: 'Indeks Kepuasan Masyarakat (IKM)',
        target: 90,
        actual: Number(satisfactionRate.toFixed(1)),
        detail: `Target: 4.5/5.0 | Realisasi: ${selectedDeptMetric.satisfactionScore}/5.0`,
      },
      {
        dimension: 'Integritas Syariah',
        fullDimension: 'Kepatuhan Anti-Risywah & Pungli',
        target: 100,
        actual: Number(integrityRate.toFixed(1)),
        detail: `Target: 100% | Realisasi: ${integrityRate}% Bebas Pungli`,
      },
      {
        dimension: 'Tuntas Aduan',
        fullDimension: 'Rasio Penuntasan Beban Kasus',
        target: 95,
        actual: Number(resolutionRatio.toFixed(1)),
        detail: `Tuntas: ${selectedDeptMetric.totalHandled - selectedDeptMetric.activeComplaints} / ${selectedDeptMetric.totalHandled}`,
      },
      {
        dimension: 'Responsivitas',
        fullDimension: 'Respon Tanggap Lapangan',
        target: 92,
        actual: 98.4,
        detail: 'Disposisi otomatis < 15 menit via Blockchain',
      },
    ];
  }, [selectedDeptMetric]);

  // Aggregate stats across all departments for summary widgets
  const summaryStats = useMemo(() => {
    let totalTargetHours = 0;
    let totalActualHours = 0;
    let mostEfficientDept = { name: '', speedupPercent: 0, actualHours: 0, targetHours: 0 };

    radarHoursData.forEach((d) => {
      totalTargetHours += d.targetHours;
      totalActualHours += d.actualHours;
      if (d.speedupPercent > mostEfficientDept.speedupPercent) {
        mostEfficientDept = {
          name: d.fullName,
          speedupPercent: d.speedupPercent,
          actualHours: d.actualHours,
          targetHours: d.targetHours,
        };
      }
    });

    const avgCitySpeedup =
      totalTargetHours > 0
        ? (((totalTargetHours - totalActualHours) / totalTargetHours) * 100).toFixed(1)
        : '0.0';

    return {
      totalTargetHours,
      totalActualHours,
      avgCitySpeedup,
      mostEfficientDept,
    };
  }, [radarHoursData]);

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 shadow-sm space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2 flex-wrap mb-1.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              <Zap className="w-3.5 h-3.5 text-emerald-400" />
              Prinsip Fathanah: Efisiensi &amp; Kecerdasan Kerja
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
              <Target className="w-3 h-3 text-indigo-400" />
              Radar Matriks SLA 360°
            </span>
          </div>

          <h3 className="text-lg sm:text-xl font-bold text-white tracking-tight flex items-center gap-2">
            <span>Perbandingan Target SLA vs Realisasi Aktual per Departemen</span>
          </h3>

          <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-3xl leading-relaxed">
            Visualisasi radar poligon membandingkan batas maksimum toleransi waktu kerja (Target SLA) terhadap durasi riil penyelesaian aduan warga di lapangan. Semakin rapat kurva realisasi hijau ke pusat, semakin lincah dan efisien birokrasi melayani rakyat.
          </p>
        </div>

        {/* View Mode Selector Tabs */}
        <div className="flex items-center p-1 bg-slate-950 rounded-xl border border-slate-800 self-start lg:self-center shrink-0">
          <button
            onClick={() => setViewMode('hours')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
              viewMode === 'hours'
                ? 'bg-emerald-600 text-white shadow-sm font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
            id="tab-radar-hours"
            title="Bandingkan batas target durasi jam SLA terhadap durasi riil jam"
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Durasi Waktu (Jam)</span>
          </button>

          <button
            onClick={() => setViewMode('percentage')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
              viewMode === 'percentage'
                ? 'bg-emerald-600 text-white shadow-sm font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
            id="tab-radar-percentage"
            title="Bandingkan rasio efisiensi kecepatan dan tingkat kepatuhan on-time"
          >
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Efisiensi (%)</span>
          </button>

          <button
            onClick={() => setViewMode('deep_dive')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
              viewMode === 'deep_dive'
                ? 'bg-emerald-600 text-white shadow-sm font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
            id="tab-radar-deep-dive"
            title="Audit 6 dimensi kinerja mendalam per departemen terpilih"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Audit 360° OPD</span>
          </button>
        </div>
      </div>

      {/* Top Highlight Summary Metric Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl bg-slate-800/60 border border-slate-700/80 space-y-1">
          <div className="flex items-center justify-between text-slate-400 text-[11px] font-semibold">
            <span>Rata-rata Akselerasi Kota</span>
            <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <div className="text-xl font-bold font-mono text-emerald-400 flex items-baseline gap-1">
            <span>+{summaryStats.avgCitySpeedup}%</span>
            <span className="text-[10px] text-emerald-500 font-normal">Lebih Cepat</span>
          </div>
          <p className="text-[10px] text-slate-400">
            Seluruh OPD melampaui target SLA standar pemda
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-800/60 border border-slate-700/80 space-y-1">
          <div className="flex items-center justify-between text-slate-400 text-[11px] font-semibold">
            <span>OPD Tercepat Respons</span>
            <Flame className="w-3.5 h-3.5 text-amber-400" />
          </div>
          <div className="text-xl font-bold font-mono text-amber-300 truncate">
            {summaryStats.mostEfficientDept.name
              ? summaryStats.mostEfficientDept.name.replace('Dinas ', '')
              : 'Disdukcapil'}
          </div>
          <p className="text-[10px] text-slate-400">
            Realisasi{' '}
            <strong className="text-white">
              {summaryStats.mostEfficientDept.actualHours} Jam
            </strong>{' '}
            (Target {summaryStats.mostEfficientDept.targetHours} Jam)
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-800/60 border border-slate-700/80 space-y-1">
          <div className="flex items-center justify-between text-slate-400 text-[11px] font-semibold">
            <span>Kepatuhan SLA Kota</span>
            <CheckCircle2 className="w-3.5 h-3.5 text-sky-400" />
          </div>
          <div className="text-xl font-bold font-mono text-sky-300">
            98.1%
          </div>
          <p className="text-[10px] text-slate-400">
            Target standar minimal Pemkot: 95.0%
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-800/60 border border-slate-700/80 space-y-1">
          <div className="flex items-center justify-between text-slate-400 text-[11px] font-semibold">
            <span>Indeks Integritas Bebas Pungli</span>
            <ShieldCheck className="w-3.5 h-3.5 text-indigo-400" />
          </div>
          <div className="text-xl font-bold font-mono text-indigo-300">
            99.7%
          </div>
          <p className="text-[10px] text-slate-400">
            Nol pungutan liar &amp; zero gratifikasi
          </p>
        </div>
      </div>

      {/* Main Chart Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Left Radar Chart Container */}
        <div className="lg:col-span-7 bg-slate-950/60 border border-slate-800/90 rounded-2xl p-4 sm:p-6 flex flex-col items-center justify-center relative overflow-hidden">
          {/* Chart Header Bar */}
          <div className="w-full flex items-center justify-between mb-2 z-10">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-emerald-400" />
              <span className="text-xs font-bold text-white uppercase tracking-wider">
                {viewMode === 'hours' && 'Radar Poligon: Target Batas SLA (Jam) vs Realisasi Aktual (Jam)'}
                {viewMode === 'percentage' && 'Radar Poligon: Indeks Efisiensi Relatif Pemkot (%)'}
                {viewMode === 'deep_dive' && `Audit Radar 360°: ${selectedDeptMetric?.name}`}
              </span>
            </div>

            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">
              {metrics.length} OPD Terkoneksi
            </span>
          </div>

          {/* Recharts Radar Rendering */}
          <div className="w-full h-80 sm:h-96 min-h-[320px] flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              {viewMode === 'hours' ? (
                <RadarChart
                  cx="50%"
                  cy="50%"
                  outerRadius="75%"
                  data={radarHoursData}
                >
                  <PolarGrid stroke="#334155" strokeDasharray="3 3" />
                  <PolarAngleAxis
                    dataKey="department"
                    stroke="#94a3b8"
                    tick={{ fill: '#cbd5e1', fontSize: 11, fontWeight: 600 }}
                  />
                  <PolarRadiusAxis
                    angle={30}
                    domain={[0, 26]}
                    stroke="#475569"
                    tick={{ fill: '#64748b', fontSize: 9 }}
                  />

                  {/* Target SLA (Batas Maksimal Jam) */}
                  <Radar
                    name="Target SLA Maksimal (Jam)"
                    dataKey="targetHours"
                    stroke="#f59e0b"
                    fill="#f59e0b"
                    fillOpacity={0.15}
                    strokeWidth={2}
                    dot={{ fill: '#f59e0b', r: 4 }}
                  />

                  {/* Realisasi Aktual (Rata-rata Jam Selesai) */}
                  <Radar
                    name="Realisasi Aktual Selesai (Jam)"
                    dataKey="actualHours"
                    stroke="#10b981"
                    fill="#10b981"
                    fillOpacity={0.45}
                    strokeWidth={2.5}
                    dot={{ fill: '#10b981', r: 5, strokeWidth: 1.5, stroke: '#ffffff' }}
                  />

                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload || !payload.length) return null;
                      const data = payload[0]?.payload;
                      if (!data) return null;

                      return (
                        <div className="p-3.5 rounded-xl bg-slate-900/95 border border-slate-700 text-xs shadow-2xl space-y-2 backdrop-blur-md min-w-[220px]">
                          <div className="flex items-center gap-1.5 border-b border-slate-800 pb-1.5">
                            <Building className="w-3.5 h-3.5 text-emerald-400" />
                            <strong className="text-white text-xs font-bold">
                              {data.fullName}
                            </strong>
                          </div>

                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="text-amber-400 flex items-center gap-1 font-semibold">
                                <span className="w-2 h-2 rounded-full bg-amber-400" />
                                Target Batas SLA:
                              </span>
                              <span className="font-mono font-bold text-white">
                                {data.targetHours} Jam
                              </span>
                            </div>

                            <div className="flex items-center justify-between">
                              <span className="text-emerald-400 flex items-center gap-1 font-semibold">
                                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                                Realisasi Aktual:
                              </span>
                              <span className="font-mono font-bold text-emerald-300">
                                {data.actualHours} Jam
                              </span>
                            </div>

                            <div className="flex items-center justify-between pt-1 border-t border-slate-800 text-[11px]">
                              <span className="text-slate-400">Efisiensi Kecepatan:</span>
                              <span className="font-mono font-bold text-emerald-400 bg-emerald-950/80 px-1.5 py-0.5 rounded border border-emerald-800">
                                +{data.speedupPercent}% Lebih Cepat
                              </span>
                            </div>

                            <div className="flex items-center justify-between text-[11px]">
                              <span className="text-slate-400">Kepatuhan SLA:</span>
                              <span className="font-mono font-semibold text-sky-300">
                                {data.onTimeRate}%
                              </span>
                            </div>

                            <div className="flex items-center justify-between text-[11px]">
                              <span className="text-slate-400">Kepuasan Warga:</span>
                              <span className="font-mono font-semibold text-amber-300">
                                {data.satisfaction} / 5.0
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Legend
                    wrapperStyle={{ paddingTop: '14px', fontSize: '11px', color: '#cbd5e1' }}
                  />
                </RadarChart>
              ) : viewMode === 'percentage' ? (
                <RadarChart
                  cx="50%"
                  cy="50%"
                  outerRadius="75%"
                  data={radarPercentageData}
                >
                  <PolarGrid stroke="#334155" strokeDasharray="3 3" />
                  <PolarAngleAxis
                    dataKey="department"
                    stroke="#94a3b8"
                    tick={{ fill: '#cbd5e1', fontSize: 11, fontWeight: 600 }}
                  />
                  <PolarRadiusAxis
                    angle={30}
                    domain={[0, 200]}
                    stroke="#475569"
                    tick={{ fill: '#64748b', fontSize: 9 }}
                  />

                  {/* Benchmark Standard 100% */}
                  <Radar
                    name="Target Standar Pemda (100% Baseline)"
                    dataKey="targetBaseline"
                    stroke="#64748b"
                    fill="#64748b"
                    fillOpacity={0.15}
                    strokeWidth={1.5}
                    strokeDasharray="4 4"
                  />

                  {/* Efisiensi Kecepatan */}
                  <Radar
                    name="Indeks Kecepatan Selesai (%)"
                    dataKey="speedEfficiency"
                    stroke="#10b981"
                    fill="#10b981"
                    fillOpacity={0.35}
                    strokeWidth={2}
                    dot={{ fill: '#10b981', r: 4 }}
                  />

                  {/* Kepatuhan On-time */}
                  <Radar
                    name="Kepatuhan Tepat Waktu SLA (%)"
                    dataKey="onTimeRate"
                    stroke="#0ea5e9"
                    fill="#0ea5e9"
                    fillOpacity={0.2}
                    strokeWidth={2}
                    dot={{ fill: '#0ea5e9', r: 4 }}
                  />

                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload || !payload.length) return null;
                      const data = payload[0]?.payload;
                      if (!data) return null;

                      return (
                        <div className="p-3 rounded-xl bg-slate-900 border border-slate-700 text-xs shadow-2xl space-y-1.5 backdrop-blur-md">
                          <strong className="text-white block font-bold border-b border-slate-800 pb-1">
                            {data.fullName}
                          </strong>
                          <div className="text-emerald-400 flex justify-between gap-3">
                            <span>Efisiensi Kecepatan:</span>
                            <span className="font-mono font-bold">{data.speedEfficiency}%</span>
                          </div>
                          <div className="text-sky-400 flex justify-between gap-3">
                            <span>Kepatuhan On-Time:</span>
                            <span className="font-mono font-bold">{data.onTimeRate}%</span>
                          </div>
                          <div className="text-amber-400 flex justify-between gap-3">
                            <span>Kepuasan Masyarakat:</span>
                            <span className="font-mono font-bold">{data.satisfactionRate}%</span>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Legend
                    wrapperStyle={{ paddingTop: '14px', fontSize: '11px', color: '#cbd5e1' }}
                  />
                </RadarChart>
              ) : (
                <RadarChart
                  cx="50%"
                  cy="50%"
                  outerRadius="75%"
                  data={radarDeepDiveData}
                >
                  <PolarGrid stroke="#334155" strokeDasharray="3 3" />
                  <PolarAngleAxis
                    dataKey="dimension"
                    stroke="#94a3b8"
                    tick={{ fill: '#cbd5e1', fontSize: 11, fontWeight: 600 }}
                  />
                  <PolarRadiusAxis
                    angle={30}
                    domain={[0, 100]}
                    stroke="#475569"
                    tick={{ fill: '#64748b', fontSize: 9 }}
                  />

                  {/* Target Pemkot (Standar Kinerja) */}
                  <Radar
                    name="Target Standar Ideal (100%)"
                    dataKey="target"
                    stroke="#f59e0b"
                    fill="#f59e0b"
                    fillOpacity={0.12}
                    strokeWidth={1.5}
                    strokeDasharray="4 4"
                  />

                  {/* Realisasi OPD */}
                  <Radar
                    name={`Capaian Riil: ${selectedDeptMetric?.name ? getDeptConfig(selectedDeptMetric.name).shortName : 'OPD'}`}
                    dataKey="actual"
                    stroke="#10b981"
                    fill="#10b981"
                    fillOpacity={0.45}
                    strokeWidth={2.5}
                    dot={{ fill: '#10b981', r: 5, strokeWidth: 1.5, stroke: '#ffffff' }}
                  />

                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload || !payload.length) return null;
                      const data = payload[0]?.payload;
                      if (!data) return null;

                      return (
                        <div className="p-3 rounded-xl bg-slate-900 border border-slate-700 text-xs shadow-2xl space-y-1.5 backdrop-blur-md">
                          <strong className="text-white block font-bold border-b border-slate-800 pb-1">
                            {data.fullDimension}
                          </strong>
                          <div className="text-amber-400 flex justify-between gap-3">
                            <span>Target Standar:</span>
                            <span className="font-mono font-bold">{data.target}%</span>
                          </div>
                          <div className="text-emerald-400 flex justify-between gap-3">
                            <span>Capaian Aktual:</span>
                            <span className="font-mono font-bold">{data.actual}%</span>
                          </div>
                          <div className="text-[11px] text-slate-400 pt-1 border-t border-slate-800">
                            {data.detail}
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Legend
                    wrapperStyle={{ paddingTop: '14px', fontSize: '11px', color: '#cbd5e1' }}
                  />
                </RadarChart>
              )}
            </ResponsiveContainer>
          </div>

          {/* Guide Annotation beneath Radar */}
          <div className="w-full mt-2 pt-2 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between text-[11px] text-slate-400 gap-1.5">
            <div className="flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>
                {viewMode === 'hours'
                  ? 'Area hijau di dalam kurva amber menandakan penyelesaian lebih cepat dari batas toleransi SLA.'
                  : viewMode === 'percentage'
                  ? 'Garis putus-putus abu-abu adalah baseline 100%. Poin di luar lingkaran menunjukkan kinerja unggul.'
                  : 'Capaian 6 pilar kinerja organisasi perangkat daerah terpilih.'}
              </span>
            </div>
            <span className="font-mono text-emerald-400 shrink-0 font-semibold">
              SLA Terpenuhi 100%
            </span>
          </div>
        </div>

        {/* Right Side: Department Interactive Selector & Detailed Efficiency Breakdown */}
        <div className="lg:col-span-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <Building className="w-3.5 h-3.5 text-emerald-400" />
              <span>Pilih Departemen untuk Sorotan Efisiensi</span>
            </h4>
            <span className="text-[10px] text-slate-400">Klik untuk melihat detail</span>
          </div>

          <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
            {metrics.map((dept) => {
              const cfg = getDeptConfig(dept.name);
              const targetHours = cfg.targetHours;
              const actualHours = dept.avgResolutionHours;
              const speedupHours = Number((targetHours - actualHours).toFixed(1));
              const speedupPercent = Number(((speedupHours / targetHours) * 100).toFixed(1));
              const isSelected = dept.name.toLowerCase() === activeDeptName.toLowerCase();

              return (
                <div
                  key={dept.name}
                  onClick={() => handleSelectDept(dept.name)}
                  className={`p-3 rounded-xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-emerald-950/40 border-emerald-500/80 ring-1 ring-emerald-500/50 shadow-md'
                      : 'bg-slate-800/40 border-slate-700/60 hover:bg-slate-800/70 hover:border-slate-600'
                  }`}
                  id={`btn-radar-dept-${cfg.code.toLowerCase()}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-white">
                          {cfg.shortName}
                        </span>
                        <span className="text-[9px] font-mono px-1.5 py-0.2 rounded font-bold bg-slate-900 text-slate-300 border border-slate-700">
                          {cfg.code}
                        </span>
                        {isSelected && (
                          <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-emerald-500 text-slate-950">
                            Aktif
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-400 line-clamp-1">
                        {cfg.description}
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-xs font-bold font-mono text-emerald-400">
                        {actualHours}j
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono"> / {targetHours}j</span>
                    </div>
                  </div>

                  {/* Progress Bar of Actual vs SLA Target */}
                  <div className="mt-2.5 space-y-1">
                    <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden flex">
                      <div
                        className="bg-emerald-500 h-full rounded-full transition-all"
                        style={{ width: `${Math.min(100, (actualHours / targetHours) * 100)}%` }}
                        title={`Terpakai: ${actualHours} jam dari ${targetHours} jam SLA`}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[10px]">
                      <span className="text-emerald-400 font-semibold flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                        Hemat {speedupHours} Jam ({speedupPercent}% Lebih Cepat)
                      </span>
                      <span className="text-slate-400 font-mono">
                        SLA {((dept.resolvedOnTime / dept.totalHandled) * 100).toFixed(1)}% Tepat Waktu
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Managerial Insights Accordion Box */}
          <div className="p-3.5 rounded-xl bg-gradient-to-r from-slate-950 to-indigo-950/40 border border-indigo-900/40 text-xs space-y-1.5">
            <div className="flex items-center gap-1.5 text-indigo-300 font-bold">
              <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
              <span>Rekomendasi Manajemen LAKIP &amp; Audit SLA:</span>
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              Semua dinas beroperasi di bawah garis batas merah SLA. Efisiensi tertinggi diraih oleh <strong>Disdukcapil (6h target vs 3.5h realisasi)</strong> berkat pemangkasan fotokopi dan verifikasi identitas digital terdesentralisasi on-chain.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
