import { useEffect, useState } from "react";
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
    deck?: MemoryCard[];
    questions?: QuizQuestion[];
  };
};

export function GamesPage() {
  const { user, csrfToken } = useAuth();
  const [games, setGames] = useState<GameInfo[] | null>(null);
  const [active, setActive] = useState<ActiveGameSession | null>(null);
  const [flipped, setFlipped] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [scratched, setScratched] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    document.title = "Play & Earn Games | THE MEMENTO";
    apiRequest<{ games: GameInfo[] }>("/rewards/overview")
      .then((res) => setGames(res.games))
      .catch((err) => setError(err instanceof ClientApiError ? err.message : "Could not load games."));
  }, []);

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
      const res = await apiRequest<{ rewardCoins: number; balance: number; score: number }>(
        `/rewards/games/sessions/${active.sessionId}/complete`,
        { method: "POST", csrfToken, body },
      );
      setNotice(`Completed! Server awarded +${res.rewardCoins} coins (score: ${res.score}%). Balance: ${res.balance} coins.`);
      setActive(null);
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
          All outcomes, quiz scores and reward coin amounts are determined and validated strictly on the server.
        </p>
      </header>

      {!user && (
        <Notification>
          <Link className="text-link" to="/login">Sign in</Link> to play daily games and credit coins to your wallet.
        </Notification>
      )}
      {error && <ErrorState title="Game notice" description={error} />}
      {notice && <Notification><span className="inline-icon-note"><CheckCircle2 size={16} aria-hidden="true" /> {notice}</span></Notification>}

      {active && (
        <Card className="account-panel active-game-panel">
          <p className="eyebrow">Active game session</p>
          <h2>{games?.find((g) => g.gameType === active.gameType)?.title}</h2>

          {active.gameType === "SPIN_WHEEL" && (
            <div className="account-stack">
              <p>Possible slices: {(active.challenge.slices ?? []).join(" · ")} coins</p>
              <Button type="button" onClick={() => completeGame({})} disabled={busy}>
                <Sparkles size={16} aria-hidden="true" /> {busy ? "Spinning…" : "Spin & claim server result"}
              </Button>
            </div>
          )}

          {active.gameType === "SCRATCH_CARD" && (
            <div className="account-stack">
              <button
                type="button"
                className={scratched ? "scratch-surface scratch-revealed" : "scratch-surface"}
                onClick={() => setScratched(true)}
              >
                {scratched ? "Ready to claim your server-issued prize" : "Click to scratch your daily keepsake card"}
              </button>
              <Button type="button" onClick={() => completeGame({})} disabled={!scratched || busy}>
                {busy ? "Revealing…" : "Reveal & credit coins"}
              </Button>
            </div>
          )}

          {active.gameType === "DAILY_CHECKIN" && (
            <div className="account-stack">
              <p>Confirm today’s studio check-in to credit your daily bonus.</p>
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
          {games.map((game) => (
            <Card key={game.gameType} className="account-panel">
              <p className="eyebrow">Up to +{game.maxRewardCoins} coins · {game.active ? "Active" : "Paused"}</p>
              <h2>{game.title}</h2>
              <p>{game.description}</p>
              <p className="sample-note">{game.rules}</p>
              <Button type="button" variant="outline" disabled={!game.active || busy} onClick={() => startGame(game.gameType)}>
                Play {game.title}
              </Button>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
