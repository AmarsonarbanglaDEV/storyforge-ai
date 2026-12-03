"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, BookOpen, MessageCircle, RefreshCw, ThumbsDown, ThumbsUp } from "lucide-react";

type Story = {
  id: string;
  ts: number;
  type: string;
  category?: string;
  narrator: string;
  narrator_handle?: string;
  username: string;
  title: string;
  story: string;
  question: string;
  yt_id?: string;
  buffer_post_id?: string;
  buffer_status?: string;
  buffer_due_at?: string;
  views?: number;
  likes?: number;
  comments?: number;
};

type FeedResponse = { stories: Story[]; insights?: { notes?: string } };

export default function StoryFeed() {
  const [stories, setStories] = useState<Story[]>([]);
  const [votes, setVotes] = useState<Record<string, "narrator" | "other">>({});
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/feed", { cache: "no-store" });
      const data = await response.json() as FeedResponse & { error?: string };
      if (!response.ok) throw new Error(data.error || "Could not load the story feed.");
      setStories(data.stories || []);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load the story feed.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  useEffect(() => {
    if (!stories.length) return;
    try {
      const saved: Record<string, "narrator" | "other"> = {};
      for (const item of stories) {
        const value = localStorage.getItem("storyforge-vote-" + item.id);
        if (value === "narrator" || value === "other") saved[item.id] = value;
      }
      setVotes(saved);
    } catch {
      // Voting still works in memory if browser storage is unavailable.
    }
  }, [stories]);

  function saveVote(id: string, value: "narrator" | "other") {
    setVotes((previous) => ({ ...previous, [id]: value }));
    try {
      localStorage.setItem("storyforge-vote-" + id, value);
    } catch {
      // The vote remains available in component state if local storage is blocked.
    }
  }

  return <div className="studio-stack">
    <div className="panel feed-intro">
      <div><span className="badge blue">STORYFORGE COMMUNITY</span><h2>Read the story. Pick a side.</h2><p>Every post is original fiction generated for this channel. Open a story, share your perspective and watch its Short.</p></div>
      <button className="secondary-button" onClick={refresh} disabled={loading}><RefreshCw size={15}/>{loading ? "Loading…" : "Refresh feed"}</button>
    </div>
    {error && <div className="buffer-error">{error}</div>}
    {!loading && stories.length === 0 && !error && <div className="panel empty-state">No stories have been uploaded yet. Run your first Short from Story Studio.</div>}
    {stories.slice().reverse().map((item) => {
      const open = Boolean(expanded[item.id]);
      const vote = votes[item.id];
      return <article className="panel feed-story" key={item.id}>
        <div className="feed-meta"><span>{item.type}</span><span>u/{item.username} · fictional narrator</span><span>{new Date(item.ts * 1000).toLocaleDateString()}</span></div>
        <h2>{item.title}</h2>
        <p className="feed-narrator">Narrated by {item.narrator}{item.narrator_handle ? " · " + item.narrator_handle : ""}</p>
        {open && <div className="feed-story-body"><p>{item.story}</p><strong>{item.question}</strong></div>}
        <div className="feed-actions">
          <button className="secondary-button" onClick={() => setExpanded((previous) => ({ ...previous, [item.id]: !open }))}><BookOpen size={14}/>{open ? "Close story" : "Read story"}</button>
          {item.yt_id ? <a className="secondary-button" href={"https://www.youtube.com/shorts/" + item.yt_id} target="_blank" rel="noreferrer">Watch Short <ArrowUpRight size={14}/></a> : item.buffer_post_id ? <span className="badge blue">Added to Buffer queue · {item.buffer_status || "queued"}{item.buffer_due_at ? " · " + new Date(item.buffer_due_at).toLocaleString() : ""}</span> : null}
        </div>
        <div className="feed-poll">
          <div><strong>What do you think?</strong><small>{item.question}</small></div>
          <div className="feed-vote-buttons">
            <button className={vote === "narrator" ? "vote-selected" : ""} onClick={() => saveVote(item.id, "narrator")}><ThumbsUp size={14}/> Narrator</button>
            <button className={vote === "other" ? "vote-selected" : ""} onClick={() => saveVote(item.id, "other")}><ThumbsDown size={14}/> Other side</button>
          </div>
          <small className="feed-vote-note">{vote ? "Your choice is saved on this device only." : "Voting is a private, local interaction; it does not post a YouTube comment."}</small>
        </div>
        {item.yt_id ? <div className="feed-stats"><span><ThumbsUp size={13}/> {Number(item.likes || 0).toLocaleString()} YouTube likes</span><span><MessageCircle size={13}/> {Number(item.comments || 0).toLocaleString()} comments</span><span>{Number(item.views || 0).toLocaleString()} views</span></div> : item.buffer_post_id ? <div className="feed-stats"><span>Added to Buffer · {item.buffer_status || "queued"}</span>{item.buffer_due_at ? <span>Queue time: {new Date(item.buffer_due_at).toLocaleString()}</span> : null}</div> : null}
      </article>;
    })}
  </div>;
}
