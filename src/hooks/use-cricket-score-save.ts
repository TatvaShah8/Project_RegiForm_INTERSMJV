"use client";

import * as React from "react";
import { beginScoreSave } from "@/lib/score-save";
import type { CricketScoreData, MatchCenterRecord } from "@/lib/match-scoring";

type CricketDraft = {
  cricket: CricketScoreData;
  save: { revision: number; editorId: string; sequence: number; mutationId: string };
};

type SaveStatus = "idle" | "saving" | "saved" | "failed" | "conflict";

function readDraft(key: string): CricketDraft | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(key) ?? "null");
    return value?.cricket && value?.save ? value : null;
  } catch {
    return null;
  }
}

function storeDraft(key: string, draft: CricketDraft | null) {
  try {
    if (draft) sessionStorage.setItem(key, JSON.stringify(draft));
    else sessionStorage.removeItem(key);
  } catch {
    // The in-memory draft still supports retries when storage is unavailable.
  }
}

export function useCricketScoreSave({
  match, setMatch, scorerUid, unlockedCode, getToken,
}: {
  match: MatchCenterRecord;
  setMatch: React.Dispatch<React.SetStateAction<MatchCenterRecord | null>>;
  scorerUid: string;
  unlockedCode: string;
  getToken: () => Promise<string>;
}) {
  const { matchKey, division, sport, matchSlug } = match;
  const storageKey = `smjv:cricket-draft:${scorerUid}:${matchKey}`;
  const [status, setStatus] = React.useState<SaveStatus>(match.cricketRevision ? "saved" : "idle");
  const [error, setError] = React.useState("");
  const currentMatch = React.useRef(match);
  const draftRef = React.useRef<CricketDraft | null>(null);
  const hasConflict = React.useRef(false);

  React.useLayoutEffect(() => { currentMatch.current = match; }, [match]);

  const publish = React.useCallback((next: MatchCenterRecord) => {
    currentMatch.current = next;
    setMatch(current => current?.matchKey === matchKey ? next : current);
  }, [matchKey, setMatch]);

  const persist = React.useCallback(async (draft: CricketDraft) => {
    const pending = beginScoreSave(matchKey);
    const isCurrent = () => pending.latest() && draftRef.current === draft;
    setStatus("saving");
    setError("");
    try {
      await pending.ready;
      if (!isCurrent()) return;
      const token = await getToken();
      const { venue, streamUrl } = currentMatch.current;
      const body = JSON.stringify({ division, sport, matchSlug, code: unlockedCode, venue, streamUrl, ...draft });
      let response: Response | undefined;
      // Retry the identical mutation after a transient failure, including a lost reply.
      for (const delay of [0, 400, 1200]) {
        if (delay) await new Promise(resolve => setTimeout(resolve, delay));
        if (!isCurrent()) return;
        response = await fetch("/api/scorer/cricket", {
          method: "PUT",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body,
          signal: AbortSignal.timeout(12000),
        }).catch(() => undefined);
        if (response && response.status < 500) break;
      }
      if (!isCurrent()) return;
      const receipt = await response?.json().catch(() => null);
      if (!isCurrent()) return;
      if (response?.status === 409) {
        hasConflict.current = true;
        setStatus("conflict");
        setError(receipt?.error ?? "Another scorer saved a newer score.");
        return;
      }
      if (!response?.ok || !Number.isSafeInteger(receipt?.revision)) {
        throw new Error(receipt?.error ?? "The server hasn’t confirmed this score yet.");
      }
      draftRef.current = null;
      storeDraft(storageKey, null);
      publish({ ...currentMatch.current, cricketRevision: receipt.revision, updatedAt: receipt.updatedAt });
      setStatus("saved");
    } catch (err) {
      if (isCurrent()) {
        setStatus("failed");
        setError(err instanceof Error ? err.message : "Could not save cricket score.");
      }
    } finally {
      pending.finish();
    }
  }, [division, getToken, matchKey, matchSlug, publish, sport, storageKey, unlockedCode]);

  React.useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active || draftRef.current) return;
      const draft = readDraft(storageKey);
      if (!draft) return;
      draftRef.current = draft;
      publish({ ...currentMatch.current, cricket: draft.cricket });
      void persist(draft);
    });
    return () => { active = false; };
  }, [persist, publish, storageKey]);

  const saveCricket = (cricket: CricketScoreData) => {
    if (hasConflict.current) return;
    const previousSave = draftRef.current?.save;
    const draft: CricketDraft = {
      cricket,
      save: {
        revision: previousSave?.revision ?? currentMatch.current.cricketRevision ?? 0,
        editorId: previousSave?.editorId ?? crypto.randomUUID(),
        sequence: (previousSave?.sequence ?? 0) + 1,
        mutationId: crypto.randomUUID(),
      },
    };
    draftRef.current = draft;
    storeDraft(storageKey, draft);
    publish({ ...currentMatch.current, cricket });
    void persist(draft);
  };

  const retry = React.useCallback(() => {
    if (status === "failed" && draftRef.current) void persist(draftRef.current);
  }, [persist, status]);

  React.useEffect(() => {
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [retry]);

  const loadSaved = async () => {
    if (!window.confirm("Load the MongoDB score and discard this tab’s unsaved changes?")) return;
    const draft = draftRef.current;
    try {
      const response = await fetch(`/api/matches/${division}/${encodeURIComponent(sport)}/${encodeURIComponent(matchSlug)}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok || data.match?.matchKey !== matchKey) throw new Error("Could not reload the saved score.");
      if (draftRef.current !== draft) return;
      draftRef.current = null;
      hasConflict.current = false;
      storeDraft(storageKey, null);
      publish(data.match);
      setStatus("saved");
      setError("");
      return true;
    } catch {
      setError("Could not reload the saved score. Try again.");
      return false;
    }
  };

  return { currentMatch, saveCricket, status, error, retry, loadSaved };
}
