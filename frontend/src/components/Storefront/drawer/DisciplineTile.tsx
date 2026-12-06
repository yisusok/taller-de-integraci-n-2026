import { DisciplineIcon } from './DisciplineIcons.tsx';
import type { DisciplineItem } from './drawerData.ts';

interface DisciplineTileProps {
  discipline: DisciplineItem;
  onSelect: (tag: string, label: string) => void;
}

export function DisciplineTile({ discipline, onSelect }: DisciplineTileProps) {
  return (
    <button
      type="button"
      className="sf-discipline-tile"
      onClick={() => onSelect(discipline.tag, discipline.name)}
    >
      <span className="sf-discipline-tile__icon" aria-hidden="true">
        <DisciplineIcon disciplineId={discipline.id} />
      </span>
      <span className="sf-discipline-tile__name">{discipline.name}</span>
      {discipline.count > 0 ? (
        <span className="sf-discipline-tile__count">
          {discipline.count}
        </span>
      ) : null}
    </button>
  );
}
