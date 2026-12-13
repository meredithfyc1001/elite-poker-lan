import { useState, useEffect, useCallback, useRef } from 'react';

// Dedicated desktop 6-max (and 2-5 player) seat angles in degrees around ellipse
// 90° = bottom center (self), clockwise: left -> top -> right
const DESKTOP_ANGLES_DEG = {
  1: [90],
  2: [90, 270],
  3: [90, 212, 328],
  4: [90, 180, 270, 0],
  5: [90, 152, 222, 318, 28],
  6: [90, 148, 212, 270, 328, 32],
};

// Dedicated mobile portrait normalized coordinates [xRatio, yRatio] inside usable stage
// Leaves center corridor (y ~ 0.36..0.54) clear for community cards and pot
const MOBILE_SLOTS = {
  1: [[0.5, 0.87]],
  2: [[0.5, 0.87], [0.5, 0.11]],
  3: [[0.5, 0.87], [0.20, 0.21], [0.80, 0.21]],
  4: [[0.5, 0.87], [0.16, 0.62], [0.5, 0.10], [0.84, 0.62]],
  5: [[0.5, 0.87], [0.16, 0.63], [0.19, 0.20], [0.81, 0.20], [0.84, 0.63]],
  6: [
    [0.5, 0.87],   // Seat 0: Hero (bottom center)
    [0.155, 0.63], // Seat 1: Left-lower
    [0.155, 0.25], // Seat 2: Left-upper
    [0.5, 0.10],   // Seat 3: Top-center
    [0.845, 0.25], // Seat 4: Right-upper
    [0.845, 0.63], // Seat 5: Right-lower
  ],
};

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export function usePlayerPositions(gameState, playerId, seatViewFixed) {
  const [playerPositions, setPlayerPositions] = useState({});
  const [orderedPlayerIds, setOrderedPlayerIds] = useState([]);
  const [isMobilePortrait, setIsMobilePortrait] = useState(
    () => typeof window !== 'undefined' && (window.innerWidth < 640 || (window.innerHeight > window.innerWidth * 1.15 && window.innerWidth < 768))
  );
  const tableRef = useRef(null);
  const containerRef = useRef(null);

  const setContainerRef = useCallback((el) => {
    containerRef.current = el;
  }, []);

  const updatePositions = useCallback(() => {
    if (!gameState || !containerRef.current) return;

    const cRect = containerRef.current.getBoundingClientRect();
    const stageW = cRect.width;
    const stageH = cRect.height;
    if (stageW <= 0 || stageH <= 0) return;

    const mobile = stageW < 640 || (stageH > stageW * 1.15 && stageW < 768);
    setIsMobilePortrait(mobile);

    const activePlayers = gameState.players.filter((p) => !p.isSpectator);
    let orderedPlayers = activePlayers;
    if (seatViewFixed) {
      const selfIndex = orderedPlayers.findIndex((p) => p.id === playerId);
      if (selfIndex >= 0) {
        orderedPlayers = [
          ...orderedPlayers.slice(selfIndex),
          ...orderedPlayers.slice(0, selfIndex),
        ];
      }
    }

    const total = orderedPlayers.length;
    const newPositions = {};
    const ids = [];

    if (total === 0) {
      setPlayerPositions({});
      setOrderedPlayerIds([]);
      return;
    }

    if (mobile) {
      // Reserve bottom dock height (~90px) so Hero seat and Dealer badge sit cleanly above bottom action bar
      const bottomReserve = 92;
      const usableH = Math.max(320, stageH - bottomReserve);
      const sideMargin = 54;
      const topMargin = 46;
      const heroBottomY = Math.min(usableH - 58, stageH - bottomReserve - 58);

      const slots = MOBILE_SLOTS[total];
      orderedPlayers.forEach((p, idx) => {
        const isSelfSeat = idx === 0 && p.id === playerId;
        let x;
        let y;
        if (slots) {
          const [xr, yr] = slots[idx];
          x = xr * stageW;
          y = idx === 0 ? heroBottomY : yr * usableH;
        } else {
          const angle = (idx / total) * 2 * Math.PI + Math.PI / 2;
          const rx = Math.max(100, stageW / 2 - sideMargin);
          const ry = Math.max(130, usableH / 2 - topMargin);
          x = stageW / 2 + rx * Math.cos(angle);
          y = usableH / 2 + ry * Math.sin(angle);
        }

        const halfW = isSelfSeat ? 78 : 53;
        const halfH = isSelfSeat ? 58 : 44;
        newPositions[p.id] = {
          x: clamp(x, halfW + 4, stageW - halfW - 4),
          y: clamp(y, halfH + 4, usableH - halfH - 2),
        };
        ids.push(p.id);
      });
    } else {
      // Desktop / Landscape layout centered around the oval table
      const tableRect = tableRef.current?.getBoundingClientRect();
      const centerX = tableRect ? tableRect.left - cRect.left + tableRect.width / 2 : stageW / 2;
      const centerY = tableRect ? tableRect.top - cRect.top + tableRect.height / 2 : stageH / 2 - 14;
      const a = tableRect ? tableRect.width / 2 : stageW * 0.3;
      const b = tableRect ? tableRect.height / 2 : stageH * 0.24;

      const seatHalfW = 94;
      const seatHalfH = 74;
      const rx = Math.min(a + 108, stageW / 2 - seatHalfW - 14);
      const ry = Math.min(b + 104, (stageH - 86) / 2 - seatHalfH);

      const anglesDeg = DESKTOP_ANGLES_DEG[total];
      orderedPlayers.forEach((p, idx) => {
        const rad = anglesDeg
          ? (anglesDeg[idx] * Math.PI) / 180
          : (idx / total) * 2 * Math.PI + Math.PI / 2;
        const rawX = centerX + rx * Math.cos(rad);
        const rawY = centerY + ry * Math.sin(rad);
        newPositions[p.id] = {
          x: clamp(rawX, seatHalfW + 10, stageW - seatHalfW - 10),
          y: clamp(rawY, seatHalfH + 10, stageH - seatHalfH - 84),
        };
        ids.push(p.id);
      });
    }

    setPlayerPositions(newPositions);
    setOrderedPlayerIds(ids);
  }, [gameState, playerId, seatViewFixed]);

  useEffect(() => {
    updatePositions();
    window.addEventListener('resize', updatePositions);
    let observer = null;
    if (containerRef.current && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => updatePositions());
      observer.observe(containerRef.current);
    }
    return () => {
      window.removeEventListener('resize', updatePositions);
      if (observer) observer.disconnect();
    };
  }, [updatePositions]);

  return { playerPositions, tableRef, setContainerRef, orderedPlayerIds, isMobilePortrait };
}