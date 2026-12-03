"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { CheckCircle2, ExternalLink, KeyRound, LockKeyhole, LogOut, RefreshCw, ShieldCheck, Trash2, Youtube } from "lucide-react";

type Channel = {
  id: string;
  name: string;
  service: string;
  type: string;
  isDisconnected: boolean;
  isQueuePaused: boolean;
  organizationId: string;
  organizationName?: string;
};
type BufferStatus = { connected?: boolean; configured?: boolean; missing?: string[]; message?: string; error?: string };

export default function BufferPanel() {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [channels, setChannels] = useState<Channel[]>([]);
  const [channelId, setChannelId] = useState("");
  const [connection, setConnection] = useState<BufferStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refreshConnection = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/buffer/status", { cache: "no-store" });
      const data = (await response.json()) as BufferStatus;
      setConnection(data);
      if (!response.ok) throw new Error(data.error || "Could not check Buffer connection.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not check Buffer connection.");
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
      if (session.authenticated) await refreshConnection();
    } catch {
      setError("Could not check the secure STORYFORGE session.");
      setConfigured(false);
    }
  }, [refreshConnection]);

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
      await refreshConnection();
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
    setChannels([]);
    setChannelId("");
    setConnection(null);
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
      const youtubeChannels = (data.channels || []).filter((channel) => channel.service.toLowerCase() === "youtube");
      setChannels(youtubeChannels);
      if (youtubeChannels.length) {
        const firstConnected = youtubeChannels.find((channel) => !channel.isDisconnected) || youtubeChannels[0];
        setChannelId(firstConnected.id);
        setNotice("Buffer is connected. Choose the YouTube channel for STORYFORGE.");
      } else {
        setError("The API key works, but no YouTube channel was found in this Buffer account. Connect a YouTube channel in Buffer, then check again.");
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Buffer connection check failed.");
    } finally {
      setBusy(false);
    }
  }

  async function saveConnection() {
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
      const data = await response.json() as { error?: string; channel?: string; organization?: string };
      if (!response.ok) throw new Error(data.error || "Could not save Buffer connection.");
      setApiKey("");
      setChannels([]);
      setChannelId("");
      setNotice("Connected to " + (data.channel || "your YouTube channel") + ". The key is saved as an encrypted GitHub Actions secret.");
      await refreshConnection();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save Buffer connection.");
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    const confirmed = window.confirm("Remove the saved Buffer API key and channel from GitHub Actions secrets?");
    if (!confirmed) return;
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
      if (!response.ok) throw new Error(data.error || "Could not disconnect Buffer.");
      setConnection({ connected: false, configured: false });
      setApiKey("");
      setChannels([]);
      setChannelId("");
      setNotice("Buffer connection removed from GitHub Actions secrets.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not disconnect Buffer.");
    } finally {
      setBusy(false);
    }
  }

  if (configured === null) {
    return <div className="panel buffer-panel"><p>Checking secure connection…</p></div>;
  }

  if (!configured) {
    return <div className="panel buffer-panel">
      <div className="buffer-panel-heading">
        <div className="buffer-brand-icon"><LockKeyhole size={22}/></div>
        <div><h2>Secure workspace setup required</h2><p>Set the STORYFORGE website password and session secret in Vercel before connecting a publishing account.</p></div>
      </div>
      <div className="buffer-callout"><ShieldCheck size={18}/><div><strong>Protect your publishing controls</strong><p>Configure STORYFORGE_ACCESS_PASSWORD and a random STORYFORGE_SESSION_SECRET with at least 32 characters in Vercel, then redeploy. Never put these values in source code.</p></div></div>
    </div>;
  }

  if (!authenticated) {
    return <div className="panel buffer-panel">
      <div className="buffer-panel-heading"><div className="buffer-brand-icon"><LockKeyhole size={22}/></div><div><h2>Sign in to publishing settings</h2><p>This password gate protects your Buffer connection and publishing controls.</p></div></div>
      <form className="buffer-form buffer-login" onSubmit={signIn}>
        <label>STORYFORGE access password<input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your app password" required/></label>
        <button className="primary-button" disabled={busy}>{busy ? "Signing in…" : "Unlock Buffer settings"}</button>
      </form>
      {error && <div className="buffer-error">{error}</div>}
    </div>;
  }

  const connected = Boolean(connection?.connected);

  return <div className="buffer-workspace">
    <div className="panel buffer-panel">
      <div className="buffer-panel-heading">
        <div className="buffer-brand-icon"><Youtube size={23}/></div>
        <div><h2>Buffer · YouTube Shorts</h2><p>STORYFORGE will render each Short, upload the MP4 to Buffer and add it to your YouTube channel queue.</p></div>
        <div className="buffer-heading-actions">
          <span className={"badge " + (connected ? "green" : "amber")}>{connected ? "CONNECTED" : "NOT CONNECTED"}</span>
          <button className="secondary-button" onClick={() => void refreshConnection()} disabled={busy}><RefreshCw size={14}/></button>
          <button className="icon-button" onClick={signOut} title="Sign out"><LogOut size={17}/></button>
        </div>
      </div>
      {connection?.message && <div className="buffer-connection-row"><span className="connection-indicator"/><strong>{connection.message}</strong></div>}
      {connected && <div className="buffer-callout connected-callout"><CheckCircle2 size={18}/><div><strong>Buffer is ready for the production workflow</strong><p>The API key, organization ID and YouTube channel ID are stored as encrypted GitHub Actions secrets. The website cannot read the secret values back.</p></div></div>}
      {!connected && <div className="buffer-callout"><KeyRound size={18}/><div><strong>Connect with your Buffer API key</strong><p>Use the personal API key from Buffer. The connection check will list your channels so you can choose the correct YouTube channel.</p></div></div>}
      <div className="buffer-link-row"><a href="https://publish.buffer.com/settings/api" target="_blank" rel="noreferrer">Open Buffer API settings <ExternalLink size={13}/></a><a href="https://developers.buffer.com/guides/authentication.html" target="_blank" rel="noreferrer">API security guide <ExternalLink size={13}/></a></div>
    </div>

    <div className="panel buffer-panel">
      <div className="panel-heading"><div><h3>{connected ? "Replace or update API key" : "Add Buffer API key"}</h3><p>API key is used only by the server and the scheduled production runner.</p></div><span className="badge blue">Secure setup</span></div>
      <form className="buffer-form" onSubmit={inspectBuffer}>
        <label>Buffer API key
          <input
            type="password"
            autoComplete="new-password"
            spellCheck={false}
            value={apiKey}
            onChange={(event) => setApiKey(event.target.value)}
            placeholder="Paste your Buffer personal API key"
            required
          />
        </label>
        <div className="buffer-submit-row">
          <span><ShieldCheck size={14}/> Never committed to source or browser storage.</span>
          <button className="primary-button" type="submit" disabled={busy || apiKey.trim().length < 12}>
            <KeyRound size={15}/>{busy ? "Checking Buffer…" : "Find my Buffer channels"}
          </button>
        </div>
      </form>

      {channels.length > 0 && <div className="buffer-channel-picker">
        <label>YouTube channel
          <select value={channelId} onChange={(event) => setChannelId(event.target.value)}>
            {channels.map((channel) => (
              <option key={channel.id} value={channel.id} disabled={channel.isDisconnected}>
                {channel.name} · {channel.organizationName || "Buffer"}{channel.isDisconnected ? " · disconnected" : channel.isQueuePaused ? " · queue paused" : ""}
              </option>
            ))}
          </select>
        </label>
        <p>Only YouTube channels are shown. If the queue is paused, resume it in Buffer before expecting posts to publish.</p>
        <button className="primary-button" onClick={saveConnection} disabled={busy || !channelId || channels.find((channel) => channel.id === channelId)?.isDisconnected}>
          <ShieldCheck size={15}/>{busy ? "Saving encrypted connection…" : "Save Buffer connection"}
        </button>
      </div>}

      {connected && <div className="buffer-disconnect-row">
        <span>To change channels, enter a new API key and select a different YouTube channel.</span>
        <button className="secondary-button" onClick={disconnect} disabled={busy}><Trash2 size={14}/> Disconnect</button>
      </div>}

      {notice && <div className="buffer-success">{notice}</div>}
      {error && <div className="buffer-error">{error}</div>}
    </div>

    <div className="panel buffer-panel buffer-setup-guide">
      <h3>What permissions should the Buffer key have?</h3>
      <p>Enable <strong>account:read</strong> to find organizations and channels, <strong>assets:write</strong> to upload the finished MP4 to Buffer, and <strong>posts:write</strong> to create the queued YouTube Short.</p>
      <p>STORYFORGE adds posts to your Buffer queue. Buffer handles the final publishing time using the schedule configured for that YouTube channel.</p>
      <div className="buffer-callout"><ShieldCheck size={18}/><div><strong>How the key is protected</strong><p>The browser sends the key to the authenticated server only when you connect. The server validates it with Buffer, encrypts it using GitHub's repository public key, and stores it as a GitHub Actions secret. It is not saved to localStorage or the repository.</p></div></div>
    </div>
  </div>;
}
