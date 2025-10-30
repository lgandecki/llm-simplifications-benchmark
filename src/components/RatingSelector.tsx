import type { RatingValue } from '../api/types';

interface RatingSelectorProps {
  value?: RatingValue;
  onChange: (value: RatingValue) => void;
}

const OPTIONS: Array<{ value: RatingValue; label: string }> = [
  { value: 0, label: 'Broken' },
  { value: 1, label: 'Okay' },
  { value: 2, label: 'Good' },
];

export function RatingSelector({ value, onChange }: RatingSelectorProps) {
  return (
    <div className="rating-selector">
      {OPTIONS.map((option) => {
        const isActive = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            className={`rating-chip rating-${option.value}${isActive ? ' active' : ''}`}
            onClick={() => {
              if (value !== option.value) {
                onChange(option.value);
              }
            }}
          >
            <span className="rating-value">{option.value}</span>
            <span className="rating-label">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
