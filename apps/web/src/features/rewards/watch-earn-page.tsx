import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Play } from "lucide-react";
import { Link } from "react-router-dom";
import { EmptyState, ErrorState, LoadingState, Notification } from "@/components/shared/feedback";
import { Breadcrumbs, Card, SectionHeading } from "@/components/shared/presentation";
import { Button } from "@/components/ui/button";
import { apiRequest, ClientApiError } from "@/features/auth/api";
import { useAuth } from "@/features/auth/auth-context";

type VideoItem = {
  id: string;
  slug: string;
  title: string;
  description: string;
  videoUrl: string;
  durationSeconds: number;
  minWatchRatioBps: number;
  rewardCoins: number;
  dailyCapPerUser: number;
  fixture: boolean;
};

type ActiveSession = {
  campaignId: string;
  sessionId: string;
  playbackToken: string;
  videoUrl: string;
  requiredSeconds: number;
  watchedSeconds: number;
  status: string;
  title: string;
  rewardCoins: number;
};

type RewardStatus = {
  videosUsedToday: number;
  dailyVideoLimit: number;
  videosRemainingToday: number;
  videoClaimCountById: Record<string, number>;
};

type VideoHistoryRow = {
  id: string;
  status: string;
  watchedSeconds: number;
  startedAt: string;
  campaign: { title: string; rewardCoins: number };
};

export function WatchEarnPage() {
  const { user, csrfToken } = useAuth();
  const [videos, setVideos] = useState<VideoItem[] | null>(null);
  const [status, setStatus] = useState<RewardStatus | null>(null);
  const [history, setHistory] = useState<VideoHistoryRow[]>([]);
  const [active, setActive] = useState<ActiveSession | null>(null);
  const [mediaFailed, setMediaFailed] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [claiming, setClaiming] = useState(false);
  const timerRef = useRef<number | null>(null);

  function loadMemberData() {
    if (!user) return;
    apiRequest<RewardStatus>("/me/rewards/status").then(setStatus).catch(() => {});
    apiRequest<{ videoSessions: VideoHistoryRow[] }>("/me/rewards/history")
      .then((res) => setHistory(res.videoSessions))
      .catch(() => {});
  }

  useEffect(() => {
    document.title = "Watch & Earn | THE MEMENTO";
    apiRequest<{ videos: VideoItem[] }>("/rewards/overview")
      .then((res) => setVideos(res.videos))
      .catch((err) => setError(err instanceof ClientApiError ? err.message : "Could not load video campaigns."));
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
    };
  }, []);

  useEffect(() => {
    loadMemberData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  async function startVideo(video: VideoItem) {
    if (!user) {
      setError("Sign in to start Watch & Earn rewards.");
      return;
    }
    setError("");
    setNotice("");
    setMediaFailed(false);
    if (timerRef.current !== null) window.clearInterval(timerRef.current);
    try {
      const started = await apiRequest<{ sessionId: string; playbackToken: string; requiredSeconds: number }>(
        `/rewards/videos/${video.id}/start`,
        { method: "POST", csrfToken },
      );
      setActive({
        campaignId: video.id,
        sessionId: started.sessionId,
        playbackToken: started.playbackToken,
        videoUrl: video.videoUrl,
        requiredSeconds: started.requiredSeconds,
        watchedSeconds: 0,
        status: "WATCHING",
        title: video.title,
        rewardCoins: video.rewardCoins,
      });

      timerRef.current = window.setInterval(async () => {
        if (document.visibilityState === "hidden") return;
        try {
          const prog = await apiRequest<{ watchedSeconds: number; requiredSeconds: number; status: string }>(
            `/rewards/videos/sessions/${started.sessionId}/progress`,
            {
              method: "POST",
              csrfToken,
              body: { deltaSeconds: 5, playbackToken: started.playbackToken },
            },
          );
          setActive((prev) =>
            prev && prev.sessionId === started.sessionId
              ? { ...prev, watchedSeconds: prog.watchedSeconds, status: prog.status }
              : prev,
          );
          if (prog.status === "COMPLETED" && timerRef.current !== null) {
            window.clearInterval(timerRef.current);
            timerRef.current = null;
          }
        } catch {
          // Stop silently if session closed.
        }
      }, 5000);
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not start watch session.");
    }
  }

  async function claimReward() {
    if (!active) return;
    setClaiming(true);
    setError("");
    try {
      const res = await apiRequest<{ coinsAwarded: number; balance: number }>(
        `/rewards/videos/sessions/${active.sessionId}/claim`,
        { method: "POST", csrfToken },
      );
      setActive((prev) => (prev ? { ...prev, status: "REWARDED" } : prev));
      setNotice(`Verified completion! +${res.coinsAwarded} coins credited. New balance: ${res.balance} coins.`);
      loadMemberData();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not claim reward.");
    } finally {
      setClaiming(false);
    }
  }

  const pct = active ? Math.min(100, Math.round((active.watchedSeconds / Math.max(1, active.requiredSeconds)) * 100)) : 0;

  return (
    <div className="shell rewards-page">
      <Breadcrumbs current="Watch & Earn" />
      <header className="photo-intro">
        <p className="eyebrow">Rewards</p>
        <h1>Watch & Earn</h1>
        <p className="photo-description">
          Coins are issued only after server-verified playback duration and daily limit checks — never simply for opening a video.
        </p>
      </header>

      {!user && (
        <Notification>
          <Link className="text-link" to="/login">Sign in</Link> to track video completion and credit reward coins.
        </Notification>
      )}
      {status && (
        <div className="rewards-status-strip">
          <span><strong>Daily rewards used:</strong> {status.videosUsedToday} / {status.dailyVideoLimit}</span>
          <span><strong>Remaining today:</strong> {status.videosRemainingToday}</span>
          <span><strong>Reset schedule:</strong> 00:00 UTC daily</span>
        </div>
      )}

      {error && <ErrorState title="Watch & Earn notice" description={error} />}
      {notice && <Notification>{notice}</Notification>}

      {active && (
        <Card className="account-panel active-watch-panel">
          <p className="eyebrow">Active session · {active.status}</p>
          <h2>{active.title}</h2>
          <p>Reward upon verified completion: <strong>+{active.rewardCoins} coins</strong></p>

          <div className="watch-player-wrap">
            {!mediaFailed ? (
              <video
                className="watch-video-el"
                src={active.videoUrl}
                controls
                playsInline
                preload="metadata"
                onError={() => setMediaFailed(true)}
                aria-label={active.title}
              />
            ) : (
              <div className="watch-video-fallback">
                Video file is not yet uploaded to storage ({active.videoUrl}). Server-side elapsed-duration tracking remains active while this tab stays visible.
              </div>
            )}
          </div>

          <div className="watch-progress-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Video completion progress">
            <div className="watch-progress-fill" style={{ width: `${pct}%` }} />
          </div>
          <p className="sample-note">
            Verified progress: {active.watchedSeconds} / {active.requiredSeconds} seconds ({pct}%). Heartbeats pause if this tab is hidden.
          </p>
          {active.status === "REWARDED" ? (
            <p className="inline-icon-note"><CheckCircle2 size={16} aria-hidden="true" /> Reward claimed.</p>
          ) : (
            <Button type="button" onClick={claimReward} disabled={claiming || active.watchedSeconds < active.requiredSeconds}>
              {claiming ? "Verifying…" : `Claim +${active.rewardCoins} coins`}
            </Button>
          )}
        </Card>
      )}

      {!videos ? (
        <LoadingState label="Loading eligible videos…" />
      ) : videos.length === 0 ? (
        <EmptyState
          title="No video campaigns published yet"
          description="Approved Watch & Earn studio films will appear here once configured by B2World."
          action={<Button asChild variant="outline"><Link to="/rewards/games">Explore Play & Earn</Link></Button>}
        />
      ) : (
        <div className="rewards-hub-grid">
          {videos.map((video) => {
            const claimedToday = status?.videoClaimCountById[video.id] ?? 0;
            const capped = claimedToday >= video.dailyCapPerUser;
            return (
              <Card key={video.id} className="account-panel">
                <p className="eyebrow">
                  +{video.rewardCoins} coins · {video.durationSeconds}s
                  {video.fixture ? " · Sample campaign" : ""}
                </p>
                <h2>{video.title}</h2>
                <p>{video.description}</p>
                <p className="sample-note">
                  Complete at least {Math.round(video.minWatchRatioBps / 100)}% to claim · Daily cap: {claimedToday}/{video.dailyCapPerUser}
                  {capped ? " · Completed today" : ""}
                </p>
                <Button type="button" variant="outline" disabled={capped} onClick={() => startVideo(video)}>
                  {capped ? <CheckCircle2 size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
                  {capped ? "Completed today" : "Start watching"}
                </Button>
              </Card>
            );
          })}
        </div>
      )}

      {history.length > 0 && (
        <section className="rewards-section" aria-labelledby="watch-history-title">
          <SectionHeading id="watch-history-title" title="Your Watch & Earn history" />
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Watch & Earn history">
            <table className="audit-table">
              <thead>
                <tr>
                  <th>Date (IST)</th>
                  <th>Campaign</th>
                  <th>Watched</th>
                  <th>Status</th>
                  <th>Reward</th>
                </tr>
              </thead>
              <tbody>
                {history.slice(0, 15).map((row) => (
                  <tr key={row.id}>
                    <td>{new Date(row.startedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })}</td>
                    <td>{row.campaign.title}</td>
                    <td>{row.watchedSeconds}s</td>
                    <td>{row.status}</td>
                    <td>{row.status === "REWARDED" ? `+${row.campaign.rewardCoins}` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
