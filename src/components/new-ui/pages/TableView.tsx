"use client";

import { useMemo } from 'react';
import { CATEGORY_SPORTS, type SportId } from "@/data/new-ui/schedule.js";
import { SPORTS_BY_ID } from "@/data/new-ui/sports";
import { HOST_TEAM } from "@/data/new-ui/teams";
import { useAppState } from "@/components/new-ui/useAppState";
import { CategoryNotice, TeamCircle } from "@/components/new-ui/MatchComponents";

interface GroupPool {
  stageName: string;
  teams: string[];
}

export function TableView() {
  const { category, matches } = useAppState();
  const sports = CATEGORY_SPORTS[category];

  // Collect real teams and groups per sport directly from schedule.js
  const sportGroups = useMemo(() => {
    const map = new Map<SportId, GroupPool[]>();
    for (const sId of sports) {
      const sportMatches = matches.filter((m) => m.category === category && m.sport === sId);
      const stageMap = new Map<string, Set<string>>();
      for (const m of sportMatches) {
        if (m.tbd) continue;
        const groupKey = m.stage.startsWith('Group') ? m.stage : 'League';
        if (!stageMap.has(groupKey)) stageMap.set(groupKey, new Set());
        const set = stageMap.get(groupKey)!;
        set.add(m.a);
        set.add(m.b);
      }
      const groups: GroupPool[] = Array.from(stageMap.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([stageName, set]) => ({
          stageName,
          teams: Array.from(set).sort((a, b) => a.localeCompare(b)),
        }));
      map.set(sId, groups);
    }
    return map;
  }, [sports, matches, category]);

  return (
    <div className="container">
      <div className="page-header">
        <div>
          <p className="eyebrow">Pools &amp; standings</p>
          <h1 className="h1-page">Standings</h1>
          <CategoryNotice />
        </div>
      </div>

      <div className="card" style={{ marginBottom: '20px' }}>
        <strong style={{ display: 'block', fontSize: '16px' }}>Standings start after the first results.</strong>
        <p className="caption" style={{ margin: '6px 0 0' }}>
          Points per win, draw, and tie-break rules have not been published by the organisers yet. Below are the teams and pool groups from the official {category === 'girls' ? 'Girls' : 'Boys'} schedule.
        </p>
      </div>

      <div className="standings-grid">
        {sports.map((sId) => {
          const groups = sportGroups.get(sId) ?? [];
          const sInfo = SPORTS_BY_ID[sId];
          return (
            <section key={sId} className="card" aria-label={`${sInfo?.name ?? sId} pools`}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px', marginBottom: '12px' }}>
                <h2 className="h2-section">{sInfo?.name ?? sId}</h2>
                <span className="caption">{sInfo?.tag}</span>
              </div>

              {groups.map((grp) => (
                <div key={grp.stageName} style={{ marginTop: '12px' }}>
                  <p className="eyebrow" style={{ marginBottom: '6px' }}>
                    {grp.stageName}
                  </p>
                  <div className="table-wrap">
                    <table className="standings-table">
                      <thead>
                        <tr>
                          <th scope="col">#</th>
                          <th scope="col">Team</th>
                          <th scope="col">P</th>
                          <th scope="col">W</th>
                          <th scope="col">PTS</th>
                        </tr>
                      </thead>
                      <tbody>
                        {grp.teams.map((team) => (
                          <tr key={team}>
                            <td>-</td>
                            <td>
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontWeight: 700 }}>
                                <TeamCircle name={team} small />
                                <span>{team}{team === HOST_TEAM ? ' (Host)' : ''}</span>
                              </span>
                            </td>
                            <td>0</td>
                            <td>0</td>
                            <td>-</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </section>
          );
        })}
      </div>
    </div>
  );
}
