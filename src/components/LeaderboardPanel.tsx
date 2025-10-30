import type { LeaderboardEntry } from '../api/types';

interface LeaderboardPanelProps {
  entries: LeaderboardEntry[];
  loading: boolean;
  error?: string;
  onRefresh?: () => void;
}

export function LeaderboardPanel({ entries, loading, error, onRefresh }: LeaderboardPanelProps) {
  return (
    <section className="leaderboard-panel">
      <div className="leaderboard-header">
        <h3>Leaderboard</h3>
        <div className="leaderboard-actions">
          {onRefresh && (
            <button type="button" className="secondary" onClick={onRefresh} disabled={loading}>
              Refresh
            </button>
          )}
        </div>
      </div>
      {loading && <p>Loading leaderboard…</p>}
      {error && <p className="error-text">{error}</p>}
      {!loading && !entries.length && !error && <p>No leaderboard data yet.</p>}
      {!loading && !!entries.length && (
        <table className="leaderboard-table">
          <thead>
            <tr>
              <th>Model</th>
              <th>Wins</th>
              <th>Losses</th>
              <th>Draws</th>
              <th>Acceptable</th>
              <th>Not acceptable</th>
              <th>Broken</th>
              <th>Rated</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <tr key={entry.modelId}>
                <td>{entry.modelId}</td>
                <td>{entry.wins}</td>
                <td>{entry.losses}</td>
                <td>{entry.draws}</td>
                <td>{entry.goodCount}</td>
                <td>{entry.okCount}</td>
                <td>{entry.brokenCount}</td>
                <td>{entry.ratedSpans}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
