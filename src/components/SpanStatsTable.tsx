import type { SpanScoreEntry } from '../api/types';

interface SpanStatsTableProps {
  statsByModel: Record<string, SpanScoreEntry>;
  models: string[];
}

const ratingLabels: Record<string, string> = {
  '0': 'Broken',
  '1': 'Okay',
  '2': 'Good',
};

export function SpanStatsTable({ statsByModel, models }: SpanStatsTableProps) {
  return (
    <table className="span-stats-table">
      <thead>
        <tr>
          <th>Model</th>
          <th>Rating</th>
          <th>Wins</th>
          <th>Losses</th>
          <th>Draws</th>
        </tr>
      </thead>
      <tbody>
        {models.map((modelId) => {
          const stats = statsByModel[modelId];
          const ratingLabel = stats?.rating !== undefined ? ratingLabels[String(stats.rating)] : '—';
          return (
            <tr key={modelId}>
              <td>{modelId}</td>
              <td className={`rating-${stats?.rating ?? 'unset'}`}>{ratingLabel}</td>
              <td>{stats?.wins ?? 0}</td>
              <td>{stats?.losses ?? 0}</td>
              <td>{stats?.draws ?? 0}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
