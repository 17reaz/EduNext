
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase/client";

export function App() {
  const [status, setStatus] = useState("Not tested");
  const [loading, setLoading] = useState(false);

  const testConnection = async () => {
    setLoading(true);
    setStatus("Connecting...");

    const { error } = await supabase
      .schema("core")
      .from("schools")
      .select("id")
      .limit(1);

    if (error) {
      console.error("Supabase error:", error);
      setStatus(`Connection/query failed: ${error.message}`);
    } else {
      setStatus("Supabase connected successfully!");
    }

    setLoading(false);
  };

  return (
    <div className="flex min-h-svh p-6">
      <div className="flex max-w-md min-w-0 flex-col gap-4 text-sm leading-loose">
        <div>
          <h1 className="font-medium">EduNex Project Ready!</h1>

          <p>School Management SaaS Platform - reaz</p>

          <Button
            className="mt-2"
            onClick={testConnection}
            disabled={loading}
          >
            {loading ? "Testing..." : "Test Supabase Connection"}
          </Button>

          <p className="mt-3 font-medium">
            Status: {status}
          </p>
        </div>

        <div className="font-mono text-xs text-muted-foreground">
          EduNex | React + TypeScript + Supabase
        </div>
      </div>
    </div>
  );
}

export default App;
