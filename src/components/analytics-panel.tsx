"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, CheckCircle2, Clapperboard, TrendingUp } from "lucide-react";

type AnalyticsData = {
  totals: { generated: number; queued: number; rendering: number; failed: number; averageSeoScore: number };
  recent: { id: string; title: string; narrator: string; status: string; seoScore: number; createdAt: string; videoUrl?: string | null; error?: string | null }[];
  note: string;
};

export default function AnalyticsPanel() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/analytics", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load progress metrics.");
      setData(result as AnalyticsData);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load analytics.");
    } finally { setBusy(false); }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  return <div className="studio-stack">
    <div className="panel analytics-intro"><div><span className="badge blue">STORYFORGE ANALYTICS</span><h2>Learn from every Short.</h2><p>Track production reliability and the metadata quality of each story. The SEO score is a rule-based checklist, not a prediction of views.</p></div><button className="secondary-button" onClick={refresh} disabled={busy}><Activity size={15}/>{busy ? "Refreshing…" : "Refresh analytics"}</button></div>
    {error && <div className="buffer-error">{error}</div>}
    <div className="stats-grid analytics-stats">
      <div className="stat-card"><div className="stat-top"><span>Stories generated</span><BookIcon/></div><div className="stat-value">{data?.totals.generated ?? "—"}</div><div className="stat-detail">Recent production history</div></div>
      <div className="stat-card"><div className="stat-top"><span>Queued in Buffer</span><Clapperboard size={17}/></div><div className="stat-value">{data?.totals.queued ?? "—"}</div><div className="stat-detail">Accepted by the Buffer API</div></div>
      <div className="stat-card"><div className="stat-top"><span>Currently rendering</span><Activity size={17}/></div><div className="stat-value">{data?.totals.rendering ?? "—"}</div><div className="stat-detail">Asynchronous video jobs</div></div>
      <div className="stat-card"><div className="stat-top"><span>Average SEO score</span><TrendingUp size={17}/></div><div className="stat-value">{data?.totals.averageSeoScore ?? "—"}<small>/100</small></div><div className="stat-detail">Metadata checklist score</div></div>
    </div>
    <div className="panel"><div className="panel-heading"><div><h3>Recent Shorts</h3><p>Check which narrators and formats have been used.</p></div></div>
      {data?.recent.length ? <div className="job-list">{data.recent.map((item) => <div className="job-row" key={item.id}><div><strong>{item.title}</strong><small>{item.narrator} · SEO checklist {item.seoScore}/100 · {new Date(item.createdAt).toLocaleString()}</small>{item.videoUrl && <a href={item.videoUrl} target="_blank" rel="noreferrer">Open rendered video</a>}{item.error && <small className="job-error">{item.error}</small>}</div><span className={"badge " + (item.status === "queued" ? "green" : item.status === "failed" ? "amber" : "blue")}>{item.status}</span></div>)}</div> : <p className="empty-state">No stories tracked yet.</p>}
    </div>
    <div className="analytics-disclaimer"><CheckCircle2 size={16}/><span>{data?.note || "YouTube views, audience retention and click-through rate need a separate YouTube Analytics OAuth connection. This dashboard currently reports production and SEO checklist data."}</span></div>
  </div>;
}

function BookIcon() {
  return <Clapperboard size={17}/>;
}
