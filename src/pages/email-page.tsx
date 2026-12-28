import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, Clock3, Mail, RefreshCw, Send, ShieldCheck, XCircle } from "lucide-react";
import { supabase } from "@/lib/supabase/client";

interface EmailPageProps {
  schoolId: string;
}

interface EmailLog {
  id: string;
  recipient_email: string;
  subject: string;
  status: "sent" | "failed";
  error_message: string | null;
  created_at: string;
}

function emailLogsTable() {
  // Generated database types do not yet include the communications schema.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (supabase as any).schema("communications").from("email_logs");
}

export default function EmailPage({ schoolId }: EmailPageProps) {
  const [recipient, setRecipient] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [loadingLogs, setLoadingLogs] = useState(true);
  const [logs, setLogs] = useState<EmailLog[]>([]);
  const [result, setResult] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const requestKeyRef = useRef<{ fingerprint: string; key: string } | null>(null);

  const loadLogs = useCallback(async () => {
    if (!schoolId) return;
    setLoadingLogs(true);
    const { data, error } = await emailLogsTable()
      .select("id,recipient_email,subject,status,error_message,created_at")
      .eq("school_id", schoolId)
      .order("created_at", { ascending: false })
      .limit(20);

    if (error) {
      setResult({ type: "error", text: "Unable to load recent email logs." });
    } else {
      setLogs((data ?? []) as EmailLog[]);
    }
    setLoadingLogs(false);
  }, [schoolId]);

  useEffect(() => {
    let active = true;
    async function loadInitialLogs() {
      if (!schoolId) return;
      const { data, error } = await emailLogsTable()
        .select("id,recipient_email,subject,status,error_message,created_at")
        .eq("school_id", schoolId)
        .order("created_at", { ascending: false })
        .limit(20);
      if (!active) return;
      if (error) {
        setResult({ type: "error", text: "Unable to load recent email logs." });
      } else {
        setLogs((data ?? []) as EmailLog[]);
      }
      setLoadingLogs(false);
    }
    void loadInitialLogs();
    return () => { active = false; };
  }, [schoolId]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResult(null);

    const normalizedRecipient = recipient.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedRecipient)) {
      setResult({ type: "error", text: "Enter a valid recipient email address." });
      return;
    }
    if (!subject.trim() || subject.trim().length > 200) {
      setResult({ type: "error", text: "Subject must contain 1 to 200 characters." });
      return;
    }
    if (!message.trim() || message.trim().length > 10000) {
      setResult({ type: "error", text: "Email message must contain 1 to 10000 characters." });
      return;
    }
    if (!schoolId) {
      setResult({ type: "error", text: "Select a school workspace first." });
      return;
    }

    setSending(true);
    try {
      const emailPayload = {
        school_id: schoolId,
        to: normalizedRecipient,
        subject: subject.trim(),
        text: message.trim(),
      };
      const fingerprint = JSON.stringify(emailPayload);
      if (requestKeyRef.current?.fingerprint !== fingerprint) {
        requestKeyRef.current = { fingerprint, key: crypto.randomUUID() };
      }
      const { data, error } = await supabase.functions.invoke("send-email", {
        body: { ...emailPayload, idempotency_key: requestKeyRef.current.key },
      });

      if (error) throw new Error(error.message);
      if (!data?.success) throw new Error(data?.error ?? "Email could not be sent.");

      setResult({ type: "success", text: data.message ?? "Email accepted by Resend." });
      setRecipient("");
      setSubject("");
      setMessage("");
      requestKeyRef.current = null;
      await loadLogs();
    } catch (error) {
      setResult({
        type: "error",
        text: error instanceof Error ? error.message : "Unable to send email. Please try again.",
      });
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <section>
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-lg bg-primary/10 text-primary">
            <Mail className="size-5" />
          </span>
          <div>
            <h2 className="text-xl font-semibold tracking-tight">Send Email</h2>
            <p className="mt-1 text-sm text-muted-foreground">Send school updates and notifications using your verified EduNex sender.</p>
          </div>
        </div>
      </section>

      <section className="rounded-lg border bg-card p-5 sm:p-6">
        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-5">
          <div className="space-y-2">
            <label htmlFor="email-recipient" className="text-sm font-medium">Recipient email</label>
            <input
              id="email-recipient"
              type="email"
              autoComplete="email"
              value={recipient}
              onChange={(event) => setRecipient(event.target.value)}
              placeholder="parent@example.com"
              maxLength={254}
              required
              className="h-10 w-full rounded-md border bg-background px-3 text-sm outline-none transition focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="email-subject" className="text-sm font-medium">Subject</label>
            <input
              id="email-subject"
              value={subject}
              onChange={(event) => setSubject(event.target.value.slice(0, 200))}
              placeholder="Important update from your school"
              maxLength={200}
              required
              className="h-10 w-full rounded-md border bg-background px-3 text-sm outline-none transition focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <label htmlFor="email-message" className="text-sm font-medium">Message</label>
              <span className="text-xs tabular-nums text-muted-foreground">{message.length}/10000</span>
            </div>
            <textarea
              id="email-message"
              value={message}
              onChange={(event) => setMessage(event.target.value.slice(0, 10000))}
              placeholder="Write your school update here..."
              rows={8}
              maxLength={10000}
              required
              className="w-full resize-y rounded-md border bg-background px-3 py-2.5 text-sm outline-none transition placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
            />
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
              Email sending is restricted by school permissions.
            </p>
            <button
              type="submit"
              disabled={sending || !recipient.trim() || !subject.trim() || !message.trim() || !schoolId}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground transition hover:opacity-90 disabled:pointer-events-none disabled:opacity-50"
            >
              <Send className="size-4" />
              {sending ? "Sending..." : "Send Email"}
            </button>
          </div>
        </form>
      </section>

      <section className="overflow-hidden rounded-lg border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
          <div>
            <h3 className="font-semibold">Recent email activity</h3>
            <p className="mt-1 text-xs text-muted-foreground">Latest 20 send attempts for this school.</p>
          </div>
          <button
            type="button"
            onClick={() => void loadLogs()}
            disabled={loadingLogs}
            className="inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm font-medium hover:bg-muted disabled:opacity-50"
          >
            <RefreshCw className={loadingLogs ? "size-4 animate-spin" : "size-4"} />
            Refresh
          </button>
        </div>
        {loadingLogs ? (
          <p className="p-5 text-sm text-muted-foreground">Loading email activity...</p>
        ) : logs.length === 0 ? (
          <div className="p-8 text-center">
            <Clock3 className="mx-auto size-6 text-muted-foreground" />
            <p className="mt-2 text-sm font-medium">No email activity yet</p>
            <p className="mt-1 text-xs text-muted-foreground">Sent and failed attempts will appear here.</p>
          </div>
        ) : (
          <div className="divide-y">
            {logs.map((log) => (
              <article key={log.id} className="flex flex-col gap-2 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{log.subject}</p>
                  <p className="mt-1 truncate text-xs text-muted-foreground">{log.recipient_email}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">{new Date(log.created_at).toLocaleString()}</p>
                  {log.error_message && <p className="mt-1 text-xs text-destructive">{log.error_message}</p>}
                </div>
                <span className={log.status === "sent"
                  ? "inline-flex w-fit items-center gap-1 rounded-full border border-emerald-600/20 px-2.5 py-1 text-xs text-emerald-700 dark:text-emerald-400"
                  : "inline-flex w-fit items-center gap-1 rounded-full border border-destructive/30 px-2.5 py-1 text-xs text-destructive"}>
                  {log.status === "sent" ? <CheckCircle2 className="size-3.5" /> : <XCircle className="size-3.5" />}
                  {log.status === "sent" ? "Accepted by Resend" : "Failed"}
                </span>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
