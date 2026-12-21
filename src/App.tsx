
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";

interface School {
  id: string;
  school_name: string;
  slug: string;
  logo_url: string | null;
  address: string | null;
  phone: string | null;
  description: string | null;
}

export default function App() {
  const [schools, setSchools] = useState<School[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchSchools() {
      const { data, error } = await supabase
        .from("school_directory")
        .select("*")
        .eq("is_published", true)
        .order("created_at", { ascending: false });

      if (error) {
        setError(error.message);
      } else {
        setSchools(data ?? []);
      }

      setLoading(false);
    }

    fetchSchools();
  }, []);

  if (loading) return <p>Loading schools...</p>;
  if (error) return <p>Error: {error}</p>;

  return (
    <main className="p-6">
      <h1 className="text-2xl font-bold">EduNex Schools</h1>

      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {schools.map((school) => (
          <article key={school.id} className="rounded-xl border p-4">
            {school.logo_url && (
              <img
                src={school.logo_url}
                alt={school.school_name}
                className="mb-3 h-16 w-16 object-contain"
              />
            )}

            <h2 className="font-semibold">{school.school_name}</h2>
            <p>{school.address}</p>
            <p>{school.phone}</p>
            <p>{school.description}</p>
          </article>
        ))}
      </div>
    </main>
  );
}
