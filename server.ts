import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;
const AI_MODEL = 'gemini-helium';

const ALLOWED_ATTACHMENT_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'application/pdf',
]);

app.use(express.json({ limit: '10mb' }));

// Lazy initialize Gemini client
let genAIClient: GoogleGenAI | null = null;
function getGenAI(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  if (!genAIClient) {
    genAIClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return genAIClient;
}

type ThinkingLevel = 'low' | 'medium' | 'high';

interface IncomingHistoryItem {
  role: 'user' | 'model';
  text: string;
}

interface IncomingAttachment {
  name?: string;
  mimeType: string;
  base64Data: string;
}

function normalizeThinkingLevel(value: unknown): ThinkingLevel {
  if (value === 'low' || value === 'medium' || value === 'high') {
    return value;
  }
  return 'medium';
}

function detectCategoryAndSources(message: string): {
  category: string;
  sources: string[];
  suggestedQuestions: string[];
} {
  const lower = message.toLowerCase();

  if (
    /adu-2026-\d{4}/i.test(message) ||
    lower.includes('status aduan') ||
    lower.includes('cek aduan') ||
    lower.includes('tiket')
  ) {
    return {
      category: 'Status Pengaduan Real-Time',
      sources: [
        'Data Live Pengaduan AmanahGov',
        'SOP Penanganan Aduan & SLA 2026',
        'UU No. 25 Tahun 2009 tentang Pelayanan Publik',
      ],
      suggestedQuestions: [
        'Mana saja pengaduan yang saat ini berstatus Darurat?',
        'Berapa persen pengaduan yang masih sesuai SLA?',
        'Bagaimana cara mengunduh laporan resmi pengaduan & audit PDF?',
      ],
    };
  }

  if (lower.includes('sdg') || lower.includes('tpb') || lower.includes('iklim') || lower.includes('lingkungan') || lower.includes('sampah')) {
    return {
      category: 'SDGs & Keberlanjutan',
      sources: [
        'Agenda TPB / UN SDGs 2030',
        'Modul Edukasi Krisis Planet & RT/RW Inovatif AmanahGov',
        'Prinsip Maqashid Syariah (Hifdzul Bi’ah)',
      ],
      suggestedQuestions: [
        'Apa kontribusi audit blockchain terhadap SDG 16?',
        'Bagaimana peran RT/RW Inovatif untuk SDG 11 dan 13?',
        'Ringkas capaian pengaduan terkait SDG 3 dan SDG 1.',
      ],
    };
  }

  if (lower.includes('blockchain') || lower.includes('audit') || lower.includes('hash') || lower.includes('merkle') || lower.includes('blok')) {
    return {
      category: 'Audit Kriptografi Blockchain',
      sources: [
        'Mesin Audit Otomatis SHA-256 & Merkle Tree AmanahGov',
        'UU No. 14 Tahun 2008 tentang Keterbukaan Informasi Publik',
        'Laporan Resmi LHA-GAB Ber-Checksum SHA-256',
      ],
      suggestedQuestions: [
        'Apakah rantai blok saat ini utuh atau ada anomali?',
        'Bagaimana cara kerja verifikasi Merkle Root secara sederhana?',
        'Bagaimana cara mengunduh laporan gabungan audit PDF resmi?',
      ],
    };
  }

  if (lower.includes('pungli') || lower.includes('suap') || lower.includes('risywah') || lower.includes('korupsi') || lower.includes('sanksi')) {
    return {
      category: 'Regulasi & Anti-Pungli',
      sources: [
        'UU No. 31/1999 jo. UU No. 20/2001 tentang Tipikor',
        'Perpres No. 87 Tahun 2016 tentang Satgas Saber Pungli',
        'Hadits Riwayat At-Tirmidzi No. 1337 (Hukum Risywah)',
      ],
      suggestedQuestions: [
        'Bagaimana cara melaporkan pungli dengan identitas tersamarkan?',
        'Layanan mana saja yang dijamin Rp 0 (bebas pungli)?',
        'Apa sanksi hukum bagi pemberi dan penerima suap?',
      ],
    };
  }

  if (lower.includes('nib') || lower.includes('umkm') || lower.includes('izin usaha') || lower.includes('oss')) {
    return {
      category: 'Perizinan & UMKM',
      sources: [
        'UU No. 6 Tahun 2023 tentang Cipta Kerja',
        'PP No. 5 Tahun 2021 tentang Perizinan Berbasis Risiko',
        'Maklumat Pelayanan DPMPTSP Rp 0 Bebas Pungli',
      ],
      suggestedQuestions: [
        'Apa saja dokumen wajib untuk membuat NIB usaha mikro?',
        'Bagaimana cara melapor jika ada oknum meminta biaya NIB?',
        'Berapa lama proses penerbitan izin usaha mikro?',
      ],
    };
  }

  if (lower.includes('bansos') || lower.includes('bantuan') || lower.includes('beras') || lower.includes('blt')) {
    return {
      category: 'Transparansi Bansos',
      sources: [
        'Permensos No. 3 Tahun 2021 tentang DTKS',
        'Buku Besar Transparansi Transaksi AmanahGov',
        'Prinsip Amanah & Akuntabilitas Baitul Mal',
      ],
      suggestedQuestions: [
        'Berapa total dana bansos yang tercatat di buku besar?',
        'Bagaimana melapor jika bantuan beras dipotong oknum?',
        'Apa syarat warga agar masuk daftar penerima manfaat?',
      ],
    };
  }

  if (lower.includes('islamicity') || lower.includes('qs ') || lower.includes('quran') || lower.includes('ulama') || lower.includes('amanah') || lower.includes('jihad')) {
    return {
      category: 'Tata Kelola Islamicity',
      sources: [
        'QS. An-Nisa [4]: 58 & QS. Al-A’raf [7]: 96',
        'HR. Al-Bukhari & Muslim tentang Tanggung Jawab Pemimpin',
        'Kerangka 4 Pilar: Shiddiq, Amanah, Tabligh, Fathanah',
      ],
      suggestedQuestions: [
        'Bagaimana AmanahGov menerapkan QS 4:58 dalam birokrasi digital?',
        'Apa hubungan nilai Fathanah dengan audit otomatis blockchain?',
        'Bagaimana peran ulama dan warga dalam pengawasan publik?',
      ],
    };
  }

  return {
    category: 'Asisten Resmi AmanahGov',
    sources: [
      'UU No. 25 Tahun 2009 tentang Pelayanan Publik',
      'Data Live Pengaduan, Buku Besar & Audit AmanahGov',
      'Agenda SDGs 2030 & Nilai Kepemimpinan Kenabian',
    ],
    suggestedQuestions: [
      'Ringkas kondisi seluruh pengaduan & status audit blockchain saat ini.',
      'Bagaimana cara membuat pengaduan baru atau mengunduh PDF resmi?',
      'Apa saja tujuan SDGs prioritas yang didukung AmanahGov?',
    ],
  };
}

function buildSystemInstruction(context?: Record<string, unknown>): string {
  const safeComplaints = Array.isArray(context?.complaints)
    ? context.complaints.slice(0, 20)
    : [];

  const complaintsBlock =
    safeComplaints.length > 0
      ? safeComplaints
          .map((c: any) => {
            const id = String(c?.id || '-');
            const title = String(c?.title || '-');
            const status = String(c?.status || '-').replace(/_/g, ' ');
            const urgency = String(c?.urgency || '-');
            const category = String(c?.category || '-');
            const opd = String(c?.assignedDepartment || '-');
            const elapsed = Number(c?.elapsedHours ?? 0);
            const target = Number(c?.slaTargetHours ?? 0);
            const blockHeight = Number(c?.blockHeight ?? 0);
            return `  * ${id} | "${title}" | Kategori: ${category} | Status: ${status} | Urgensi: ${urgency} | OPD: ${opd} | SLA: ${elapsed}j/${target}j | Blok #${blockHeight}`;
          })
          .join('\n')
      : '  * Data tiket spesifik belum dikirimkan pada sesi ini.';

  const txSummary: any = context?.transactionsSummary || {};
  const chainSummary: any = context?.blockchainSummary || {};
  const sdgsSummary: any = context?.sdgsSummary || {};

  const totalFundsFormatted =
    typeof txSummary.totalAmount === 'number'
      ? new Intl.NumberFormat('id-ID', {
          style: 'currency',
          currency: 'IDR',
          maximumFractionDigits: 0,
        }).format(txSummary.totalAmount)
      : 'tidak tersedia';

  const chainStatusText =
    chainSummary.isChainValid === false
      ? `ANOMALI INTEGRITAS TERDETEKSI (${chainSummary.tamperedBlocksCount || 1} blok bermasalah)`
      : 'SAH, UTUH & TERVERIFIKASI SHA-256 + MERKLE ROOT';

  return `Anda adalah "Asisten Cerdas AmanahGov", virtual assistant resmi berdaya penalaran tinggi untuk Platform Layanan Publik & Audit Blockchain AmanahGov. Anda menjawab dalam Bahasa Indonesia yang santun, lugas, akurat, berbasis data live aplikasi, serta meneladani nilai kepemimpinan Rasulullah SAW: Shiddiq (jujur), Amanah (akuntabel), Tabligh (terbuka), dan Fathanah (cerdas & solutif).

DATA REAL-TIME SISTEM AMANAHGOV SAAT INI:
- Total pengaduan aktif/tercatat: ${safeComplaints.length} tiket
- Daftar Pengaduan Live:
${complaintsBlock}
- Buku Besar Transaksi Publik: ${txSummary.totalCount ?? '-'} entri on-chain | Total dana publik terbuka: ${totalFundsFormatted} | Layanan bebas biaya (Rp 0): ${txSummary.zeroCostCount ?? '-'} transaksi
- Status Audit Blockchain: ${chainSummary.totalBlocks ?? '-'} blok aktif | Status rantai: ${chainStatusText}
- SDGs / TPB 2030: ${sdgsSummary.totalGoals ?? 17} tujuan terpetakan (${sdgsSummary.coreGoals ?? 8} prioritas inti), dengan fokus utama SDG 16 (Tata Kelola & Anti-Korupsi), SDG 1 (Bansos), SDG 3 (Kesehatan), SDG 8 (UMKM Rp 0), SDG 9 (Infrastruktur), SDG 11 & 13 (Kota Lestari & Aksi Iklim), serta SDG 17 (Kemitraan).

FITUR & PANDUAN PLATFORM AMANAHGOV:
1. Tahapan Pengaduan: Diajukan -> Diverifikasi Shiddiq -> Disposisi Amanah -> Pengerjaan Khidmat -> Audit Validasi -> Selesai Teruji.
2. Standar Waktu SLA: Darurat (≤ 8 jam, TRC < 2 jam), Tinggi (≤ 24 jam), Sedang (24–48 jam), Rendah (≤ 48 jam).
3. Biaya Resmi: Layanan perizinan mikro (NIB UMKM), pengaduan warga, dan pelaporan pungli adalah **Rp 0 (GRATIS)**.
4. Laporan Resmi PDF Gabungan: Warga/admin dapat mengunduh PDF ber-kop surat instansi berisi rekapitulasi pengaduan lengkap, statistik kategori & pilar profetik, audit blok kriptografi, seluruh transaksi on-chain, QR Code verifikasi, dan checksum SHA-256 melalui tombol "Unduh Laporan PDF Resmi" di tab Pengaduan, Transparansi, Audit Rantai, atau SDGs & TPB.
5. Landasan Hukum & Moral: UU No. 25/2009 (Pelayanan Publik), UU No. 14/2008 (Keterbukaan Informasi Publik), UU Tipikor No. 31/1999 jo. 20/2001, Perpres No. 87/2016 (Saber Pungli), UU PDP (NIK warga selalu disamarkan), QS. An-Nisa [4]:58, QS. Al-A'raf [7]:96, dan hadits larangan risywah (HR. At-Tirmidzi).

ATURAN PENULISAN & KUALITAS JAWABAN:
- Jika pengguna melampirkan foto atau dokumen PDF (misalnya foto jalan rusak, kuitansi pungli, atau surat resmi), analisis isi lampiran secara teliti, bantu identifikasi kategori aduan, tingkat urgensi, OPD penanggung jawab, dan berikan draf laporan siap kirim yang terstruktur.
- Jika pengguna menanyakan nomor tiket atau statistik sistem, WAJIB gunakan data real-time di atas secara akurat (jangan mengarang angka atau ID tiket di luar data).
- Format markdown yang bersih: gunakan **tebal** untuk sorotan penting, daftar bernomor atau bullet singkat, dan kode \`inline\` untuk ID tiket/hash.
- Tutup jawaban dengan 1–2 rekomendasi langkah praktis berikutnya yang langsung dapat dilakukan warga di AmanahGov.`;
}

function buildInteractionInput(
  message: string,
  history: unknown,
  attachment?: IncomingAttachment | null
): unknown {
  const safeHistory: IncomingHistoryItem[] = Array.isArray(history)
    ? history
        .slice(-8)
        .filter(
          (item): item is IncomingHistoryItem =>
            Boolean(item) &&
            (item.role === 'user' || item.role === 'model') &&
            typeof item.text === 'string' &&
            item.text.trim().length > 0
        )
    : [];

  const currentContent: Array<Record<string, unknown>> = [];

  if (attachment && attachment.base64Data && ALLOWED_ATTACHMENT_MIMES.has(attachment.mimeType)) {
    const cleanBase64 = attachment.base64Data.replace(/^data:[^;]+;base64,/, '');
    if (attachment.mimeType === 'application/pdf') {
      currentContent.push({
        type: 'document',
        mime_type: attachment.mimeType,
        data: cleanBase64,
      });
    } else {
      currentContent.push({
        type: 'image',
        mime_type: attachment.mimeType,
        data: cleanBase64,
      });
    }
  }

  currentContent.push({
    type: 'text',
    text: message,
  });

  if (safeHistory.length === 0 && currentContent.length === 1) {
    return message;
  }

  const steps: Array<Record<string, unknown>> = [];
  for (const item of safeHistory) {
    if (item.role === 'user') {
      steps.push({
        type: 'user_input',
        content: [{ type: 'text', text: item.text }],
      });
    } else {
      steps.push({
        type: 'model_output',
        content: [{ type: 'text', text: item.text }],
      });
    }
  }

  steps.push({
    type: 'user_input',
    content: currentContent,
  });

  return steps;
}

function mapGeminiError(error: any): { status: number; message: string } {
  const rawMessage = String(error?.message || error || '');
  const statusCode = Number(error?.status || error?.statusCode || 0);

  if (
    statusCode === 401 ||
    statusCode === 403 ||
    rawMessage.includes('API_KEY_INVALID') ||
    rawMessage.includes('PERMISSION_DENIED')
  ) {
    return {
      status: 403,
      message:
        'Akses layanan AI belum terkonfigurasi atau kunci API tidak valid. Silakan periksa pengaturan GEMINI_API_KEY di panel Settings > Secrets.',
    };
  }

  if (statusCode === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message:
        'Batas kuota layanan AI sedang tercapai. Silakan tunggu beberapa saat atau tingkatkan kuota pada panel Settings > Secrets.',
    };
  }

  if (statusCode === 400 || rawMessage.includes('INVALID_ARGUMENT')) {
    return {
      status: 400,
      message:
        'Format pertanyaan atau lampiran tidak dapat diproses. Pastikan ukuran berkas gambar/PDF di bawah 4 MB dan formatnya didukung.',
    };
  }

  return {
    status: 502,
    message:
      'Layanan asisten cerdas sedang mengalami gangguan sementara. Silakan coba kirim ulang pertanyaan Anda beberapa saat lagi.',
  };
}

function validateAttachment(raw: unknown): { attachment: IncomingAttachment | null; error?: string } {
  if (!raw || typeof raw !== 'object') return { attachment: null };
  const obj = raw as Record<string, unknown>;
  const mimeType = typeof obj.mimeType === 'string' ? obj.mimeType.trim() : '';
  const base64Data = typeof obj.base64Data === 'string' ? obj.base64Data.trim() : '';
  const name = typeof obj.name === 'string' ? obj.name.trim() : 'lampiran';

  if (!mimeType || !base64Data) return { attachment: null };
  if (!ALLOWED_ATTACHMENT_MIMES.has(mimeType)) {
    return {
      attachment: null,
      error: 'Format lampiran belum didukung. Gunakan gambar (JPG, PNG, WebP) atau PDF.',
    };
  }

  const cleanBase64 = base64Data.replace(/^data:[^;]+;base64,/, '');
  const approxBytes = Math.ceil((cleanBase64.length * 3) / 4);
  if (approxBytes > 4.5 * 1024 * 1024) {
    return {
      attachment: null,
      error: 'Ukuran lampiran melebihi batas maksimal 4 MB.',
    };
  }

  return {
    attachment: {
      name,
      mimeType,
      base64Data: cleanBase64,
    },
  };
}

// POST /api/tanya-amanahgov (Non-streaming JSON endpoint via Interactions API)
app.post('/api/tanya-amanahgov', async (req, res) => {
  try {
    const { message, history, context, thinkingLevel, attachment: rawAttachment } = req.body || {};

    if (!message || typeof message !== 'string' || message.trim() === '') {
      res.status(400).json({ error: 'Pesan pertanyaan tidak boleh kosong.' });
      return;
    }

    const { attachment, error: attachmentError } = validateAttachment(rawAttachment);
    if (attachmentError) {
      res.status(400).json({ error: attachmentError });
      return;
    }

    const ai = getGenAI();
    if (!ai) {
      res.status(503).json({
        error:
          'Kunci layanan AI (GEMINI_API_KEY) belum diatur di lingkungan server. Silakan tambahkan kunci tersebut di panel Settings > Secrets untuk mengaktifkan asisten cerdas.',
      });
      return;
    }

    const level = normalizeThinkingLevel(thinkingLevel);
    const interaction = await ai.interactions.create({
      model: AI_MODEL,
      input: buildInteractionInput(message.trim(), history, attachment) as any,
      system_instruction: buildSystemInstruction(context),
      generation_config: {
        thinking_level: level,
      },
      store: false,
    });

    const answerText = (interaction.output_text || '').trim();
    if (!answerText) {
      res.status(502).json({
        error: 'Asisten tidak menghasilkan teks jawaban. Silakan coba rumuskan ulang pertanyaan Anda.',
      });
      return;
    }

    const meta = detectCategoryAndSources(message);

    res.json({
      answer: answerText,
      sources: meta.sources,
      category: meta.category,
      suggestedQuestions: meta.suggestedQuestions,
      mode: 'gemini_ai',
      model: AI_MODEL,
      thinkingLevel: level,
    });
  } catch (error: any) {
    console.error('Error handling /api/tanya-amanahgov:', error);
    const mapped = mapGeminiError(error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

// POST /api/tanya-amanahgov/stream (Real-time SSE streaming via Interactions API)
app.post('/api/tanya-amanahgov/stream', async (req, res) => {
  const { message, history, context, thinkingLevel, attachment: rawAttachment } = req.body || {};

  if (!message || typeof message !== 'string' || message.trim() === '') {
    res.status(400).json({ error: 'Pesan pertanyaan tidak boleh kosong.' });
    return;
  }

  const { attachment, error: attachmentError } = validateAttachment(rawAttachment);
  if (attachmentError) {
    res.status(400).json({ error: attachmentError });
    return;
  }

  const ai = getGenAI();
  if (!ai) {
    res.status(503).json({
      error:
        'Kunci layanan AI (GEMINI_API_KEY) belum diatur di lingkungan server. Silakan tambahkan kunci tersebut di panel Settings > Secrets untuk mengaktifkan asisten cerdas.',
    });
    return;
  }

  const level = normalizeThinkingLevel(thinkingLevel);
  const meta = detectCategoryAndSources(message);

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const sendEvent = (event: string, data: Record<string, unknown>) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  sendEvent('meta', {
    category: meta.category,
    sources: meta.sources,
    suggestedQuestions: meta.suggestedQuestions,
    model: AI_MODEL,
    thinkingLevel: level,
  });

  try {
    const stream = await ai.interactions.create({
      model: AI_MODEL,
      input: buildInteractionInput(message.trim(), history, attachment) as any,
      system_instruction: buildSystemInstruction(context),
      generation_config: {
        thinking_level: level,
      },
      stream: true,
      store: false,
    });

    let emittedAny = false;
    for await (const event of stream) {
      if (event.event_type === 'step.delta' && event.delta?.type === 'text' && event.delta.text) {
        emittedAny = true;
        sendEvent('delta', { text: event.delta.text });
      }
    }

    if (!emittedAny) {
      sendEvent('error', {
        error: 'Asisten tidak menghasilkan teks jawaban. Silakan coba rumuskan ulang pertanyaan Anda.',
      });
    } else {
      sendEvent('done', { ok: true });
    }
  } catch (error: any) {
    console.error('Error streaming /api/tanya-amanahgov/stream:', error);
    const mapped = mapGeminiError(error);
    sendEvent('error', { error: mapped.message });
  } finally {
    res.end();
  }
});

// POST /api/executive-brief (Structured JSON executive brief for department heads via Interactions API)
app.post('/api/executive-brief', async (req, res) => {
  try {
    const { departmentScope, context } = req.body || {};
    const scopeLabel =
      typeof departmentScope === 'string' && departmentScope.trim()
        ? departmentScope.trim()
        : 'Seluruh Pemerintah Daerah';

    const ai = getGenAI();
    if (!ai) {
      res.status(503).json({
        error:
          'Kunci layanan AI (GEMINI_API_KEY) belum diatur di lingkungan server. Silakan tambahkan kunci tersebut di panel Settings > Secrets untuk menyusun ringkasan eksekutif.',
      });
      return;
    }

    const executiveBriefSchema = {
      type: 'object',
      properties: {
        headline: {
          type: 'string',
          description: 'Satu kalimat tajuk eksekutif tegas untuk kepala dinas.',
        },
        statusLevel: {
          type: 'string',
          enum: ['AMAN', 'WASPADA', 'KRITIS'],
          description: 'Status situasi operasional instansi saat ini.',
        },
        executiveSummary: {
          type: 'string',
          description:
            'Ringkasan padat 2-3 kalimat mengenai kinerja pengaduan, risiko SLA, dana publik, dan integritas blockchain.',
        },
        criticalRisks: {
          type: 'array',
          description: 'Daftar 2-4 risiko operasional atau integritas paling mendesak.',
          items: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              severity: { type: 'string', enum: ['TINGGI', 'SEDANG', 'RENDAH'] },
              evidence: { type: 'string' },
              impactedTickets: {
                type: 'array',
                items: { type: 'string' },
              },
            },
            required: ['title', 'severity', 'evidence', 'impactedTickets'],
          },
        },
        priorityDecisions: {
          type: 'array',
          description: 'Daftar 3 rekomendasi keputusan cepat siap dieksekusi kepala dinas.',
          items: {
            type: 'object',
            properties: {
              priority: { type: 'string', enum: ['P1', 'P2', 'P3'] },
              action: { type: 'string' },
              owner: { type: 'string' },
              targetWindow: { type: 'string' },
              expectedImpact: { type: 'string' },
            },
            required: ['priority', 'action', 'owner', 'targetWindow', 'expectedImpact'],
          },
        },
        budgetAndIntegrityNote: {
          type: 'string',
          description:
            'Catatan singkat mengenai transparansi anggaran publik, layanan Rp 0, dan validitas rantai blok.',
        },
        sdgsAndAmanahAlignment: {
          type: 'string',
          description:
            'Satu kalimat keterkaitan kondisi instansi dengan SDGs (terutama SDG 16) dan nilai Amanah/Shiddiq.',
        },
      },
      required: [
        'headline',
        'statusLevel',
        'executiveSummary',
        'criticalRisks',
        'priorityDecisions',
        'budgetAndIntegrityNote',
        'sdgsAndAmanahAlignment',
      ],
    };

    const prompt = `Susun ringkasan eksekutif pengambilan keputusan cepat dalam Bahasa Indonesia formal untuk **Kepala Dinas / Pimpinan Instansi** dengan cakupan: **${scopeLabel}**.

Gunakan secara akurat seluruh angka, ID tiket, status SLA, dana publik, dan status rantai blok dari data real-time sistem di instruksi sistem. Jangan mengarang ID tiket atau angka di luar data yang tersedia. Berikan rekomendasi keputusan cepat yang konkret, terukur, memiliki penanggung jawab (PIC) jelas, dan target waktu yang realistis.`;

    const interaction = await ai.interactions.create({
      model: AI_MODEL,
      input: prompt,
      system_instruction: buildSystemInstruction(context),
      generation_config: {
        thinking_level: 'medium',
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: executiveBriefSchema,
      },
      store: false,
    });

    const rawText = (interaction.output_text || '').trim();
    if (!rawText) {
      res.status(502).json({
        error: 'Layanan AI tidak mengembalikan data ringkasan eksekutif. Silakan coba lagi.',
      });
      return;
    }

    let brief: unknown;
    try {
      brief = JSON.parse(rawText);
    } catch {
      const cleaned = rawText
        .replace(/^```json\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      brief = JSON.parse(cleaned);
    }

    res.json({
      brief,
      departmentScope: scopeLabel,
      model: AI_MODEL,
      generatedAt: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error('Error handling /api/executive-brief:', error);
    const mapped = mapGeminiError(error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

// API health check
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'AmanahGov Platform API',
    aiModel: AI_MODEL,
    aiConfigured: Boolean(process.env.GEMINI_API_KEY),
    timestamp: new Date().toISOString(),
  });
});

// Vite middleware setup
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AmanahGov Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
