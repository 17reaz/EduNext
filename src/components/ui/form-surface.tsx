import { useEffect, type ReactNode } from "react";

type FormSurfaceProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
  size?: "default" | "wide" | "full";
};

const widthClass = {
  default: "max-w-xl",
  wide: "max-w-3xl",
  full: "max-w-5xl",
} as const;

/**
 * Shared responsive surface for create/edit workflows.
 * Keeps the existing form markup and submit behavior intact while giving
 * every feature the same overlay, sizing, scroll and keyboard behavior.
 */
export function FormSurface({
  open,
  onOpenChange,
  children,
  size = "default",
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

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-black/45 p-0 sm:p-5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onOpenChange(false);
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className={`my-auto w-full ${widthClass[size]} overflow-hidden rounded-none border bg-background shadow-2xl sm:rounded-xl`}
      >
        {children}
      </div>
    </div>
  );
}
