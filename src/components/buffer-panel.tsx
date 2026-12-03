"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { CalendarClock, CheckCircle2, ExternalLink, LockKeyhole, LogOut, RefreshCw, ShieldCheck, Youtube } from "lucide-react";

type Channel = { id: string; name: string; service: string; type: string; isDisconnected: boolean; isQueuePaused: boolean; organizationId: string };
type Status = { configured?: boolean; connected?: boolean; channels?: Channel[]; message?: string; error?: string };

export default function BufferPanel() {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState("");
  const [channels, setChannels] = useState<Channel[]>([]);
  const [channelId, setChannelId] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [mode, setMode] = useState<"queue" | "scheduled">("queue");
  const [dueAt, setDueAt] = useState("");
  const [privacy, setPrivacy] = useState("public");
  const [madeForKids, setMadeForKids] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadStatus = useCallback(async () => {
    setBusy(true); setError("");
    try {
      const session = await fetch("/api/auth/session", { cache: "no-store" }).then((r) => r.json());
      setConfigured(Boolean(session.configured));
      setAuthenticated(Boolean(session.authenticated));
      if (!session.authenticated) { setChannels([]); return; }
      const response = await fetch("/api/buffer/status", { cache: "no-store" });
      const data = (await response.json()) as Status;
      if (!response.ok) throw new Error(data.error || "Could not read Buffer status.");
      if (data.error) throw new Error(data.error);
      setChannels(data.channels || []);
      if (!channelId && data.channels?.length) {
        const first = data.channels.find((channel) => channel.service.toLowerCase() === "youtube");
        if (first) setChannelId(first.id);
      }
      if (!data.configured) setError(data.message || "Buffer API key is not configured.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Connection check failed.");
    } finally { setBusy(false); }
  }, [channelId]);

  useEffect(() => { void loadStatus(); }, [loadStatus]);

  async function signIn(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const response = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Sign-in failed.");
      setPassword(""); setAuthenticated(true); await loadStatus();
    } catch (e) { setError(e instanceof Error ? e.message : "Sign-in failed."); }
    finally { setBusy(false); }
  }

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    setAuthenticated(false); setChannels([]); setMessage(""); setError("");
  }

  async function schedule(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/buffer/schedule", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channelId, videoUrl, title, caption, mode, dueAt: mode === "scheduled" ? new Date(dueAt).toISOString() : undefined, privacy, madeForKids }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Buffer scheduling failed.");
      setMessage(`Added to Buffer successfully. Post ID: ${data.post.id}${data.post.dueAt ? ` · ${new Date(data.post.dueAt).toLocaleString()}` : ""}`);
      setVideoUrl(""); setTitle(""); setCaption(""); setMode("queue"); setDueAt("");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not schedule this Short."); }
    finally { setBusy(false); }
  }

  const youtubeChannels = channels.filter((channel) => channel.service.toLowerCase() === "youtube");
  if (configured === null) return <div className="panel buffer-panel"><p>Checking secure connection…</p></div>;

  if (!configured) return <div className="panel buffer-panel">
    <div className="buffer-panel-heading"><div className="buffer-brand-icon"><LockKeyhole size={22}/></div><div><h2>Secure workspace setup required</h2><p>Before connecting Buffer, configure the app password and session secret on your hosting provider.</p></div></div>
    <div className="buffer-callout"><ShieldCheck size={18}/><div><strong>Protect your publishing controls</strong><p>Set STORYFORGE_ACCESS_PASSWORD and a random STORYFORGE_SESSION_SECRET (at least 32 characters). Never put these values in GitHub files.</p></div></div>
  </div>;

  if (!authenticated) return <div className="panel buffer-panel">
    <div className="buffer-panel-heading"><div className="buffer-brand-icon"><LockKeyhole size={22}/></div><div><h2>Sign in to publishing controls</h2><p>This extra password gate protects your connected Buffer account.</p></div></div>
    <form className="buffer-form buffer-login" onSubmit={signIn}>
      <label>STORYFORGE access password<input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter your app password" required/></label>
      <button className="primary-button" disabled={busy}>{busy ? "Signing in…" : "Unlock Buffer controls"}</button>
    </form>
    {error && <div className="buffer-error">{error}</div>}
  </div>;

  return <div className="buffer-workspace">
    <div className="panel buffer-panel">
      <div className="buffer-panel-heading"><div className="buffer-brand-icon"><Youtube size={23}/></div><div><h2>Buffer · YouTube Shorts</h2><p>Secure connection to your existing Buffer account.</p></div><div className="buffer-heading-actions"><button className="secondary-button" onClick={() => void loadStatus()} disabled={busy}><RefreshCw size={14}/> Refresh</button><button className="icon-button" onClick={signOut} title="Sign out"><LogOut size={17}/></button></div></div>
      <div className="buffer-connection-row"><span className="connection-indicator"/> <strong>{youtubeChannels.length ? `${youtubeChannels.length} YouTube channel(s) found` : "No YouTube channel found"}</strong><a href="https://publish.buffer.com/settings/channels" target="_blank" rel="noreferrer">Open Buffer <ExternalLink size={12}/></a></div>
      {error && <div className="buffer-error">{error}</div>}
      {youtubeChannels.length === 0 && !error && <div className="buffer-callout"><Youtube size={18}/><div><strong>Connect your YouTube channel in Buffer</strong><p>Once it appears in your Buffer account, refresh this panel.</p></div></div>}
    </div>

    <div className="panel buffer-panel">
      <div className="panel-heading"><div><h3>Schedule a finished Short</h3><p>Send a rendered video to Buffer&apos;s publishing queue.</p></div><span className="badge blue">Buffer API</span></div>
      <div className="buffer-callout"><ShieldCheck size={18}/><div><strong>Video rendering is not connected yet</strong><p>For now, provide a direct public HTTPS video-file URL. Buffer must be able to fetch the file without signing in, and the link must stay active until it publishes.</p></div></div>
      <form className="buffer-form" onSubmit={schedule}>
        <label>YouTube channel<select value={channelId} onChange={(e) => setChannelId(e.target.value)} required><option value="">Select a channel</option>{youtubeChannels.map((channel) => <option key={channel.id} value={channel.id}>{channel.name}{channel.isDisconnected ? " · disconnected" : channel.isQueuePaused ? " · queue paused" : ""}</option>)}</select></label>
        <label>Direct video URL<input type="url" value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} placeholder="https://storage.example.com/story-short.mp4" required/></label>
        <label>YouTube title<input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} placeholder="A short, engaging title (max 100 characters)" required/></label>
        <label>Description and hashtags<textarea value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={5000} rows={4} placeholder="Write the YouTube description and relevant hashtags…"/></label>
        <div className="buffer-form-grid">
          <label>Publishing method<select value={mode} onChange={(e) => setMode(e.target.value as "queue" | "scheduled")}><option value="queue">Add to Buffer queue</option><option value="scheduled">Choose exact time</option></select></label>
          <label>Privacy<select value={privacy} onChange={(e) => setPrivacy(e.target.value)}><option value="public">Public</option><option value="unlisted">Unlisted</option><option value="private">Private</option></select></label>
        </div>
        {mode === "scheduled" && <label>Publish date and time<input type="datetime-local" value={dueAt} onChange={(e) => setDueAt(e.target.value)} required/></label>}
        <label className="buffer-checkbox"><input type="checkbox" checked={madeForKids} onChange={(e) => setMadeForKids(e.target.checked)}/> This video is made for kids</label>
        <div className="buffer-submit-row"><span><CheckCircle2 size={14}/> AI-generated content disclosure is enabled.</span><button className="primary-button" type="submit" disabled={busy || youtubeChannels.length === 0}>{busy ? "Working…" : <><CalendarClock size={15}/> Send to Buffer</>}</button></div>
      </form>
      {message && <div className="buffer-success">{message}</div>}
      {error && <div className="buffer-error">{error}</div>}
    </div>
    <p className="buffer-footnote">Buffer&apos;s YouTube publishing rules and your channel&apos;s posting limits still apply. Check the scheduled item in Buffer before relying on automatic publishing.</p>
  </div>;
}
