"use client";

import { useMemo, useState } from 'react';
import { BOYS_RULEBOOK_PDF, GENERAL_RULES, GIRLS_RULEBOOK_PDF, getSportRules, type RuleSection } from "@/data/new-ui/rules";
import { CATEGORY_SPORTS, type Category, type SportId } from "@/data/new-ui/schedule.js";
import { SPORTS_BY_ID } from "@/data/new-ui/sports";
import { useAppState } from "@/components/new-ui/useAppState";
import { CategoryNotice } from "@/components/new-ui/MatchComponents";

export function RulesView() {
  const { category, setCategory, ruleTab, setRuleTab, rulePdfDiv, setRulePdfDiv } = useAppState();
  const [query, setQuery] = useState('');
  const activePdf: Category | null = rulePdfDiv;
  const activePdfMeta = activePdf === 'girls' ? GIRLS_RULEBOOK_PDF : BOYS_RULEBOOK_PDF;

  const sideSports = CATEGORY_SPORTS[category];
  const tabs: { id: 'general' | SportId; name: string }[] = [
    { id: 'general', name: 'General' },
    ...sideSports.map((id) => ({ id, name: SPORTS_BY_ID[id]?.name ?? id })),
  ];

  const activeTab: 'general' | SportId = tabs.some((t) => t.id === ruleTab) ? ruleTab : 'general';

  const sectionsForTab = (tabId: 'general' | SportId): RuleSection[] | null => {
    if (tabId === 'general') return GENERAL_RULES;
    return getSportRules(tabId, category);
  };

  const currentSections = sectionsForTab(activeTab);
  const q = query.trim().toLowerCase();

  const filteredSections = useMemo(() => {
    if (!currentSections) return null;
    if (!q) return currentSections;
    return currentSections
      .map((sec) => ({
        ...sec,
        items: sec.items.filter(
          (item) => item.toLowerCase().includes(q) || sec.title.toLowerCase().includes(q),
        ),
      }))
      .filter((sec) => sec.items.length > 0);
  }, [currentSections, q]);

  const otherTabHits = useMemo(() => {
    if (!q) return [];
    return tabs
      .filter((t) => t.id !== activeTab)
      .map((t) => {
        const secs = sectionsForTab(t.id);
        if (!secs) return { ...t, hits: 0 };
        const hits = secs.reduce(
          (acc, sec) =>
            acc +
            sec.items.filter((it) => it.toLowerCase().includes(q) || sec.title.toLowerCase().includes(q))
              .length,
          0,
        );
        return { ...t, hits };
      })
      .filter((t) => t.hits > 0);
  }, [q, tabs, activeTab, category]);

  const pdfPageEntry = activePdfMeta.pages.find((p) => p.sportId === activeTab);

  return (
    <div className="container">
      <div className="page-header">
        <div>
          <p className="eyebrow">Official playing conditions</p>
          <h1 className="h1-page">Rules</h1>
          <CategoryNotice />
        </div>
        <div className="cluster">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            aria-pressed={activePdf === 'boys'}
            onClick={() => {
              setCategory('boys');
              setRulePdfDiv(activePdf === 'boys' ? null : 'boys');
            }}
          >
            {activePdf === 'boys' ? 'Hide Boys PDF' : 'Boys PDF (8 pp.)'}
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            aria-pressed={activePdf === 'girls'}
            onClick={() => {
              setCategory('girls');
              setRulePdfDiv(activePdf === 'girls' ? null : 'girls');
            }}
          >
            {activePdf === 'girls' ? 'Hide Girls PDF' : 'Girls PDF (9 pp.)'}
          </button>
        </div>
      </div>

      <div className="rule-cards-grid">
        <div className="card card-compact" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
          <div>
            <strong style={{ display: 'block', fontSize: '14px' }}>Boys rule book (PDF)</strong>
            <span className="caption">8 pages · Carrom, Chess, Cricket, Badminton, TT, Volleyball, Football, Pickleball</span>
          </div>
          <div className="cluster">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                setCategory('boys');
                setRulePdfDiv('boys');
              }}
            >
              View PDF
            </button>
            <a className="btn btn-outline btn-sm" href={BOYS_RULEBOOK_PDF.href} download={BOYS_RULEBOOK_PDF.downloadName}>
              Download
            </a>
          </div>
        </div>
        <div className="card card-compact" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
          <div>
            <strong style={{ display: 'block', fontSize: '14px' }}>Girls rule book (PDF)</strong>
            <span className="caption">9 pages · Carrom, Chess, Cricket, Badminton, TT, Throwball, Tug of War, Pickleball, Kho-Kho</span>
          </div>
          <div className="cluster">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                setCategory('girls');
                setRulePdfDiv('girls');
              }}
            >
              View PDF
            </button>
            <a className="btn btn-outline btn-sm" href={GIRLS_RULEBOOK_PDF.href} download={GIRLS_RULEBOOK_PDF.downloadName}>
              Download
            </a>
          </div>
        </div>
      </div>

      {activePdf && (
        <section className="card" style={{ marginBottom: '20px' }} aria-label={`Official ${activePdf === 'girls' ? 'Girls' : 'Boys'} rule book PDF viewer`}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
            <strong style={{ fontSize: '15px' }}>{activePdfMeta.title}</strong>
            <div className="cluster">
              <span className="caption">
                {pdfPageEntry ? `Page ${pdfPageEntry.page} of ${activePdfMeta.pages.length} (${pdfPageEntry.label})` : `Page 1 of ${activePdfMeta.pages.length}`}
              </span>
              <a className="btn btn-outline btn-sm" href={activePdfMeta.href} target="_blank" rel="noopener noreferrer">
                Open in tab
              </a>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setRulePdfDiv(null)}>
                Close viewer
              </button>
            </div>
          </div>
          <div className="chip-rail" style={{ marginBottom: '12px' }}>
            {activePdfMeta.pages.map((pg) => (
              <button
                key={pg.page}
                type="button"
                className="chip"
                aria-selected={activeTab === pg.sportId}
                onClick={() => setRuleTab(pg.sportId)}
              >
                P.{pg.page} · {pg.label}
              </button>
            ))}
          </div>
          <iframe
            className="pdf-frame"
            src={`${activePdfMeta.href}#page=${pdfPageEntry?.page ?? 1}&view=FitH`}
            title={activePdfMeta.title}
          />
        </section>
      )}

      <div className="field" style={{ marginBottom: '12px', maxWidth: '460px' }}>
        <label htmlFor="rules-search">Search rules</label>
        <input
          id="rules-search"
          className="input"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search across rules: super over, kitchen, 25+5"
        />
      </div>

      <div className="chip-rail" role="tablist" aria-label="Rule book sections" style={{ marginBottom: '16px' }}>
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            className="chip"
            aria-selected={activeTab === tab.id}
            onClick={() => setRuleTab(tab.id)}
          >
            {tab.name}
          </button>
        ))}
      </div>

      {otherTabHits.length > 0 && (
        <div className="card card-compact" style={{ marginBottom: '16px' }}>
          <p className="caption" style={{ margin: '0 0 8px', fontWeight: 700 }}>
            Matches in other sections — click to jump:
          </p>
          <div className="chip-rail">
            {otherTabHits.map((hit) => (
              <button
                key={hit.id}
                type="button"
                className="chip"
                onClick={() => setRuleTab(hit.id)}
              >
                {hit.name} ({hit.hits})
              </button>
            ))}
          </div>
        </div>
      )}

      <section className="card" role="tabpanel" aria-label="Selected rule book section">
        {currentSections === null ? (
          <div>
            <h2 className="h2-section">{SPORTS_BY_ID[activeTab as SportId]?.name ?? activeTab}</h2>
            <p className="lead" style={{ marginTop: '8px' }}>
              Rules for this sport have not been published yet.
            </p>
          </div>
        ) : filteredSections && filteredSections.length > 0 ? (
          <div className="stack-md">
            {filteredSections.map((sec) => (
              <div key={sec.title}>
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '8px', alignItems: 'baseline' }}>
                  <h2 className="h2-section">{sec.title}</h2>
                  {sec.meta && <span className="caption">{sec.meta}</span>}
                </div>
                {sec.note && (
                  <div className="notice-box" style={{ marginTop: '10px', borderColor: 'var(--maroon)' }}>
                    <strong style={{ fontSize: '13px', color: 'var(--maroon)' }}>{sec.note}</strong>
                  </div>
                )}
                <ol style={{ paddingLeft: '20px', margin: '12px 0 0' }} className="stack-sm">
                  {sec.items.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        ) : (
          <div>
            <strong style={{ display: 'block', fontSize: '16px' }}>No rules match that search in this tab</strong>
            <p className="caption" style={{ margin: '6px 0 12px' }}>
              Try another keyword or clear the search filter.
            </p>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setQuery('')}>
              Clear search
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
