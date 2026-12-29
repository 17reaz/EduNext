import { useMemo, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/auth-context";
import { supabase } from "@/lib/supabase/client";

function toSlug(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
}

export default function SchoolOnboardingPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [schoolName, setSchoolName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [adminName, setAdminName] = useState(
    typeof user?.user_metadata?.full_name === "string" ? user.user_metadata.full_name : "",
  );
  const [email, setEmail] = useState(user?.email ?? "");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const generatedSlug = useMemo(() => toSlug(schoolName), [schoolName]);

  function handleSchoolNameChange(value: string) {
    setSchoolName(value);
    if (!slugEdited) setSlug(toSlug(value));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      const { data: canonicalSlug, error: slugError } = await supabase.rpc("canonicalize_school_slug", { p_value: slug });
      if (slugError) throw slugError;
      if (!canonicalSlug) throw new Error("Enter a school name that produces a valid URL slug.");
      setSlug(canonicalSlug);
      const normalizedEmail = email.trim().toLowerCase();
      const normalizedPhone = phone.trim();
      const normalizedAddress = address.trim();
      if (normalizedEmail && (normalizedEmail.length > 254 || !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(normalizedEmail))) {
        throw new Error("Enter a valid school email address (maximum 254 characters).");
      }
      if (normalizedPhone && (normalizedPhone.length > 32 || !/^\\+?[0-9][0-9 .()/-]*$/.test(normalizedPhone) || normalizedPhone.replace(/\\D/g, "").length < 7 || normalizedPhone.replace(/\\D/g, "").length > 15)) {
        throw new Error("Enter a valid phone number containing 7 to 15 digits.");
      }
      if (normalizedAddress.length > 500) throw new Error("School address must not exceed 500 characters.");
      const { data, error: rpcError } = await supabase.rpc("create_school_for_current_user", {
        p_school_name: schoolName.trim(),
        p_slug: canonicalSlug,
        p_admin_full_name: adminName.trim(),
        p_email: normalizedEmail || undefined,
        p_phone: normalizedPhone || undefined,
        p_address: normalizedAddress || undefined,
      });

      if (rpcError) throw rpcError;
      if (!data) throw new Error("School registration did not return a school ID.");
      navigate("/app", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to register the school. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-muted/30 px-4 py-10">
      <section className="mx-auto w-full max-w-2xl rounded-xl border bg-background p-6 shadow-sm sm:p-8">
        <div className="mb-8">
          <p className="text-sm font-semibold tracking-wide text-primary">EDUNEX · SCHOOL SETUP</p>
          <h1 className="mt-2 text-2xl font-semibold">Register your school</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Add your school profile and create your administrator workspace. Your signed-in account will become the school Owner.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-4">
            <h2 className="text-sm font-semibold">School profile</h2>
            <label className="block space-y-1.5 text-sm font-medium">
              School name *
              <input required maxLength={150} value={schoolName} onChange={(event) => handleSchoolNameChange(event.target.value)} className="w-full rounded-md border bg-background px-3 py-2.5 font-normal outline-none focus:ring-2 focus:ring-ring" placeholder="e.g. Model High School" />
            </label>
            <label className="block space-y-1.5 text-sm font-medium">
              School URL *
              <div className="flex items-center rounded-md border bg-background focus-within:ring-2 focus-within:ring-ring">
                <span className="border-r px-3 py-2.5 text-xs text-muted-foreground">edunex.app/</span>
                <input required maxLength={80} pattern="[a-z0-9]+(-[a-z0-9]+)*" value={slug} onChange={(event) => { setSlugEdited(true); setSlug(toSlug(event.target.value)); }} className="min-w-0 flex-1 bg-transparent px-3 py-2.5 font-normal outline-none" placeholder={generatedSlug || "school-name"} />
              </div>
              <span className="text-xs text-muted-foreground">Lowercase letters, numbers and hyphens only. Must be unique.</span>
            </label>
            <label className="block space-y-1.5 text-sm font-medium">
              School email
              <input type="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} className="w-full rounded-md border bg-background px-3 py-2.5 font-normal outline-none focus:ring-2 focus:ring-ring" placeholder="office@school.edu" />
            </label>
            <label className="block space-y-1.5 text-sm font-medium">
              Phone number
              <input type="tel" maxLength={32} value={phone} onChange={(event) => setPhone(event.target.value)} className="w-full rounded-md border bg-background px-3 py-2.5 font-normal outline-none focus:ring-2 focus:ring-ring" placeholder="+880..." />
            </label>
            <label className="block space-y-1.5 text-sm font-medium">
              School address
              <textarea rows={3} maxLength={500} value={address} onChange={(event) => setAddress(event.target.value)} className="w-full resize-y rounded-md border bg-background px-3 py-2.5 font-normal outline-none focus:ring-2 focus:ring-ring" placeholder="Full school address" />
            </label>
          </div>

          <div className="border-t pt-6">
            <h2 className="text-sm font-semibold">Administrator account</h2>
            <p className="mt-1 text-xs text-muted-foreground">This account is currently signed in and will receive the Owner role.</p>
            <div className="mt-4 space-y-4">
              <label className="block space-y-1.5 text-sm font-medium">
                Admin full name *
                <input required maxLength={120} value={adminName} onChange={(event) => setAdminName(event.target.value)} className="w-full rounded-md border bg-background px-3 py-2.5 font-normal outline-none focus:ring-2 focus:ring-ring" placeholder="Your full name" />
              </label>
              <label className="block space-y-1.5 text-sm font-medium">
                Login email
                <input readOnly value={user?.email ?? ""} className="w-full cursor-not-allowed rounded-md border bg-muted px-3 py-2.5 font-normal text-muted-foreground" />
              </label>
            </div>
          </div>

          {error && <p role="alert" className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
          <button disabled={busy || !schoolName.trim() || !slug.trim() || !adminName.trim()} type="submit" className="w-full rounded-md bg-primary px-4 py-3 text-sm font-medium text-primary-foreground disabled:cursor-not-allowed disabled:opacity-60">
            {busy ? "Registering school..." : "Create school and admin workspace"}
          </button>
        </form>
      </section>
    </main>
  );
}
