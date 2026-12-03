"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Activity, Clapperboard, Eye, MessageCircle, ThumbsUp, TrendingUp } from "lucide-react";

type StoryRecord = {
  id: string;
  type: string;
  category?: string;
  narrator: string;
  title: string;
  ts: number;
  views?: number;
  likes?: number;
  comments?: number;
  yt_id?: string;
};
type Insights = { notes?: string; best_types?: string[]; tags?: string[]; updated?: number; sample_size?: number };

export default function AnalyticsPanel() {
  const [stories, setStories] = useState<StoryRecord[]>([]);
  const [insights, setInsights] = useState<Insights>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/feed", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load YouTube performance history.");
      setStories(result.stories || []);
      setInsights(result.insights || {});
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load analytics.");
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const totals = useMemo(() => {
    const views = stories.reduce((sum, item) => sum + Number(item.views || 0), 0);
    const likes = stories.reduce((sum, item) => sum + Number(item.likes || 0), 0);
    const comments = stories.reduce((sum, item) => sum + Number(item.comments || 0), 0);
    const bestTypes = insights.best_types || [];
    return {
      views,
      likes,
      comments,
      generated: stories.length,
      averageViews: stories.length ? Math.round(views / stories.length) : 0,
      bestTypes,
    };
  }, [stories, insights]);

  return <div className="studio-stack">
    <div className="panel analytics-intro">
      <div><span className="badge blue">STORYFORGE ANALYTICS</span><h2>Learn from every Short.</h2><p>This panel shows available YouTube statistics for older direct-upload videos. New Buffer posts appear in the Story Feed and Scheduler as queued items until their publish IDs are connected.</p></div>
      <button className="secondary-button" onClick={refresh} disabled={busy}><Activity size={15}/>{busy ? "Refreshing…" : "Refresh analytics"}</button>
    </div>
    {error && <div className="buffer-error">{error}</div>}
    <div className="stats-grid analytics-stats">
      <div className="stat-card"><div className="stat-top"><span>Videos with tracked IDs</span><Clapperboard size={17}/></div><div className="stat-value">{totals.generated}</div><div className="stat-detail">Legacy YouTube records</div></div>
      <div className="stat-card"><div className="stat-top"><span>Total views</span><Eye size={17}/></div><div className="stat-value">{totals.views.toLocaleString()}</div><div className="stat-detail">Across tracked Shorts</div></div>
      <div className="stat-card"><div className="stat-top"><span>Total likes</span><ThumbsUp size={17}/></div><div className="stat-value">{totals.likes.toLocaleString()}</div><div className="stat-detail">Across tracked Shorts</div></div>
      <div className="stat-card"><div className="stat-top"><span>Total comments</span><MessageCircle size={17}/></div><div className="stat-value">{totals.comments.toLocaleString()}</div><div className="stat-detail">Across tracked Shorts</div></div>
    </div>
    <div className="panel">
      <div className="panel-heading"><div><h3>What the AI learned</h3><p>{insights.sample_size ? "Based on " + insights.sample_size + " Shorts with at least 24 hours of history." : "Learning begins as videos collect enough performance history."}</p></div><TrendingUp size={18}/></div>
      <p className="analytics-notes">{insights.notes || "No analysis available yet."}</p>
      {totals.bestTypes.length > 0 && <div className="story-keywords">{totals.bestTypes.map((item) => <span key={item}>{item}</span>)}</div>}
      {insights.tags?.length ? <div className="story-keywords">{insights.tags.map((item) => <span key={item}>{item}</span>)}</div> : null}
    </div>
    <div className="panel">
      <div className="panel-heading"><div><h3>Recent Shorts</h3><p>Compare formats, narrators and results.</p></div></div>
      {stories.length ? <div className="job-list">{stories.slice().reverse().slice(0, 20).map((item) => <div className="job-row" key={item.id}>
        <div><strong>{item.title}</strong><small>{item.narrator} · {item.type} · {new Date(item.ts * 1000).toLocaleString()}</small>{item.yt_id && <a href={"https://www.youtube.com/shorts/" + item.yt_id} target="_blank" rel="noreferrer">Watch Short</a>}</div>
        <span className="badge blue">{Number(item.views || 0).toLocaleString()} views</span>
      </div>)}</div> : <p className="empty-state">No YouTube video IDs with performance data have been connected yet.</p>}
    </div>
    <div className="analytics-disclaimer">Actual YouTube retention, average view duration and click-through rate need a separate YouTube Analytics reporting connection. New Buffer queue records do not yet have automatic YouTube metrics. Older direct-upload records can still show public video statistics and AI-generated creative recommendations.</div>
  </div>;
}
