import type { Metadata } from "next";
import { matchScores } from "@/lib/mongodb";
import { InaugurationMatchView } from "@/components/match/InaugurationMatchView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Inauguration Live · SMJV Youth Festival 2026",
};

export default async function InaugurationPage() {
  let initialData = {
    status: "upcoming" as "upcoming" | "live" | "completed",
    streamUrl: "",
    title: "Grand Inauguration Ceremony",
    venue: "SMJV Main Ground, Vadodara",
    dateTime: "24 Dec 2026 · Morning",
    note: "Welcome address, torch relay, oath ceremony & cultural showcase.",
    updatedAt: null as string | null,
  };

  try {
    const col = await matchScores();
    const doc = await col.findOne({ matchKey: "special:inauguration" });
    if (doc) {
      initialData = {
        status: (doc.inaugurationStatus as "upcoming" | "live" | "completed") || "upcoming",
        streamUrl: String(doc.streamUrl || ""),
        title: String(doc.title || initialData.title),
        venue: String(doc.venue || initialData.venue),
        dateTime: String(doc.dateTime || initialData.dateTime),
        note: String(doc.note || initialData.note),
        updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : null,
      };
    }
  } catch {}

  return <InaugurationMatchView initialData={initialData} />;
}
