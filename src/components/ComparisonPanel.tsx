import { useEffect, useMemo, useState } from 'react';

import type { SpanDetailResponse } from '../api/types';

interface ComparisonPanelProps {
  spanId: string;
  detail: SpanDetailResponse;
  onSubmit: (params: { modelA: string; modelB: string; result: 'a' | 'b' | 'draw'; keptModel?: string }) => Promise<void> | void;
}

interface OptionDescriptor {
  role: 'left' | 'right';
  modelId: string;
  groupId: string;
  label: string;
  output: string | null;
}

export function ComparisonPanel({ spanId, detail, onSubmit }: ComparisonPanelProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [orientation, setOrientation] = useState<'normal' | 'flipped'>('normal');
  const [submitting, setSubmitting] = useState(false);

  const totalPairs = detail.outstandingPairs.length;
  const pair = detail.outstandingPairs[currentIndex] ?? detail.outstandingPairs[0];
  const pairKey = pair ? `${pair.groupA}::${pair.groupB}` : undefined;

  useEffect(() => {
    setCurrentIndex(0);
  }, [spanId]);

  useEffect(() => {
    if (!pairKey) {
      return;
    }
    setOrientation(Math.random() > 0.5 ? 'flipped' : 'normal');
  }, [pairKey, detail.comparisons.length]);

  useEffect(() => {
    if (currentIndex > 0 && currentIndex >= totalPairs) {
      setCurrentIndex(0);
    }
  }, [currentIndex, totalPairs]);

  const options = useMemo<OptionDescriptor[] | null>(() => {
    if (!pair) {
      return null;
    }
    const leftBase: OptionDescriptor = {
      role: 'left',
      modelId: pair.representativeA,
      groupId: pair.groupA,
      label: 'Option A',
      output: detail.outputs[pair.representativeA] ?? null,
    };
    const rightBase: OptionDescriptor = {
      role: 'right',
      modelId: pair.representativeB,
      groupId: pair.groupB,
      label: 'Option B',
      output: detail.outputs[pair.representativeB] ?? null,
    };
    return orientation === 'normal' ? [leftBase, rightBase] : [rightBase, leftBase];
  }, [detail.outputs, orientation, pair]);

  if (!pair || !options) {
    return (
      <section className="comparison-panel">
        <h3>Comparisons</h3>
        <p>All good models have been compared for this span.</p>
      </section>
    );
  }

  const [leftOption, rightOption] = options;
  const outstanding = detail.outstandingPairs.length;

  const handleResult = async (result: 'left' | 'right' | 'draw-left' | 'draw-right') => {
    if (submitting) {
      return;
    }
    setSubmitting(true);
    try {
      if (result === 'left') {
        await onSubmit({ modelA: leftOption.modelId, modelB: rightOption.modelId, result: 'a' });
      } else if (result === 'right') {
        await onSubmit({ modelA: leftOption.modelId, modelB: rightOption.modelId, result: 'b' });
      } else if (result === 'draw-left') {
        await onSubmit({
          modelA: leftOption.modelId,
          modelB: rightOption.modelId,
          result: 'draw',
          keptModel: leftOption.modelId,
        });
      } else {
        await onSubmit({
          modelA: leftOption.modelId,
          modelB: rightOption.modelId,
          result: 'draw',
          keptModel: rightOption.modelId,
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="comparison-panel">
      <div className="comparison-header">
        <h3>Comparisons</h3>
        <div className="comparison-meta">
          <span>{outstanding} remaining pair{outstanding === 1 ? '' : 's'}</span>
          {totalPairs > 1 && (
            <button
              type="button"
              className="secondary"
              onClick={() => {
                setCurrentIndex((index) => (index + 1) % totalPairs);
              }}
              disabled={submitting}
            >
              Next pair
            </button>
          )}
        </div>
      </div>
      <div className="comparison-options">
        <div className="comparison-option">
          <h4>{leftOption.label}</h4>
          <p className="model-output">{leftOption.output ?? 'No output available.'}</p>
        </div>
        <div className="comparison-option">
          <h4>{rightOption.label}</h4>
          <p className="model-output">{rightOption.output ?? 'No output available.'}</p>
        </div>
      </div>
      <p className="comparison-hint">Pick which option is stronger for this span. A win advances that option for further matchups.</p>
      <div className="comparison-actions">
        <button type="button" className="primary" onClick={() => void handleResult('left')} disabled={submitting}>
          {leftOption.label} wins
        </button>
        <button type="button" className="primary" onClick={() => void handleResult('right')} disabled={submitting}>
          {rightOption.label} wins
        </button>
        <button
          type="button"
          className="secondary"
          onClick={() => void handleResult('draw-left')}
          disabled={submitting}
        >
          Draw · continue with {leftOption.label}
        </button>
        <button
          type="button"
          className="secondary"
          onClick={() => void handleResult('draw-right')}
          disabled={submitting}
        >
          Draw · continue with {rightOption.label}
        </button>
      </div>
    </section>
  );
}
