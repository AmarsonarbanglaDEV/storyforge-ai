"use client";

import { useState } from "react";
import { AudioLines, CheckCircle2, Clapperboard, LoaderCircle, Mic2, Sparkles } from "lucide-react";
import { NARRATORS, STORY_CATEGORIES, STORY_TONES } from "@/lib/narrators";

type GeneratedJob = {
  id: string;
  status: "draft" | "rendering" | "queued" | "failed";
  renderId?: string;
  error?: string;
  story: {
    title: string;
    hook: string;
    body: string;
    outroQuestion: string;
    voiceover: string;
    description: string;
    hashtags: string[];
    keywords: string[];
    seoScore: number;
    narrator: { id: string; name: string; handle: string; voice: string; style: string };
    category: string;
    tone: string;
  };
};

export default function StoryStudio() {
  const [category, setCategory] = useState<string>(STORY_CATEGORIES[0]);
  const [tone, setTone] = useState<string>(STORY_TONES[0]);
  const [narratorId, setNarratorId] = useState(NARRATORS[0].id);
  const [job, setJob] = useState<GeneratedJob | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function generateStory() {
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/stories/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category, tone, narratorId })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Story generation failed.");
      setJob(data.job as GeneratedJob);
      setNotice("Original story generated. Review it before rendering.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not generate a story.");
    } finally { setBusy(false); }
  }

  async function renderShort() {
    if (!job) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/production/render", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId: job.id })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not start video production.");
      setJob({ ...job, status: "rendering", renderId: data.renderId });
      setNotice("Production started. The finished video will be sent to your Buffer queue automatically.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not start video production.");
    } finally { setBusy(false); }
  }

  async function refreshStatus() {
    if (!job) return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/jobs?id=" + encodeURIComponent(job.id), { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not refresh production status.");
      setJob(data.job as GeneratedJob);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not refresh status.");
    } finally { setBusy(false); }
  }

  const narrator = NARRATORS.find((item) => item.id === narratorId) || NARRATORS[0];

  return <div className="studio-stack">
    <div className="studio-intro panel">
      <div className="studio-intro-icon"><Sparkles size={20}/></div>
      <div><h2>Original story studio</h2><p>Generate a fictional Reddit-style story with a recurring narrator persona, then turn it into a narrated vertical Short.</p></div>
      <span className="studio-tag">AI STORY ENGINE</span>
    </div>

    <div className="panel studio-controls">
      <div className="panel-heading"><div><h3>Build a story</h3><p>Choose the format, voice and storytelling mood.</p></div><span className="badge blue">GPT-powered</span></div>
      <div className="studio-form-grid">
        <label>Story format<select value={category} onChange={(event) => setCategory(event.target.value)}>{STORY_CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select></label>
        <label>Story tone<select value={tone} onChange={(event) => setTone(event.target.value)}>{STORY_TONES.map((item) => <option key={item}>{item}</option>)}</select></label>
        <label className="studio-wide">Fictional narrator<select value={narratorId} onChange={(event) => setNarratorId(event.target.value)}>{NARRATORS.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.handle}</option>)}</select></label>
      </div>
      <div className="narrator-preview"><div className="narrator-avatar"><Mic2 size={18}/></div><div><strong>{narrator.name} <span>{narrator.handle}</span></strong><p>{narrator.bio} · {narrator.style}</p><small>Voice profile: {narrator.voice} · English (US)</small></div></div>
      <div className="studio-actions"><p>Stories are original fictional creations. They are not copied Reddit posts or real user submissions.</p><button className="primary-button" onClick={generateStory} disabled={busy}><Sparkles size={16}/>{busy ? "Working…" : "Generate new story"}</button></div>
      {error && <div className="buffer-error">{error}</div>}
      {notice && <div className="buffer-success">{notice}</div>}
    </div>

    {job && <div className="panel generated-story">
      <div className="panel-heading"><div><h3>Story preview</h3><p>Review the script and SEO metadata before rendering.</p></div><span className={"badge " + (job.status === "queued" ? "green" : job.status === "failed" ? "amber" : "blue")}>{job.status.toUpperCase()}</span></div>
      <div className="story-preview-meta"><span>{job.story.category}</span><span>{job.story.tone}</span><span>{job.story.narrator.handle}</span></div>
      <h2>{job.story.title}</h2>
      <div className="story-script">
        <p className="story-hook">{job.story.hook}</p>
        <p>{job.story.body}</p>
        <p className="story-question">{job.story.outroQuestion}</p>
      </div>
      <div className="seo-preview">
        <div><span>Metadata quality score</span><strong>{job.story.seoScore}/100</strong></div>
        <div className="seo-meter"><i style={{ width: job.story.seoScore + "%" }}/></div>
        <div className="story-keywords">{job.story.keywords.map((word) => <span key={word}>{word}</span>)}</div>
        <div className="story-keywords">{job.story.hashtags.map((tag) => <span key={tag}>{tag}</span>)}</div>
      </div>
      <div className="voiceover-preview"><AudioLines size={16}/><div><strong>Voiceover script ready</strong><p>The narrator audio, original game-style background, and synchronized animated captions are composed during the render.</p></div></div>
      {job.error && <div className="buffer-error">{job.error}</div>}
      <div className="studio-actions">
        <p>{job.status === "queued" ? "This Short has been accepted by Buffer and is waiting in your channel queue." : job.status === "rendering" ? "Rendering is asynchronous. Buffer is queued only after the final video is ready." : "Rendering sends the finished Short to your connected YouTube channel's Buffer queue."}</p>
        <div className="studio-action-buttons">
          <button className="secondary-button" onClick={refreshStatus} disabled={busy}>Refresh status</button>
          <button className="primary-button" onClick={renderShort} disabled={busy || job.status === "rendering" || job.status === "queued"}><Clapperboard size={16}/>{busy ? "Working…" : "Render & queue in Buffer"}</button>
        </div>
      </div>
    </div>}
    <div className="studio-safety-note"><CheckCircle2 size={16}/><span>AI narration is disclosed, each narrator is fictional, and generated stories are checked to avoid graphic or unsafe topics.</span></div>
  </div>;
}
