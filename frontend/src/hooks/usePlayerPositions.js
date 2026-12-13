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
// Guarantees zero overlap with 5-card community board corridor AND expanded raise panel
const MOBILE_SLOTS_STANDARD = {
  1: [[0.5, 0.88]],
  2: [[0.5, 0.88], [0.5, 0.08]],
  3: [[0.5, 0.88], [0.16, 0.22], [0.84, 0.22]],
  4: [[0.5, 0.88], [0.15, 0.61], [0.5, 0.08], [0.85, 0.61]],
  5: [[0.5, 0.88], [0.15, 0.61], [0.16, 0.22], [0.84, 0.22], [0.85, 0.61]],
  6: [
    [0.5, 0.88],  // Seat 0: Hero (bottom center)
    [0.145, 0.61], // Seat 1: Left-lower
    [0.145, 0.22], // Seat 2: Left-upper
    [0.5, 0.075],  // Seat 3: Top-center
    [0.855, 0.22], // Seat 4: Right-upper
    [0.855, 0.61], // Seat 5: Right-lower
  ],
};

// Extra-compact portrait phones (e.g. 375x667 where stageH ≈ 619px):
// Explicitly separates Seat 2/4 (bottom <= 178px), 5-card board (220..286px), Seat 1/5 (310..394px), and Hero/Raise (415..535px)
const MOBILE_SLOTS_COMPACT = {
  1: [[0.5, 0.88]],
  2: [[0.5, 0.88], [0.5, 0.085]],
  3: [[0.5, 0.88], [0.155, 0.24], [0.845, 0.24]],
  4: [[0.5, 0.88], [0.145, 0.645], [0.5, 0.085], [0.855, 0.645]],
  5: [[0.5, 0.88], [0.145, 0.645], [0.155, 0.24], [0.845, 0.24], [0.855, 0.645]],
  6: [
    [0.5, 0.88],   // Seat 0: Hero (bottom center)
    [0.145, 0.645], // Seat 1: Left-lower (top ~304, strictly below 5-card board bottom ~286)
    [0.145, 0.245], // Seat 2: Left-upper (bottom ~174, strictly above pot/board top ~194)
    [0.5, 0.085],   // Seat 3: Top-center (bottom ~88, strictly above mobile toast ~100+)
    [0.855, 0.245], // Seat 4: Right-upper
    [0.855, 0.645], // Seat 5: Right-lower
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
      // Reserve bottom dock height (~80px on compact 667px screens, ~88px on taller phones)
      const isCompactHeight = stageH < 660;
      const bottomReserve = isCompactHeight ? 80 : 88;
      const usableH = Math.max(320, stageH - bottomReserve);
      const sideMargin = 52;
      const topMargin = 44;
      const heroHalfH = 56;
      const heroBottomY = usableH - heroHalfH - 4;

      const slotsMap = isCompactHeight ? MOBILE_SLOTS_COMPACT : MOBILE_SLOTS_STANDARD;
      const slots = slotsMap[total];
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

        const halfW = isSelfSeat ? 76 : 51;
        const halfH = isSelfSeat ? heroHalfH : 42;
        newPositions[p.id] = {
          x: clamp(x, halfW + 3, stageW - halfW - 3),
          y: clamp(y, halfH + 3, usableH - halfH - 2),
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