import { BoardCard, Suit } from './types';

const SUITS: Suit[] = ['spade', 'heart', 'diamond', 'club'];

export const COLS = 5;
export const ROWS = 6;

let idCounter = 0;

export function randomCard(row: number, col: number): BoardCard {
  idCounter += 1;
  return {
    id: `c${idCounter}`,
    row,
    col,
    rank: 1 + Math.floor(Math.random() * 13),
    suit: SUITS[Math.floor(Math.random() * SUITS.length)],
  };
}

export function generateBoard(): BoardCard[] {
  const cards: BoardCard[] = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      cards.push(randomCard(r, c));
    }
  }
  return cards;
}
