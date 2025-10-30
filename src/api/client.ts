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

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000/api';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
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
  return request<EvaluationUpdateResponse>(`/spans/${encodeURIComponent(spanId)}/comparisons`, {
    method: 'POST',
    body: JSON.stringify({ modelA, modelB, result, keptModel }),
  });
}

export async function fetchLeaderboard(): Promise<LeaderboardResponse> {
  return request<LeaderboardResponse>('/leaderboard');
}

export async function submitSpanRanking(spanId: string, payload: ImportPayload): Promise<SpanDetailResponse> {
  return request<SpanDetailResponse>(`/spans/${encodeURIComponent(spanId)}/ranking`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function submitSpanNote(spanId: string, note: string): Promise<SpanDetailResponse> {
  return request<SpanDetailResponse>(`/spans/${encodeURIComponent(spanId)}/note`, {
    method: 'POST',
    body: JSON.stringify({ note }),
  });
}
