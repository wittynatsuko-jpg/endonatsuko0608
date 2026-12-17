export type Suit = 'spade' | 'heart' | 'diamond' | 'club';

export const SUIT_SYMBOLS: Record<Suit, string> = {
  spade: '♠',
  heart: '♥',
  diamond: '♦',
  club: '♣',
};

export const SUIT_COLORS: Record<Suit, string> = {
  spade: '#2d2d2d',
  club: '#2d2d2d',
  heart: '#d1453b',
  diamond: '#d1453b',
};

export type BoardCard = {
  id: string;
  row: number;
  col: number;
  rank: number; // 1 (A) .. 13 (K)
  suit: Suit;
};

export type HandResult = {
  name: string;
  multiplier: number;
};
