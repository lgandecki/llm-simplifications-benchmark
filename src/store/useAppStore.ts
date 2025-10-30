import { create } from 'zustand';

import {
  fetchLeaderboard,
  fetchModels as apiFetchModels,
  fetchSpanDetail,
  fetchSpanSummaries as apiFetchSpanSummaries,
  fetchSpans,
  submitComparison,
  submitSpanNote,
} from '../api/client';
import { READONLY_MODE } from '../config';
import type {
  ComparisonResult,
  EvaluationUpdateResponse,
  LeaderboardEntry,
  SpanSummary,
  SpanData,
  SpanDetailResponse,
} from '../api/types';

interface AppState {
  spans: SpanData[];
  spansLoading: boolean;
  spanError?: string;
  selectedSpanId?: string;
  spanDetails: Record<string, SpanDetailResponse>;
  spanLoading: Record<string, boolean>;
  leaderboard: LeaderboardEntry[];
  leaderboardLoading: boolean;
  leaderboardError?: string;
  models: string[];
  modelsLoading: boolean;
  modelsError?: string;
  selectedModels: string[];
  spanSummaries: Record<string, SpanSummary>;
  summariesLoading: boolean;
  summariesError?: string;
  showVotedOnly: boolean;
  showFlaggedOnly: boolean;
  fetchSpans: () => Promise<void>;
  fetchModels: () => Promise<void>;
  fetchSpanSummaries: () => Promise<void>;
  selectSpan: (spanId: string) => Promise<void>;
  refreshSpan: (spanId: string) => Promise<void>;
  recordComparison: (params: {
    spanId: string;
    modelA: string;
    modelB: string;
    result: ComparisonResult;
    keptModel?: string;
  }) => Promise<void>;
  updateSpanNote: (params: { spanId: string; note: string }) => Promise<void>;
  fetchLeaderboard: () => Promise<void>;
  clearSpanError: () => void;
  setSpanDetail: (detail: SpanDetailResponse) => void;
  setSelectedModels: (models: string[]) => void;
  setShowVotedOnly: (value: boolean) => void;
  setShowFlaggedOnly: (value: boolean) => void;
}

function computeGoodModels(response: EvaluationUpdateResponse): string[] {
  return response.evaluations
    .filter((item) => item.rating === 2)
    .map((item) => item.modelId)
    .sort((a, b) => a.localeCompare(b));
}

export const useAppStore = create<AppState>((set, get) => ({
  spans: [],
  spansLoading: false,
  spanDetails: {},
  spanLoading: {},
  spanError: undefined,
  leaderboard: [],
  leaderboardLoading: false,
  leaderboardError: undefined,
  models: [],
  modelsLoading: false,
  modelsError: undefined,
  selectedModels: [],
  spanSummaries: {},
  summariesLoading: false,
  summariesError: undefined,
  showVotedOnly: true,
  showFlaggedOnly: false,
  fetchSpans: async () => {
    set({ spansLoading: true, spanError: undefined });
    try {
      const data = await fetchSpans();
      set({ spans: data.spans, spansLoading: false });
    } catch (error) {
      set({
        spansLoading: false,
        spanError: (error as Error).message,
      });
    }
  },
  fetchModels: async () => {
    set({ modelsLoading: true, modelsError: undefined });
    try {
      const data = await apiFetchModels();
      set((state) => {
        const incoming = data.models.slice();
        const currentSelection = state.selectedModels.filter((modelId) => incoming.includes(modelId));
        const nextSelection = currentSelection.length > 0 ? currentSelection : incoming;
        return {
          models: incoming,
          modelsLoading: false,
          selectedModels: nextSelection,
        };
      });
    } catch (error) {
      set({
        modelsLoading: false,
        modelsError: (error as Error).message,
      });
    }
  },
  fetchSpanSummaries: async () => {
    set({ summariesLoading: true, summariesError: undefined });
    try {
      const data = await apiFetchSpanSummaries();
      set({
        spanSummaries: data.summaries,
        summariesLoading: false,
      });
    } catch (error) {
      set({
        summariesLoading: false,
        summariesError: (error as Error).message,
      });
    }
  },
  selectSpan: async (spanId: string) => {
    const { spanDetails } = get();
    set({ selectedSpanId: spanId });
    if (!spanDetails[spanId]) {
      await get().refreshSpan(spanId);
    }
  },
  refreshSpan: async (spanId: string) => {
    set((state) => ({
      spanLoading: { ...state.spanLoading, [spanId]: true },
      spanError: undefined,
    }));
    try {
      const detail = await fetchSpanDetail(spanId);
      set((state) => ({
        spanDetails: { ...state.spanDetails, [spanId]: detail },
        spanLoading: { ...state.spanLoading, [spanId]: false },
      }));
    } catch (error) {
      set((state) => ({
        spanLoading: { ...state.spanLoading, [spanId]: false },
        spanError: (error as Error).message,
      }));
    }
  },
  recordComparison: async ({ spanId, modelA, modelB, result, keptModel }) => {
    if (READONLY_MODE) {
      return;
    }
    const currentDetail = get().spanDetails[spanId];
    if (!currentDetail) {
      await get().refreshSpan(spanId);
    }

    try {
      const response = await submitComparison(spanId, modelA, modelB, result, keptModel);
      const goodModels = computeGoodModels(response);
      set((state) => {
        const existing = state.spanDetails[spanId];
        if (!existing) {
          return state;
        }
        const updated: SpanDetailResponse = {
          ...existing,
          evaluations: response.evaluations,
          comparisons: response.comparisons,
          statsByModel: response.statsByModel,
          tieGroups: response.tieGroups,
          outstandingPairs: response.outstandingPairs,
          goodModels,
        };
        return {
          spanDetails: {
            ...state.spanDetails,
            [spanId]: updated,
          },
        };
      });
      await get().fetchLeaderboard();
      await get().fetchSpanSummaries();
    } catch (error) {
      set({ spanError: (error as Error).message });
    }
  },
  updateSpanNote: async ({ spanId, note }) => {
    if (READONLY_MODE) {
      return;
    }
    try {
      const response = await submitSpanNote(spanId, note);
      set((state) => ({
        spanDetails: { ...state.spanDetails, [spanId]: response },
        spanError: undefined,
      }));
    } catch (error) {
      set({ spanError: (error as Error).message });
    }
  },
  fetchLeaderboard: async () => {
    set({ leaderboardLoading: true, leaderboardError: undefined });
    try {
      const response = await fetchLeaderboard();
      set({ leaderboard: response.leaderboard, leaderboardLoading: false });
    } catch (error) {
      set({
        leaderboardLoading: false,
        leaderboardError: (error as Error).message,
      });
    }
  },
  setSpanDetail: (detail: SpanDetailResponse) =>
    set((state) => ({
      spanDetails: { ...state.spanDetails, [detail.span.id]: detail },
      spanLoading: { ...state.spanLoading, [detail.span.id]: false },
      spanError: undefined,
    })),
  clearSpanError: () => set({ spanError: undefined }),
  setSelectedModels: (models) =>
    set((state) => {
      const allowed = new Set(state.models);
      const filtered = models.filter((model) => allowed.size === 0 || allowed.has(model));
      const unique = Array.from(new Set(filtered));
      return {
        selectedModels: unique.length ? unique : state.models.slice(),
      };
    }),
  setShowVotedOnly: (value) => set({ showVotedOnly: value }),
  setShowFlaggedOnly: (value) => set({ showFlaggedOnly: value }),
}));
