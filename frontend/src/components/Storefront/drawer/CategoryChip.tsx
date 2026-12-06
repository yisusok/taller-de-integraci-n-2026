import type { Categoria } from '../../Catalog/api';

interface CategoryChipProps {
  category: Categoria;
  onSelect: (categoryId: string) => void;
}

export function CategoryChip({ category, onSelect }: CategoryChipProps) {
  return (
    <button
      type="button"
      className="sf-drawer-cat-chip"
      onClick={() => onSelect(category.id)}
    >
      <span>{category.nombre}</span>
      {typeof category.productos_count === 'number' &&
      category.productos_count > 0 ? (
        <span className="sf-drawer-cat-chip__count">
          {category.productos_count}
        </span>
      ) : null}
    </button>
  );
}
