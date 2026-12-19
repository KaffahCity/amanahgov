import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Send,
  Sparkles,
  BookOpen,
  Scale,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Search,
  ArrowRight,
  Copy,
  Check,
  RotateCcw,
  FileText,
  Building2,
  ChevronRight,
  Paperclip,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Square,
  AlertOctagon,
  Globe2,
  Layers,
  X,
} from 'lucide-react';
import { BlockchainBlock, BlockchainTransaction, Complaint } from '../types';
import { VerificationResult } from '../services/blockchain';
import {
  AssistantAttachment,
  TanyaMessage,
  ThinkingLevel,
  buildAmanahLiveContext,
  streamTanyaAmanahGov,
} from '../services/tanyaAmanahGovService';
import { AssistantMarkdown } from './AssistantMarkdown';

interface TanyaAmanahGovViewProps {
  complaints: Complaint[];
  transactions?: BlockchainTransaction[];
  blocks?: BlockchainBlock[];
  lastAuditResult?: VerificationResult | null;
  isTampered?: boolean;
  onSelectComplaint?: (id: string) => void;
  onOpenNewComplaintModal?: () => void;
}

const THINKING_LEVELS: Array<{ value: ThinkingLevel; label: string; hint: string }> = [
  { value: 'low', label: 'Cepat', hint: 'Ringkas & respons instan' },
  { value: 'medium', label: 'Seimbang', hint: 'Rekomendasi harian' },
  { value: 'high', label: 'Mendalam', hint: 'Analisis regulasi & bukti' },
];

function buildInitialMessage(): TanyaMessage {
  return {
    id: `init-${Date.now()}`,
    sender: 'ai',
    text: `Assalamu’alaikum Warahmatullahi Wabarakatuh. Selamat datang di **Asisten Cerdas AmanahGov**.\n\nSaya terhubung langsung dengan **data pengaduan real-time**, **buku besar transaksi publik**, **hasil audit blockchain SHA-256**, serta **pemetaan 17 tujuan SDGs**. Anda dapat mengetik pertanyaan, mendikte lewat **suara Bahasa Indonesia**, atau mengunggah **foto lapangan / dokumen PDF** untuk dianalisis menjadi draf laporan siap kirim.`,
    timestamp: 'Sekarang',
    category: 'Asisten Resmi AmanahGov',
    sources: [
      'Data Live Pengaduan, Buku Besar & Audit AmanahGov',
      'UU No. 25 Tahun 2009 tentang Pelayanan Publik',
      'Agenda TPB / UN SDGs 2030 & Nilai Kenabian',
    ],
    suggestedQuestions: [
      'Ringkas kondisi seluruh pengaduan & status audit blockchain saat ini.',
      'Mana saja pengaduan berstatus Darurat dan berapa sisa SLA-nya?',
      'Bagaimana peran audit blockchain AmanahGov mendukung SDG 16?',
      'Apa syarat dan alur pembuatan NIB UMKM Rp 0 tanpa pungli?',
    ],
    mode: 'gemini_ai',
    model: 'gemini-helium',
  };
}

export const TanyaAmanahGovView: React.FC<TanyaAmanahGovViewProps> = ({
  complaints,
  transactions = [],
  blocks = [],
  lastAuditResult = null,
  isTampered = false,
  onSelectComplaint,
  onOpenNewComplaintModal,
}) => {
  const [messages, setMessages] = useState<TanyaMessage[]>(() => [buildInitialMessage()]);
  const [inputQuery, setInputQuery] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [thinkingLevel, setThinkingLevel] = useState<ThinkingLevel>('medium');
  const [attachment, setAttachment] = useState<AssistantAttachment | null>(null);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [selectedTopic, setSelectedTopic] = useState<'semua' | 'prosedur' | 'regulasi' | 'sdgs'>('semua');

  const chatBottomRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<any>(null);

  const liveContext = useMemo(
    () =>
      buildAmanahLiveContext(complaints, transactions, blocks, lastAuditResult, isTampered),
    [complaints, transactions, blocks, lastAuditResult, isTampered]
  );

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isStreaming]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      recognitionRef.current?.stop?.();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleStopStream = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsStreaming(false);
  };

  const handleResetChat = () => {
    handleStopStream();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingId(null);
    setAttachment(null);
    setAttachmentError(null);
    setMessages([buildInitialMessage()]);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const allowed = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'application/pdf'];
    if (!allowed.includes(file.type)) {
      setAttachmentError('Format berkas tidak didukung. Gunakan gambar (JPG, PNG, WebP) atau PDF.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setAttachmentError('Ukuran berkas maksimal 4 MB.');
      return;
    }

    setAttachmentError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const base64Data = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      setAttachment({
        name: file.name,
        mimeType: file.type,
        base64Data,
        previewUrl: file.type.startsWith('image/') ? dataUrl : undefined,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleToggleVoiceInput = () => {
    const SpeechRecognitionCtor =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognitionCtor) {
      setAttachmentError('Peramban Anda belum mendukung dikte suara. Silakan ketik pertanyaan.');
      return;
    }
    if (isListening) {
      recognitionRef.current?.stop?.();
      setIsListening(false);
      return;
    }

    setAttachmentError(null);
    const recognition = new SpeechRecognitionCtor();
    recognition.lang = 'id-ID';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        setInputQuery((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);
    recognitionRef.current = recognition;
    setIsListening(true);
    recognition.start();
  };

  const handleToggleSpeak = (msg: TanyaMessage) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speakingId === msg.id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const plain = msg.text.replace(/[*`>#_]/g, '').replace(/\s+/g, ' ').trim();
    const utterance = new SpeechSynthesisUtterance(plain);
    utterance.lang = 'id-ID';
    utterance.rate = 1.02;
    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);
    setSpeakingId(msg.id);
    window.speechSynthesis.speak(utterance);
  };

  const handleCopy = (msg: TanyaMessage) => {
    navigator.clipboard.writeText(msg.text);
    setCopiedId(msg.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleSend = async (queryToSend?: string) => {
    const rawText = (queryToSend ?? inputQuery).trim();
    if ((!rawText && !attachment) || isStreaming) return;

    const finalQuery =
      rawText ||
      'Tolong analisis lampiran ini, identifikasi kategori pengaduan, tingkat urgensi, OPD terkait, dan buatkan draf laporan resmi siap kirim.';
    const currentAttachment = attachment;
    const priorMessages = [...messages];

    const timeLabel = new Date().toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const userMessage: TanyaMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: finalQuery,
      timestamp: timeLabel,
      attachmentName: currentAttachment?.name,
      attachmentPreviewUrl: currentAttachment?.previewUrl,
    };

    const aiMessageId = `ai-${Date.now() + 1}`;
    const placeholderAiMessage: TanyaMessage = {
      id: aiMessageId,
      sender: 'ai',
      text: '',
      timestamp: timeLabel,
      mode: 'gemini_ai',
      model: 'gemini-helium',
      thinkingLevel,
    };

    setMessages((prev) => [...prev, userMessage, placeholderAiMessage]);
    if (!queryToSend) setInputQuery('');
    setAttachment(null);
    setAttachmentError(null);
    setIsStreaming(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      await streamTanyaAmanahGov(finalQuery, priorMessages, liveContext, {
        thinkingLevel,
        attachment: currentAttachment,
        signal: controller.signal,
        onMeta: (meta) => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === aiMessageId
                ? {
                    ...m,
                    category: meta.category,
                    sources: meta.sources,
                    suggestedQuestions: meta.suggestedQuestions,
                    model: meta.model,
                    thinkingLevel: meta.thinkingLevel,
                  }
                : m
            )
          );
        },
        onDelta: (chunk) => {
          setMessages((prev) =>
            prev.map((m) => (m.id === aiMessageId ? { ...m, text: m.text + chunk } : m))
          );
        },
      });
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === aiMessageId
              ? { ...m, text: m.text || 'Penyusunan jawaban dihentikan.' }
              : m
          )
        );
      } else {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === aiMessageId
              ? {
                  ...m,
                  text:
                    err?.message ||
                    'Terjadi gangguan saat menghubungi asisten cerdas. Silakan coba kembali.',
                  category: 'Kendala Layanan',
                  isError: true,
                  mode: 'error',
                }
              : m
          )
        );
      }
    } finally {
      abortControllerRef.current = null;
      setIsStreaming(false);
    }
  };

  const knowledgeCards = [
    {
      topic: 'prosedur',
      title: 'Izin NIB UMKM Rp 0',
      subtitle: 'Syarat & alur terbit tanpa calo',
      icon: <CheckCircle2 className="w-4 h-4 text-emerald-400" />,
      query: 'Bagaimana prosedur dan syarat resmi membuat NIB UMKM gratis Rp 0 tanpa calo?',
    },
    {
      topic: 'prosedur',
      title: 'Laporan Jalan Rusak',
      subtitle: 'Alur tindak cepat Tim TRC',
      icon: <Building2 className="w-4 h-4 text-sky-400" />,
      query: 'Bagaimana alur melapor jalan amblas darurat dan standar jam respons TRC?',
    },
    {
      topic: 'regulasi',
      title: 'UU Pelayanan Publik',
      subtitle: 'Hak warga & kepastian SLA',
      icon: <Scale className="w-4 h-4 text-amber-400" />,
      query: 'Apa hak warga berdasarkan UU No. 25 Tahun 2009 jika pelayanan terlambat?',
    },
    {
      topic: 'regulasi',
      title: 'Anti-Pungli & Risywah',
      subtitle: 'Sanksi hukum & dalil amanah',
      icon: <ShieldCheck className="w-4 h-4 text-rose-400" />,
      query: 'Apa sanksi bagi oknum pegawai yang meminta uang pelicin (pungli/risywah)?',
    },
    {
      topic: 'sdgs',
      title: 'SDG 16 & Audit Blockchain',
      subtitle: 'Integritas rantai blok saat ini',
      icon: <Layers className="w-4 h-4 text-emerald-400" />,
      query: 'Jelaskan status integritas rantai blok saat ini dan kontribusinya untuk SDG 16.',
    },
    {
      topic: 'sdgs',
      title: 'Peta SDGs & Lingkungan RT',
      subtitle: 'Aksi iklim, bansos & UMKM',
      icon: <Globe2 className="w-4 h-4 text-teal-400" />,
      query: 'Ringkas keterkaitan modul AmanahGov dengan SDGs prioritas seperti SDG 1, 3, 8, 11, dan 13.',
    },
  ];

  const filteredCards =
    selectedTopic === 'semua'
      ? knowledgeCards
      : knowledgeCards.filter((p) => p.topic === selectedTopic);

  const isChainValid = liveContext.blockchainSummary.isChainValid;

  return (
    <div className="space-y-6" id="view-tanya-amanahgov">
      {/* Header Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
              Asisten Cerdas · Streaming Real-Time · Multimodal Foto &amp; PDF
            </p>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              Tanya AmanahGov — Konsultasi Layanan Publik &amp; Audit
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Tanyakan status aduan live, ringkasan audit blockchain, pemetaan SDGs, atau unggah foto lapangan dan dokumen PDF untuk dianalisis langsung menjadi rekomendasi dan draf laporan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={handleResetChat}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              id="btn-reset-chat"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Sesi Baru</span>
            </button>
            {onOpenNewComplaintModal && (
              <button
                onClick={onOpenNewComplaintModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                id="btn-tanya-buat-aduan"
              >
                <span>Buat Pengaduan</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Chat Stream */}
        <div className="lg:col-span-8 flex flex-col bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden min-h-[650px]">
          {/* Stream Header + Reasoning Depth Selector */}
          <div className="px-4 py-3 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-600/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-xs sm:text-sm font-bold text-white">
                  Ruang Konsultasi Cerdas
                </h2>
                <p className="text-[11px] text-slate-400 tabular-nums">
                  {complaints.length} aduan · {blocks.length} blok ({isChainValid ? 'SAH' : 'ANOMALI'}) · {messages.length} pesan
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 bg-slate-950/70 border border-slate-800 rounded-lg p-0.5">
              {THINKING_LEVELS.map((lvl) => (
                <button
                  key={lvl.value}
                  type="button"
                  onClick={() => setThinkingLevel(lvl.value)}
                  title={lvl.hint}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                    thinkingLevel === lvl.value
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {lvl.label}
                </button>
              ))}
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-slate-950/40 max-h-[540px]">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex gap-3 ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {m.sender === 'ai' && (
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 border ${
                      m.isError
                        ? 'bg-rose-950/60 text-rose-400 border-rose-700/60'
                        : 'bg-emerald-600/20 text-emerald-400 border-emerald-500/30'
                    }`}
                  >
                    {m.isError ? (
                      <AlertOctagon className="w-4 h-4" />
                    ) : (
                      <Sparkles className="w-4 h-4" />
                    )}
                  </div>
                )}

                <div
                  className={`max-w-[90%] sm:max-w-[84%] rounded-2xl p-4 text-xs sm:text-[13px] leading-relaxed ${
                    m.sender === 'user'
                      ? 'bg-emerald-600 text-white rounded-br-sm'
                      : m.isError
                      ? 'bg-rose-950/40 border border-rose-700/60 text-rose-100 rounded-bl-sm'
                      : 'bg-slate-900 border border-slate-800 text-slate-200 rounded-bl-sm'
                  }`}
                >
                  {m.sender === 'ai' && (m.category || m.text) && (
                    <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-800 text-[11px]">
                      <span
                        className={`font-semibold flex items-center gap-1.5 ${
                          m.isError ? 'text-rose-300' : 'text-emerald-400'
                        }`}
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        {m.category || 'Asisten AmanahGov'}
                      </span>
                      {!m.isError && m.text && (
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleToggleSpeak(m)}
                            className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
                            title={speakingId === m.id ? 'Hentikan suara' : 'Bacakan jawaban'}
                          >
                            {speakingId === m.id ? (
                              <VolumeX className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Volume2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            onClick={() => handleCopy(m)}
                            className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
                            title="Salin jawaban"
                          >
                            {copiedId === m.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {m.attachmentPreviewUrl && (
                    <img
                      src={m.attachmentPreviewUrl}
                      alt={m.attachmentName || 'Lampiran'}
                      className="max-h-48 rounded-lg mb-2.5 border border-white/20 object-cover"
                    />
                  )}
                  {m.attachmentName && !m.attachmentPreviewUrl && (
                    <div className="mb-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-black/25 text-[11px]">
                      <FileText className="w-3.5 h-3.5" />
                      <span className="truncate max-w-[240px]">{m.attachmentName}</span>
                    </div>
                  )}

                  {m.sender === 'ai' ? (
                    m.text ? (
                      <AssistantMarkdown text={m.text} />
                    ) : (
                      <span className="text-slate-400 italic">
                        Menganalisis data live &amp; menyusun jawaban...
                      </span>
                    )
                  ) : (
                    <div className="whitespace-pre-wrap">{m.text}</div>
                  )}

                  {m.sender === 'ai' && m.sources && m.sources.length > 0 && !m.isError && (
                    <div className="mt-3 pt-2 border-t border-slate-800/80 text-[10px] text-slate-400">
                      <span className="font-semibold text-emerald-400">Rujukan: </span>
                      {m.sources.join(' · ')}
                    </div>
                  )}

                  {m.sender === 'ai' &&
                    m.suggestedQuestions &&
                    m.suggestedQuestions.length > 0 &&
                    !m.isError &&
                    !isStreaming && (
                      <div className="mt-3 pt-2 border-t border-slate-800/60 space-y-1">
                        {m.suggestedQuestions.map((q, qIdx) => (
                          <button
                            key={qIdx}
                            onClick={() => handleSend(q)}
                            className="text-left text-[11px] text-emerald-300 hover:text-emerald-200 hover:underline py-0.5 flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            <ChevronRight className="w-3 h-3 text-emerald-500 shrink-0" />
                            <span>{q}</span>
                          </button>
                        ))}
                      </div>
                    )}

                  <div className="flex items-center justify-between text-[10px] mt-2 pt-1 tabular-nums">
                    <span
                      className={m.sender === 'user' ? 'text-emerald-100/80' : 'text-slate-500'}
                    >
                      {m.timestamp}
                    </span>
                    {m.sender === 'ai' && !m.isError && m.model && (
                      <span className="text-slate-500 font-mono">{m.model}</span>
                    )}
                  </div>
                </div>
              </div>
            ))}
            <div ref={chatBottomRef} />
          </div>

          {/* Attachment preview / validation error */}
          {(attachment || attachmentError) && (
            <div className="px-4 py-2 bg-slate-900 border-t border-slate-800 flex items-center justify-between gap-2 text-xs">
              {attachmentError ? (
                <p className="text-rose-300 text-[11px]">{attachmentError}</p>
              ) : (
                <div className="flex items-center gap-2 min-w-0">
                  {attachment?.previewUrl ? (
                    <img
                      src={attachment.previewUrl}
                      alt={attachment.name}
                      className="w-8 h-8 rounded object-cover border border-slate-700"
                    />
                  ) : (
                    <FileText className="w-4 h-4 text-emerald-400 shrink-0" />
                  )}
                  <span className="text-slate-200 text-xs truncate">{attachment?.name}</span>
                </div>
              )}
              <button
                onClick={() => {
                  setAttachment(null);
                  setAttachmentError(null);
                }}
                className="text-slate-400 hover:text-white cursor-pointer"
                aria-label="Hapus lampiran"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="p-3 sm:p-4 bg-slate-900 border-t border-slate-800 flex items-center gap-2"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif,application/pdf"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isStreaming}
              className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 transition-colors cursor-pointer disabled:opacity-40"
              title="Unggah foto lapangan atau dokumen PDF (maks 4 MB)"
            >
              <Paperclip className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleToggleVoiceInput}
              disabled={isStreaming}
              className={`p-2.5 rounded-xl border transition-colors cursor-pointer disabled:opacity-40 ${
                isListening
                  ? 'bg-rose-600 text-white border-rose-500'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border-slate-700'
              }`}
              title={isListening ? 'Hentikan dikte suara' : 'Dikte pertanyaan lewat mikrofon'}
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>

            <input
              type="text"
              placeholder="Tanyakan status tiket, audit blockchain, SDGs, atau unggah foto/PDF..."
              value={inputQuery}
              onChange={(e) => setInputQuery(e.target.value)}
              disabled={isStreaming}
              className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500"
              id="input-tanya-amanahgov"
            />

            {isStreaming ? (
              <button
                type="button"
                onClick={handleStopStream}
                className="px-3.5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
              >
                <Square className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Hentikan</span>
              </button>
            ) : (
              <button
                type="submit"
                disabled={!inputQuery.trim() && !attachment}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs transition-colors disabled:opacity-40 cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
                id="btn-kirim-pertanyaan"
              >
                <Send className="w-4 h-4" />
                <span className="hidden sm:inline">Kirim</span>
              </button>
            )}
          </form>
        </div>

        {/* Right: Quick Complaint Lookup & Guides */}
        <div className="lg:col-span-4 space-y-5">
          {/* Live Complaints Lookup */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Search className="w-4 h-4 text-emerald-400" />
                Tanya Status Tiket Live
              </h3>
              <span className="text-[11px] text-slate-400 tabular-nums">
                {complaints.length} tiket
              </span>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {complaints.slice(0, 5).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() =>
                    handleSend(
                      `Jelaskan status terkini tiket ${c.id} ("${c.title}"), sisa SLA-nya, dan langkah tindak lanjut yang disarankan.`
                    )
                  }
                  className="w-full text-left p-3 rounded-xl bg-slate-800/60 hover:bg-slate-800 border border-slate-700/70 hover:border-emerald-500/50 transition-colors cursor-pointer space-y-1"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-mono font-bold text-emerald-400">{c.id}</span>
                    <span className="text-slate-300 tabular-nums">
                      {c.elapsedHours}j / {c.slaTargetHours}j
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-white line-clamp-1">{c.title}</p>
                  <div className="flex items-center justify-between text-[10px] text-slate-400">
                    <span className="truncate">{c.assignedDepartment}</span>
                    <span className="shrink-0">{c.urgency}</span>
                  </div>
                </button>
              ))}
            </div>

            {onSelectComplaint && complaints[0] && (
              <button
                type="button"
                onClick={() => onSelectComplaint(complaints[0].id)}
                className="w-full text-xs text-emerald-400 hover:text-emerald-300 font-semibold pt-1 cursor-pointer text-left"
              >
                Buka daftar pengaduan lengkap →
              </button>
            )}
          </div>

          {/* Knowledge Guides */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-sky-400" />
                Topik Cepat
              </h3>
              <div className="flex items-center gap-1 text-[11px]">
                {(['semua', 'prosedur', 'regulasi', 'sdgs'] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => setSelectedTopic(t)}
                    className={`px-2 py-0.5 rounded capitalize cursor-pointer ${
                      selectedTopic === t
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {t === 'sdgs' ? 'SDGs' : t}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              {filteredCards.map((card, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSend(card.query)}
                  className="w-full text-left p-3 rounded-xl bg-slate-800/50 hover:bg-slate-800 border border-slate-700/70 hover:border-emerald-500/40 transition-colors flex items-start gap-3 cursor-pointer"
                >
                  <div className="p-2 rounded-lg bg-slate-900 border border-slate-700 shrink-0">
                    {card.icon}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-white">{card.title}</p>
                    <p className="text-[11px] text-slate-400 truncate">{card.subtitle}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* SLA Reference */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-2.5 text-xs">
            <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
              <Clock className="w-4 h-4" />
              Standar Waktu SLA
            </h3>
            <div className="space-y-1.5 tabular-nums">
              <div className="flex items-center justify-between py-1 border-b border-slate-800">
                <span className="text-rose-300 font-medium">Darurat</span>
                <span className="font-mono text-slate-200">≤ 8 Jam (TRC &lt; 2j)</span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-slate-800">
                <span className="text-amber-300 font-medium">Tinggi</span>
                <span className="font-mono text-slate-200">≤ 24 Jam</span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-slate-800">
                <span className="text-sky-300 font-medium">Sedang</span>
                <span className="font-mono text-slate-200">24 – 48 Jam</span>
              </div>
              <div className="flex items-center justify-between py-1">
                <span className="text-slate-300 font-medium">Rendah / Admin</span>
                <span className="font-mono text-slate-200">≤ 48 Jam</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
