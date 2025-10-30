import { useEffect, useMemo, useState } from 'react';

import type { SpanData } from '../api/types';

import { useAppStore } from '../store/useAppStore';
import { ModelFilterModal } from './ModelFilterModal';

const truncate = (text: string, length = 90): string => {
  if (text.length <= length) {
    return text;
  }
  return `${text.slice(0, length - 1)}…`;
};

interface SpanSidebarProps {
  onToggleSidebar?: () => void;
}

export function SpanSidebar({ onToggleSidebar }: SpanSidebarProps) {
  const [query, setQuery] = useState('');
  const [modelModalOpen, setModelModalOpen] = useState(false);

  const spans = useAppStore((state) => state.spans);
  const spansLoading = useAppStore((state) => state.spansLoading);
  const spanError = useAppStore((state) => state.spanError);
  const selectedSpanId = useAppStore((state) => state.selectedSpanId);
  const selectSpan = useAppStore((state) => state.selectSpan);
  const spanDetails = useAppStore((state) => state.spanDetails);
  const fetchSpans = useAppStore((state) => state.fetchSpans);

  const models = useAppStore((state) => state.models);
  const modelsLoading = useAppStore((state) => state.modelsLoading);
  const modelsError = useAppStore((state) => state.modelsError);
  const fetchModels = useAppStore((state) => state.fetchModels);
  const selectedModels = useAppStore((state) => state.selectedModels);

  const spanSummaries = useAppStore((state) => state.spanSummaries);
  const summariesLoading = useAppStore((state) => state.summariesLoading);
  const summariesError = useAppStore((state) => state.summariesError);
  const fetchSpanSummaries = useAppStore((state) => state.fetchSpanSummaries);

  const showVotedOnly = useAppStore((state) => state.showVotedOnly);
  const setShowVotedOnly = useAppStore((state) => state.setShowVotedOnly);
  const showFlaggedOnly = useAppStore((state) => state.showFlaggedOnly);
  const setShowFlaggedOnly = useAppStore((state) => state.setShowFlaggedOnly);
  const setSelectedModels = useAppStore((state) => state.setSelectedModels);

  useEffect(() => {
    if (!spans.length && !spansLoading) {
      void fetchSpans();
    }
  }, [fetchSpans, spans.length, spansLoading]);

  useEffect(() => {
    if (!modelsLoading && models.length === 0) {
      void fetchModels();
    }
  }, [fetchModels, models.length, modelsLoading]);

  const summariesCount = useMemo(() => Object.keys(spanSummaries).length, [spanSummaries]);

  useEffect(() => {
    if (!summariesLoading && summariesCount === 0) {
      void fetchSpanSummaries();
    }
  }, [fetchSpanSummaries, summariesCount, summariesLoading]);

  const activeModels = useMemo(() => {
    if (selectedModels.length > 0) {
      return selectedModels;
    }
    return models;
  }, [models, selectedModels]);

  const filteredSpans = useMemo<SpanData[]>(() => {
    const base = spans.filter((span) => span.id.startsWith('ch1-'));
    const term = query.trim().toLowerCase();

    return base.filter((span) => {
      const summary = spanSummaries[span.id];
      if (showVotedOnly && (!summary || summary.evaluationCount === 0)) {
        return false;
      }
      if (showFlaggedOnly) {
        if (!summary || !activeModels.length) {
          return false;
        }
        const hasFlagged = activeModels.some((modelId) => {
          const rating = summary.ratingsByModel[modelId];
          return rating === 0 || rating === 1;
        });
        if (!hasFlagged) {
          return false;
        }
      }
      if (!term) {
        return true;
      }
      return (
        span.id.toLowerCase().includes(term) || span.originalText.toLowerCase().includes(term)
      );
    });
  }, [activeModels, query, showFlaggedOnly, showVotedOnly, spanSummaries, spans]);

  const selectedModelsLabel = useMemo(() => {
    if (modelsLoading) {
      return 'Models (Loading…)';
    }
    if (!models.length) {
      return 'Models (None)';
    }
    if (activeModels.length === models.length) {
      return 'Models (All)';
    }
    if (activeModels.length === 0) {
      return 'Models (All)';
    }
    if (activeModels.length <= 3) {
      return `Models (${activeModels.join(', ')})`;
    }
    return `Models (${activeModels.length} selected)`;
  }, [activeModels, models, modelsLoading]);

  const combinedError = useMemo(
    () => [spanError, modelsError, summariesError].filter(Boolean).join(' • '),
    [modelsError, spanError, summariesError],
  );

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <div className="sidebar-header-top">
          <h2>Spans</h2>
          {onToggleSidebar && (
            <button
              type="button"
              className="sidebar-hide"
              onClick={onToggleSidebar}
              aria-label="Hide spans panel"
            >
              Hide
            </button>
          )}
        </div>
        <div className="sidebar-filters">
          <button
            type="button"
            className="sidebar-chip"
            onClick={() => setModelModalOpen(true)}
            disabled={modelsLoading && !models.length}
          >
            {selectedModelsLabel}
          </button>
          <label className="sidebar-toggle">
            <input
              type="checkbox"
              checked={showVotedOnly}
              onChange={(event) => setShowVotedOnly(event.target.checked)}
            />
            <span>Voted only</span>
          </label>
          <label className="sidebar-toggle">
            <input
              type="checkbox"
              checked={showFlaggedOnly}
              onChange={(event) => setShowFlaggedOnly(event.target.checked)}
              disabled={summariesLoading && !showFlaggedOnly}
            />
            <span>Flagged (not acceptable / broken)</span>
          </label>
        </div>
        <input
          className="sidebar-search"
          type="search"
          placeholder="Search spans..."
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
      {!!combinedError && <div className="sidebar-error">{combinedError}</div>}
      {spansLoading && <div className="sidebar-loading">Loading spans…</div>}
      <div className="span-list">
        {filteredSpans.map((span: SpanData) => {
          const isSelected = span.id === selectedSpanId;
          const detail = spanDetails[span.id];
          const summary = spanSummaries[span.id];
          const goodCount =
            detail?.goodModels.length ??
            (summary
              ? Object.values(summary.ratingsByModel).filter((rating) => rating === 2).length
              : 0);
          const ratedCount = detail?.evaluations.length ?? summary?.evaluationCount ?? 0;

          return (
            <button
              key={span.id}
              type="button"
              className={`span-list-item${isSelected ? ' selected' : ''}`}
              onClick={() => {
                void selectSpan(span.id);
              }}
            >
              <div className="span-item-header">
                <span className="span-item-id">{span.id}</span>
                <span className="span-item-counts">
                  {ratedCount > 0 && <span className="badge rated">{ratedCount}</span>}
                  {goodCount > 0 && <span className="badge good">{goodCount}</span>}
                </span>
              </div>
              <div className="span-item-text">{truncate(span.originalText)}</div>
            </button>
          );
        })}
        {!spansLoading && !filteredSpans.length && (
          <div className="span-empty">No spans found.</div>
        )}
      </div>
      <ModelFilterModal
        open={modelModalOpen}
        models={models}
        selectedModels={selectedModels}
        loading={modelsLoading}
        onClose={() => setModelModalOpen(false)}
        onSave={(selection) => setSelectedModels(selection)}
      />
    </aside>
  );
}
