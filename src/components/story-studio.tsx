"use client";

import { useState } from "react";
import { ArrowUpRight, CheckCircle2, Mic2, Rocket, Sparkles } from "lucide-react";
import { NARRATORS, STORY_CATEGORIES, STORY_TONES } from "@/lib/narrators";

export default function StoryStudio() {
  const [storyType, setStoryType] = useState("Auto");
  const [tone, setTone] = useState("Auto");
  const [narratorId, setNarratorId] = useState("Auto");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [workflowUrl, setWorkflowUrl] = useState("");

  async function createAndPublish() {
    setBusy(true); setError(""); setNotice(""); setWorkflowUrl("");
    try {
      const response = await fetch("/api/automation/dispatch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storyType, narratorId, tone }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not start the GitHub production workflow.");
      setNotice(data.message || "The story-to-Short workflow has started.");
      setWorkflowUrl(data.workflowUrl || "");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not start production.");
    } finally {
      setBusy(false);
    }
  }

  const selectedNarrator = NARRATORS.find((item) => item.id === narratorId);

  return <div className="studio-stack">
    <div className="studio-intro panel">
      <div className="studio-intro-icon"><Sparkles size={20}/></div>
      <div>
        <h2>Original story studio</h2>
        <p>Choose a Reddit-style format and narrator. STORYFORGE will write a fresh fictional story, create the voiceover, assemble a vertical Short and send it to your Buffer YouTube queue.</p>
      </div>
      <span className="studio-tag">AI STORY ENGINE</span>
    </div>

    <div className="panel studio-controls">
      <div className="panel-heading">
        <div><h3>Build a new Short</h3><p>Choose a format, narration style and tone — or let the system decide.</p></div>
        <span className="badge blue">GitHub production engine</span>
      </div>

      <div className="studio-form-grid">
        <label>Story format
          <select value={storyType} onChange={(event) => setStoryType(event.target.value)}>
            <option value="Auto">Auto-select from performance</option>
            {STORY_CATEGORIES.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <label>Story tone
          <select value={tone} onChange={(event) => setTone(event.target.value)}>
            <option value="Auto">Auto-select tone</option>
            {STORY_TONES.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <label className="studio-wide">Fictional narrator
          <select value={narratorId} onChange={(event) => setNarratorId(event.target.value)}>
            <option value="Auto">Rotate narrators automatically</option>
            {NARRATORS.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.handle}</option>)}
          </select>
        </label>
      </div>

      <div className="narrator-preview">
        <div className="narrator-avatar"><Mic2 size={18}/></div>
        <div>
          <strong>{selectedNarrator ? selectedNarrator.name : "Narrator rotation"} <span>{selectedNarrator ? selectedNarrator.handle : "Four fictional voices"}</span></strong>
          <p>{selectedNarrator ? selectedNarrator.bio + " · " + selectedNarrator.style : "Cora, Dave, Hana and Sam rotate so the channel can test different storytelling voices."}</p>
          <small>{selectedNarrator ? "Voice profile: " + selectedNarrator.voice : "Voice rotation: Coral · Onyx · Nova · Sage"}</small>
        </div>
      </div>

      <div className="story-production-steps">
        <div><span>01</span><strong>Write</strong><small>Original story + hook</small></div>
        <div><span>02</span><strong>Narrate</strong><small>AI voice + word timing</small></div>
        <div><span>03</span><strong>Assemble</strong><small>Gameplay-style video + captions</small></div>
        <div><span>04</span><strong>Publish</strong><small>Buffer queue + history</small></div>
      </div>

      <div className="studio-actions">
        <p>Each story is fictional and uses a made-up narrator account. A successful run is recorded in the Story Feed and performance history.</p>
        <button className="primary-button" onClick={createAndPublish} disabled={busy}>
          <Rocket size={16}/>{busy ? "Starting production…" : "Create Short & send to Buffer"}
        </button>
      </div>
      {error && <div className="buffer-error">{error}</div>}
      {notice && <div className="buffer-success"><CheckCircle2 size={15}/> {notice}{workflowUrl && <a href={workflowUrl} target="_blank" rel="noreferrer">Open GitHub Actions <ArrowUpRight size={13}/></a>}</div>}
    </div>

    <div className="studio-safety-note">
      <CheckCircle2 size={16}/>
      <span>Stories are original fiction, not copied Reddit posts. Only owned or licensed gameplay and music are used. AI-generated content is disclosed in the upload metadata.</span>
    </div>
  </div>;
}
