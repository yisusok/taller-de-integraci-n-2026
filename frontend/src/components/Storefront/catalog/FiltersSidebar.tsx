import type { Categoria } from '../../Catalog/api.ts';
import type { CatalogFacets, CatalogFilters } from './catalogFilters.ts';
import { FilterGroupsList } from './FilterGroupsList.tsx';

interface FiltersSidebarProps {
  filters: CatalogFilters;
  categories: Categoria[];
  facets: CatalogFacets;
  activeCount: number;
  onUpdateFilters: (patch: Partial<CatalogFilters>) => void;
  onResetFilters: () => void;
}

export function FiltersSidebar({
  filters,
  categories,
  facets,
  activeCount,
  onUpdateFilters,
  onResetFilters,
}: FiltersSidebarProps) {
  return (
    <aside className="sf-filters-sidebar" aria-label="Filtros del catálogo">
      <div className="sf-filters-sidebar__head">
        <div className="sf-filters-sidebar__title-wrap">
          <h2 className="sf-filters-sidebar__title">FILTROS</h2>
          {activeCount > 0 && (
            <span className="sf-filters-sidebar__badge">{activeCount}</span>
          )}
        </div>
        {activeCount > 0 && (
          <button
            type="button"
            className="sf-filters-clear"
            onClick={onResetFilters}
          >
            Limpiar todo
          </button>
        )}
      </div>

      <FilterGroupsList
        idPrefix="sidebar"
        filters={filters}
        categories={categories}
        facets={facets}
        onUpdateFilters={onUpdateFilters}
      />
    </aside>
  );
}
