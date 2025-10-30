import type {
  ComparisonResult,
  EvaluationUpdateResponse,
  LeaderboardResponse,
  ModelsResponse,
  SpanDetailResponse,
  SpanSummariesResponse,
  SpansResponse,
} from './types';
import type { ImportPayload } from '../utils/rankingImport';
import { READONLY_MODE, STATIC_API_BASE } from '../config';

const DEFAULT_API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000/api';
const API_BASE_URL = READONLY_MODE ? null : DEFAULT_API_BASE_URL;

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  if (READONLY_MODE) {
    if (options?.method && options.method.toUpperCase() !== 'GET') {
      throw new Error('Read-only snapshot mode does not support write requests.');
    }
    const staticPath = resolveStaticPath(path);
    if (!staticPath) {
      throw new Error(`Endpoint ${path} is not available in read-only snapshot mode.`);
    }
    const response = await fetch(`${STATIC_API_BASE}/${staticPath}`);
    if (!response.ok) {
      const message = await response.text();
      throw new Error(message || `Request failed with status ${response.status}`);
    }
    return (await response.json()) as T;
  }

  if (!API_BASE_URL) {
    throw new Error('API base URL is not configured.');
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
    },
    ...options,
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Request failed with status ${response.status}`);
  }

  return (await response.json()) as T;
}

function resolveStaticPath(path: string): string | null {
  if (path === '/spans') {
    return 'spans.json';
  }
  if (path === '/models') {
    return 'models.json';
  }
  if (path === '/span-summaries') {
    return 'span-summaries.json';
  }
  if (path === '/leaderboard') {
    return 'leaderboard.json';
  }
  const spanMatch = /^\/spans\/([^/]+)$/.exec(path);
  if (spanMatch) {
    return `spans/${spanMatch[1]}.json`;
  }
  return null;
}

export async function fetchSpans(): Promise<SpansResponse> {
  return request<SpansResponse>('/spans');
}

export async function fetchModels(): Promise<ModelsResponse> {
  return request<ModelsResponse>('/models');
}

export async function fetchSpanSummaries(): Promise<SpanSummariesResponse> {
  return request<SpanSummariesResponse>('/span-summaries');
}

export async function fetchSpanDetail(spanId: string): Promise<SpanDetailResponse> {
  return request<SpanDetailResponse>(`/spans/${encodeURIComponent(spanId)}`);
}

export async function submitComparison(
  spanId: string,
  modelA: string,
  modelB: string,
  result: ComparisonResult,
  keptModel?: string,
): Promise<EvaluationUpdateResponse> {
  if (READONLY_MODE) {
    throw new Error('Comparisons are disabled in read-only snapshot mode.');
  }
  return request<EvaluationUpdateResponse>(`/spans/${encodeURIComponent(spanId)}/comparisons`, {
    method: 'POST',
    body: JSON.stringify({ modelA, modelB, result, keptModel }),
  });
}

export async function fetchLeaderboard(): Promise<LeaderboardResponse> {
  return request<LeaderboardResponse>('/leaderboard');
}

export async function submitSpanRanking(spanId: string, payload: ImportPayload): Promise<SpanDetailResponse> {
  if (READONLY_MODE) {
    throw new Error('Ranking updates are disabled in read-only snapshot mode.');
  }
  return request<SpanDetailResponse>(`/spans/${encodeURIComponent(spanId)}/ranking`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function submitSpanNote(spanId: string, note: string): Promise<SpanDetailResponse> {
  if (READONLY_MODE) {
    throw new Error('Notes are read-only in snapshot mode.');
  }
  return request<SpanDetailResponse>(`/spans/${encodeURIComponent(spanId)}/note`, {
    method: 'POST',
    body: JSON.stringify({ note }),
  });
}
