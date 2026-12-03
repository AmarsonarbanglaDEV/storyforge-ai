"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarClock, CheckCircle2, Clock3, PauseCircle, RefreshCw, ShieldAlert } from "lucide-react";

type AutomationStatus = {
  enabled: boolean;
  ready: boolean;
  checks: { name: string; ready: boolean }[];
  schedule: string;
};

export default function SchedulerPanel() {
  const [status, setStatus] = useState<AutomationStatus | null>(null);
  const [jobs, setJobs] = useState<{ id: string; title: string; status: string; createdAt: string; error?: string }[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    setBusy(true); setError("");
    try {
      const [statusResponse, jobsResponse] = await Promise.all([
        fetch("/api/automation/status", { cache: "no-store" }),
        fetch("/api/jobs", { cache: "no-store" })
      ]);
      const statusData = await statusResponse.json();
      const jobsData = await jobsResponse.json();
      if (!statusResponse.ok) throw new Error(statusData.error || "Could not read automation status.");
      if (!jobsResponse.ok) throw new Error(jobsData.error || "Could not read the production queue.");
      setStatus(statusData as AutomationStatus);
      setJobs((jobsData.jobs || []).slice(0, 8).map((job: { id: string; story: { title: string }; status: string; createdAt: string; error?: string }) => ({
        id: job.id, title: job.story.title, status: job.status, createdAt: job.createdAt, error: job.error
      })));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load scheduler.");
    } finally { setBusy(false); }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  return <div className="studio-stack">
    <div className="panel scheduler-status">
      <div className="panel-heading"><div><h3>Automatic publishing</h3><p>One original Short is prepared in each 12-hour window.</p></div><span className={"badge " + (status?.enabled && status?.ready ? "green" : "amber")}>{status?.enabled && status?.ready ? "READY" : "SETUP REQUIRED"}</span></div>
      <div className="schedule-cadence"><div><Clock3 size={18}/><div><strong>08:00</strong><small>Bangladesh time</small></div></div><div><Clock3 size={18}/><div><strong>20:00</strong><small>Bangladesh time</small></div></div><div><CalendarClock size={18}/><div><strong>Every 12 hours</strong><small>GitHub Actions schedule</small></div></div></div>
      <p className="scheduler-explainer">The scheduled workflow creates the story, starts the voice and video render, and sends the finished MP4 to Buffer after the render callback confirms completion. Buffer then uses your YouTube queue schedule.</p>
      {status && <div className="setup-checks">{status.checks.map((item) => <div key={item.name}><span className={item.ready ? "check-ready" : "check-missing"}>{item.ready ? <CheckCircle2 size={15}/> : <PauseCircle size={15}/>}</span><span>{item.name}</span><strong>{item.ready ? "Ready" : "Missing"}</strong></div>)}</div>}
      <div className="scheduler-warning"><ShieldAlert size={17}/><span>Automatic public posting starts only after the required secrets are configured and STORYFORGE_AUTOMATION_ENABLED=true. Generated stories are fictional and disclosed as AI-assisted.</span></div>
      <div className="studio-actions"><p>GitHub scheduled workflows can start a little later than the exact minute. Keep the GitHub Actions workflow enabled.</p><button className="secondary-button" onClick={refresh} disabled={busy}><RefreshCw size={15}/>{busy ? "Refreshing…" : "Refresh status"}</button></div>
      {error && <div className="buffer-error">{error}</div>}
    </div>
    <div className="panel"><div className="panel-heading"><div><h3>Recent production jobs</h3><p>Story generation, rendering and Buffer queue status.</p></div></div>
      {jobs.length ? <div className="job-list">{jobs.map((job) => <div className="job-row" key={job.id}><div><strong>{job.title}</strong><small>{new Date(job.createdAt).toLocaleString()}</small>{job.error && <small className="job-error">{job.error}</small>}</div><span className={"badge " + (job.status === "queued" ? "green" : job.status === "failed" ? "amber" : "blue")}>{job.status}</span></div>)}</div> : <p className="empty-state">No production jobs yet. Generate your first story in Story Studio.</p>}
    </div>
  </div>;
}
