import { useState } from "react";
import { MessageSquare, Send, ShieldCheck } from "lucide-react";
import { supabase } from "@/lib/supabase/client";

interface SmsPageProps {
  schoolId: string;
}

export default function SmsPage({ schoolId }: SmsPageProps) {
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ type: "success" | "error"; text: string } | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResult(null);

    const normalizedPhone = phone.replace(/[\s-]/g, "");
    if (!/^01[3-9]\d{8}$/.test(normalizedPhone)) {
      setResult({ type: "error", text: "Enter a valid Bangladesh mobile number, e.g. 017XXXXXXXX." });
      return;
    }
    if (!message.trim()) {
      setResult({ type: "error", text: "Write an SMS message before sending." });
      return;
    }
    if (!schoolId) {
      setResult({ type: "error", text: "Select a school workspace first." });
      return;
    }

    setSending(true);
    try {
      const { data, error } = await supabase.functions.invoke("send-sms", {
        body: { school_id: schoolId, to: normalizedPhone, msg: message.trim() },
      });

      if (error) throw new Error(error.message);
      if (!data?.success) throw new Error(data?.error ?? data?.message ?? "SMS could not be sent.");

      setResult({ type: "success", text: data.message ?? "SMS request accepted by the provider." });
      setMessage("");
    } catch (error) {
      setResult({
        type: "error",
        text: error instanceof Error ? error.message : "Unable to send SMS. Please try again.",
      });
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <section>
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-lg bg-primary/10 text-primary">
            <MessageSquare className="size-5" />
          </span>
          <div>
            <h2 className="text-xl font-semibold tracking-tight">Send SMS</h2>
            <p className="mt-1 text-sm text-muted-foreground">Send a text message to one mobile number.</p>
          </div>
        </div>
      </section>

      <section className="rounded-lg border bg-card p-5 sm:p-6">
        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-5">
          <div className="space-y-2">
            <label htmlFor="sms-phone" className="text-sm font-medium">Mobile number</label>
            <input
              id="sms-phone"
              type="tel"
              inputMode="numeric"
              autoComplete="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="017XXXXXXXX"
              maxLength={16}
              required
              className="h-10 w-full rounded-md border bg-background px-3 text-sm outline-none transition focus-visible:ring-2 focus-visible:ring-ring"
            />
            <p className="text-xs text-muted-foreground">Bangladesh mobile number, starting with 01.</p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <label htmlFor="sms-message" className="text-sm font-medium">Message</label>
              <span className="text-xs tabular-nums text-muted-foreground">{message.length}/1000</span>
            </div>
            <textarea
              id="sms-message"
              value={message}
              onChange={(event) => setMessage(event.target.value.slice(0, 1000))}
              placeholder="Type your SMS message..."
              rows={6}
              maxLength={1000}
              required
              className="w-full resize-y rounded-md border bg-background px-3 py-2.5 text-sm outline-none transition placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
            />
            <p className="text-xs text-muted-foreground">Long messages may be counted as multiple SMS by the provider.</p>
          </div>

          {result && (
            <div
              role={result.type === "error" ? "alert" : "status"}
              className={result.type === "success"
                ? "rounded-md border border-emerald-600/20 bg-emerald-600/5 p-3 text-sm text-emerald-700 dark:text-emerald-400"
                : "rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"}
            >
              {result.text}
            </div>
          )}

          <div className="flex flex-col-reverse gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <ShieldCheck className="size-4 shrink-0" />
              SMS sending is restricted by school permissions.
            </p>
            <button
              type="submit"
              disabled={sending || !phone.trim() || !message.trim() || !schoolId}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground transition hover:opacity-90 disabled:pointer-events-none disabled:opacity-50"
            >
              <Send className="size-4" />
              {sending ? "Sending..." : "Send SMS"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
