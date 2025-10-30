import type { TieGroup } from '../api/types';

interface TieGroupListProps {
  tieGroups: TieGroup[];
}

export function TieGroupList({ tieGroups }: TieGroupListProps) {
  if (!tieGroups.length) {
    return null;
  }

  return (
    <div className="tie-group-list">
      <h4>Draw Groups</h4>
      <ul>
        {tieGroups.map((group) => (
          <li key={group.groupId}>
            <strong>{group.representative}</strong>
            <span>: {group.models.join(', ')}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
