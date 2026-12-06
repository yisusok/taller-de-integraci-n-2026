import { normalizeText } from './catalogFilters.ts';
import type { SizeFacet } from './catalogFilters.ts';

interface SizePickerProps {
  sizes: SizeFacet[];
  selectedSizes: string[];
  onToggle: (sizeValue: string) => void;
}

export function SizePicker({ sizes, selectedSizes, onToggle }: SizePickerProps) {
  if (sizes.length === 0) {
    return <p className="sf-filter-empty">Sin talles cargados.</p>;
  }

  const selectedSet = new Set(selectedSizes.map(normalizeText));

  return (
    <div className="sf-size-grid" role="group" aria-label="Talles disponibles">
      {sizes.map((size) => {
        const isSelected = selectedSet.has(size.key);
        const ariaLabel = size.inStock
          ? `Talle ${size.value}`
          : `Talle ${size.value} (sin stock)`;
        return (
          <button
            key={size.key}
            type="button"
            className={`sf-size-pill ${isSelected ? 'is-selected' : ''} ${
              !size.inStock ? 'is-out-of-stock' : ''
            }`}
            aria-pressed={isSelected}
            aria-label={ariaLabel}
            title={size.inStock ? `Talle ${size.value}` : `Talle ${size.value} · Sin stock`}
            onClick={() => onToggle(size.value)}
          >
            <span>{size.value}</span>
          </button>
        );
      })}
    </div>
  );
}
