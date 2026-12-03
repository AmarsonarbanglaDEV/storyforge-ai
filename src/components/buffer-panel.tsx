"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { CheckCircle2, ExternalLink, KeyRound, LockKeyhole, LogOut, RefreshCw, ShieldCheck, Trash2, Youtube, CloudUpload } from "lucide-react";

type Channel = {
  id: string;
  name: string;
  service: string;
  isDisconnected: boolean;
  isQueuePaused: boolean;
  organizationId: string;
  organizationName?: string;
};
type Status = {
  configured?: boolean;
  connected?: boolean;
  bufferConnected?: boolean;
  storageConnected?: boolean;
  missing?: string[];
  message?: string;
  error?: string;
};

export default function BufferPanel() {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [channels, setChannels] = useState<Channel[]>([]);
  const [channelId, setChannelId] = useState("");
  const [status, setStatus] = useState<Status | null>(null);
  const [r2AccountId, setR2AccountId] = useState("");
  const [r2BucketName, setR2BucketName] = useState("");
  const [r2AccessKeyId, setR2AccessKeyId] = useState("");
  const [r2SecretAccessKey, setR2SecretAccessKey] = useState("");
  const [r2PublicBaseUrl, setR2PublicBaseUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refresh = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/buffer/status", { cache: "no-store" });
      const data = await response.json() as Status;
      setStatus(data);
      if (!response.ok) throw new Error(data.error || "Could not check publishing setup.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not check publishing setup.");
    } finally {
      setBusy(false);
    }
  }, []);

  const loadSession = useCallback(async () => {
    try {
      const response = await fetch("/api/auth/session", { cache: "no-store" });
      const session = await response.json() as { configured?: boolean; authenticated?: boolean };
      setConfigured(Boolean(session.configured));
      setAuthenticated(Boolean(session.authenticated));
      if (session.authenticated) await refresh();
    } catch {
      setError("Could not check the secure STORYFORGE session.");
      setConfigured(false);
    }
  }, [refresh]);

  useEffect(() => { void loadSession(); }, [loadSession]);

  async function signIn(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error || "Sign-in failed.");
      setPassword("");
      setAuthenticated(true);
      await refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Sign-in failed.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    setAuthenticated(false);
    setApiKey("");
    setR2AccessKeyId("");
    setR2SecretAccessKey("");
    setChannels([]);
    setStatus(null);
    setNotice("");
    setError("");
  }

  async function inspectBuffer(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    setChannels([]);
    setChannelId("");
    try {
      const response = await fetch("/api/buffer/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "inspect", apiKey }),
      });
      const data = await response.json() as { error?: string; channels?: Channel[] };
      if (!response.ok) throw new Error(data.error || "Buffer connection check failed.");
      const found = (data.channels || []).filter((channel) => channel.service.toLowerCase() === "youtube");
      setChannels(found);
      const available = found.find((channel) => !channel.isDisconnected);
      if (available) {
        setChannelId(available.id);
        setNotice("Buffer API key verified. Select the channel to connect.");
      } else {
        setError("The key worked, but no connected YouTube channel was found. Connect a YouTube channel in Buffer, then check again.");
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Buffer connection check failed.");
    } finally {
      setBusy(false);
    }
  }

  async function saveBuffer() {
    const selected = channels.find((channel) => channel.id === channelId);
    if (!selected) {
      setError("Select a YouTube channel first.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/buffer/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "connect",
          apiKey,
          organizationId: selected.organizationId,
          channelId: selected.id,
        }),
      });
      const data = await response.json() as { error?: string; channel?: string };
      if (!response.ok) throw new Error(data.error || "Could not save Buffer connection.");
      setApiKey("");
      setChannels([]);
      setChannelId("");
      setNotice("Buffer connected to " + (data.channel || "your YouTube channel") + ". The API key is encrypted in GitHub Actions secrets.");
      await refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save Buffer connection.");
    } finally {
      setBusy(false);
    }
  }

  async function saveStorage(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/buffer/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "connect-storage",
          r2AccountId,
          r2BucketName,
          r2AccessKeyId,
          r2SecretAccessKey,
          r2PublicBaseUrl,
        }),
      });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error || "Could not save the R2 storage settings.");
      setR2AccessKeyId("");
      setR2SecretAccessKey("");
      setNotice("Cloudflare R2 settings saved as encrypted GitHub Actions secrets. Test the public bucket URL with one manual Short.");
      await refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save Cloudflare R2 settings.");
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    if (!window.confirm("Remove both the Buffer and Cloudflare R2 credentials from GitHub Actions secrets?")) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/buffer/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "disconnect" }),
      });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error || "Could not disconnect publishing services.");
      setStatus({ bufferConnected: false, storageConnected: false });
      setApiKey("");
      setChannels([]);
      setChannelId("");
      setNotice("Buffer and R2 credentials removed from GitHub Actions secrets.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not disconnect.");
    } finally {
      setBusy(false);
    }
  }

  if (configured === null) return <div className="panel buffer-panel"><p>Checking secure connection…</p></div>;

  if (!configured) return <div className="panel buffer-panel">
    <div className="buffer-panel-heading"><div className="buffer-brand-icon"><LockKeyhole size={22}/></div><div><h2>Secure workspace setup required</h2><p>Set the STORYFORGE website password and session secret in Vercel before connecting publishing services.</p></div></div>
    <div className="buffer-callout"><ShieldCheck size={18}/><div><strong>Protect your publishing controls</strong><p>Configure STORYFORGE_ACCESS_PASSWORD and a random STORYFORGE_SESSION_SECRET with at least 32 characters in Vercel, then redeploy.</p></div></div>
  </div>;

  if (!authenticated) return <div className="panel buffer-panel">
    <div className="buffer-panel-heading"><div className="buffer-brand-icon"><LockKeyhole size={22}/></div><div><h2>Sign in to publishing settings</h2><p>This password gate protects the Buffer and storage credentials.</p></div></div>
    <form className="buffer-form buffer-login" onSubmit={signIn}>
      <label>STORYFORGE access password<input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your app password" required/></label>
      <button className="primary-button" disabled={busy}>{busy ? "Signing in…" : "Unlock publishing settings"}</button>
    </form>
    {error && <div className="buffer-error">{error}</div>}
  </div>;

  const bufferConnected = Boolean(status?.bufferConnected);
  const storageConnected = Boolean(status?.storageConnected);

  return <div className="buffer-workspace">
    <div className="panel buffer-panel">
      <div className="buffer-panel-heading">
        <div className="buffer-brand-icon"><Youtube size={23}/></div>
        <div><h2>Buffer · YouTube Shorts</h2><p>Each finished Short is sent to Buffer and added to your selected YouTube channel queue.</p></div>
        <div className="buffer-heading-actions">
          <span className={"badge " + (bufferConnected ? "green" : "amber")}>{bufferConnected ? "BUFFER CONNECTED" : "BUFFER NOT SET"}</span>
          <button className="secondary-button" onClick={() => void refresh()} disabled={busy}><RefreshCw size={14}/></button>
          <button className="icon-button" onClick={signOut} title="Sign out"><LogOut size={17}/></button>
        </div>
      </div>
      <div className="buffer-link-row"><a href="https://publish.buffer.com/settings/api" target="_blank" rel="noreferrer">Buffer API settings <ExternalLink size={13}/></a><a href="https://developers.buffer.com/guides/authentication.html" target="_blank" rel="noreferrer">Buffer API guide <ExternalLink size={13}/></a></div>
      <div className="buffer-callout"><ShieldCheck size={18}/><div><strong>Secure API key field</strong><p>Paste the Buffer API key below. STORYFORGE validates it, lists your connected YouTube channels, and stores the selected key and IDs as encrypted GitHub Actions secrets.</p></div></div>
    </div>

    <div className="panel buffer-panel">
      <div className="panel-heading"><div><h3>{bufferConnected ? "Update Buffer channel or API key" : "Add Buffer API key"}</h3><p>Permissions: account:read and posts:write. Buffer also handles the YouTube publishing queue.</p></div><span className="badge blue">1 · Buffer</span></div>
      <form className="buffer-form" onSubmit={inspectBuffer}>
        <label>Buffer API key<input type="password" autoComplete="new-password" spellCheck={false} value={apiKey} onChange={(event) => setApiKey(event.target.value)} placeholder="Paste your Buffer personal API key" required/></label>
        <div className="buffer-submit-row"><span><ShieldCheck size={14}/> Not saved in browser storage.</span><button className="primary-button" type="submit" disabled={busy || apiKey.trim().length < 12}><KeyRound size={15}/>{busy ? "Checking…" : "Find my YouTube channels"}</button></div>
      </form>
      {channels.length > 0 && <div className="buffer-channel-picker">
        <label>Choose a YouTube channel<select value={channelId} onChange={(event) => setChannelId(event.target.value)}>{channels.map((channel) => <option key={channel.id} value={channel.id} disabled={channel.isDisconnected}>{channel.name}{channel.organizationName ? " · " + channel.organizationName : ""}{channel.isDisconnected ? " · disconnected" : channel.isQueuePaused ? " · queue paused" : ""}</option>)}</select></label>
        <p>Queue-paused channels must be resumed in Buffer before posts can publish.</p>
        <button className="primary-button" onClick={saveBuffer} disabled={busy || !channelId || channels.find((item) => item.id === channelId)?.isDisconnected}>{busy ? "Saving…" : "Save Buffer connection"}</button>
      </div>}
      <div className="buffer-connection-row"><span className={"connection-indicator " + (bufferConnected ? "" : "offline")}/><strong>{bufferConnected ? "Buffer credentials saved" : "Waiting for Buffer API key and channel selection"}</strong></div>
    </div>

    <div className="panel buffer-panel">
      <div className="panel-heading"><div><h3>Media storage · Cloudflare R2</h3><p>Buffer needs a public HTTPS video URL. STORYFORGE uploads each rendered MP4 to your R2 bucket first.</p></div><span className={"badge " + (storageConnected ? "green" : "amber")}>{storageConnected ? "STORAGE CONNECTED" : "STORAGE NOT SET"}</span></div>
      <div className="buffer-callout"><CloudUpload size={18}/><div><strong>Why this is needed</strong><p>Buffer's current API accepts a publicly accessible video URL rather than a local file upload. R2 stores the MP4 and provides the URL that Buffer can fetch when the post is due.</p></div></div>
      <form className="buffer-form" onSubmit={saveStorage}>
        <label>Cloudflare Account ID<input value={r2AccountId} onChange={(event) => setR2AccountId(event.target.value)} placeholder="32-character Cloudflare account ID" required/></label>
        <label>R2 bucket name<input value={r2BucketName} onChange={(event) => setR2BucketName(event.target.value)} placeholder="storyforge-media" required/></label>
        <label>R2 S3 Access Key ID<input type="password" autoComplete="new-password" value={r2AccessKeyId} onChange={(event) => setR2AccessKeyId(event.target.value)} placeholder="R2 Access Key ID" required/></label>
        <label>R2 S3 Secret Access Key<input type="password" autoComplete="new-password" value={r2SecretAccessKey} onChange={(event) => setR2SecretAccessKey(event.target.value)} placeholder="R2 Secret Access Key" required/></label>
        <label>Public base URL<input type="url" value={r2PublicBaseUrl} onChange={(event) => setR2PublicBaseUrl(event.target.value)} placeholder="https://media.yourdomain.com or https://pub-....r2.dev" required/></label>
        <p className="buffer-helper-text">Create an R2 bucket and an Object Read &amp; Write API token. Enable public access for this bucket and use its public custom domain (recommended) or its r2.dev URL for initial testing.</p>
        <div className="buffer-submit-row"><span><ShieldCheck size={14}/> R2 credentials are encrypted in GitHub.</span><button className="primary-button" type="submit" disabled={busy || !r2AccountId || !r2BucketName || !r2AccessKeyId || !r2SecretAccessKey || !r2PublicBaseUrl}>{busy ? "Saving…" : "Save media storage"}</button></div>
      </form>
      <div className="buffer-connection-row"><span className={"connection-indicator " + (storageConnected ? "" : "offline")}/><strong>{storageConnected ? "R2 storage settings saved" : "Waiting for R2 bucket and access credentials"}</strong></div>
    </div>

    <div className="panel buffer-panel">
      <h3>Publishing behavior</h3>
      <p className="buffer-helper-text">The automation adds each Short to the next available time slot in the selected Buffer channel. Buffer's own queue controls the final publish time. Keep the YouTube privacy variable set to <strong>unlisted</strong> for the first test.</p>
      <div className="buffer-callout"><ShieldCheck size={18}/><div><strong>Public media hosting</strong><p>The R2 bucket must serve each MP4 over the internet so Buffer can retrieve it later. The video file is public while stored there; do not place private footage in this bucket. Consider an R2 lifecycle rule to remove media after Buffer has published and no longer needs the file.</p></div></div>
      {(bufferConnected || storageConnected) && <div className="buffer-disconnect-row"><span>Remove all stored Buffer and R2 credentials.</span><button className="secondary-button" onClick={disconnect} disabled={busy}><Trash2 size={14}/> Disconnect both</button></div>}
    </div>

    {notice && <div className="buffer-success">{notice}</div>}
    {error && <div className="buffer-error">{error}</div>}
  </div>;
}
