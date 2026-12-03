"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarClock, CheckCircle2, Clock3, PauseCircle, Play, RefreshCw, ShieldAlert } from "lucide-react";

type Check = { name: string; ready: boolean; verify?: boolean; detail?: string };
type AutomationStatus = {
  enabled: boolean;
  ready: boolean;
  checks: Check[];
  schedule: string;
  note: string;
};
type FeedStory = {
  id: string;
  title: string;
  narrator: string;
  category?: string;
  ts: number;
  yt_id?: string;
  buffer_post_id?: string;
  buffer_status?: string;
  buffer_due_at?: string;
  views?: number;
  error?: string;
};

export default function SchedulerPanel() {
  const [status, setStatus] = useState<AutomationStatus | null>(null);
  const [stories, setStories] = useState<FeedStory[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    setBusy(true); setError("");
    try {
      const [statusResponse, feedResponse] = await Promise.all([
        fetch("/api/automation/status", { cache: "no-store" }),
        fetch("/api/feed", { cache: "no-store" }),
      ]);
      const statusData = await statusResponse.json();
      const feedData = await feedResponse.json();
      if (!statusResponse.ok) throw new Error(statusData.error || "Could not read automation status.");
      if (!feedResponse.ok) throw new Error(feedData.error || "Could not read story history.");
      setStatus(statusData as AutomationStatus);
      setStories((feedData.stories || []).slice(-8).reverse());
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load the scheduler.");
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  async function runNow() {
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/automation/dispatch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storyType: "Auto", narratorId: "Auto", tone: "Auto" }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not start production.");
      setNotice("A new production run has been sent to GitHub Actions. The Story Feed updates after Buffer accepts the finished Short.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not start production.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="studio-stack">
    <div className="panel scheduler-status">
      <div className="panel-heading">
        <div><h3>Automatic publishing</h3><p>One original Short is generated in each 12-hour window.</p></div>
        <span className={"badge " + (status?.enabled ? "green" : "amber")}>{status?.enabled ? "SCHEDULE ON" : "MANUAL / SETUP"}</span>
      </div>
      <div className="schedule-cadence">
        <div><Clock3 size={18}/><div><strong>08:00</strong><small>Bangladesh time</small></div></div>
        <div><Clock3 size={18}/><div><strong>20:00</strong><small>Bangladesh time</small></div></div>
        <div><CalendarClock size={18}/><div><strong>Every 12 hours</strong><small>GitHub Actions</small></div></div>
      </div>
      <p className="scheduler-explainer">GitHub Actions runs the Python production engine. It generates a story, voiceover and captions, builds a vertical video with a gameplay-style background, uploads the MP4 to Buffer, adds it to the selected YouTube channel queue and updates the website history.</p>
      {status && <div className="setup-checks">{status.checks.map((item) => <div key={item.name}>
        <span className={item.verify ? "check-missing" : item.ready ? "check-ready" : "check-missing"}>
          {item.verify ? <PauseCircle size={15}/> : item.ready ? <CheckCircle2 size={15}/> : <PauseCircle size={15}/>}
        </span>
        <span>{item.name}{item.detail ? <small className="check-detail">{item.detail}</small> : null}</span>
        <strong>{item.verify ? "Verify in GitHub" : item.ready ? "Ready" : "Missing"}</strong>
      </div>)}</div>}
      <div className="scheduler-warning"><ShieldAlert size={17}/><span>{status?.note || "Keep the scheduled workflow switched off until all GitHub Actions secrets are configured and a manual test upload has succeeded."}</span></div>
      <div className="studio-actions">
        <p>Manual test runs are available here. To enable the unattended schedule, set the GitHub repository variable STORYFORGE_AUTOMATION_ENABLED to true.</p>
        <div className="studio-action-buttons">
          <button className="secondary-button" onClick={refresh} disabled={busy}><RefreshCw size={15}/>{busy ? "Refreshing…" : "Refresh status"}</button>
          <button className="primary-button" onClick={runNow} disabled={busy}><Play size={15}/>{busy ? "Starting…" : "Generate one Short now"}</button>
        </div>
      </div>
      {notice && <div className="buffer-success">{notice}</div>}
      {error && <div className="buffer-error">{error}</div>}
    </div>
    <div className="panel">
      <div className="panel-heading"><div><h3>Recent Buffer queue entries</h3><p>Saved after Buffer accepts a generated Short into its queue.</p></div></div>
      {stories.length ? <div className="job-list">{stories.map((item) => <div className="job-row" key={item.id}>
        <div><strong>{item.title}</strong><small>{item.narrator} · {item.category || "Story"} · {new Date(item.ts * 1000).toLocaleString()}</small>{item.yt_id ? <a href={"https://www.youtube.com/shorts/" + item.yt_id} target="_blank" rel="noreferrer">Watch Short</a> : item.buffer_post_id ? <small className="buffer-queued-note">Buffer: {item.buffer_status || "queued"}{item.buffer_due_at ? " · " + new Date(item.buffer_due_at).toLocaleString() : ""}</small> : null}</div>
        {item.yt_id ? <span className="badge green">{Number(item.views || 0).toLocaleString()} views</span> : <span className="badge blue">{item.buffer_status || "queued"}</span>}
      </div>)}</div> : <p className="empty-state">No published Shorts yet. Run one manual test to create the first story.</p>}
    </div>
  </div>;
}
