import { useCallback, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { FormSurface } from "@/components/ui/form-surface";
import { deleteArticle, listArticles, saveArticle, type Article } from "../api/support-api";
import { articleSchema } from "../schemas/support-schemas";
import { ErrorNote, Field, inputClass, ListState } from "../components/support-ui";
import { useSupportList } from "../components/use-support-list";

const blank = { title: "", category: "General", body: "", is_published: true };

export default function KnowledgeBasePage({ schoolId, canManage }: { schoolId: string; canManage: boolean }) {
  const [search, setSearch] = useState("");
  const fetcher = useCallback((limit: number) => listArticles(schoolId, search, limit), [schoolId, search]);
  const list = useSupportList(fetcher);
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string>();
  const [draft, setDraft] = useState(blank);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  function edit(article?: Article) {
    setEditingId(article?.id);
    setDraft(article ? { title: article.title, category: article.category, body: article.body, is_published: article.is_published } : blank);
    setError("");
    setNotice("");
    setOpen(true);
  }

  async function run(action: () => Promise<void>, done: string) {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await action();
      setOpen(false);
      setNotice(done);
      await list.reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save.");
    } finally {
      setSaving(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = articleSchema.safeParse(draft);
    if (!parsed.success) return setError(parsed.error.issues[0].message);
    void run(() => saveArticle(schoolId, parsed.data, editingId), "Article saved.");
  }

  return (
    <section className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold">Knowledge base</h2>
        {canManage && <Button onClick={() => edit()}>New article</Button>}
      </header>
      <input aria-label="Search articles" placeholder="Search articles" className={inputClass} value={search} onChange={(e) => setSearch(e.target.value)} />
      <ErrorNote message={list.error || (open ? "" : error)} />
      {notice && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}
      <ListState loading={list.loading && !list.items.length} empty={!list.items.length && !list.error} emptyText="No help articles found." />
      {list.items.map((article) => (
        <details key={article.id} className="rounded-lg border bg-card p-4">
          <summary className="cursor-pointer font-medium">
            {article.title}
            <span className="ml-2 text-xs text-muted-foreground">{article.category}{article.is_published ? "" : " · Draft"}</span>
          </summary>
          <p className="mt-3 whitespace-pre-wrap text-sm">{article.body}</p>
          {canManage && (
            <div className="mt-3 flex gap-2">
              <Button variant="outline" onClick={() => edit(article)}>Edit</Button>
              <Button variant="outline" disabled={saving} onClick={() => {
                if (window.confirm(`Delete "${article.title}"?`)) void run(() => deleteArticle(schoolId, article.id), "Article deleted.");
              }}>Delete</Button>
            </div>
          )}
        </details>
      ))}
      {list.hasMore && <Button variant="outline" onClick={list.loadMore}>Load more</Button>}
      <FormSurface open={open} onOpenChange={setOpen} size="wide">
        <form onSubmit={submit} className="space-y-4 p-5">
          <h3 className="text-lg font-semibold">{editingId ? "Edit article" : "New article"}</h3>
          <Field label="Title"><input className={inputClass} maxLength={150} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></Field>
          <Field label="Category"><input className={inputClass} maxLength={60} value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} /></Field>
          <Field label="Article"><textarea className={`${inputClass} min-h-48`} maxLength={20000} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} /></Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.is_published} onChange={(e) => setDraft({ ...draft, is_published: e.target.checked })} /> Published</label>
          <ErrorNote message={error} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
          </div>
        </form>
      </FormSurface>
    </section>
  );
}
