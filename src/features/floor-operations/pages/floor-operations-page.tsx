import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Activity, Building2, CalendarDays, CheckCircle2, DoorOpen, Map, Pencil, Plus, RefreshCw,
  Search, Trash2, Users, Wrench, X,
} from "lucide-react";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase/client";
import { useConfirmDialog } from "@/components/ui/confirm-dialog-provider";

/* eslint-disable @typescript-eslint/no-explicit-any -- Supabase custom-schema rows are dynamically shaped. */

type Row = Record<string, any>;
type Building = Row & { id: string; building_code: string; name: string };
type Floor = Row & { id: string; building_id: string; name: string; floor_number: number; map_columns: number; map_rows: number };
type Room = Row & { id: string; floor_id: string; room_number: string; name: string; room_type: string; capacity: number; status: string; map_x: number; map_y: number; map_width: number; map_height: number };
type Routine = Row & { id: string; class_id: string; section_id: string | null; subject_id: string; staff_id: string | null; weekday: number; period_no: number; starts_at: string; ends_at: string };
type Allocation = Row & { id: string; room_id: string; routine_id: string; weekday: number; period_no: number; starts_at: string; ends_at: string };

const db = (schema: string, table: string) => (supabase as any).schema(schema).from(table);
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const ROOM_TYPES = [
  ["classroom", "Classroom"], ["science_lab", "Science Lab"], ["computer_lab", "Computer Lab"],
  ["library", "Library"], ["office", "Office"], ["auditorium", "Auditorium"],
  ["meeting", "Meeting Room"], ["washroom", "Washroom"], ["other", "Other"],
];
const EMPTY_ROOM = { room_number: "", name: "", room_type: "classroom", capacity: "40", status: "active", map_x: "1", map_y: "1", map_width: "1", map_height: "1", notes: "" };

function localSchoolClock() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date());
  const day = parts.find((part) => part.type === "weekday")?.value ?? "Sun";
  const hour = parts.find((part) => part.type === "hour")?.value ?? "00";
  const minute = parts.find((part) => part.type === "minute")?.value ?? "00";
  const dayIndex = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(day);
  return { weekday: dayIndex < 0 ? 0 : dayIndex, time: hour + ":" + minute, dayLabel: WEEKDAYS[dayIndex < 0 ? 0 : dayIndex] };
}

function formatTime(value?: string | null) {
  if (!value) return "—";
  const [hourText, minuteText] = value.split(":");
  const hour = Number(hourText);
  const suffix = hour >= 12 ? "PM" : "AM";
  return String(hour % 12 || 12).padStart(2, "0") + ":" + (minuteText ?? "00") + " " + suffix;
}

function Stat({ label, value, detail, icon: Icon }: { label: string; value: number; detail: string; icon: typeof Building2 }) {
  return <article className="rounded-lg border bg-card p-4">
    <div className="flex items-center justify-between gap-2"><p className="text-xs font-medium text-muted-foreground">{label}</p><span className="grid size-8 place-items-center rounded-md bg-muted"><Icon className="size-4" /></span></div>
    <p className="mt-3 text-2xl font-semibold tabular-nums">{value.toLocaleString()}</p>
    <p className="mt-1 text-[11px] text-muted-foreground">{detail}</p>
  </article>;
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    occupied: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300",
    available: "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-300",
    scheduled: "border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-900 dark:bg-violet-950/40 dark:text-violet-300",
    maintenance: "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300",
    closed: "border-border bg-muted text-muted-foreground",
  };
  return <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-medium capitalize ${styles[status] ?? styles.available}`}>{status}</span>;
}

export default function FloorOperationsPage({ schoolId, pageSlug }: { schoolId: string; pageSlug: string }) {
  const confirmDialog = useConfirmDialog();
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [floors, setFloors] = useState<Floor[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [allocations, setAllocations] = useState<Allocation[]>([]);
  const [classes, setClasses] = useState<Row[]>([]);
  const [sections, setSections] = useState<Row[]>([]);
  const [subjects, setSubjects] = useState<Row[]>([]);
  const [staff, setStaff] = useState<Row[]>([]);
  const [selectedBuildingId, setSelectedBuildingId] = useState("");
  const [selectedFloorId, setSelectedFloorId] = useState("");
  const [selectedRoomId, setSelectedRoomId] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [nowClock, setNowClock] = useState(localSchoolClock);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showBuildingForm, setShowBuildingForm] = useState(false);
  const [showFloorForm, setShowFloorForm] = useState(false);
  const [buildingDraft, setBuildingDraft] = useState({ building_code: "", name: "", building_type: "academic", address: "" });
  const [floorDraft, setFloorDraft] = useState({ name: "", floor_number: "0", map_columns: "6", map_rows: "5" });
  const [roomDraft, setRoomDraft] = useState({ ...EMPTY_ROOM });
  const [editingRoomId, setEditingRoomId] = useState("");
  const [routineId, setRoutineId] = useState("");
  const [allocationRoomId, setAllocationRoomId] = useState("");

  const load = useCallback(async () => {
    if (!schoolId) return;
    setLoading(true); setError("");
    try {
      const results = await Promise.all([
        db("operations", "buildings").select("*").eq("school_id", schoolId).order("name"),
        db("operations", "floors").select("*").eq("school_id", schoolId).order("floor_number"),
        db("operations", "rooms").select("*").eq("school_id", schoolId).order("room_number"),
        db("operations", "room_allocations").select("*").eq("school_id", schoolId),
        db("academics", "class_routines").select("*").eq("school_id", schoolId),
        db("academics", "classes").select("id,name").eq("school_id", schoolId),
        db("academics", "sections").select("id,class_id,name").eq("school_id", schoolId),
        db("academics", "subjects").select("id,name").eq("school_id", schoolId),
        db("people", "staff").select("id,full_name,employee_code,status").eq("school_id", schoolId),
      ]);
      const failed = results.find((result) => result.error);
      if (failed?.error) throw failed.error;
      setBuildings(results[0].data ?? []);
      setFloors(results[1].data ?? []);
      setRooms(results[2].data ?? []);
      setAllocations(results[3].data ?? []);
      setRoutines(results[4].data ?? []);
      setClasses(results[5].data ?? []);
      setSections(results[6].data ?? []);
      setSubjects(results[7].data ?? []);
      setStaff(results[8].data ?? []);
      setSelectedBuildingId((current) => current || results[0].data?.[0]?.id || "");
      setSelectedFloorId((current) => current || results[1].data?.[0]?.id || "");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load Floor Operations.");
    } finally { setLoading(false); }
  }, [schoolId]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- load performs the asynchronous workspace query.
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const timer = window.setInterval(() => setNowClock(localSchoolClock()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const selectedBuilding = buildings.find((building) => building.id === selectedBuildingId) ?? buildings[0];
  const buildingFloors = floors.filter((floor) => floor.building_id === selectedBuilding?.id).sort((a, b) => a.floor_number - b.floor_number);
  const selectedFloor = buildingFloors.find((floor) => floor.id === selectedFloorId) ?? buildingFloors[0];
  const floorRooms = rooms.filter((room) => room.floor_id === selectedFloor?.id);
  const selectedRoom = floorRooms.find((room) => room.id === selectedRoomId) ?? null;
  const runningAllocations = allocations.filter((allocation) => rooms.some((room) => room.id === allocation.room_id && room.status === "active") && allocation.weekday === nowClock.weekday && allocation.starts_at.slice(0, 5) <= nowClock.time && allocation.ends_at.slice(0, 5) > nowClock.time);
  const scheduledAllocations = allocations.filter((allocation) => rooms.some((room) => room.id === allocation.room_id && room.status === "active") && allocation.weekday === nowClock.weekday && allocation.starts_at.slice(0, 5) > nowClock.time);
  const roomStatus = (room: Room) => {
    if (room.status === "maintenance") return "maintenance";
    if (room.status === "closed") return "closed";
    if (runningAllocations.some((allocation) => allocation.room_id === room.id)) return "occupied";
    if (scheduledAllocations.some((allocation) => allocation.room_id === room.id)) return "scheduled";
    return "available";
  };
  const routineForAllocation = (allocation: Allocation) => routines.find((routine) => routine.id === allocation.routine_id);
  const classLabel = (routine?: Routine) => classes.find((item) => item.id === routine?.class_id)?.name ?? "Class";
  const sectionLabel = (routine?: Routine) => sections.find((item) => item.id === routine?.section_id)?.name ?? "";
  const subjectLabel = (routine?: Routine) => subjects.find((item) => item.id === routine?.subject_id)?.name ?? "Subject";
  const teacherLabel = (routine?: Routine) => staff.find((item) => item.id === routine?.staff_id)?.full_name ?? "Teacher not assigned";
  const roomAllocation = (roomId: string) => allocations.find((allocation) => allocation.room_id === roomId && allocation.weekday === nowClock.weekday && allocation.starts_at.slice(0, 5) <= nowClock.time && allocation.ends_at.slice(0, 5) > nowClock.time);
  const availableRoutines = routines.filter((routine) => !allocations.some((allocation) => allocation.routine_id === routine.id));
  const filteredRooms = rooms.filter((room) => {
    const query = search.trim().toLowerCase();
    return !query || [room.room_number, room.name, room.room_type, room.status].some((value) => String(value ?? "").toLowerCase().includes(query));
  });

  async function saveBuilding(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    const { data, error: saveError } = await db("operations", "buildings").insert({ ...buildingDraft, school_id: schoolId, building_code: buildingDraft.building_code.trim().toUpperCase(), name: buildingDraft.name.trim() }).select("id").single();
    setSaving(false);
    if (saveError) { setError(saveError.message); return; }
    setBuildingDraft({ building_code: "", name: "", building_type: "academic", address: "" }); setShowBuildingForm(false); setNotice("Building created."); await load();
    if (data?.id) setSelectedBuildingId(data.id);
  }

  async function saveFloor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!selectedBuilding) { setError("Create a building first."); return; }
    setSaving(true); setError(""); setNotice("");
    const { data, error: saveError } = await db("operations", "floors").insert({
      school_id: schoolId, building_id: selectedBuilding.id, name: floorDraft.name.trim(),
      floor_number: Number(floorDraft.floor_number), map_columns: Number(floorDraft.map_columns), map_rows: Number(floorDraft.map_rows),
    }).select("id").single();
    setSaving(false);
    if (saveError) { setError(saveError.message); return; }
    setFloorDraft({ name: "", floor_number: "0", map_columns: "6", map_rows: "5" }); setShowFloorForm(false); setNotice("Floor created."); await load();
    if (data?.id) setSelectedFloorId(data.id);
  }

  function startRoomEdit(room?: Room) {
    setEditingRoomId(room?.id ?? "");
    setSelectedRoomId(room?.id ?? "");
    setRoomDraft(room ? {
      room_number: room.room_number, name: room.name, room_type: room.room_type, capacity: String(room.capacity),
      status: room.status, map_x: String(room.map_x), map_y: String(room.map_y), map_width: String(room.map_width),
      map_height: String(room.map_height), notes: room.notes ?? "",
    } : { ...EMPTY_ROOM });
  }

  async function saveRoom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!selectedFloor) { setError("Create a building and floor first."); return; }
    if (Number(roomDraft.map_x) + Number(roomDraft.map_width) - 1 > selectedFloor.map_columns || Number(roomDraft.map_y) + Number(roomDraft.map_height) - 1 > selectedFloor.map_rows) {
      setError("Room dimensions must fit inside the selected floor map."); return;
    }
    setSaving(true); setError(""); setNotice("");
    const payload = {
      school_id: schoolId, floor_id: selectedFloor.id, room_number: roomDraft.room_number.trim(),
      name: roomDraft.name.trim(), room_type: roomDraft.room_type, capacity: Number(roomDraft.capacity),
      status: roomDraft.status, map_x: Number(roomDraft.map_x), map_y: Number(roomDraft.map_y),
      map_width: Number(roomDraft.map_width), map_height: Number(roomDraft.map_height), notes: roomDraft.notes.trim() || null,
    };
    const query = editingRoomId
      ? db("operations", "rooms").update(payload).eq("school_id", schoolId).eq("id", editingRoomId)
      : db("operations", "rooms").insert(payload);
    const { error: saveError } = await query;
    setSaving(false);
    if (saveError) { setError(saveError.message); return; }
    setNotice(editingRoomId ? "Room updated." : "Room created."); setEditingRoomId(""); setRoomDraft({ ...EMPTY_ROOM }); await load();
  }

  async function removeRoom(room: Room) {
    if (!(await confirmDialog({title:"Delete room?",message:`Delete room ${room.room_number}? Its room allocations will also be removed.`,confirmLabel:"Delete room",destructive:true}))) return;
    const { error: deleteError } = await db("operations", "rooms").delete().eq("school_id", schoolId).eq("id", room.id);
    if (deleteError) setError(deleteError.message); else { setSelectedRoomId(""); setNotice("Room deleted."); await load(); }
  }

  async function saveAllocation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!routineId || !allocationRoomId) { setError("Choose a class routine and room."); return; }
    setSaving(true); setError(""); setNotice("");
    const { error: saveError } = await db("operations", "room_allocations").insert({ school_id: schoolId, room_id: allocationRoomId, routine_id: routineId });
    setSaving(false);
    if (saveError) { setError(saveError.message); return; }
    setRoutineId(""); setNotice("Room allocated to the class routine."); await load();
  }

  async function removeAllocation(allocation: Allocation) {
    if (!(await confirmDialog({title:"Remove room allocation?",message:"This room will no longer be assigned to the selected class routine.",confirmLabel:"Remove allocation",destructive:true}))) return;
    const { error: deleteError } = await db("operations", "room_allocations").delete().eq("school_id", schoolId).eq("id", allocation.id);
    if (deleteError) setError(deleteError.message); else { setNotice("Room allocation removed."); await load(); }
  }

  async function setRoomStatus(room: Room, status: string) {
    const { error: updateError } = await db("operations", "rooms").update({ status }).eq("school_id", schoolId).eq("id", room.id);
    if (updateError) setError(updateError.message); else { setNotice(`${room.room_number} status updated.`); await load(); }
  }

  const titleMap: Record<string, string> = {
    overview: "Floor Operations", "school-map": "Interactive School Map", "buildings-floors": "Buildings & Floors",
    rooms: "Room Directory", "room-allocation": "Room Allocation", "live-operations": "Live Classroom Operations",
    maintenance: "Maintenance", reports: "Space Utilization Reports", settings: "Floor Operations Settings",
  };
  const title = titleMap[pageSlug] ?? "Floor Operations";
  const pageLinks = [
    ["overview", "Overview"], ["school-map", "School Map"], ["buildings-floors", "Buildings & Floors"],
    ["rooms", "Rooms"], ["room-allocation", "Room Allocation"], ["live-operations", "Live Operations"],
    ["maintenance", "Maintenance"], ["reports", "Reports"], ["settings", "Settings"],
  ];

  const roomMap = (compact = false) => <div className="rounded-lg border bg-card p-3 sm:p-4">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <div><h3 className="text-sm font-semibold">{selectedBuilding?.name ?? "School building"} · {selectedFloor?.name ?? "Select a floor"}</h3><p className="mt-1 text-xs text-muted-foreground">{floorRooms.length} rooms mapped · Click a room to inspect it</p></div>
      {!compact && <div className="flex flex-wrap gap-2 text-[10px]"><StatusBadge status="occupied" /><StatusBadge status="available" /><StatusBadge status="scheduled" /><StatusBadge status="maintenance" /></div>}
    </div>
    {buildingFloors.length > 0 && <div className="mb-3 flex flex-wrap gap-1.5">{buildingFloors.map((floor) => <button key={floor.id} type="button" onClick={() => { setSelectedFloorId(floor.id); setSelectedRoomId(""); }} className={`rounded-md border px-3 py-1.5 text-xs ${selectedFloor?.id === floor.id ? "border-primary bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:bg-muted"}`}>{floor.name}</button>)}</div>}
    {floorRooms.length ? <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${selectedFloor?.map_columns ?? 6}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${selectedFloor?.map_rows ?? 5}, minmax(${compact ? "48px" : "72px"}, auto))` }}>
      {floorRooms.map((room) => {
        const status = roomStatus(room);
        const active = selectedRoomId === room.id;
        const classesForStatus: Record<string, string> = {
          occupied: "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200",
          available: "border-blue-300 bg-blue-50 text-blue-900 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-200",
          scheduled: "border-violet-300 bg-violet-50 text-violet-900 dark:border-violet-900 dark:bg-violet-950/40 dark:text-violet-200",
          maintenance: "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200",
          closed: "border-border bg-muted text-muted-foreground",
        };
        const allocation = roomAllocation(room.id);
        const routine = allocation ? routineForAllocation(allocation) : undefined;
        return <button key={room.id} type="button" onClick={() => setSelectedRoomId(room.id)} className={`flex min-w-0 flex-col items-start justify-center overflow-hidden rounded-md border p-2 text-left transition hover:-translate-y-0.5 hover:shadow-sm ${classesForStatus[status]} ${active ? "ring-2 ring-primary ring-offset-2 ring-offset-background" : ""}`} style={{ gridColumn: `${room.map_x} / span ${room.map_width}`, gridRow: `${room.map_y} / span ${room.map_height}` }}>
          <span className="truncate text-xs font-semibold">{room.room_number}</span>
          {!compact && <span className="mt-0.5 w-full truncate text-[10px] opacity-80">{routine ? classLabel(routine) + (sectionLabel(routine) ? " · " + sectionLabel(routine) : "") : room.name}</span>}
          <span className="mt-1 text-[9px] capitalize opacity-70">{status}</span>
        </button>;
      })}
    </div> : <div className="rounded-md border border-dashed px-4 py-12 text-center"><Map className="mx-auto size-7 text-muted-foreground" /><p className="mt-3 text-sm font-medium">This floor has no rooms yet</p><p className="mt-1 text-xs text-muted-foreground">Add rooms to start building your interactive school map.</p><button type="button" onClick={() => startRoomEdit()} className="mt-4 inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-xs font-medium text-primary-foreground"><Plus className="size-3.5" />Add first room</button></div>}
  </div>;

  const roomEditor = <form onSubmit={(event) => void saveRoom(event)} className="space-y-3 rounded-lg border bg-card p-4">
    <div className="flex items-center justify-between gap-2"><div><h3 className="text-sm font-semibold">{editingRoomId ? "Edit room" : "Add room"}</h3><p className="mt-1 text-xs text-muted-foreground">Room position controls its location on the floor map.</p></div><button type="button" onClick={() => { setEditingRoomId(""); setRoomDraft({ ...EMPTY_ROOM }); }} className="rounded-md p-1.5 text-muted-foreground hover:bg-muted" aria-label="Reset room form"><X className="size-4" /></button></div>
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="text-xs">Room number<input required maxLength={24} value={roomDraft.room_number} onChange={(event) => setRoomDraft({ ...roomDraft, room_number: event.target.value })} className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" placeholder="201" /></label>
      <label className="text-xs">Room name<input required maxLength={120} value={roomDraft.name} onChange={(event) => setRoomDraft({ ...roomDraft, name: event.target.value })} className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" placeholder="Classroom 201" /></label>
      <label className="text-xs">Room type<select value={roomDraft.room_type} onChange={(event) => setRoomDraft({ ...roomDraft, room_type: event.target.value })} className="mt-1 h-9 w-full rounded-md border bg-background px-2 text-sm">{ROOM_TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label className="text-xs">Capacity<input type="number" min="0" max="5000" value={roomDraft.capacity} onChange={(event) => setRoomDraft({ ...roomDraft, capacity: event.target.value })} className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" /></label>
      <label className="text-xs">Map column (X)<input type="number" min="1" max={selectedFloor?.map_columns ?? 16} value={roomDraft.map_x} onChange={(event) => setRoomDraft({ ...roomDraft, map_x: event.target.value })} className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" /></label>
      <label className="text-xs">Map row (Y)<input type="number" min="1" max={selectedFloor?.map_rows ?? 16} value={roomDraft.map_y} onChange={(event) => setRoomDraft({ ...roomDraft, map_y: event.target.value })} className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" /></label>
      <label className="text-xs">Width (cells)<input type="number" min="1" max={selectedFloor?.map_columns ?? 16} value={roomDraft.map_width} onChange={(event) => setRoomDraft({ ...roomDraft, map_width: event.target.value })} className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" /></label>
      <label className="text-xs">Height (cells)<input type="number" min="1" max={selectedFloor?.map_rows ?? 16} value={roomDraft.map_height} onChange={(event) => setRoomDraft({ ...roomDraft, map_height: event.target.value })} className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" /></label>
    </div>
    <label className="block text-xs">Status<select value={roomDraft.status} onChange={(event) => setRoomDraft({ ...roomDraft, status: event.target.value })} className="mt-1 h-9 w-full rounded-md border bg-background px-2 text-sm"><option value="active">Active</option><option value="maintenance">Maintenance</option><option value="closed">Closed</option></select></label>
    <label className="block text-xs">Notes<textarea value={roomDraft.notes} onChange={(event) => setRoomDraft({ ...roomDraft, notes: event.target.value })} rows={2} className="mt-1 w-full rounded-md border bg-background p-2 text-sm" /></label>
    <button disabled={saving} className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground disabled:opacity-60"><Plus className="size-4" />{saving ? "Saving..." : editingRoomId ? "Save room" : "Create room"}</button>
  </form>;

  const buildingFloorForms = <>
    {showBuildingForm && <form onSubmit={(event) => void saveBuilding(event)} className="mb-4 grid gap-3 rounded-lg border bg-card p-4 sm:grid-cols-2">
      <label className="text-xs">Building code<input required maxLength={24} value={buildingDraft.building_code} onChange={(event) => setBuildingDraft({ ...buildingDraft, building_code: event.target.value })} className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" placeholder="BLD-A" /></label>
      <label className="text-xs">Building name<input required maxLength={120} value={buildingDraft.name} onChange={(event) => setBuildingDraft({ ...buildingDraft, name: event.target.value })} className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" placeholder="Main Academic Building" /></label>
      <label className="text-xs">Building type<select value={buildingDraft.building_type} onChange={(event) => setBuildingDraft({ ...buildingDraft, building_type: event.target.value })} className="mt-1 h-9 w-full rounded-md border bg-background px-2 text-sm"><option value="academic">Academic</option><option value="administrative">Administrative</option><option value="residential">Residential</option><option value="sports">Sports</option><option value="other">Other</option></select></label>
      <label className="text-xs">Address<input value={buildingDraft.address} onChange={(event) => setBuildingDraft({ ...buildingDraft, address: event.target.value })} className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" /></label>
      <div className="sm:col-span-2 flex justify-end gap-2"><button type="button" onClick={() => setShowBuildingForm(false)} className="rounded-md border px-3 py-2 text-xs">Cancel</button><button disabled={saving} className="rounded-md bg-primary px-3 py-2 text-xs font-medium text-primary-foreground">Save building</button></div>
    </form>}
    {showFloorForm && <form onSubmit={(event) => void saveFloor(event)} className="mb-4 grid gap-3 rounded-lg border bg-card p-4 sm:grid-cols-2">
      <label className="text-xs">Floor name<input required value={floorDraft.name} onChange={(event) => setFloorDraft({ ...floorDraft, name: event.target.value })} className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" placeholder="Ground Floor" /></label>
      <label className="text-xs">Floor number<input required type="number" min="-2" max="50" value={floorDraft.floor_number} onChange={(event) => setFloorDraft({ ...floorDraft, floor_number: event.target.value })} className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" /></label>
      <label className="text-xs">Map columns<input type="number" min="2" max="16" value={floorDraft.map_columns} onChange={(event) => setFloorDraft({ ...floorDraft, map_columns: event.target.value })} className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" /></label>
      <label className="text-xs">Map rows<input type="number" min="2" max="16" value={floorDraft.map_rows} onChange={(event) => setFloorDraft({ ...floorDraft, map_rows: event.target.value })} className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" /></label>
      <div className="sm:col-span-2 flex justify-end gap-2"><button type="button" onClick={() => setShowFloorForm(false)} className="rounded-md border px-3 py-2 text-xs">Cancel</button><button disabled={saving} className="rounded-md bg-primary px-3 py-2 text-xs font-medium text-primary-foreground">Save floor</button></div>
    </form>}
  </>;

  const selectedRoomAllocation = selectedRoom?.status === "active" ? roomAllocation(selectedRoom.id) : undefined;
  const selectedRoutine = selectedRoomAllocation ? routineForAllocation(selectedRoomAllocation) : undefined;
  const currentRoomDetails = selectedRoom && <section className="rounded-lg border bg-card p-4">
    <div className="flex items-start justify-between gap-2"><div><p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Selected room</p><h3 className="mt-1 text-lg font-semibold">{selectedRoom.room_number} · {selectedRoom.name}</h3></div><StatusBadge status={roomStatus(selectedRoom)} /></div>
    <dl className="mt-4 grid grid-cols-2 gap-3 text-xs"><div><dt className="text-muted-foreground">Room type</dt><dd className="mt-1 font-medium">{ROOM_TYPES.find(([value]) => value === selectedRoom.room_type)?.[1] ?? selectedRoom.room_type}</dd></div><div><dt className="text-muted-foreground">Capacity</dt><dd className="mt-1 font-medium">{selectedRoom.capacity || "Not set"}</dd></div></dl>
    {selectedRoutine ? <div className="mt-4 rounded-md bg-muted/60 p-3"><p className="text-[10px] font-medium uppercase text-muted-foreground">Running now</p><p className="mt-1 text-sm font-semibold">{classLabel(selectedRoutine)}{sectionLabel(selectedRoutine) ? " · " + sectionLabel(selectedRoutine) : ""}</p><p className="mt-1 text-xs text-muted-foreground">{subjectLabel(selectedRoutine)} · {teacherLabel(selectedRoutine)}</p><p className="mt-1 text-xs text-muted-foreground">{formatTime(selectedRoutine.starts_at)}–{formatTime(selectedRoutine.ends_at)}</p></div> : <p className="mt-4 rounded-md bg-muted/60 p-3 text-xs text-muted-foreground">No class is running in this room at the current time.</p>}
    <div className="mt-4 flex flex-wrap gap-2"><button type="button" onClick={() => startRoomEdit(selectedRoom)} className="inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs hover:bg-muted"><Pencil className="size-3.5" />Edit room</button><button type="button" onClick={() => void setRoomStatus(selectedRoom, selectedRoom.status === "maintenance" ? "active" : "maintenance")} className="inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs hover:bg-muted"><Wrench className="size-3.5" />{selectedRoom.status === "maintenance" ? "Mark operational" : "Maintenance"}</button><button type="button" onClick={() => void removeRoom(selectedRoom)} className="inline-flex items-center gap-1.5 rounded-md border border-destructive/30 px-3 py-2 text-xs text-destructive hover:bg-destructive/5"><Trash2 className="size-3.5" />Delete</button></div>
  </section>;

  const header = <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-medium text-muted-foreground">SCHOOL FACILITIES / OPERATIONS</p><h2 className="mt-1 text-2xl font-semibold tracking-tight">{title}</h2><p className="mt-1 max-w-2xl text-sm text-muted-foreground">Manage buildings, floor plans, classroom assignments and live school-space usage.</p></div><button type="button" onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-md border bg-background px-3 py-2 text-xs hover:bg-muted disabled:opacity-50"><RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />Refresh</button></div>;

  return <div className="space-y-5">
    {header}
    <nav className="flex gap-1 overflow-x-auto border-b pb-2" aria-label="Floor Operations pages">{pageLinks.map(([slug, label]) => <Link key={slug} to={`/app?module=floor-operations&page=${slug}`} className={`shrink-0 rounded-md px-3 py-2 text-xs ${pageSlug === slug ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}>{label}</Link>)}</nav>
    {error && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">{error}</p>}
    {notice && <p role="status" className="rounded-md border bg-muted p-3 text-xs">{notice}</p>}
    {loading ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[1,2,3,4].map((item) => <div key={item} className="h-24 animate-pulse rounded-lg bg-muted" />)}</div> : <>
      {pageSlug === "overview" && <>
        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Stat label="Total rooms" value={rooms.length} detail={buildings.length + " buildings · " + floors.length + " floors"} icon={DoorOpen} />
          <Stat label="Running classes" value={runningAllocations.length} detail={nowClock.dayLabel + " · " + nowClock.time + " (Dhaka)" } icon={Activity} />
          <Stat label="Teachers on duty" value={new Set(runningAllocations.map((allocation) => routineForAllocation(allocation)?.staff_id).filter(Boolean)).size} detail="Based on active timetable slots" icon={Users} />
          <Stat label="Available rooms" value={rooms.filter((room) => roomStatus(room) === "available").length} detail={rooms.filter((room) => roomStatus(room) === "occupied").length + " occupied right now"} icon={CheckCircle2} />
        </section>
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(280px,0.8fr)]">
          <div className="space-y-3"><div className="flex flex-wrap gap-2"><select value={selectedBuilding?.id ?? ""} onChange={(event) => { setSelectedBuildingId(event.target.value); setSelectedFloorId(""); setSelectedRoomId(""); }} className="h-9 rounded-md border bg-background px-3 text-xs"><option value="">Select building</option>{buildings.map((building) => <option key={building.id} value={building.id}>{building.name}</option>)}</select><select value={selectedFloor?.id ?? ""} onChange={(event) => { setSelectedFloorId(event.target.value); setSelectedRoomId(""); }} className="h-9 rounded-md border bg-background px-3 text-xs"><option value="">Select floor</option>{buildingFloors.map((floor) => <option key={floor.id} value={floor.id}>{floor.name}</option>)}</select></div>{roomMap(true)}</div>
          <div className="space-y-3">{currentRoomDetails ?? <div className="rounded-lg border border-dashed p-6 text-center"><Map className="mx-auto size-7 text-muted-foreground" /><p className="mt-2 text-sm font-medium">Select a room</p><p className="mt-1 text-xs text-muted-foreground">Room details and live class information will appear here.</p></div>}<section className="rounded-lg border bg-card p-4"><h3 className="text-sm font-semibold">Building snapshot</h3>{buildings.length ? buildings.map((building) => <div key={building.id} className="mt-3 flex items-center justify-between gap-2 text-xs"><span className="truncate">{building.name}</span><span className="text-muted-foreground">{floors.filter((floor) => floor.building_id === building.id).length} floors</span></div>) : <p className="mt-2 text-xs text-muted-foreground">No buildings configured yet.</p>}</section></div>
        </div>
      </>}
      {pageSlug === "school-map" && <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]"><div className="space-y-3"><div className="flex flex-wrap gap-2"><select value={selectedBuilding?.id ?? ""} onChange={(event) => { setSelectedBuildingId(event.target.value); setSelectedFloorId(""); setSelectedRoomId(""); }} className="h-9 rounded-md border bg-background px-3 text-xs"><option value="">Select building</option>{buildings.map((building) => <option key={building.id} value={building.id}>{building.name}</option>)}</select><select value={selectedFloor?.id ?? ""} onChange={(event) => { setSelectedFloorId(event.target.value); setSelectedRoomId(""); }} className="h-9 rounded-md border bg-background px-3 text-xs"><option value="">Select floor</option>{buildingFloors.map((floor) => <option key={floor.id} value={floor.id}>{floor.name}</option>)}</select><button type="button" onClick={() => startRoomEdit()} className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-xs font-medium text-primary-foreground"><Plus className="size-3.5" />Add room</button></div>{roomMap()}</div><div className="space-y-3">{currentRoomDetails}{roomEditor}</div></div>}
      {pageSlug === "buildings-floors" && <section className="rounded-lg border bg-card p-4"><div className="mb-4 flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-sm font-semibold">Buildings & floors</h3><p className="mt-1 text-xs text-muted-foreground">Create the school's physical building structure.</p></div><div className="flex gap-2"><button type="button" onClick={() => { setShowBuildingForm(!showBuildingForm); setShowFloorForm(false); }} className="inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs"><Plus className="size-3.5" />Building</button><button type="button" disabled={!selectedBuilding} onClick={() => { setShowFloorForm(!showFloorForm); setShowBuildingForm(false); }} className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-xs text-primary-foreground disabled:opacity-50"><Plus className="size-3.5" />Floor</button></div></div><div className="mb-4 max-w-sm"><label className="text-xs">Selected building<select value={selectedBuilding?.id ?? ""} onChange={(event) => setSelectedBuildingId(event.target.value)} className="mt-1 h-9 w-full rounded-md border bg-background px-2 text-sm"><option value="">Choose building</option>{buildings.map((building) => <option key={building.id} value={building.id}>{building.name}</option>)}</select></label></div>{buildingFloorForms}{buildings.length ? buildings.map((building) => <article key={building.id} className="border-t py-4"><div className="flex items-center justify-between gap-3"><div className="flex items-center gap-3"><span className="grid size-9 place-items-center rounded-md bg-muted"><Building2 className="size-4" /></span><div><h4 className="text-sm font-semibold">{building.name}</h4><p className="text-xs text-muted-foreground">{building.building_code} · {building.building_type}</p></div></div><span className="text-xs text-muted-foreground">{floors.filter((floor) => floor.building_id === building.id).length} floors</span></div><div className="mt-3 flex flex-wrap gap-2">{floors.filter((floor) => floor.building_id === building.id).map((floor) => <button key={floor.id} type="button" onClick={() => { setSelectedBuildingId(building.id); setSelectedFloorId(floor.id); setSelectedRoomId(""); }} className="rounded-md border px-3 py-2 text-xs hover:bg-muted">{floor.name} · Level {floor.floor_number}</button>)}</div></article>) : <p className="py-10 text-center text-xs text-muted-foreground">No buildings yet. Create the first building to begin.</p>}</section>}
      {pageSlug === "rooms" && <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(300px,0.8fr)]"><section className="rounded-lg border bg-card"><div className="flex flex-wrap items-center justify-between gap-3 border-b p-4"><div><h3 className="text-sm font-semibold">Room directory</h3><p className="mt-1 text-xs text-muted-foreground">{rooms.length} registered rooms</p></div><div className="relative"><Search className="absolute left-2.5 top-2.5 size-3.5 text-muted-foreground" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search rooms" className="h-8 w-40 rounded-md border bg-background pl-8 pr-2 text-xs" /></div></div><div className="divide-y">{filteredRooms.map((room) => <button key={room.id} type="button" onClick={() => { setSelectedBuildingId(floors.find((floor) => floor.id === room.floor_id)?.building_id ?? ""); setSelectedFloorId(room.floor_id); setSelectedRoomId(room.id); }} className="flex w-full items-center justify-between gap-3 p-4 text-left hover:bg-muted/40"><div className="min-w-0"><p className="truncate text-sm font-medium">{room.room_number} · {room.name}</p><p className="mt-1 text-xs text-muted-foreground">{buildings.find((building) => building.id === floors.find((floor) => floor.id === room.floor_id)?.building_id)?.name ?? "Building"} / {floors.find((floor) => floor.id === room.floor_id)?.name ?? "Floor"} · Capacity {room.capacity || "—"}</p></div><StatusBadge status={roomStatus(room)} /></button>)}{filteredRooms.length === 0 && <p className="p-8 text-center text-xs text-muted-foreground">No rooms match this search.</p>}</div></section><div className="space-y-3">{currentRoomDetails}<div className="flex justify-end"><button type="button" onClick={() => startRoomEdit()} className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-xs text-primary-foreground"><Plus className="size-3.5" />Add room</button></div>{roomEditor}</div></div>}
      {pageSlug === "room-allocation" && <div className="grid gap-4 xl:grid-cols-[minmax(300px,0.75fr)_minmax(0,1.25fr)]"><form onSubmit={(event) => void saveAllocation(event)} className="space-y-3 rounded-lg border bg-card p-4"><div><h3 className="text-sm font-semibold">Allocate a room</h3><p className="mt-1 text-xs text-muted-foreground">Link an existing Academic timetable entry to a physical room.</p></div><label className="block text-xs">Class routine<select required value={routineId} onChange={(event) => setRoutineId(event.target.value)} className="mt-1 h-10 w-full rounded-md border bg-background px-2 text-sm"><option value="">Select class routine</option>{availableRoutines.map((routine) => <option key={routine.id} value={routine.id}>{classLabel(routine)}{sectionLabel(routine) ? " · " + sectionLabel(routine) : ""} · {subjectLabel(routine)} · {WEEKDAYS[routine.weekday]} P{routine.period_no} ({formatTime(routine.starts_at)})</option>)}</select></label><label className="block text-xs">Room<select required value={allocationRoomId} onChange={(event) => setAllocationRoomId(event.target.value)} className="mt-1 h-10 w-full rounded-md border bg-background px-2 text-sm"><option value="">Select room</option>{rooms.filter((room) => room.status === "active").map((room) => <option key={room.id} value={room.id}>{room.room_number} · {room.name} — {floors.find((floor) => floor.id === room.floor_id)?.name}</option>)}</select></label><button disabled={saving || !availableRoutines.length || !rooms.length} className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground disabled:opacity-50"><Plus className="size-3.5" />Allocate room</button><p className="text-[11px] text-muted-foreground">{availableRoutines.length} timetable entries are not yet allocated.</p></form><section className="overflow-hidden rounded-lg border bg-card"><div className="border-b p-4"><h3 className="text-sm font-semibold">Room allocation schedule</h3><p className="mt-1 text-xs text-muted-foreground">Room conflicts for the same weekday and period are blocked by the database.</p></div><div className="divide-y">{allocations.map((allocation) => { const routine = routineForAllocation(allocation); const room = rooms.find((item) => item.id === allocation.room_id); return <article key={allocation.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div className="min-w-0"><p className="text-sm font-medium">{room?.room_number ?? "Room"} · {classLabel(routine)}{sectionLabel(routine) ? " / " + sectionLabel(routine) : ""}</p><p className="mt-1 text-xs text-muted-foreground">{WEEKDAYS[allocation.weekday]} · Period {allocation.period_no} · {formatTime(allocation.starts_at)}–{formatTime(allocation.ends_at)} · {subjectLabel(routine)} · {teacherLabel(routine)}</p></div><button type="button" onClick={() => void removeAllocation(allocation)} className="rounded-md border p-2 text-destructive hover:bg-destructive/5" aria-label="Remove allocation"><Trash2 className="size-3.5" /></button></article>; })}{allocations.length === 0 && <p className="p-8 text-center text-xs text-muted-foreground">No room allocations yet.</p>}</div></section></div>}
      {pageSlug === "live-operations" && <section className="rounded-lg border bg-card"><div className="flex flex-wrap items-center justify-between gap-2 border-b p-4"><div><h3 className="text-sm font-semibold">Classes running now</h3><p className="mt-1 text-xs text-muted-foreground">{nowClock.dayLabel}, {nowClock.time} · Asia/Dhaka</p></div><span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">{runningAllocations.length} active</span></div><div className="divide-y">{runningAllocations.map((allocation) => { const routine = routineForAllocation(allocation); const room = rooms.find((item) => item.id === allocation.room_id); return <article key={allocation.id} className="grid gap-2 p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-center"><div><p className="text-sm font-semibold">{classLabel(routine)}{sectionLabel(routine) ? " · " + sectionLabel(routine) : ""}</p><p className="mt-1 text-xs text-muted-foreground">{subjectLabel(routine)}</p></div><div><p className="text-xs font-medium">{room?.room_number} · {room?.name}</p><p className="mt-1 text-xs text-muted-foreground">{teacherLabel(routine)}</p></div><div className="text-xs text-muted-foreground">{formatTime(allocation.starts_at)}–{formatTime(allocation.ends_at)}</div></article>; })}{runningAllocations.length === 0 && <div className="p-10 text-center"><CalendarDays className="mx-auto size-7 text-muted-foreground" /><p className="mt-2 text-sm font-medium">No classes are running right now</p><p className="mt-1 text-xs text-muted-foreground">Add room allocations to show live classroom activity.</p></div>}</div></section>}
      {pageSlug === "maintenance" && <section className="rounded-lg border bg-card"><div className="border-b p-4"><h3 className="text-sm font-semibold">Room condition & maintenance</h3><p className="mt-1 text-xs text-muted-foreground">Temporarily remove rooms from live allocation by marking them under maintenance.</p></div><div className="divide-y">{rooms.map((room) => <article key={room.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><p className="text-sm font-medium">{room.room_number} · {room.name}</p><p className="mt-1 text-xs text-muted-foreground">{floors.find((floor) => floor.id === room.floor_id)?.name} · {buildings.find((building) => building.id === floors.find((floor) => floor.id === room.floor_id)?.building_id)?.name}</p></div><div className="flex items-center gap-2"><StatusBadge status={room.status === "active" ? roomStatus(room) : room.status} /><select value={room.status} onChange={(event) => void setRoomStatus(room, event.target.value)} className="h-8 rounded-md border bg-background px-2 text-xs"><option value="active">Operational</option><option value="maintenance">Maintenance</option><option value="closed">Closed</option></select></div></article>)}{rooms.length === 0 && <p className="p-8 text-center text-xs text-muted-foreground">No rooms to maintain yet.</p>}</div></section>}
      {pageSlug === "reports" && <section className="rounded-lg border bg-card p-4"><h3 className="text-sm font-semibold">Space utilization by floor</h3><p className="mt-1 text-xs text-muted-foreground">Occupancy is derived from the current timetable slot, not manually entered counts.</p>{floors.map((floor) => { const floorRoomSet = rooms.filter((room) => room.floor_id === floor.id); const occupied = floorRoomSet.filter((room) => roomStatus(room) === "occupied").length; const percent = floorRoomSet.length ? Math.round((occupied / floorRoomSet.length) * 100) : 0; return <div key={floor.id} className="mt-5"><div className="flex justify-between gap-3 text-xs"><span className="font-medium">{buildings.find((building) => building.id === floor.building_id)?.name} · {floor.name}</span><span className="tabular-nums text-muted-foreground">{occupied}/{floorRoomSet.length} rooms · {percent}%</span></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-all" style={{ width: percent + "%" }} /></div></div>; })}{floors.length === 0 && <p className="mt-5 text-xs text-muted-foreground">Add buildings and floors to generate utilization reports.</p>}</section>}
      {pageSlug === "settings" && <section className="max-w-2xl rounded-lg border bg-card p-5"><h3 className="text-sm font-semibold">Floor Operations settings</h3><p className="mt-1 text-xs text-muted-foreground">School clock and floor-map defaults.</p><dl className="mt-5 space-y-3 text-xs"><div className="flex justify-between gap-3"><dt className="text-muted-foreground">School timezone</dt><dd className="font-medium">Asia/Dhaka</dd></div><div className="flex justify-between gap-3"><dt className="text-muted-foreground">Map grid limit</dt><dd className="font-medium">16 × 16 cells per floor</dd></div><div className="flex justify-between gap-3"><dt className="text-muted-foreground">Occupancy source</dt><dd className="font-medium">Academic class routines + room allocations</dd></div><div className="flex justify-between gap-3"><dt className="text-muted-foreground">Tenant scope</dt><dd className="font-medium">Current school only</dd></div></dl></section>}
    </>}
  </div>;
}
