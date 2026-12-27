import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { ErrorState, LoadingState, Notification } from "@/components/shared/feedback";
import { Breadcrumbs, Card } from "@/components/shared/presentation";
import { Button } from "@/components/ui/button";
import { apiRequest, ClientApiError } from "@/features/auth/api";
import { useAuth } from "@/features/auth/auth-context";

type GameInfo = {
  gameType: "SPIN_WHEEL" | "SCRATCH_CARD" | "DAILY_CHECKIN" | "MEMORY_MATCH" | "QUIZ_CHALLENGE";
  title: string;
  description: string;
  rules: string;
  maxRewardCoins: number;
  dailyLimit: number;
  active: boolean;
};

type MemoryCard = { id: number; symbol: string };
type QuizQuestion = { id: string; question: string; options: string[] };

type ActiveGameSession = {
  sessionId: string;
  gameType: GameInfo["gameType"];
  challenge: {
    slices?: number[];
    tiers?: number[];
    deck?: MemoryCard[];
    questions?: QuizQuestion[];
  };
};

type RewardStatus = {
  gamesUsedToday: number;
  dailyGameLimit: number;
  gamesRemainingToday: number;
  gameClaimCountByType: Record<string, number>;
  checkin: { streak: number; checkedInToday: boolean; recentDays: string[] };
};

const WHEEL_FILLS = ["#F4EFE8", "#E8DED2", "#B69A78", "#FFFFFF", "#E8DED2", "#F4EFE8"];

function SpinWheelSvg({ slices, rotation }: { slices: number[]; rotation: number }) {
  const count = Math.max(1, slices.length);
  const step = 360 / count;
  const cx = 120;
  const cy = 120;
  const r = 108;

  return (
    <div className="wheel-stage">
      <div className="wheel-pointer" aria-hidden="true" />
      <svg
        className="wheel-svg"
        viewBox="0 0 240 240"
        style={{ transform: `rotate(${rotation}deg)` }}
        role="img"
        aria-label={`Studio reward wheel with slices ${slices.join(", ")} coins`}
      >
        {slices.map((value, idx) => {
          const startAngle = ((idx * step - 90) * Math.PI) / 180;
          const endAngle = (((idx + 1) * step - 90) * Math.PI) / 180;
          const x1 = cx + r * Math.cos(startAngle);
          const y1 = cy + r * Math.sin(startAngle);
          const x2 = cx + r * Math.cos(endAngle);
          const y2 = cy + r * Math.sin(endAngle);
          const mid = ((idx + 0.5) * step - 90) * (Math.PI / 180);
          const lx = cx + r * 0.62 * Math.cos(mid);
          const ly = cy + r * 0.62 * Math.sin(mid);
          const largeArc = step > 180 ? 1 : 0;
          return (
            <g key={`${value}-${idx}`}>
              <path
                d={`M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`}
                fill={WHEEL_FILLS[idx % WHEEL_FILLS.length]}
                stroke="#171717"
                strokeWidth="1.5"
              />
              <text
                x={lx}
                y={ly}
                textAnchor="middle"
                dominantBaseline="middle"
                fill="#171717"
                fontSize="14"
                fontWeight="600"
              >
                {value}
              </text>
            </g>
          );
        })}
        <circle cx={cx} cy={cy} r="18" fill="#171717" />
        <text x={cx} y={cy + 1} textAnchor="middle" dominantBaseline="middle" fill="#F4EFE8" fontSize="9" letterSpacing="1">
          TM
        </text>
      </svg>
    </div>
  );
}

function ScratchCanvasCard({
  revealedCoins,
  scratched,
  onScratchReveal,
}: {
  revealedCoins: number | null;
  scratched: boolean;
  onScratchReveal: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || scratched) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#B69A78";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#171717";
    ctx.font = "600 15px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Drag or swipe to scratch", canvas.width / 2, canvas.height / 2);
  }, [scratched]);

  function scratchAt(clientX: number, clientY: number) {
    const canvas = canvasRef.current;
    if (!canvas || scratched) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.fill();

    // Measure transparent ratio to reveal automatically once ~35% scratched.
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let cleared = 0;
    const total = data.length / 4;
    for (let i = 3; i < data.length; i += 16) {
      if (data[i]! < 80) cleared += 4;
    }
    if (cleared / total >= 0.35) {
      onScratchReveal();
    }
  }

  return (
    <div className="scratch-card-wrap">
      <div className="scratch-prize-underlay">
        {revealedCoins !== null ? `+${revealedCoins} reward coins` : "Server-assigned prize ready"}
      </div>
      {!scratched && (
        <canvas
          ref={canvasRef}
          className="scratch-canvas"
          width={360}
          height={120}
          aria-hidden="true"
          onPointerDown={(e) => {
            drawingRef.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            scratchAt(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (!drawingRef.current) return;
            scratchAt(e.clientX, e.clientY);
          }}
          onPointerUp={() => { drawingRef.current = false; }}
          onPointerCancel={() => { drawingRef.current = false; }}
        />
      )}
    </div>
  );
}

export function GamesPage() {
  const { user, csrfToken } = useAuth();
  const [games, setGames] = useState<GameInfo[] | null>(null);
  const [status, setStatus] = useState<RewardStatus | null>(null);
  const [active, setActive] = useState<ActiveGameSession | null>(null);
  const [wheelRotation, setWheelRotation] = useState(0);
  const [spinResult, setSpinResult] = useState<number | null>(null);
  const [scratchCoins, setScratchCoins] = useState<number | null>(null);
  const [flipped, setFlipped] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [scratched, setScratched] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function loadStatus() {
    if (!user) return;
    apiRequest<RewardStatus>("/me/rewards/status").then(setStatus).catch(() => {});
  }

  useEffect(() => {
    document.title = "Play & Earn Games | THE MEMENTO";
    apiRequest<{ games: GameInfo[] }>("/rewards/overview")
      .then((res) => setGames(res.games))
      .catch((err) => setError(err instanceof ClientApiError ? err.message : "Could not load games."));
  }, []);

  useEffect(() => {
    loadStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  async function startGame(gameType: GameInfo["gameType"]) {
    if (!user) {
      setError("Sign in to play and earn reward coins.");
      return;
    }
    setError("");
    setNotice("");
    setFlipped([]);
    setMatched([]);
    setMoves(0);
    setQuizAnswers({});
    setScratched(false);
    setSpinResult(null);
    setScratchCoins(null);
    setBusy(true);
    try {
      const created = await apiRequest<ActiveGameSession>(`/rewards/games/${gameType}/start`, {
        method: "POST",
        csrfToken,
      });
      setActive(created);
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not start game.");
    } finally {
      setBusy(false);
    }
  }

  async function completeGame(body: Record<string, unknown> = {}) {
    if (!active) return;
    setBusy(true);
    setError("");
    try {
      const res = await apiRequest<{
        rewardCoins: number;
        balance: number;
        score: number;
        outcome?: { sliceIndex?: number; correct?: number; total?: number };
      }>(`/rewards/games/sessions/${active.sessionId}/complete`, { method: "POST", csrfToken, body });

      if (active.gameType === "SPIN_WHEEL" && active.challenge.slices?.length) {
        const count = active.challenge.slices.length;
        const step = 360 / count;
        const idx = res.outcome?.sliceIndex ?? 0;
        const target = 1080 + (360 - (idx * step + step / 2));
        setWheelRotation(target);
        setSpinResult(res.rewardCoins);
        setNotice(`Wheel landed on +${res.rewardCoins} coins! Balance: ${res.balance} coins.`);
      } else if (active.gameType === "SCRATCH_CARD") {
        setScratchCoins(res.rewardCoins);
        setScratched(true);
        setNotice(`Card revealed: +${res.rewardCoins} coins credited! Balance: ${res.balance} coins.`);
      } else if (active.gameType === "QUIZ_CHALLENGE" && res.outcome?.total !== undefined) {
        setNotice(
          `Quiz complete: ${res.outcome.correct}/${res.outcome.total} correct (${res.score}%). Awarded +${res.rewardCoins} coins. Balance: ${res.balance} coins.`,
        );
      } else {
        setNotice(`Completed! Server awarded +${res.rewardCoins} coins (score: ${res.score}%). Balance: ${res.balance} coins.`);
      }

      if (active.gameType !== "SPIN_WHEEL" && active.gameType !== "SCRATCH_CARD") {
        setActive(null);
      }
      loadStatus();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not complete game.");
    } finally {
      setBusy(false);
    }
  }

  function handleFlip(card: MemoryCard) {
    if (!active?.challenge.deck) return;
    if (flipped.includes(card.id) || matched.includes(card.id) || flipped.length === 2) return;
    const nextFlipped = [...flipped, card.id];
    setFlipped(nextFlipped);
    if (nextFlipped.length === 2) {
      setMoves((m) => m + 1);
      const [a, b] = nextFlipped.map((id) => active.challenge.deck!.find((c) => c.id === id)!);
      if (a && b && a.symbol === b.symbol) {
        setMatched((prev) => [...prev, a.id, b.id]);
        setFlipped([]);
      } else {
        window.setTimeout(() => setFlipped([]), 650);
      }
    }
  }

  const pairCount = active?.challenge.deck ? active.challenge.deck.length / 2 : 0;
  const matchedPairs = matched.length / 2;

  return (
    <div className="shell rewards-page">
      <Breadcrumbs current="Games" />
      <header className="photo-intro">
        <p className="eyebrow">Play & Earn · Free to participate</p>
        <h1>Studio games</h1>
        <p className="photo-description">
          All outcomes, quiz scores and reward coin amounts are determined and validated strictly on the server. No wagering or paid spins.
        </p>
      </header>

      {!user && (
        <Notification>
          <Link className="text-link" to="/login">Sign in</Link> to play daily games and credit coins to your wallet.
        </Notification>
      )}
      {status && (
        <div className="rewards-status-strip">
          <span><strong>Daily game plays used:</strong> {status.gamesUsedToday} / {status.dailyGameLimit}</span>
          <span><strong>Remaining today:</strong> {status.gamesRemainingToday}</span>
          <span><strong>Check-in streak:</strong> {status.checkin.streak} day(s)</span>
        </div>
      )}
      {error && <ErrorState title="Game notice" description={error} />}
      {notice && <Notification><span className="inline-icon-note"><CheckCircle2 size={16} aria-hidden="true" /> {notice}</span></Notification>}

      {active && (
        <Card className="account-panel active-game-panel">
          <p className="eyebrow">Active game session</p>
          <h2>{games?.find((g) => g.gameType === active.gameType)?.title}</h2>

          {active.gameType === "SPIN_WHEEL" && (
            <div className="account-stack">
              <SpinWheelSvg slices={active.challenge.slices ?? [5, 10, 15, 20, 25, 50]} rotation={wheelRotation} />
              {spinResult === null ? (
                <Button type="button" onClick={() => completeGame({})} disabled={busy}>
                  <Sparkles size={16} aria-hidden="true" /> {busy ? "Spinning…" : "Spin & claim server result"}
                </Button>
              ) : (
                <div className="photo-actions">
                  <strong>Result: +{spinResult} coins</strong>
                  <Button type="button" variant="outline" onClick={() => setActive(null)}>Close wheel</Button>
                </div>
              )}
            </div>
          )}

          {active.gameType === "SCRATCH_CARD" && (
            <div className="account-stack">
              <ScratchCanvasCard
                revealedCoins={scratchCoins}
                scratched={scratched}
                onScratchReveal={() => setScratched(true)}
              />
              {!scratched && (
                <Button type="button" variant="outline" onClick={() => setScratched(true)}>
                  Reveal card (keyboard option)
                </Button>
              )}
              {scratchCoins === null ? (
                <Button type="button" onClick={() => completeGame({})} disabled={!scratched || busy}>
                  {busy ? "Revealing…" : "Reveal & credit coins"}
                </Button>
              ) : (
                <Button type="button" variant="outline" onClick={() => setActive(null)}>Done</Button>
              )}
            </div>
          )}

          {active.gameType === "DAILY_CHECKIN" && (
            <div className="account-stack">
              <p>Confirm today’s studio check-in to credit your daily bonus.</p>
              {status && status.checkin.recentDays.length > 0 && (
                <div className="checkin-strip" aria-label="Recent check-in days">
                  {status.checkin.recentDays.map((day) => (
                    <span key={day} className="checkin-day checkin-day-done">{day}</span>
                  ))}
                </div>
              )}
              <Button type="button" onClick={() => completeGame({})} disabled={busy}>
                {busy ? "Claiming…" : "Claim daily check-in"}
              </Button>
            </div>
          )}

          {active.gameType === "MEMORY_MATCH" && active.challenge.deck && (
            <div className="account-stack">
              <p>Matched: {matchedPairs} / {pairCount} pairs · Moves: {moves}</p>
              <div className="memory-grid">
                {active.challenge.deck.map((card) => {
                  const visible = flipped.includes(card.id) || matched.includes(card.id);
                  return (
                    <button
                      key={card.id}
                      type="button"
                      className={visible ? "memory-card memory-open" : "memory-card"}
                      onClick={() => handleFlip(card)}
                      aria-pressed={visible}
                      aria-label={visible ? card.symbol : "Hidden keepsake card"}
                    >
                      {visible ? card.symbol : "THE MEMENTO"}
                    </button>
                  );
                })}
              </div>
              <Button
                type="button"
                onClick={() => completeGame({ matchedPairs, moves })}
                disabled={matchedPairs < pairCount || busy}
              >
                {busy ? "Validating…" : "Claim memory reward"}
              </Button>
            </div>
          )}

          {active.gameType === "QUIZ_CHALLENGE" && active.challenge.questions && (
            <div className="account-stack">
              <p className="sample-note">
                Answered {Object.keys(quizAnswers).length} / {active.challenge.questions.length} questions
              </p>
              {active.challenge.questions.map((q, qIdx) => (
                <fieldset key={q.id} className="quiz-question">
                  <legend>{qIdx + 1}. {q.question}</legend>
                  <div className="choice-list">
                    {q.options.map((opt, oIdx) => (
                      <label key={opt} className="choice-card">
                        <input
                          type="radio"
                          name={`quiz-${q.id}`}
                          checked={quizAnswers[qIdx] === oIdx}
                          onChange={() => setQuizAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))}
                        />
                        <span>{opt}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              ))}
              <Button
                type="button"
                onClick={() =>
                  completeGame({
                    answers: active.challenge.questions!.map((_, idx) => quizAnswers[idx] ?? 0),
                  })
                }
                disabled={Object.keys(quizAnswers).length < active.challenge.questions.length || busy}
              >
                {busy ? "Scoring…" : "Submit quiz answers"}
              </Button>
            </div>
          )}
        </Card>
      )}

      {!games ? (
        <LoadingState label="Loading games…" />
      ) : (
        <div className="rewards-games-grid">
          {games.map((game) => {
            const playedToday = (status?.gameClaimCountByType[game.gameType] ?? 0) >= game.dailyLimit;
            return (
              <Card key={game.gameType} className="account-panel">
                <p className="eyebrow">Up to +{game.maxRewardCoins} coins · {game.active ? "Active" : "Paused"}</p>
                <h2>{game.title}</h2>
                <p>{game.description}</p>
                <p className="sample-note">{game.rules}</p>
                {playedToday && <p className="game-chip-row"><span className="game-chip-done">Completed today</span></p>}
                <Button
                  type="button"
                  variant="outline"
                  disabled={!game.active || busy || playedToday}
                  onClick={() => startGame(game.gameType)}
                >
                  {playedToday ? "Completed today" : `Play ${game.title}`}
                </Button>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
