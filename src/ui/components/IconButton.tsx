import type { ComponentChildren } from "preact";

export interface IconButtonProps {
  label: string;
  active: boolean;
  onClick: () => void;
  children: ComponentChildren;
}

export function IconButton({ label, active, onClick, children }: IconButtonProps) {
  return (
    <button
      type="button"
      class={`icon-toggle ${active ? "icon-toggle--active" : ""}`}
      onClick={onClick}
      aria-pressed={active}
      aria-label={label}
      title={label}
    >
      {children}
    </button>
  );
}
