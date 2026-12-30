import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

type ConfirmOptions = { title: string; message: string; confirmLabel?: string; destructive?: boolean };
type PendingConfirm = { options: ConfirmOptions; resolve: (confirmed: boolean) => void };
type PromptOptions = { title: string; message: string; placeholder?: string; defaultValue?: string; inputType?: "text" | "date"; required?: boolean; confirmLabel?: string };
type PendingPrompt = { options: PromptOptions; resolve: (value: string | null) => void };
const ConfirmContext = createContext<((options: ConfirmOptions) => Promise<boolean>) | null>(null);
const PromptContext = createContext<((options: PromptOptions) => Promise<string | null>) | null>(null);

export function ConfirmDialogProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<PendingConfirm | null>(null);
  const [pendingPrompt, setPendingPrompt] = useState<PendingPrompt | null>(null);
  const [promptValue, setPromptValue] = useState("");
  const promptInputRef = useRef<HTMLInputElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirm = useCallback((options: ConfirmOptions) => new Promise<boolean>((resolve) => {
    setPending({ options, resolve });
  }), []);

  const prompt = useCallback((options: PromptOptions) => new Promise<string | null>((resolve) => {
    setPromptValue(options.defaultValue ?? "");
    setPendingPrompt({ options, resolve });
  }), []);

  const settlePrompt = useCallback((value: string | null) => {
    setPendingPrompt((current) => {
      current?.resolve(value);
      return null;
    });
  }, []);

  const settle = useCallback((value: boolean) => {
    setPending((current) => {
      current?.resolve(value);
      return null;
    });
  }, []);

  useEffect(() => {
    if (!pendingPrompt) return;
    promptInputRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") settlePrompt(null); };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pendingPrompt, settlePrompt]);

  useEffect(() => {
    if (!pending) return;
    cancelRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") settle(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pending, settle]);

  return (
    <ConfirmContext.Provider value={confirm}>
    <PromptContext.Provider value={prompt}>
      {children}
      {pendingPrompt && (
        <div className="fixed inset-0 z-[121] grid place-items-center bg-background/60 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) settlePrompt(null); }}>
          <form role="dialog" aria-modal="true" aria-labelledby="app-prompt-title" aria-describedby="app-prompt-message" onSubmit={(event) => { event.preventDefault(); if (!pendingPrompt.options.required || promptValue.trim()) settlePrompt(promptValue); }} className="w-full max-w-md rounded-xl border bg-background p-5 shadow-2xl">
            <h2 id="app-prompt-title" className="text-base font-semibold">{pendingPrompt.options.title}</h2>
            <p id="app-prompt-message" className="mt-2 text-sm leading-6 text-muted-foreground">{pendingPrompt.options.message}</p>
            <input ref={promptInputRef} type={pendingPrompt.options.inputType ?? "text"} value={promptValue} onChange={(event) => setPromptValue(event.target.value)} placeholder={pendingPrompt.options.placeholder} required={pendingPrompt.options.required} className="mt-4 h-10 w-full rounded-md border bg-background px-3 text-sm" />
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button type="button" onClick={() => settlePrompt(null)} className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-muted">Cancel</button>
              <button type="submit" disabled={Boolean(pendingPrompt.options.required && !promptValue.trim())} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50">{pendingPrompt.options.confirmLabel ?? "Continue"}</button>
            </div>
          </form>
        </div>
      )}
      {pending && (
        <div className="fixed inset-0 z-[120] grid place-items-center bg-background/60 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) settle(false); }}>
          <section role="alertdialog" aria-modal="true" aria-labelledby="app-confirm-title" aria-describedby="app-confirm-message" className="w-full max-w-md rounded-xl border bg-background p-5 shadow-2xl">
            <h2 id="app-confirm-title" className="text-base font-semibold">{pending.options.title}</h2>
            <p id="app-confirm-message" className="mt-2 text-sm leading-6 text-muted-foreground">{pending.options.message}</p>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button ref={cancelRef} type="button" onClick={() => settle(false)} className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-muted">Cancel</button>
              <button type="button" onClick={() => settle(true)} className={pending.options.destructive ? "rounded-md bg-destructive px-4 py-2 text-sm font-medium text-white hover:opacity-90" : "rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"}>{pending.options.confirmLabel ?? "Continue"}</button>
            </div>
          </section>
        </div>
      )}
    </PromptContext.Provider>
    </ConfirmContext.Provider>
  );
}

export function usePromptDialog() {
  const prompt = useContext(PromptContext);
  if (!prompt) throw new Error("usePromptDialog must be used inside ConfirmDialogProvider.");
  return prompt;
}

export function useConfirmDialog() {
  const confirm = useContext(ConfirmContext);
  if (!confirm) throw new Error("useConfirmDialog must be used inside ConfirmDialogProvider.");
  return confirm;
}
