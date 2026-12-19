import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Bot,
  Send,
  Sparkles,
  Paperclip,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Copy,
  Check,
  RotateCcw,
  Square,
  AlertOctagon,
  FileText,
} from 'lucide-react';
import {
  AmanahLiveContext,
  AssistantAttachment,
  TanyaMessage,
  ThinkingLevel,
  streamTanyaAmanahGov,
} from '../services/tanyaAmanahGovService';
import { AssistantMarkdown } from './AssistantMarkdown';

interface AiAmanahAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateToFullChat?: () => void;
  liveContext?: AmanahLiveContext;
}

const THINKING_OPTIONS: Array<{ value: ThinkingLevel; label: string }> = [
  { value: 'low', label: 'Cepat' },
  { value: 'medium', label: 'Seimbang' },
  { value: 'high', label: 'Mendalam' },
];

function createWelcomeMessage(): TanyaMessage {
  return {
    id: `init-${Date.now()}`,
    sender: 'ai',
    text: 'Assalamu’alaikum. Saya **Asisten Cerdas AmanahGov**, terhubung langsung dengan data pengaduan live, buku besar transaksi, audit blockchain, dan pemetaan SDGs. Anda juga dapat mengunggah **foto atau dokumen PDF** untuk saya analisis menjadi draf laporan.',
    timestamp: 'Sekarang',
    category: 'Asisten Resmi AmanahGov',
    model: 'gemini-helium',
    mode: 'gemini_ai',
  };
}

export const AiAmanahAssistantModal: React.FC<AiAmanahAssistantModalProps> = ({
  isOpen,
  onClose,
  onNavigateToFullChat,
  liveContext,
}) => {
  const [inputQuery, setInputQuery] = useState('');
  const [messages, setMessages] = useState<TanyaMessage[]>(() => [createWelcomeMessage()]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [thinkingLevel, setThinkingLevel] = useState<ThinkingLevel>('medium');
  const [attachment, setAttachment] = useState<AssistantAttachment | null>(null);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    if (isOpen) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isStreaming, isOpen]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      recognitionRef.current?.stop?.();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  if (!isOpen) return null;

  const quickPrompts = [
    'Ringkas kondisi seluruh pengaduan & status audit blockchain saat ini.',
    'Mana aduan berstatus Darurat dan berapa sisa SLA-nya?',
    'Apa kontribusi AmanahGov terhadap SDG 16 dan anti-pungli?',
    'Bagaimana cara mengunduh laporan resmi PDF gabungan?',
  ];

  const handleStopStream = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsStreaming(false);
  };

  const handleReset = () => {
    handleStopStream();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingId(null);
    setAttachment(null);
    setAttachmentError(null);
    setMessages([createWelcomeMessage()]);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const allowed = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'application/pdf'];
    if (!allowed.includes(file.type)) {
      setAttachmentError('Format berkas tidak didukung. Gunakan JPG, PNG, WebP, atau PDF.');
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
    recognition.onerror = () => {
      setIsListening(false);
    };
    recognition.onend = () => {
      setIsListening(false);
    };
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

  const handleSendMessage = async (textToSend?: string) => {
    const query = (textToSend ?? inputQuery).trim();
    if ((!query && !attachment) || isStreaming) return;

    const finalQuery =
      query || 'Tolong analisis lampiran ini, identifikasi kategori aduan, urgensi, OPD terkait, dan buatkan draf laporan singkat.';
    const currentAttachment = attachment;
    const priorMessages = [...messages];

    const timeLabel = new Date().toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const userMsg: TanyaMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: finalQuery,
      timestamp: timeLabel,
      attachmentName: currentAttachment?.name,
      attachmentPreviewUrl: currentAttachment?.previewUrl,
    };

    const aiMsgId = `a-${Date.now() + 1}`;
    const placeholderAiMsg: TanyaMessage = {
      id: aiMsgId,
      sender: 'ai',
      text: '',
      timestamp: timeLabel,
      mode: 'gemini_ai',
      model: 'gemini-helium',
      thinkingLevel,
    };

    setMessages((prev) => [...prev, userMsg, placeholderAiMsg]);
    if (!textToSend) setInputQuery('');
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
              m.id === aiMsgId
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
            prev.map((m) => (m.id === aiMsgId ? { ...m, text: m.text + chunk } : m))
          );
        },
      });
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === aiMsgId
              ? { ...m, text: m.text || 'Penyusunan jawaban dihentikan.' }
              : m
          )
        );
      } else {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === aiMsgId
              ? {
                  ...m,
                  text:
                    err?.message ||
                    'Terjadi gangguan saat menghubungi asisten cerdas. Silakan coba lagi.',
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-assistant-title"
    >
      <div
        className="w-full max-w-2xl bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col h-[700px] max-h-[92vh]"
        id="modal-ai-assistant"
      >
        {/* Header */}
        <div className="px-4 py-3.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-600/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center shrink-0">
              <Bot className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 id="modal-assistant-title" className="font-bold text-sm text-white truncate">
                Asisten Cerdas AmanahGov
              </h3>
              <p className="text-[11px] text-slate-400 truncate">
                Data live · Multimodal foto/PDF · Suara Indonesia
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={handleReset}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              title="Mulai sesi percakapan baru"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            {onNavigateToFullChat && (
              <button
                onClick={() => {
                  onClose();
                  onNavigateToFullChat();
                }}
                className="text-xs px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-slate-700 transition-colors cursor-pointer whitespace-nowrap"
              >
                Layar Penuh ↗
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="Tutup asisten"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Reasoning Depth Toolbar */}
        <div className="px-4 py-2 bg-slate-950/60 border-b border-slate-800 flex items-center justify-between gap-2 text-[11px]">
          <span className="text-slate-400 font-medium">Mode Penalaran:</span>
          <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 rounded-lg p-0.5">
            {THINKING_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setThinkingLevel(opt.value)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                  thinkingLevel === opt.value
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-950/40">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex gap-2.5 ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {m.sender === 'ai' && (
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 border ${
                    m.isError
                      ? 'bg-rose-950/60 text-rose-400 border-rose-700/60'
                      : 'bg-emerald-600/20 text-emerald-400 border-emerald-500/30'
                  }`}
                >
                  {m.isError ? (
                    <AlertOctagon className="w-3.5 h-3.5" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                </div>
              )}

              <div
                className={`max-w-[86%] rounded-2xl px-4 py-3 text-xs leading-relaxed ${
                  m.sender === 'user'
                    ? 'bg-emerald-600 text-white rounded-br-sm'
                    : m.isError
                    ? 'bg-rose-950/40 text-rose-100 border border-rose-700/60 rounded-bl-sm'
                    : 'bg-slate-900 text-slate-200 border border-slate-800 rounded-bl-sm'
                }`}
              >
                {m.sender === 'ai' && (m.category || m.text) && (
                  <div className="flex items-center justify-between gap-2 pb-1.5 mb-2 border-b border-slate-800/80 text-[10px]">
                    <span
                      className={`font-semibold ${
                        m.isError ? 'text-rose-300' : 'text-emerald-400'
                      }`}
                    >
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
                    alt={m.attachmentName || 'Lampiran pengguna'}
                    className="max-h-40 rounded-lg mb-2 border border-white/20 object-cover"
                  />
                )}
                {m.attachmentName && !m.attachmentPreviewUrl && (
                  <div className="mb-2 inline-flex items-center gap-1.5 px-2 py-1 rounded bg-black/25 text-[11px]">
                    <FileText className="w-3.5 h-3.5" />
                    <span className="truncate max-w-[200px]">{m.attachmentName}</span>
                  </div>
                )}

                {m.sender === 'ai' ? (
                  m.text ? (
                    <AssistantMarkdown text={m.text} />
                  ) : (
                    <span className="text-slate-400 italic">Menyusun analisis...</span>
                  )
                ) : (
                  <div className="whitespace-pre-wrap">{m.text}</div>
                )}

                {m.sender === 'ai' && m.sources && m.sources.length > 0 && !m.isError && (
                  <div className="mt-2.5 pt-2 border-t border-slate-800/80 text-[10px] text-slate-400">
                    <span className="font-semibold text-emerald-400">Rujukan: </span>
                    {m.sources.join(' · ')}
                  </div>
                )}

                <span
                  className={`text-[10px] mt-1.5 block tabular-nums ${
                    m.sender === 'user' ? 'text-emerald-100/80' : 'text-slate-500'
                  }`}
                >
                  {m.timestamp}
                </span>
              </div>
            </div>
          ))}
          <div ref={bottomRef} />
        </div>

        {/* Quick Prompts */}
        <div className="px-3 py-2 bg-slate-900 border-t border-slate-800 overflow-x-auto flex items-center gap-1.5 text-[11px] scrollbar-none">
          {quickPrompts.map((q, idx) => (
            <button
              key={idx}
              onClick={() => handleSendMessage(q)}
              disabled={isStreaming}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>

        {/* Attachment Preview / Error */}
        {(attachment || attachmentError) && (
          <div className="px-3 py-2 bg-slate-900 border-t border-slate-800 flex items-center justify-between gap-2 text-xs">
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
                <span className="text-slate-200 text-[11px] truncate">{attachment?.name}</span>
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
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage();
          }}
          className="p-3 bg-slate-900 border-t border-slate-800 flex items-center gap-2"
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
            title="Unggah foto atau PDF untuk dianalisis (maks 4 MB)"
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
            title={isListening ? 'Hentikan rekaman suara' : 'Dikte pertanyaan dengan suara'}
          >
            {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>

          <input
            type="text"
            placeholder="Tanyakan status tiket, regulasi, SDGs, atau unggah foto/PDF..."
            value={inputQuery}
            onChange={(e) => setInputQuery(e.target.value)}
            disabled={isStreaming}
            className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500"
          />

          {isStreaming ? (
            <button
              type="button"
              onClick={handleStopStream}
              className="p-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white transition-colors cursor-pointer"
              title="Hentikan jawaban"
            >
              <Square className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!inputQuery.trim() && !attachment}
              className="p-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white transition-colors disabled:opacity-40 cursor-pointer"
              title="Kirim pertanyaan"
            >
              <Send className="w-4 h-4" />
            </button>
          )}
        </form>
      </div>
    </div>
  );
};
