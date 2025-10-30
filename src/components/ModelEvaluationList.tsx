import { useMemo } from "react";

import type { ModelEvaluationRecord, RatingValue } from "../api/types";
import { RatingSelector } from "./RatingSelector";

interface ModelEvaluationListProps {
  spanId: string;
  models: string[];
  outputs: Record<string, string | null>;
  evaluations: ModelEvaluationRecord[];
  onSetRating: (params: { modelId: string; rating: RatingValue }) => void;
}

export function ModelEvaluationList({ models, outputs, evaluations, onSetRating }: ModelEvaluationListProps) {
  const evaluationMap = useMemo(() => {
    const map = new Map<string, ModelEvaluationRecord>();
    evaluations.forEach((evaluation) => {
      map.set(evaluation.modelId, evaluation);
    });
    return map;
  }, [evaluations]);

  return (
    <div className="model-evaluation-list">
      {useMemo(() => {
        const shuffled = [...models].sort(() => Math.random() - 0.5);
        return shuffled;
      }, [models]).map((modelId) => {
        const evaluation = evaluationMap.get(modelId);
        const rating = evaluation?.rating;
        const output = outputs[modelId];

        return (
          <div key={modelId} className={`model-card rating-${rating ?? "unset"}`}>
            <div className="model-card-header">
              <span className="model-card-header-model">{rating ? modelId : `unknown yet`}</span>
              <RatingSelector
                value={rating}
                onChange={(value) => {
                  onSetRating({ modelId, rating: value });
                }}
              />
            </div>
            <div className="model-card-body">
              {output ? (
                <p className="model-output">{output}</p>
              ) : (
                <p className="model-output empty">No output available.</p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
