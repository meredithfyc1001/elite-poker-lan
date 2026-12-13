import React, { useEffect, useState } from 'react';

export default function BeginnerTips({ holeCards, communityCards, round, playerName, pot, toCall }) {
  const [tip, setTip] = useState('');

  useEffect(() => {
    if (!holeCards || holeCards.length === 0) {
      setTip('请先观察自己的起手底牌。');
      return;
    }

    let message = '';
    const ranks = holeCards.map(c => c.rank);
    const suited = holeCards[0].suit === holeCards[1].suit;

    if (round === 'preflop') {
      if (ranks[0] === ranks[1]) message = '起手口袋对子，牌力较强，可积极下注或加注。';
      else if (suited && (ranks.includes('A') || ranks.includes('K'))) message = '同花高张，具备同花与顶对潜力，值得入池。';
      else if (ranks.includes('A') && ranks.includes('K')) message = '起手 AK 牌力极佳，建议主动加注争取主动权。';
      else if (ranks.includes('A')) message = '包含高张 A，位置合适时可跟注看翻牌圈。';
      else message = '起手牌力偏弱，建议谨慎跟注或在不利位置弃牌。';
    } else {
      const allCards = [...holeCards, ...communityCards];
      const rankCounts = {};
      const suitCounts = {};
      for (let c of allCards) {
        rankCounts[c.rank] = (rankCounts[c.rank] || 0) + 1;
        suitCounts[c.suit] = (suitCounts[c.suit] || 0) + 1;
      }
      const maxRankCount = Math.max(...Object.values(rankCounts), 0);
      const maxSuitCount = Math.max(...Object.values(suitCounts), 0);
      let handDesc = '';
      if (maxRankCount === 4) handDesc = '四条（超强牌）';
      else if (maxRankCount === 3) handDesc = '三条（强牌）';
      else if (maxRankCount === 2) {
        const pairs = Object.values(rankCounts).filter(v => v === 2).length;
        handDesc = pairs >= 2 ? '两对（中强牌）' : '一对';
      } else handDesc = '高牌';

      let drawDesc = '';
      if (maxSuitCount >= 4) drawDesc = '有同花听牌机会';
      const rankMap = { J: 11, Q: 12, K: 13, A: 14 };
      const numericRanks = [...new Set(allCards.map(c => rankMap[c.rank] || parseInt(c.rank, 10)))].sort((a, b) => a - b);
      let straightDraw = false;
      for (let i = 0; i <= numericRanks.length - 4; i++) {
        if (numericRanks[i + 3] - numericRanks[i] === 3) straightDraw = true;
      }
      if (straightDraw) drawDesc += (drawDesc ? '，且' : '') + '有顺子听牌机会';

      message = `当前成牌：${handDesc}${drawDesc ? `；${drawDesc}` : ''}。`;
    }

    const potOdds = toCall > 0 && pot > 0 ? Math.round((toCall / pot) * 100) : 0;
    if (toCall > 0 && potOdds < 30) {
      message += ` 跟注占底池 ${potOdds}%，赔率较划算。`;
    } else if (toCall > 0) {
      message += ` 跟注占底池 ${potOdds}%，建议确认牌力后再跟注。`;
    }

    setTip(message);
  }, [holeCards, communityCards, round, pot, toCall]);

  return (
    <div className="fixed bottom-24 left-4 z-20 bg-black/80 backdrop-blur-md rounded-xl p-3 shadow-2xl border border-emerald-500/40 w-72 text-white text-sm">
      <div className="text-emerald-400 font-bold text-center border-b border-emerald-700/60 pb-1 mb-2">新手策略提示</div>
      <div className="text-xs leading-relaxed">{tip}</div>
    </div>
  );
}