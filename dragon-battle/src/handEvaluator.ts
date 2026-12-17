import { BoardCard, HandResult } from './types';

export function rankLabel(rank: number): string {
  if (rank === 1) return 'A';
  if (rank === 11) return 'J';
  if (rank === 12) return 'Q';
  if (rank === 13) return 'K';
  return String(rank);
}

function longestStraightRun(ranks: number[]): number {
  // Ace counts as both 1 and 14 (high), matching standard poker straights.
  const withAceHigh = new Set(ranks);
  if (withAceHigh.has(1)) withAceHigh.add(14);
  const sorted = Array.from(withAceHigh).sort((a, b) => a - b);

  let best = sorted.length > 0 ? 1 : 0;
  let current = 1;
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === sorted[i - 1] + 1) {
      current += 1;
    } else if (sorted[i] !== sorted[i - 1]) {
      current = 1;
    }
    best = Math.max(best, current);
  }
  return best;
}

/**
 * Evaluates the best poker hand formed by a connected chain of cards.
 * Unlike standard 5-card poker, chains can be any length (board cards can
 * repeat), so five-of-a-kind and runs longer than 5 are possible.
 */
export function evaluateHand(cards: BoardCard[]): HandResult {
  if (cards.length === 0) return { name: '-', multiplier: 0 };

  const rankCounts = new Map<number, number>();
  const suitCounts = new Map<string, number>();
  cards.forEach((c) => {
    rankCounts.set(c.rank, (rankCounts.get(c.rank) || 0) + 1);
    suitCounts.set(c.suit, (suitCounts.get(c.suit) || 0) + 1);
  });

  const counts = Array.from(rankCounts.values()).sort((a, b) => b - a);
  const maxOfAKind = counts[0] || 0;
  const pairCount = counts.filter((c) => c >= 2).length;
  const hasThreeOrBetter = counts.some((c) => c >= 3);
  const hasPairBeyondThree = counts.filter((c) => c >= 2).length >= 2 && hasThreeOrBetter;

  const isFlush = Array.from(suitCounts.values()).some((c) => c >= 5);
  const straightRun = longestStraightRun(Array.from(rankCounts.keys()));
  const isStraight = straightRun >= 5;

  // Straight flush: a run of >=5 consecutive ranks all sharing one suit.
  let isStraightFlush = false;
  if (cards.length >= 5) {
    for (const suit of suitCounts.keys()) {
      const suitRanks = cards.filter((c) => c.suit === suit).map((c) => c.rank);
      if (longestStraightRun(suitRanks) >= 5) {
        isStraightFlush = true;
        break;
      }
    }
  }

  if (maxOfAKind >= 5) return { name: 'ファイブカード', multiplier: 12 };
  if (isStraightFlush) return { name: 'ストレートフラッシュ', multiplier: 10 };
  if (maxOfAKind >= 4) return { name: 'フォーカード', multiplier: 8 };
  if (maxOfAKind >= 3 && hasPairBeyondThree) return { name: 'フルハウス', multiplier: 7 };
  if (isFlush) return { name: 'フラッシュ', multiplier: 6 };
  if (isStraight) return { name: 'ストレート', multiplier: 5 };
  if (maxOfAKind >= 3) return { name: 'スリーカード', multiplier: 4 };
  if (pairCount >= 2) return { name: 'ツーペア', multiplier: 3 };
  if (pairCount >= 1) return { name: 'ワンペア', multiplier: 2 };
  return { name: 'ハイカード', multiplier: 1 };
}
