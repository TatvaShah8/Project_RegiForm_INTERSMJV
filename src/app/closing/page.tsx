import type { Metadata } from "next";
import { matchScores } from "@/lib/mongodb";
import { InaugurationMatchView } from "@/components/match/InaugurationMatchView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Closing Ceremony Live · SMJV Youth Festival 2026",
};

export default async function ClosingPage() {
  let initialData = {
    status: "upcoming" as "upcoming" | "live" | "completed",
    streamUrl: "",
    title: "Grand Closing Ceremony",
    venue: "SMJV Main Ground, Vadodara",
    dateTime: "26 Dec 2026 · Evening",
    note: "Prize distribution, championship trophies, cultural finale & vote of thanks.",
    updatedAt: null as string | null,
  };

  try {
    const col = await matchScores();
    const doc = await col.findOne({ matchKey: "special:closing" });
    if (doc) {
      initialData = {
        status: (doc.closingStatus as "upcoming" | "live" | "completed") || "upcoming",
        streamUrl: String(doc.streamUrl || ""),
        title: String(doc.title || initialData.title),
        venue: String(doc.venue || initialData.venue),
        dateTime: String(doc.dateTime || initialData.dateTime),
        note: String(doc.note || initialData.note),
        updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : null,
      };
    }
  } catch {}

  return (
    <InaugurationMatchView
      initialData={initialData}
      apiEndpoint="/api/closing"
      broadcastLabel="Closing Ceremony Broadcast"
    />
  );
}
