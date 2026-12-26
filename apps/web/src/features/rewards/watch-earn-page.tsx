import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Play } from "lucide-react";
import { Link } from "react-router-dom";
import { EmptyState, ErrorState, LoadingState, Notification } from "@/components/shared/feedback";
import { Breadcrumbs, Card } from "@/components/shared/presentation";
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
  requiredSeconds: number;
  watchedSeconds: number;
  status: string;
  title: string;
  rewardCoins: number;
};

export function WatchEarnPage() {
  const { user, csrfToken } = useAuth();
  const [videos, setVideos] = useState<VideoItem[] | null>(null);
  const [active, setActive] = useState<ActiveSession | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [claiming, setClaiming] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    document.title = "Watch & Earn | THE MEMENTO";
    apiRequest<{ videos: VideoItem[] }>("/rewards/overview")
      .then((res) => setVideos(res.videos))
      .catch((err) => setError(err instanceof ClientApiError ? err.message : "Could not load video campaigns."));
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
    };
  }, []);

  async function startVideo(video: VideoItem) {
    if (!user) {
      setError("Sign in to start Watch & Earn rewards.");
      return;
    }
    setError("");
    setNotice("");
    if (timerRef.current !== null) window.clearInterval(timerRef.current);
    try {
      const started = await apiRequest<{ sessionId: string; requiredSeconds: number }>(
        `/rewards/videos/${video.id}/start`,
        { method: "POST", csrfToken },
      );
      setActive({
        campaignId: video.id,
        sessionId: started.sessionId,
        requiredSeconds: started.requiredSeconds,
        watchedSeconds: 0,
        status: "WATCHING",
        title: video.title,
        rewardCoins: video.rewardCoins,
      });

      timerRef.current = window.setInterval(async () => {
        try {
          const prog = await apiRequest<{ watchedSeconds: number; requiredSeconds: number; status: string }>(
            `/rewards/videos/sessions/${started.sessionId}/progress`,
            { method: "POST", csrfToken, body: { deltaSeconds: 5 } },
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

      {error && <ErrorState title="Watch & Earn notice" description={error} />}
      {notice && <Notification>{notice}</Notification>}

      {active && (
        <Card className="account-panel active-watch-panel">
          <p className="eyebrow">Active session · {active.status}</p>
          <h2>{active.title}</h2>
          <p>Reward upon verified completion: <strong>+{active.rewardCoins} coins</strong></p>
          <div className="watch-progress-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Video completion progress">
            <div className="watch-progress-fill" style={{ width: `${pct}%` }} />
          </div>
          <p className="sample-note">
            Verified progress: {active.watchedSeconds} / {active.requiredSeconds} seconds ({pct}%).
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
          {videos.map((video) => (
            <Card key={video.id} className="account-panel">
              <p className="eyebrow">
                +{video.rewardCoins} coins · {video.durationSeconds}s
                {video.fixture ? " · Sample campaign" : ""}
              </p>
              <h2>{video.title}</h2>
              <p>{video.description}</p>
              <p className="sample-note">
                Complete at least {Math.round(video.minWatchRatioBps / 100)}% to claim · Daily cap: {video.dailyCapPerUser}
              </p>
              <Button type="button" variant="outline" onClick={() => startVideo(video)}>
                <Play size={16} aria-hidden="true" /> Start watching
              </Button>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
