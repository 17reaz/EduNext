import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Archive, Download, FileText, Folder, FolderPlus, History, RefreshCw, Search, Trash2, Upload, X } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { useSchoolPermissions } from "@/hooks/use-school-permissions";
import type { SchoolPermission } from "@/lib/rbac/permissions";
import type { Json } from "@/lib/supabase/database.types/json.types";

type FolderRow = { id: string; name: string; parent_id: string | null; created_at: string };
type DocumentRow = {
  id: string; title: string; description: string | null; storage_path: string | null;
  category: string | null; visibility: string; uploaded_by: string | null; created_at: string;
  updated_at: string; folder_id: string | null; file_name: string | null; mime_type: string | null;
  file_size: number | null; version_no: number; archived_at: string | null; retention_until: string | null;
};
type EventRow = { id: string; event_type: string; details: Json; created_at: string; actor_id: string | null };
type VersionRow = { id: string; document_id: string; version_no: number; storage_path: string; file_name: string; mime_type: string | null; file_size: number; change_note: string | null; created_at: string };
type ResourceSettings = {
  max_file_size_mb: number; allowed_mime_types: string[]; default_visibility: string;
  default_category: string; retention_days: number; allow_downloads: boolean;
};
const DEFAULT_MIME = ["application/pdf","image/png","image/jpeg","image/webp","application/msword","application/vnd.openxmlformats-officedocument.wordprocessingml.document","application/vnd.ms-excel","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet","application/vnd.ms-powerpoint","application/vnd.openxmlformats-officedocument.presentationml.presentation","text/plain","text/csv"];
const DEFAULT_SETTINGS: ResourceSettings = { max_file_size_mb: 20, allowed_mime_types: DEFAULT_MIME, default_visibility: "school", default_category: "General", retention_days: 0, allow_downloads: true };
const readable = (value: string) => value.replaceAll("_"," ").replace(/\b\w/g, (letter) => letter.toUpperCase());
const formatSize = (bytes: number | null) => {
  if (!bytes) return "—";
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
};
const safeName = (name: string) => name.normalize("NFKD").replace(/[^a-zA-Z0-9._-]+/g,"-").replace(/-+/g,"-").slice(-120) || "document";

export default function ResourcesWorkspacePage({ schoolId, pageSlug }: { schoolId: string; pageSlug: string }) {
  const access = useSchoolPermissions(schoolId);
  const can = (permission: string) => access.can(permission as SchoolPermission) || access.can("resources.manage.manage" as SchoolPermission);
  const canView = can("resources.documents.view");
  const canCreate = can("resources.documents.create") || can("resources.create.create");
  const canUpdate = can("resources.documents.update") || can("resources.update.update");
  const canDelete = can("resources.documents.delete") || can("resources.delete.delete");
  const [documents,setDocuments] = useState<DocumentRow[]>([]);
  const [folders,setFolders] = useState<FolderRow[]>([]);
  const [versions,setVersions] = useState<VersionRow[]>([]);
  const [events,setEvents] = useState<EventRow[]>([]);
  const [settings,setSettings] = useState<ResourceSettings>(DEFAULT_SETTINGS);
  const [settingsLoaded,setSettingsLoaded] = useState(false);
  const [settingsDraft,setSettingsDraft] = useState<ResourceSettings>(DEFAULT_SETTINGS);
  const [selectedFolder,setSelectedFolder] = useState<string>("all");
  const [search,setSearch] = useState("");
  const [showArchived,setShowArchived] = useState(false);
  const [selectedFile,setSelectedFile] = useState<File | null>(null);
  const [title,setTitle] = useState("");
  const [description,setDescription] = useState("");
  const [category,setCategory] = useState("General");
  const [visibility,setVisibility] = useState("school");
  const [folderId,setFolderId] = useState("");
  const [changeNote,setChangeNote] = useState("");
  const [versionTarget,setVersionTarget] = useState<DocumentRow | null>(null);
  const [historyTarget,setHistoryTarget] = useState<DocumentRow | null>(null);
  const [loading,setLoading] = useState(true);
  const [saving,setSaving] = useState(false);
  const [error,setError] = useState("");
  const [notice,setNotice] = useState("");

  const load = useCallback(async () => {
    if (!schoolId) return;
    setLoading(true); setError(""); setSettingsLoaded(false);
    if (pageSlug === "settings") {
      const { data,error: queryError } = await supabase.schema("operations").from("module_workspace_settings")
        .select("settings").eq("school_id",schoolId).eq("module_key","resources").eq("page_key","settings").maybeSingle();
      if (queryError) setError(queryError.message);
      else {
        const saved = { ...DEFAULT_SETTINGS, ...((data?.settings ?? {}) as Partial<ResourceSettings>) };
        setSettings(saved); setSettingsDraft(saved); setSettingsLoaded(true);
      }
    } else {
      const [folderResult,documentResult,settingsResult,eventResult] = await Promise.all([
        supabase.schema("resources").from("folders").select("id,name,parent_id,created_at").eq("school_id",schoolId).is("archived_at",null).order("name"),
        supabase.schema("resources").from("documents").select("*").eq("school_id",schoolId).order("updated_at",{ascending:false}).limit(500),
        supabase.schema("operations").from("module_workspace_settings").select("settings").eq("school_id",schoolId).eq("module_key","resources").eq("page_key","settings").maybeSingle(),
        supabase.schema("resources").from("document_events").select("id,event_type,details,created_at,actor_id").eq("school_id",schoolId).order("created_at",{ascending:false}).limit(12),
      ]);
      const failure = folderResult.error ?? documentResult.error ?? settingsResult.error ?? eventResult.error;
      if (failure) setError(failure.message);
      else {
        const saved = { ...DEFAULT_SETTINGS, ...((settingsResult.data?.settings ?? {}) as Partial<ResourceSettings>) };
        setSettings(saved); setSettingsDraft(saved); setSettingsLoaded(true); setVisibility(saved.default_visibility);
        setCategory(saved.default_category);
        setFolders((folderResult.data ?? []) as FolderRow[]); setDocuments((documentResult.data ?? []) as DocumentRow[]);
        setEvents((eventResult.data ?? []) as EventRow[]);
      }
    }
    setLoading(false);
  },[schoolId,pageSlug]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- load synchronizes the workspace with Supabase asynchronously.
  useEffect(() => { void load(); },[load]);

  const visibleDocuments = useMemo(() => {
    const term = search.trim().toLowerCase();
    return documents.filter((doc) => Boolean(doc.archived_at) === showArchived)
      .filter((doc) => selectedFolder === "all" || doc.folder_id === (selectedFolder === "root" ? null : selectedFolder))
      .filter((doc) => !term || [doc.title,doc.description,doc.file_name,doc.category].some((value) => String(value ?? "").toLowerCase().includes(term)));
  },[documents,search,selectedFolder,showArchived]);

  async function createFolder() {
    if (!canCreate) { setError("You do not have permission to create folders."); return; }
    const name = window.prompt("Folder name");
    if (!name?.trim()) return;
    const { data: userData } = await supabase.auth.getUser();
    const { error: createError } = await supabase.schema("resources").from("folders").insert({
      school_id: schoolId, name: name.trim(), parent_id: selectedFolder === "all" || selectedFolder === "root" ? null : selectedFolder,
      created_by: userData.user?.id ?? null,
    });
    if (createError) setError(createError.message);
    else { setNotice("Folder created."); await load(); }
  }

  async function renameFolder(folder: FolderRow) {
    if (!canUpdate) return;
    const name = window.prompt("Rename folder",folder.name);
    if (!name?.trim() || name.trim() === folder.name) return;
    const { error: renameError } = await supabase.schema("resources").from("folders").update({name:name.trim(),updated_at:new Date().toISOString()}).eq("school_id",schoolId).eq("id",folder.id);
    if (renameError) setError(renameError.message);
    else { setNotice("Folder renamed."); await load(); }
  }

  async function deleteFolder(folder: FolderRow) {
    if (!canDelete || !window.confirm("Delete this empty folder?")) return;
    const { error: deleteError } = await supabase.schema("resources").from("folders").delete().eq("school_id",schoolId).eq("id",folder.id);
    if (deleteError) setError(deleteError.message);
    else { setNotice("Folder deleted."); if(selectedFolder===folder.id)setSelectedFolder("all"); await load(); }
  }

  async function uploadDocument(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!settingsLoaded) { setError("School resource settings could not be loaded. Refresh the page before uploading."); return; }
    if (!selectedFile || !canCreate || (versionTarget && !canUpdate)) { setError("Choose a file and make sure you have upload and update permission."); return; }
    if (selectedFile.size > settings.max_file_size_mb * 1024 * 1024) { setError("File exceeds the school upload limit of " + settings.max_file_size_mb + " MB."); return; }
    if (!settings.allowed_mime_types.includes(selectedFile.type)) { setError("This file type is not allowed by school resource settings."); return; }
    setSaving(true); setError(""); setNotice("");
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) { setError("Please sign in again before uploading."); setSaving(false); return; }
    const path = schoolId + "/" + (folderId || "root") + "/" + crypto.randomUUID() + "-" + safeName(selectedFile.name);
    const { error: uploadError } = await supabase.storage.from("school-resources").upload(path,selectedFile,{contentType:selectedFile.type,upsert:false});
    if (uploadError) { setError(uploadError.message); setSaving(false); return; }
    const retentionUntil = settings.retention_days > 0 ? new Date(Date.now() + settings.retention_days * 86400000).toISOString().slice(0,10) : null;
    if (versionTarget) {
      const nextVersion = versionTarget.version_no + 1;
      const { error: versionError } = await supabase.schema("resources").from("document_versions").insert({
        school_id: schoolId, document_id: versionTarget.id, version_no: versionTarget.version_no,
        storage_path: versionTarget.storage_path ?? "", file_name: versionTarget.file_name ?? versionTarget.title,
        mime_type: versionTarget.mime_type, file_size: versionTarget.file_size ?? 0,
        uploaded_by: userData.user.id, change_note: changeNote.trim() || null,
      });
      if (versionError) {
        await supabase.storage.from("school-resources").remove([path]);
        setError(versionError.message); setSaving(false); return;
      }
      const { error: updateError } = await supabase.schema("resources").from("documents").update({
        title: title.trim() || versionTarget.title, description: description.trim() || versionTarget.description,
        storage_path: path, file_name: selectedFile.name, mime_type: selectedFile.type, file_size: selectedFile.size,
        version_no: nextVersion, uploaded_by: userData.user.id, updated_at: new Date().toISOString(),
        retention_until: retentionUntil,
      }).eq("school_id",schoolId).eq("id",versionTarget.id);
      if (updateError) {
        const { error: historyCleanupError } = await supabase.schema("resources").from("document_versions").delete()
          .eq("school_id",schoolId).eq("document_id",versionTarget.id).eq("version_no",versionTarget.version_no);
        const { error: storageCleanupError } = await supabase.storage.from("school-resources").remove([path]);
        const cleanupFailure = historyCleanupError || storageCleanupError;
        setError(cleanupFailure
          ? updateError.message + " Cleanup also failed; an administrator must reconcile the uploaded version before retrying."
          : updateError.message + " The temporary version history and file were removed; you can safely retry.");
        setSaving(false); return;
      }
      setNotice("New document version uploaded.");
    } else {
      const { error: createError } = await supabase.schema("resources").from("documents").insert({
        school_id: schoolId, title: title.trim() || selectedFile.name, description: description.trim() || null,
        storage_path: path, category: category.trim() || settings.default_category,
        visibility, uploaded_by: userData.user.id, folder_id: folderId || null,
        file_name: selectedFile.name, mime_type: selectedFile.type, file_size: selectedFile.size,
        version_no: 1, retention_until: retentionUntil,
      });
      if (createError) { await supabase.storage.from("school-resources").remove([path]); setError(createError.message); setSaving(false); return; }
      setNotice("Document uploaded.");
    }
    setSelectedFile(null); setTitle(""); setDescription(""); setChangeNote(""); setVersionTarget(null);
    setSaving(false); await load();
  }

  async function downloadDocument(doc: DocumentRow, path = doc.storage_path) {
    if (!settings.allow_downloads) { setError("Downloads are disabled by school settings."); return; }
    if (!path) { setError("This document has no stored file."); return; }
    const { data,error: signError } = await supabase.storage.from("school-resources").createSignedUrl(path,60);
    if (signError) { setError(signError.message); return; }
    window.open(data.signedUrl,"_blank","noopener,noreferrer");
  }

  async function loadHistory(doc: DocumentRow) {
    setHistoryTarget(doc);
    const { data,error: historyError } = await supabase.schema("resources").from("document_versions").select("*")
      .eq("school_id",schoolId).eq("document_id",doc.id).order("version_no",{ascending:false});
    if (historyError) setError(historyError.message);
    else setVersions((data ?? []) as VersionRow[]);
  }

  async function archiveDocument(doc: DocumentRow, restore = false) {
    if (!canUpdate) { setError("You do not have permission to change document status."); return; }
    const { error: updateError } = await supabase.schema("resources").from("documents").update({ archived_at: restore ? null : new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq("school_id",schoolId).eq("id",doc.id);
    if (updateError) setError(updateError.message);
    else { setNotice(restore ? "Document restored." : "Document archived."); await load(); }
  }

  async function deleteDocument(doc: DocumentRow) {
    if (!canDelete || !window.confirm("Permanently delete this document and all its stored versions?")) return;
    const { data: oldVersions } = await supabase.schema("resources").from("document_versions").select("storage_path").eq("school_id",schoolId).eq("document_id",doc.id);
    const paths = [...(oldVersions ?? []).map((version) => version.storage_path),doc.storage_path].filter((path): path is string => Boolean(path));
    if (paths.length) {
      const { error: storageError } = await supabase.storage.from("school-resources").remove(paths);
      if (storageError) { setError(storageError.message); return; }
    }
    const { error: deleteError } = await supabase.schema("resources").from("documents").delete().eq("school_id",schoolId).eq("id",doc.id);
    if (deleteError) setError(deleteError.message);
    else { setNotice("Document permanently deleted."); await load(); }
  }

  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!can("resources.settings.update")) { setError("You do not have permission to update resource settings."); return; }
    if (settingsDraft.max_file_size_mb < 1 || settingsDraft.max_file_size_mb > 20) { setError("Maximum file size must be between 1 and 20 MB."); return; }
    if (!settingsDraft.allowed_mime_types.length) { setError("Allow at least one file type."); return; }
    const unsupportedTypes = settingsDraft.allowed_mime_types.filter((mime) => !DEFAULT_MIME.includes(mime));
    if (unsupportedTypes.length) { setError("Unsupported MIME types: " + unsupportedTypes.join(", ")); return; }
    setSaving(true); setError(""); setNotice("");
    const { error: saveError } = await supabase.schema("operations").from("module_workspace_settings").upsert({
      school_id: schoolId, module_key: "resources", page_key: "settings", settings: settingsDraft as unknown as Json,
    },{onConflict:"school_id,module_key,page_key"});
    setSaving(false);
    if (saveError) setError(saveError.message);
    else { setSettings(settingsDraft); setNotice("Resource settings saved."); }
  }

  if (access.loading) return <p className="p-8 text-sm text-muted-foreground">Checking resource permissions...</p>;
  if (!(pageSlug === "settings" ? can("resources.settings.view") : canView)) return <section className="rounded-lg border bg-card p-8 text-center"><h2 className="font-semibold">Access restricted</h2><p className="mt-1 text-sm text-muted-foreground">Your school role does not grant access to Resources.</p></section>;

  if (pageSlug === "settings") return <div className="mx-auto max-w-3xl space-y-5">
    <header><p className="text-xs text-muted-foreground">Resources / Settings</p><h2 className="text-2xl font-semibold">Resource library settings</h2><p className="mt-1 text-sm text-muted-foreground">Configure file limits, allowed types, visibility and retention defaults for this school.</p></header>
    {error && <p role="alert" className="rounded-md border border-destructive/40 p-3 text-sm text-destructive">{error}</p>}
    {notice && <p role="status" className="rounded-md border bg-muted p-3 text-sm">{notice}</p>}
    <form onSubmit={(event) => void saveSettings(event)} className="space-y-4 rounded-lg border bg-card p-5">
      <label className="block space-y-1.5 text-sm">Maximum file size (MB)<input type="number" min="1" max="20" value={settingsDraft.max_file_size_mb} onChange={(event) => setSettingsDraft((current) => ({...current,max_file_size_mb:Number(event.target.value)}))} className="h-10 w-full rounded-md border bg-background px-3" /></label>
      <label className="block space-y-1.5 text-sm">Allowed MIME types (one per line; supported types only)<textarea rows={7} value={settingsDraft.allowed_mime_types.join("\n")} onChange={(event) => setSettingsDraft((current) => ({...current,allowed_mime_types:event.target.value.split("\n").map((value) => value.trim()).filter(Boolean)}))} className="w-full rounded-md border bg-background p-3 font-mono text-xs" /></label>
      <label className="block space-y-1.5 text-sm">Default visibility<select value={settingsDraft.default_visibility} onChange={(event) => setSettingsDraft((current) => ({...current,default_visibility:event.target.value}))} className="h-10 w-full rounded-md border bg-background px-3"><option value="school">School members</option><option value="staff">Staff only</option><option value="restricted">Restricted</option></select></label>
      <label className="block space-y-1.5 text-sm">Default category<input value={settingsDraft.default_category} onChange={(event) => setSettingsDraft((current) => ({...current,default_category:event.target.value}))} className="h-10 w-full rounded-md border bg-background px-3" /></label>
      <label className="block space-y-1.5 text-sm">Retention period (days, 0 = keep indefinitely)<input type="number" min="0" value={settingsDraft.retention_days} onChange={(event) => setSettingsDraft((current) => ({...current,retention_days:Number(event.target.value)}))} className="h-10 w-full rounded-md border bg-background px-3" /></label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={settingsDraft.allow_downloads} onChange={(event) => setSettingsDraft((current) => ({...current,allow_downloads:event.target.checked}))} />Allow downloads</label>
      <button type="submit" disabled={saving || !can("resources.settings.update")} className="h-10 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50">{saving ? "Saving..." : "Save settings"}</button>
    </form>
  </div>;

  return <div className="space-y-5">
    <header className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs text-muted-foreground">Resources / Documents</p><h2 className="text-2xl font-semibold">Institutional document library</h2><p className="mt-1 text-sm text-muted-foreground">Upload, organize, version, search and securely share school documents.</p></div><div className="flex gap-2"><button type="button" onClick={() => void createFolder()} disabled={!canCreate} className="inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm disabled:opacity-50"><FolderPlus className="size-4" />New folder</button><button type="button" onClick={() => void load()} className="inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm"><RefreshCw className="size-4" />Refresh</button></div></header>
    {error && <p role="alert" className="rounded-md border border-destructive/40 p-3 text-sm text-destructive">{error}</p>}
    {notice && <p role="status" className="rounded-md border bg-muted p-3 text-sm">{notice}</p>}
    <section className="grid gap-3 sm:grid-cols-3"><article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Active documents</p><p className="mt-1 text-2xl font-semibold">{documents.filter((doc) => !doc.archived_at).length}</p></article><article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Folders</p><p className="mt-1 text-2xl font-semibold">{folders.length}</p></article><article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Stored file size</p><p className="mt-1 text-2xl font-semibold">{formatSize(documents.reduce((sum,doc) => sum + (doc.file_size ?? 0),0))}</p></article></section>
    <div className="grid gap-4 xl:grid-cols-[240px_minmax(0,1fr)]">
      <aside className="rounded-lg border bg-card p-3"><h3 className="px-2 pb-2 text-sm font-semibold">Folders</h3><button type="button" onClick={() => setSelectedFolder("all")} className={"flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm " + (selectedFolder === "all" ? "bg-muted font-medium" : "hover:bg-muted")}><Folder className="size-4" />All documents</button><button type="button" onClick={() => setSelectedFolder("root")} className={"flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm " + (selectedFolder === "root" ? "bg-muted font-medium" : "hover:bg-muted")}><Folder className="size-4" />Unfiled</button>{folders.map((folder) => <div key={folder.id} className={"flex items-center gap-1 rounded-md px-1 " + (selectedFolder === folder.id ? "bg-muted" : "hover:bg-muted")}><button type="button" onClick={() => setSelectedFolder(folder.id)} className="flex min-w-0 flex-1 items-center gap-2 px-1 py-2 text-left text-sm"><Folder className="size-4 shrink-0" /><span className="truncate">{folder.name}</span></button>{canUpdate && <button type="button" onClick={() => void renameFolder(folder)} className="rounded p-1 text-xs text-muted-foreground hover:text-foreground" aria-label="Rename folder">✎</button>}{canDelete && <button type="button" onClick={() => void deleteFolder(folder)} className="rounded p-1 text-xs text-muted-foreground hover:text-destructive" aria-label="Delete folder">×</button>}</div>)}</aside>
      <div className="min-w-0 space-y-4">
        <form onSubmit={(event) => void uploadDocument(event)} className="grid gap-3 rounded-lg border bg-card p-4 md:grid-cols-2">
          <div className="md:col-span-2"><h3 className="text-sm font-semibold">{versionTarget ? "Upload new version" : "Upload document"}</h3><p className="mt-1 text-xs text-muted-foreground">Private school storage · maximum {settings.max_file_size_mb} MB per file.</p></div>
          <label className="block space-y-1 text-sm">File<input type="file" required onChange={(event) => {const file=event.target.files?.[0] ?? null;setSelectedFile(file);if(file && !title)setTitle(file.name.replace(/\.[^.]+$/,""));}} className="block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-muted file:px-3 file:py-2" /></label>
          <label className="block space-y-1 text-sm">Title<input value={title} onChange={(event) => setTitle(event.target.value)} className="h-10 w-full rounded-md border bg-background px-3" /></label>
          {!versionTarget && <><label className="block space-y-1 text-sm">Category<input value={category} onChange={(event) => setCategory(event.target.value)} className="h-10 w-full rounded-md border bg-background px-3" /></label><label className="block space-y-1 text-sm">Folder<select value={folderId} onChange={(event) => setFolderId(event.target.value)} className="h-10 w-full rounded-md border bg-background px-3"><option value="">Unfiled</option>{folders.map((folder) => <option key={folder.id} value={folder.id}>{folder.name}</option>)}</select></label><label className="block space-y-1 text-sm">Visibility<select value={visibility} onChange={(event) => setVisibility(event.target.value)} className="h-10 w-full rounded-md border bg-background px-3"><option value="school">School members</option><option value="staff">Staff only</option><option value="restricted">Restricted</option></select></label></>}
          <label className="block space-y-1 text-sm md:col-span-2">Description<textarea rows={2} value={description} onChange={(event) => setDescription(event.target.value)} className="w-full rounded-md border bg-background px-3 py-2" /></label>
          {versionTarget && <label className="block space-y-1 text-sm md:col-span-2">Version note<input value={changeNote} onChange={(event) => setChangeNote(event.target.value)} placeholder="What changed in this version?" className="h-10 w-full rounded-md border bg-background px-3" /></label>}
          <div className="flex items-center justify-between gap-2 md:col-span-2">{versionTarget && <button type="button" onClick={() => {setVersionTarget(null);setSelectedFile(null);}} className="inline-flex items-center gap-1 text-sm text-muted-foreground"><X className="size-4" />Cancel version</button>}<button type="submit" disabled={saving || !settingsLoaded || !canCreate || (Boolean(versionTarget) && !canUpdate) || !selectedFile} className="ml-auto inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50"><Upload className="size-4" />{saving ? "Uploading..." : versionTarget ? "Upload version" : "Upload document"}</button></div>
        </form>
        <div className="flex flex-wrap items-center gap-2"><div className="relative min-w-[200px] flex-1"><Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search documents..." className="h-10 w-full rounded-md border bg-background pl-9 pr-3 text-sm" /></div><button type="button" onClick={() => setShowArchived((value) => !value)} className="inline-flex h-10 items-center gap-2 rounded-md border px-3 text-sm"><Archive className="size-4" />{showArchived ? "Show active" : "Archived"}</button></div>
        <section className="overflow-hidden rounded-lg border bg-card"><div className="divide-y">{loading ? <p className="p-8 text-center text-sm text-muted-foreground">Loading documents...</p> : visibleDocuments.length === 0 ? <p className="p-8 text-center text-sm text-muted-foreground">No documents found in this view.</p> : visibleDocuments.map((doc) => <article key={doc.id} className="flex flex-wrap items-start justify-between gap-3 p-4"><div className="flex min-w-0 flex-1 items-start gap-3"><FileText className="mt-1 size-5 shrink-0 text-muted-foreground" /><div className="min-w-0"><h4 className="truncate text-sm font-semibold">{doc.title}</h4><p className="mt-1 text-xs text-muted-foreground">{doc.file_name ?? "Metadata only"} · {formatSize(doc.file_size)} · v{doc.version_no} · {doc.category ?? "Uncategorized"}</p>{doc.description && <p className="mt-1 text-xs text-muted-foreground">{doc.description}</p>}<p className="mt-1 text-[11px] text-muted-foreground">Updated {new Date(doc.updated_at).toLocaleString()} · {doc.visibility}</p></div></div><div className="flex flex-wrap gap-1">{doc.storage_path && <button type="button" onClick={() => void downloadDocument(doc)} className="rounded-md border p-2" aria-label="Download"><Download className="size-4" /></button>}<button type="button" onClick={() => void loadHistory(doc)} className="rounded-md border p-2" aria-label="Version history"><History className="size-4" /></button>{!doc.archived_at && doc.storage_path && canCreate && canUpdate && <button type="button" onClick={() => {setVersionTarget(doc);setTitle(doc.title);setDescription(doc.description ?? "");setSelectedFile(null);}} className="rounded-md border px-2 py-1.5 text-xs">New version</button>}{canUpdate && <button type="button" onClick={() => void archiveDocument(doc,Boolean(doc.archived_at))} className="rounded-md border p-2" aria-label={doc.archived_at ? "Restore" : "Archive"}><Archive className="size-4" /></button>}{canDelete && <button type="button" onClick={() => void deleteDocument(doc)} className="rounded-md border p-2 text-destructive" aria-label="Delete"><Trash2 className="size-4" /></button>}</div></article>)}</div></section>
        <section className="rounded-lg border bg-card p-4"><h3 className="mb-3 text-sm font-semibold">Recent activity</h3>{events.length ? <div className="divide-y">{events.map((event) => <div key={event.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"><span className="font-medium">{readable(event.event_type)}</span><span className="text-muted-foreground">{String((event.details as Record<string,unknown>)?.file_name ?? (event.details as Record<string,unknown>)?.name ?? "Resource record")} · {new Date(event.created_at).toLocaleString()}</span></div>)}</div> : <p className="text-xs text-muted-foreground">No activity recorded yet.</p>}</section>
      </div>
    </div>
    {historyTarget && <div className="rounded-lg border bg-card p-4"><div className="mb-3 flex items-center justify-between"><h3 className="text-sm font-semibold">Version history · {historyTarget.title}</h3><button type="button" onClick={() => setHistoryTarget(null)} className="rounded-md border p-1.5"><X className="size-4" /></button></div><div className="space-y-2">{[{id:"current",version_no:historyTarget.version_no,file_name:historyTarget.file_name ?? historyTarget.title,storage_path:historyTarget.storage_path,created_at:historyTarget.updated_at,change_note:"Current version"},...versions].map((version) => <div key={version.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3"><span className="text-sm">v{version.version_no} · {version.file_name} <span className="text-xs text-muted-foreground">· {version.change_note ?? ""}</span></span><button type="button" onClick={() => void downloadDocument(historyTarget,version.storage_path)} className="rounded-md border p-2"><Download className="size-4" /></button></div>)}</div></div>}
  </div>;
}
