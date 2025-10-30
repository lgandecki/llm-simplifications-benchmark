export type RatingValue = 0 | 1 | 2;

export interface SpanData {
  id: string;
  chapterId?: string;
  paragraphId?: string;
  sentenceId?: string;
  originalHtml: string;
  originalText: string;
}

export interface ModelEvaluationRecord {
  spanId: string;
  modelId: string;
  rating: RatingValue;
  notes?: string;
  updatedAt: string;
}

export type ComparisonResult = 'a' | 'b' | 'draw';

export interface SpanComparisonRecord {
  id: number;
  spanId: string;
  modelA: string;
  modelB: string;
  result: ComparisonResult;
  keptModel?: string;
  canonicalA: string;
  canonicalB: string;
  createdAt: string;
}

export interface SpanScoreEntry {
  modelId: string;
  rating?: RatingValue;
  wins: number;
  losses: number;
  draws: number;
  tieGroupId?: string;
}

export interface TieGroup {
  groupId: string;
  representative: string;
  models: string[];
}

export interface OutstandingPair {
  groupA: string;
  groupB: string;
  representativeA: string;
  representativeB: string;
  modelsA: string[];
  modelsB: string[];
}

export interface SpanDetailResponse {
  span: SpanData;
  models: string[];
  outputs: Record<string, string | null>;
  evaluations: ModelEvaluationRecord[];
  comparisons: SpanComparisonRecord[];
  statsByModel: Record<string, SpanScoreEntry>;
  tieGroups: TieGroup[];
  outstandingPairs: OutstandingPair[];
  goodModels: string[];
  note?: string | null;
}

export interface EvaluationUpdateResponse {
  evaluations: ModelEvaluationRecord[];
  comparisons: SpanComparisonRecord[];
  statsByModel: Record<string, SpanScoreEntry>;
  tieGroups: TieGroup[];
  outstandingPairs: OutstandingPair[];
}

export interface LeaderboardEntry {
  modelId: string;
  wins: number;
  losses: number;
  draws: number;
  brokenCount: number;
  okCount: number;
  goodCount: number;
  ratedSpans: number;
}

export interface LeaderboardResponse {
  leaderboard: LeaderboardEntry[];
}

export interface SpansResponse {
  spans: SpanData[];
}

export interface ModelsResponse {
  models: string[];
}

export interface SpanSummary {
  evaluationCount: number;
  ratingsByModel: Record<string, RatingValue>;
}

export interface SpanSummariesResponse {
  summaries: Record<string, SpanSummary>;
}
