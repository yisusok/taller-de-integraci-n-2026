import { normalizeText } from './catalogFilters.ts';
import type { ColorFacet } from './catalogFilters.ts';

interface ColorPickerProps {
  colors: ColorFacet[];
  selectedColors: string[];
  onToggle: (colorKey: string) => void;
}

export function ColorPicker({
  colors,
  selectedColors,
  onToggle,
}: ColorPickerProps) {
  if (colors.length === 0) {
    return <p className="sf-filter-empty">Sin colores cargados.</p>;
  }

  const selectedSet = new Set(selectedColors.map(normalizeText));

  return (
    <div className="sf-color-grid" role="group" aria-label="Colores disponibles">
      {colors.map((color) => {
        const isSelected = selectedSet.has(color.key);
        const ariaLabel = color.swatch.isMapped
          ? color.label
          : `${color.label} (color personalizado)`;
        return (
          <button
            key={color.key}
            type="button"
            className={`sf-color-swatch ${isSelected ? 'is-selected' : ''} ${
              !color.inStock ? 'is-out-of-stock' : ''
            }`}
            aria-pressed={isSelected}
            aria-label={ariaLabel}
            title={color.label}
            onClick={() => onToggle(color.key)}
          >
            <span
              className={`sf-color-swatch__circle ${
                color.swatch.isLight ? 'is-light' : ''
              }`}
              style={{ background: color.swatch.background }}
              aria-hidden="true"
            />
          </button>
        );
      })}
    </div>
  );
}
