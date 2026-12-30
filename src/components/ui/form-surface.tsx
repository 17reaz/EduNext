import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";

type FormSurfaceProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
  size?: "default" | "wide" | "full";
  ariaLabel?: string;
};

const widthClass = {
  default: "max-w-xl",
  wide: "max-w-3xl",
  full: "max-w-5xl",
} as const;

/**
 * Shared responsive surface for create/edit workflows.
 * Rendered at document.body level so fixed positioning and backdrop are not
 * affected by transformed or backdrop-filter dashboard ancestors.
 */
export function FormSurface({
  open,
  onOpenChange,
  children,
  size = "default",
  ariaLabel,
}: FormSurfaceProps) {
  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onOpenChange(false);
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onOpenChange]);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] grid place-items-center overflow-y-auto bg-background/55 p-3 backdrop-blur-sm sm:p-5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onOpenChange(false);
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        className={`my-auto max-h-[calc(100dvh-1.5rem)] w-full ${widthClass[size]} overflow-y-auto overscroll-contain rounded-lg border bg-background shadow-xl sm:max-h-[calc(100dvh-2.5rem)] sm:rounded-xl`}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}
