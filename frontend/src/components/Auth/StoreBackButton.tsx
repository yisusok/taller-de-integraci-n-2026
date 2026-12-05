/*
 * From Uiverse.io by cssbuttons-io - https://uiverse.io/cssbuttons-io/massive-mayfly-74
 * MIT License, Copyright (c) cssbuttons-io (cssbuttons.io)
 */

interface StoreBackButtonProps {
  label?: string;
  onClick: () => void;
}

export function StoreBackButton({
  label = 'Volver a la tienda',
  onClick,
}: StoreBackButtonProps) {
  return (
    <button
      type="button"
      className="sf-back-pill-btn"
      onClick={onClick}
    >
      <span className="sf-back-pill-circle" aria-hidden="true">
        <span className="sf-back-pill-icon sf-back-pill-arrow" />
      </span>
      <span className="sf-back-pill-text">{label}</span>
    </button>
  );
}
