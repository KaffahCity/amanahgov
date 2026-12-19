import { BlockchainBlock, BlockchainTransaction, Complaint } from '../types';
import { VerificationResult } from './blockchain';

export type ThinkingLevel = 'low' | 'medium' | 'high';

export interface AssistantAttachment {
  name: string;
  mimeType: string;
  base64Data: string;
  previewUrl?: string;
}

export interface AmanahLiveContext {
  complaints: Array<{
    id: string;
    title: string;
    status: string;
    urgency: string;
    category: string;
    assignedDepartment: string;
    elapsedHours: number;
    slaTargetHours: number;
    blockHeight: number;
  }>;
  transactionsSummary: {
    totalCount: number;
    totalAmount: number;
    zeroCostCount: number;
  };
  blockchainSummary: {
    totalBlocks: number;
    isChainValid: boolean;
    tamperedBlocksCount: number;
  };
  sdgsSummary: {
    totalGoals: number;
    coreGoals: number;
  };
}

export interface TanyaMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  timestamp: string;
  category?: string;
  sources?: string[];
  suggestedQuestions?: string[];
  mode?: 'gemini_ai' | 'error';
  model?: string;
  thinkingLevel?: ThinkingLevel;
  attachmentName?: string;
  attachmentPreviewUrl?: string;
  isError?: boolean;
}

export interface TanyaResponse {
  answer: string;
  sources: string[];
  category: string;
  suggestedQuestions: string[];
  mode?: 'gemini_ai';
  model?: string;
  thinkingLevel?: ThinkingLevel;
}

export interface TanyaStreamMeta {
  category: string;
  sources: string[];
  suggestedQuestions: string[];
  model: string;
  thinkingLevel: ThinkingLevel;
}

export function buildAmanahLiveContext(
  complaints: Complaint[],
  transactions: BlockchainTransaction[] = [],
  blocks: BlockchainBlock[] = [],
  lastAuditResult: VerificationResult | null = null,
  isTampered = false
): AmanahLiveContext {
  const totalAmount = transactions.reduce((sum, tx) => sum + (tx.amount || 0), 0);
  const zeroCostCount = transactions.filter((tx) => !tx.amount || tx.amount === 0).length;
  const isChainValid = (lastAuditResult ? lastAuditResult.isValid : true) && !isTampered;

  return {
    complaints: complaints.slice(0, 20).map((c) => ({
      id: c.id,
      title: c.title,
      status: c.status,
      urgency: c.urgency,
      category: c.category,
      assignedDepartment: c.assignedDepartment,
      elapsedHours: c.elapsedHours,
      slaTargetHours: c.slaTargetHours,
      blockHeight: c.blockHeight,
    })),
    transactionsSummary: {
      totalCount: transactions.length,
      totalAmount,
      zeroCostCount,
    },
    blockchainSummary: {
      totalBlocks: blocks.length,
      isChainValid,
      tamperedBlocksCount: lastAuditResult?.tamperedBlocksCount || (isTampered ? 1 : 0),
    },
    sdgsSummary: {
      totalGoals: 17,
      coreGoals: 8,
    },
  };
}

export async function askTanyaAmanahGov(
  question: string,
  history: TanyaMessage[] = [],
  context?: AmanahLiveContext,
  options?: {
    thinkingLevel?: ThinkingLevel;
    attachment?: AssistantAttachment | null;
  }
): Promise<TanyaResponse> {
  const formattedHistory = history
    .filter((m) => !m.isError)
    .map((m) => ({
      role: m.sender === 'user' ? 'user' : 'model',
      text: m.text,
    }));

  const response = await fetch('/api/tanya-amanahgov', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: question,
      history: formattedHistory,
      context,
      thinkingLevel: options?.thinkingLevel || 'medium',
      attachment: options?.attachment
        ? {
            name: options.attachment.name,
            mimeType: options.attachment.mimeType,
            base64Data: options.attachment.base64Data,
          }
        : undefined,
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      data?.error || `Permintaan gagal diproses oleh server (kode ${response.status}).`
    );
  }

  return data as TanyaResponse;
}

export async function streamTanyaAmanahGov(
  question: string,
  history: TanyaMessage[],
  context: AmanahLiveContext | undefined,
  options: {
    thinkingLevel?: ThinkingLevel;
    attachment?: AssistantAttachment | null;
    signal?: AbortSignal;
    onMeta?: (meta: TanyaStreamMeta) => void;
    onDelta?: (textChunk: string) => void;
  }
): Promise<{ fullText: string; meta: TanyaStreamMeta | null }> {
  const formattedHistory = history
    .filter((m) => !m.isError)
    .map((m) => ({
      role: m.sender === 'user' ? 'user' : 'model',
      text: m.text,
    }));

  const response = await fetch('/api/tanya-amanahgov/stream', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: options.signal,
    body: JSON.stringify({
      message: question,
      history: formattedHistory,
      context,
      thinkingLevel: options.thinkingLevel || 'medium',
      attachment: options.attachment
        ? {
            name: options.attachment.name,
            mimeType: options.attachment.mimeType,
            base64Data: options.attachment.base64Data,
          }
        : undefined,
    }),
  });

  if (!response.ok) {
    const errBody = await response.json().catch(() => ({}));
    throw new Error(
      errBody?.error || `Gagal menghubungi asisten cerdas (status ${response.status}).`
    );
  }

  if (!response.body) {
    throw new Error('Aliran respons server tidak tersedia.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let fullText = '';
  let meta: TanyaStreamMeta | null = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split('\n\n');
    buffer = events.pop() || '';

    for (const rawEvent of events) {
      const lines = rawEvent.split('\n');
      let eventType = 'message';
      let dataStr = '';

      for (const line of lines) {
        if (line.startsWith('event:')) {
          eventType = line.slice(6).trim();
        } else if (line.startsWith('data:')) {
          dataStr += line.slice(5).trim();
        }
      }

      if (!dataStr) continue;
      let payload: any;
      try {
        payload = JSON.parse(dataStr);
      } catch {
        continue;
      }

      if (eventType === 'meta') {
        meta = payload as TanyaStreamMeta;
        options.onMeta?.(meta);
      } else if (eventType === 'delta' && typeof payload?.text === 'string') {
        fullText += payload.text;
        options.onDelta?.(payload.text);
      } else if (eventType === 'error') {
        throw new Error(payload?.error || 'Terjadi kendala saat menyusun jawaban asisten.');
      }
    }
  }

  return { fullText, meta };
}
