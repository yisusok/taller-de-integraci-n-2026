import { ArrowRightIcon } from './DisciplineIcons.tsx';

interface DrawerNavLinkProps {
  label: string;
  accent?: boolean;
  badge?: string | null;
  onClick: () => void;
}

export function DrawerNavLink({
  label,
  accent = false,
  badge = null,
  onClick,
}: DrawerNavLinkProps) {
  return (
    <button
      type="button"
      className={`sf-drawer-nav-link ${accent ? 'is-accent' : ''}`}
      onClick={onClick}
    >
      <span className="sf-drawer-nav-link__bar" aria-hidden="true" />
      <span className="sf-drawer-nav-link__content">
        <span className="sf-drawer-nav-link__text">{label}</span>
        {badge ? (
          <span className="sf-drawer-nav-link__badge">{badge}</span>
        ) : null}
      </span>
      <ArrowRightIcon className="sf-drawer-nav-link__arrow" />
    </button>
  );
}
