import { useState, useEffect, useRef } from 'react';
import {
  cardDeal,
  winnerFanfare,
  allInSound,
  allInHeartbeatSound,
  dramaticCardRevealSound,
} from './useSound';
import { CARD_REVEAL_TIMEOUT } from '../constants.js';

export function useGameStateSync(ws, soundEnabledRef) {
  const [gameState, setGameState] = useState(null);
  const [winnerEffect, setWinnerEffect] = useState(null);
  const [winningHandName, setWinningHandName] = useState(null);
  const [newCardIndices, setNewCardIndices] = useState([]);
  const [isPaused, setIsPaused] = useState(false);

  const prevCommunityLengthRef = useRef(0);
  const prevAllInRunoutRef = useRef(false);
  const lastWinnerRef = useRef(null);
  const cardRevealTimerRef = useRef(null);
  const winnerTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (cardRevealTimerRef.current) clearTimeout(cardRevealTimerRef.current);
      if (winnerTimerRef.current) clearTimeout(winnerTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!ws) return;

    const handleMessage = (event) => {
      let data;
      try {
        data = JSON.parse(event.data);
      } catch {
        return;
      }
      if (data.type === 'gameState') {
        const isAllInRunout = Boolean(data.state.isAllInRunout && data.state.handInProgress && !data.state.winner);
        if (isAllInRunout && !prevAllInRunoutRef.current) {
          if (soundEnabledRef.current) allInHeartbeatSound();
        }
        prevAllInRunoutRef.current = isAllInRunout;

        const newCommLength = data.state.communityCards?.length || 0;
        const oldLength = prevCommunityLengthRef.current;
        if (newCommLength > oldLength) {
          const newIndices = [];
          for (let i = oldLength; i < newCommLength; i++) newIndices.push(i);
          setNewCardIndices(newIndices);
          const isDramaticStreet = isAllInRunout && newCommLength >= 4;
          if (soundEnabledRef.current) {
            if (isDramaticStreet) dramaticCardRevealSound();
            else cardDeal();
          }
          if (cardRevealTimerRef.current) clearTimeout(cardRevealTimerRef.current);
          cardRevealTimerRef.current = setTimeout(() => {
            setNewCardIndices([]);
            cardRevealTimerRef.current = null;
          }, isDramaticStreet ? 1050 : CARD_REVEAL_TIMEOUT);
        }
        prevCommunityLengthRef.current = newCommLength;

        if (data.state.handInProgress) {
          lastWinnerRef.current = null;
        }

        setGameState(data.state);
        setIsPaused(data.state.paused || false);

        const winnerKey = data.state.winner
          ? (data.state.winner.timestamp || `${data.state.winner.names}-${data.state.winner.winnings}`)
          : null;
        if (data.state.winner && winnerKey !== lastWinnerRef.current) {
          lastWinnerRef.current = winnerKey;
          const winnerNames = data.state.winner.names.split(', ');
          const winnerPlayers = data.state.players?.filter(p => winnerNames.includes(p.name)) || [];
          if (winnerPlayers.length > 0) {
            setWinnerEffect({
              winnerIds: winnerPlayers.map(p => p.id),
              winnerCards: winnerPlayers[0]?.holeCards,
              winnerName: winnerPlayers[0]?.name,
            });
            setWinningHandName(
              data.state.winner.hasSidePotWinners ? '主池/边池结算' : data.state.winner.handName
            );
            if (soundEnabledRef.current) winnerFanfare();
            if (winnerTimerRef.current) clearTimeout(winnerTimerRef.current);
            winnerTimerRef.current = setTimeout(() => {
              setWinnerEffect(null);
              setWinningHandName(null);
              winnerTimerRef.current = null;
            }, 3000);
          }
        }
      } else if (data.type === 'allInSound') {
        if (soundEnabledRef.current) allInSound();
      }
    };

    ws.addEventListener('message', handleMessage);
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'requestState' }));
    }
    return () => ws.removeEventListener('message', handleMessage);
  }, [ws]);

  return { gameState, winnerEffect, winningHandName, newCardIndices, isPaused };
}