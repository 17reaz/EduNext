import { useCallback, useEffect, useMemo, useState } from "react";
import { BookOpen, Download, ExternalLink, FileText, RefreshCw, Search } from "lucide-react";
import { supabase } from "@/lib/supabase/client";

const BUCKET = "nctb-books";
type NctbFile = { name: string; path: string; size: number; updatedAt: string | null; url: string };

async function listPdfFiles(prefix = "", depth = 0): Promise<NctbFile[]> {
  if (depth > 32) throw new Error("NCTB folder nesting exceeds the supported safety limit.");
  const files: NctbFile[] = [];
  const pageSize = 1000;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase.storage.from(BUCKET).list(prefix, {
      limit: pageSize,
      offset,
      sortBy: { column: "name", order: "asc" },
    });
    if (error) throw error;
    const entries = data ?? [];
    for (const item of entries) {
      const path = prefix ? `${prefix}/${item.name}` : item.name;
      if (item.id === null) {
        files.push(...await listPdfFiles(path, depth + 1));
      } else if (item.name.toLowerCase().endsWith(".pdf")) {
        const { data: publicUrl } = supabase.storage.from(BUCKET).getPublicUrl(path);
        files.push({
          name: item.name, path, size: Number(item.metadata?.size ?? 0),
          updatedAt: item.updated_at ?? item.created_at ?? null, url: publicUrl.publicUrl,
        });
      }
    }
    if (entries.length < pageSize) break;
  }
  return files;
}

function formatSize(bytes: number) {
  if (!bytes) return "PDF";
  return bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(0)} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function NctbPage() {
  const [files, setFiles] = useState<NctbFile[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadFiles = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setFiles(await listPdfFiles());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load NCTB PDF files.");
    } finally {
      setLoading(false);
    }
  }, []);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- loadFiles performs an asynchronous Storage request.
  useEffect(() => { void loadFiles(); }, [loadFiles]);

  const visibleFiles = useMemo(() => {
    const query = search.trim().toLowerCase();
    return query ? files.filter((file) => file.path.toLowerCase().includes(query)) : files;
  }, [files, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="grid size-10 place-items-center rounded-lg border bg-card"><BookOpen className="size-5" /></span>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Library / NCTB</p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight">NCTB Textbooks</h2>
            <p className="mt-1 text-sm text-muted-foreground">Browse and download curriculum textbooks in PDF format.</p>
          </div>
        </div>
        <button type="button" onClick={() => void loadFiles()} disabled={loading} className="inline-flex h-9 items-center gap-2 rounded-md border bg-background px-3 text-sm hover:bg-muted disabled:opacity-60">
          <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} /> Refresh
        </button>
      </div>

      <section className="grid gap-3 sm:grid-cols-3">
        <article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Available PDF books</p><p className="mt-2 text-2xl font-semibold tabular-nums">{files.length}</p></article>
        <article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Storage bucket</p><p className="mt-2 text-sm font-semibold">{BUCKET}</p></article>
        <article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Access</p><p className="mt-2 text-sm font-semibold">Public PDF library</p></article>
      </section>

      <section className="overflow-hidden rounded-lg border bg-card">
        <div className="border-b p-4">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by class, subject or book name..." className="h-9 w-full rounded-md border bg-background pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-ring" />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Organize uploaded PDFs into folders such as Class 1 / Bangla / textbook.pdf.</p>
        </div>

        {error && <p role="alert" className="m-4 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
        {loading ? <p className="p-10 text-center text-sm text-muted-foreground">Loading NCTB books...</p> : visibleFiles.length === 0 ? (
          <div className="p-10 text-center">
            <FileText className="mx-auto size-8 text-muted-foreground" />
            <p className="mt-3 text-sm font-medium">{files.length ? "No matching books found" : "No PDF books uploaded yet"}</p>
            <p className="mt-1 text-xs text-muted-foreground">{files.length ? "Try a different search term." : "Once PDFs are uploaded to the nctb-books bucket, they will appear here automatically."}</p>
          </div>
        ) : (
          <div className="divide-y">
            {visibleFiles.map((file) => (
              <article key={file.path} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-md bg-muted"><FileText className="size-5 text-muted-foreground" /></span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{file.name}</p>
                    <p className="mt-1 truncate text-xs text-muted-foreground">{file.path} · {formatSize(file.size)}</p>
                  </div>
                </div>
                <div className="flex shrink-0 gap-2">
                  <a href={file.url} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-2 rounded-md border px-3 text-xs hover:bg-muted"><ExternalLink className="size-3.5" /> Preview</a>
                  <a href={file.url} download={file.name} className="inline-flex h-8 items-center gap-2 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:opacity-90"><Download className="size-3.5" /> Download</a>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
