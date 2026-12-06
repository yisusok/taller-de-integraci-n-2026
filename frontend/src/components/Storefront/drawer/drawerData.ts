import type { Producto } from '../../Catalog/api';
import {
  DISCIPLINE_OPTIONS,
  productMatchesDiscipline,
} from '../catalog/catalogFilters.ts';

export interface DisciplineItem {
  id: string;
  tag: string;
  name: string;
  count: number;
}

export function buildDisciplineItems(products: Producto[]): DisciplineItem[] {
  return DISCIPLINE_OPTIONS.map((disc) => ({
    id: disc.id,
    tag: disc.tag,
    name: disc.name,
    count: products.filter((prod) => productMatchesDiscipline(prod, disc.tag))
      .length,
  }));
}

export function getActiveComboPromoBadge(_products: Producto[]): string | null {
  return null;
}
