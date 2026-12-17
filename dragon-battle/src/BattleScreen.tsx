import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  Platform,
  PanResponder,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { COLS, generateBoard, randomCard, ROWS } from './boardGenerator';
import { evaluateHand } from './handEvaluator';
import { BoardCard, SUIT_COLORS, SUIT_SYMBOLS } from './types';
import { rankLabel } from './handEvaluator';

const CARD_W = 56;
const CARD_H = 76;
const CARD_GAP = 4;
const MAX_CHAIN = 8;

const PLAYER_MAX_HP = 300;
const PLAYER_ATK = 10;
const ENEMY_MAX_HP = 400;
const ENEMY_ATK = 18;

type GameOver = 'win' | 'lose' | null;

export default function BattleScreen() {
  const [board, setBoardState] = useState<BoardCard[]>(() => generateBoard());
  const boardRef = useRef<BoardCard[]>(board);

  const [chain, setChainState] = useState<string[]>([]);
  const chainRef = useRef<string[]>([]);

  const [playerHP, setPlayerHPState] = useState(PLAYER_MAX_HP);
  const [enemyHP, setEnemyHPState] = useState(ENEMY_MAX_HP);
  const playerHPRef = useRef(PLAYER_MAX_HP);
  const enemyHPRef = useRef(ENEMY_MAX_HP);

  const [gameOver, setGameOverState] = useState<GameOver>(null);
  const gameOverRef = useRef<GameOver>(null);

  const [lastHand, setLastHand] = useState<{ name: string; damage: number } | null>(null);

  const boardOriginRef = useRef({ x: 0, y: 0 });
  const boardContainerRef = useRef<View>(null);

  const setBoard = useCallback((updater: (prev: BoardCard[]) => BoardCard[]) => {
    const next = updater(boardRef.current);
    boardRef.current = next;
    setBoardState(next);
  }, []);

  const setChain = useCallback((ids: string[]) => {
    chainRef.current = ids;
    setChainState(ids);
  }, []);

  const cardById = useCallback((id: string) => boardRef.current.find((c) => c.id === id), []);

  const addToChain = useCallback(
    (card: BoardCard) => {
      const prev = chainRef.current;
      if (prev.length === 0) {
        setChain([card.id]);
        return;
      }
      const lastId = prev[prev.length - 1];
      if (lastId === card.id) return;
      if (prev.includes(card.id)) return;
      if (prev.length >= MAX_CHAIN) return;
      const last = cardById(lastId);
      if (!last) return;
      const adjacent = Math.abs(last.row - card.row) <= 1 && Math.abs(last.col - card.col) <= 1;
      if (!adjacent) return;
      setChain([...prev, card.id]);
    },
    [cardById, setChain]
  );

  const resolveAttack = useCallback(
    (cards: BoardCard[]) => {
      if (cards.length === 0 || gameOverRef.current) return;
      const hand = evaluateHand(cards);
      const damage = Math.round(PLAYER_ATK * hand.multiplier);

      const usedIds = new Set(cards.map((c) => c.id));
      setBoard((prevBoard) => prevBoard.map((c) => (usedIds.has(c.id) ? randomCard(c.row, c.col) : c)));

      const newEnemyHP = Math.max(0, enemyHPRef.current - damage);
      enemyHPRef.current = newEnemyHP;
      setEnemyHPState(newEnemyHP);
      setLastHand({ name: hand.name, damage });

      if (newEnemyHP <= 0) {
        gameOverRef.current = 'win';
        setGameOverState('win');
        return;
      }

      const newPlayerHP = Math.max(0, playerHPRef.current - ENEMY_ATK);
      playerHPRef.current = newPlayerHP;
      setPlayerHPState(newPlayerHP);
      if (newPlayerHP <= 0) {
        gameOverRef.current = 'lose';
        setGameOverState('lose');
      }
    },
    [setBoard]
  );

  const finalizeChain = useCallback(() => {
    const ids = chainRef.current;
    setChain([]);
    if (ids.length === 0) return;
    const cards = ids.map((id) => cardById(id)).filter((c): c is BoardCard => !!c);
    resolveAttack(cards);
  }, [cardById, resolveAttack, setChain]);

  const handleTouchAt = useCallback(
    (pageX: number, pageY: number) => {
      const localX = pageX - boardOriginRef.current.x;
      const localY = pageY - boardOriginRef.current.y;
      const col = Math.floor(localX / (CARD_W + CARD_GAP));
      const row = Math.floor(localY / (CARD_H + CARD_GAP));
      if (row < 0 || row >= ROWS || col < 0 || col >= COLS) return;
      const card = boardRef.current.find((c) => c.row === row && c.col === col);
      if (card) addToChain(card);
    },
    [addToChain]
  );

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => gameOverRef.current === null,
      onMoveShouldSetPanResponder: () => gameOverRef.current === null,
      onPanResponderGrant: (_evt, gestureState) => {
        boardContainerRef.current?.measure((_x, _y, _w, _h, pageX, pageY) => {
          boardOriginRef.current = { x: pageX, y: pageY };
          handleTouchAt(gestureState.x0, gestureState.y0);
        });
      },
      onPanResponderMove: (_evt, gestureState) => {
        handleTouchAt(gestureState.moveX, gestureState.moveY);
      },
      onPanResponderRelease: () => finalizeChain(),
      onPanResponderTerminate: () => finalizeChain(),
    })
  ).current;

  const preview = useMemo(() => {
    if (chain.length === 0) return null;
    const cards = chain.map((id) => cardById(id)).filter((c): c is BoardCard => !!c);
    const hand = evaluateHand(cards);
    return { name: hand.name, damage: Math.round(PLAYER_ATK * hand.multiplier) };
  }, [chain, cardById]);

  // Debug hooks for automated testing in the web build only.
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    // @ts-ignore
    window.__BATTLE_STATE__ = { board, chain, playerHP, enemyHP, gameOver, lastHand, preview };
    // @ts-ignore
    window.__TEST_ADD__ = (id: string) => {
      const card = cardById(id);
      if (card) addToChain(card);
    };
    // @ts-ignore
    window.__TEST_FINALIZE__ = () => finalizeChain();
  }

  const handleRestart = useCallback(() => {
    const fresh = generateBoard();
    boardRef.current = fresh;
    setBoardState(fresh);
    chainRef.current = [];
    setChainState([]);
    playerHPRef.current = PLAYER_MAX_HP;
    enemyHPRef.current = ENEMY_MAX_HP;
    setPlayerHPState(PLAYER_MAX_HP);
    setEnemyHPState(ENEMY_MAX_HP);
    gameOverRef.current = null;
    setGameOverState(null);
    setLastHand(null);
  }, []);

  const boardWidth = COLS * CARD_W + (COLS - 1) * CARD_GAP;
  const boardHeight = ROWS * CARD_H + (ROWS - 1) * CARD_GAP;

  return (
    <View style={styles.container}>
      <Text style={styles.title}>ドラゴンバトル</Text>

      <View style={styles.hpRow}>
        <HPBar label="敵" hp={enemyHP} maxHp={ENEMY_MAX_HP} color="#e05a5a" />
        <HPBar label="あなた" hp={playerHP} maxHp={PLAYER_MAX_HP} color="#5ab4e0" />
      </View>

      <View style={styles.infoRow}>
        <Text style={styles.infoText}>
          {preview ? `${preview.name}（${chain.length}枚）予測ダメージ ${preview.damage}` : '隣り合うカードをなぞって繋げよう'}
        </Text>
      </View>

      <View
        ref={boardContainerRef}
        style={[
          { width: boardWidth, height: boardHeight },
          Platform.OS === 'web' ? ({ userSelect: 'none' } as any) : null,
        ]}
        {...panResponder.panHandlers}
      >
        {board.map((card) => {
          const idx = chain.indexOf(card.id);
          const selected = idx !== -1;
          return (
            <View
              key={card.id}
              testID={card.id}
              style={[
                styles.card,
                {
                  left: card.col * (CARD_W + CARD_GAP),
                  top: card.row * (CARD_H + CARD_GAP),
                  width: CARD_W,
                  height: CARD_H,
                  borderColor: selected ? '#ffb020' : '#333333',
                  borderWidth: selected ? 3 : 1,
                  backgroundColor: selected ? '#fff6e0' : '#fffdf8',
                },
              ]}
            >
              <Text style={[styles.rank, { color: SUIT_COLORS[card.suit] }]}>{rankLabel(card.rank)}</Text>
              <Text style={[styles.suit, { color: SUIT_COLORS[card.suit] }]}>{SUIT_SYMBOLS[card.suit]}</Text>
              {selected && <Text style={styles.order}>{idx + 1}</Text>}
            </View>
          );
        })}
      </View>

      {lastHand && !gameOver && (
        <Text style={styles.lastHandText}>
          直前の役：{lastHand.name}（ダメージ {lastHand.damage}）
        </Text>
      )}

      {gameOver && (
        <View style={styles.banner}>
          <Text style={styles.bannerText}>{gameOver === 'win' ? '勝利！🎉' : '敗北…'}</Text>
          <Text style={styles.buttonLike} onPress={handleRestart}>
            もう一度
          </Text>
        </View>
      )}
    </View>
  );
}

function HPBar({ label, hp, maxHp, color }: { label: string; hp: number; maxHp: number; color: string }) {
  const ratio = Math.max(0, hp / maxHp);
  return (
    <View style={styles.hpBarWrap}>
      <Text style={styles.hpLabel}>
        {label} {hp}/{maxHp}
      </Text>
      <View style={styles.hpTrack}>
        <View style={[styles.hpFill, { width: `${ratio * 100}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#1f2a37', alignItems: 'center', paddingTop: 48 },
  title: { fontSize: 24, color: '#f0e6c7', fontWeight: '700', marginBottom: 12 },
  hpRow: { width: 300, marginBottom: 8 },
  hpBarWrap: { marginBottom: 6 },
  hpLabel: { color: '#d9d0b7', fontSize: 12, marginBottom: 2 },
  hpTrack: { height: 10, borderRadius: 5, backgroundColor: '#39465a', overflow: 'hidden' },
  hpFill: { height: '100%' },
  infoRow: { height: 28, marginBottom: 8 },
  infoText: { color: '#f0e6c7', fontSize: 14 },
  card: {
    position: 'absolute',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rank: { fontSize: 20, fontWeight: '700' },
  suit: { fontSize: 18 },
  order: {
    position: 'absolute',
    top: 2,
    right: 4,
    fontSize: 10,
    color: '#b8860b',
    fontWeight: '700',
  },
  lastHandText: { color: '#d9d0b7', marginTop: 12 },
  banner: { marginTop: 16, alignItems: 'center' },
  bannerText: { color: '#fff', fontSize: 20, marginBottom: 10 },
  buttonLike: {
    color: '#1f2a37',
    backgroundColor: '#b89d59',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    fontWeight: '700',
    overflow: 'hidden',
  },
});
