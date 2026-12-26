import { randomInt } from "node:crypto";
import type { GameType } from "@prisma/client";

export type GameDefinition = {
  gameType: GameType;
  title: string;
  description: string;
  rules: string;
  maxRewardCoins: number;
  dailyLimit: number;
};

export const GAME_DEFINITIONS: GameDefinition[] = [
  {
    gameType: "SPIN_WHEEL",
    title: "Spin the Wheel",
    description: "Give the studio wheel a daily turn for platform reward coins.",
    rules: "One free spin per day. Winning slice is determined strictly on the server.",
    maxRewardCoins: 50,
    dailyLimit: 1,
  },
  {
    gameType: "SCRATCH_CARD",
    title: "Scratch Card",
    description: "Reveal a daily digital keepsake card to uncover bonus coins.",
    rules: "One free scratch card per day. Outcome is fixed server-side when issued.",
    maxRewardCoins: 40,
    dailyLimit: 1,
  },
  {
    gameType: "DAILY_CHECKIN",
    title: "Daily Check-in",
    description: "Check in once a day to collect a steady studio loyalty bonus.",
    rules: "One check-in per UTC calendar day. Free to participate.",
    maxRewardCoins: 20,
    dailyLimit: 1,
  },
  {
    gameType: "MEMORY_MATCH",
    title: "Memory Matching",
    description: "Match all 4 keepsake pairs to earn a completion reward.",
    rules: "One rewarded game per day. Completion requires matching all 4 pairs.",
    maxRewardCoins: 30,
    dailyLimit: 1,
  },
  {
    gameType: "QUIZ_CHALLENGE",
    title: "Quiz Challenge",
    description: "Answer 3 photography & keepsake questions correctly for coins.",
    rules: "One rewarded quiz per day. Answers are validated strictly on the server.",
    maxRewardCoins: 35,
    dailyLimit: 1,
  },
];

const SPIN_SLICES = [5, 10, 15, 20, 25, 50];
const SCRATCH_TIERS = [5, 10, 15, 25, 40];

const QUIZ_BANK = [
  {
    id: "q1",
    question: "Which colour palette anchors THE MEMENTO brand identity?",
    options: ["Neon Blue & Black", "Warm Ivory, Charcoal & Muted Gold", "Bright Red & Yellow"],
    answerIndex: 1,
  },
  {
    id: "q2",
    question: "What should happen before a custom photo print order is accepted?",
    options: ["Use any low-res thumbnail", "Print-quality and dimension validation", "Skip cropping"],
    answerIndex: 1,
  },
  {
    id: "q3",
    question: "How are private customer galleries protected?",
    options: ["Public predictable URLs", "Authorised access and expiring share links", "Shared passwords in chat"],
    answerIndex: 1,
  },
];

const MEMORY_SYMBOLS = ["Frame", "Album", "Canvas", "Camera"];

export function createGameChallenge(gameType: GameType) {
  switch (gameType) {
    case "SPIN_WHEEL": {
      const sliceIndex = randomInt(SPIN_SLICES.length);
      const rewardCoins = SPIN_SLICES[sliceIndex]!;
      return {
        secret: { sliceIndex, rewardCoins, slices: SPIN_SLICES },
        publicChallenge: { slices: SPIN_SLICES },
      };
    }
    case "SCRATCH_CARD": {
      const prizeIndex = randomInt(SCRATCH_TIERS.length);
      const rewardCoins = SCRATCH_TIERS[prizeIndex]!;
      return {
        secret: { prizeIndex, rewardCoins },
        publicChallenge: { tiers: SCRATCH_TIERS },
      };
    }
    case "DAILY_CHECKIN": {
      return {
        secret: { rewardCoins: 15 },
        publicChallenge: { rewardCoins: 15 },
      };
    }
    case "MEMORY_MATCH": {
      const deck = [...MEMORY_SYMBOLS, ...MEMORY_SYMBOLS]
        .map((symbol) => ({ symbol, sort: randomInt(1_000_000) }))
        .sort((a, b) => a.sort - b.sort)
        .map((item, idx) => ({ id: idx, symbol: item.symbol }));
      return {
        secret: { deck, pairCount: MEMORY_SYMBOLS.length, maxRewardCoins: 30 },
        publicChallenge: { deck },
      };
    }
    case "QUIZ_CHALLENGE": {
      return {
        secret: {
          answers: QUIZ_BANK.map((q) => ({ id: q.id, answerIndex: q.answerIndex })),
          maxRewardCoins: 35,
        },
        publicChallenge: {
          questions: QUIZ_BANK.map(({ id, question, options }) => ({ id, question, options })),
        },
      };
    }
  }
}

export function evaluateGameCompletion(
  gameType: GameType,
  challengeData: Record<string, unknown>,
  payload: { answers?: number[]; matchedPairs?: number; moves?: number } | undefined,
): { score: number; rewardCoins: number; outcome: Record<string, unknown> } {
  switch (gameType) {
    case "SPIN_WHEEL": {
      const rewardCoins = Number(challengeData.rewardCoins ?? 5);
      const sliceIndex = Number(challengeData.sliceIndex ?? 0);
      return { score: 100, rewardCoins, outcome: { sliceIndex, rewardCoins } };
    }
    case "SCRATCH_CARD": {
      const rewardCoins = Number(challengeData.rewardCoins ?? 5);
      return { score: 100, rewardCoins, outcome: { rewardCoins } };
    }
    case "DAILY_CHECKIN": {
      const rewardCoins = Number(challengeData.rewardCoins ?? 15);
      return { score: 100, rewardCoins, outcome: { checkedIn: true, rewardCoins } };
    }
    case "MEMORY_MATCH": {
      const pairCount = Number(challengeData.pairCount ?? 4);
      const matchedPairs = Number(payload?.matchedPairs ?? 0);
      if (!Number.isInteger(matchedPairs) || matchedPairs !== pairCount) {
        throw new Error(`Match all ${pairCount} pairs to claim the reward.`);
      }
      const rewardCoins = Number(challengeData.maxRewardCoins ?? 30);
      const moves = Math.max(pairCount, Number(payload?.moves ?? pairCount));
      return { score: Math.max(50, 100 - (moves - pairCount) * 5), rewardCoins, outcome: { matchedPairs, moves, rewardCoins } };
    }
    case "QUIZ_CHALLENGE": {
      const expected = Array.isArray(challengeData.answers)
        ? (challengeData.answers as Array<{ id: string; answerIndex: number }>)
        : [];
      const given = Array.isArray(payload?.answers) ? payload.answers : [];
      if (given.length !== expected.length) {
        throw new Error("Submit answers for all quiz questions.");
      }
      let correct = 0;
      expected.forEach((item, idx) => {
        if (given[idx] === item.answerIndex) correct += 1;
      });
      const rewardCoins = correct === expected.length ? 35 : correct >= 2 ? 20 : correct >= 1 ? 10 : 0;
      return { score: Math.round((correct / Math.max(1, expected.length)) * 100), rewardCoins, outcome: { correct, total: expected.length, rewardCoins } };
    }
  }
}
