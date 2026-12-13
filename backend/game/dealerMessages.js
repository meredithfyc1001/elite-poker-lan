import { translateHandName } from '../utils/i18nZh.js';

const messages = {
  playerJoined: [
    (p) => `${p.name} 进入了房间，欢迎上桌！`,
    (p) => `新牌手 ${p.name} 到达战场。`,
    (p) => `${p.name} 加入牌桌，准备一决高下。`,
    (p) => `欢迎 ${p.name} 来到本桌！`,
  ],
  playerLeft: [
    (p) => `${p.name} 离开了牌桌。`,
    (p) => `${p.name} 收起筹码离席，牌局继续。`,
    (p) => `${p.name} 已退出本桌。`,
  ],
  playerKicked: [
    (p) => `${p.name} 已被房主移出牌桌。`,
    (p) => `房主将 ${p.name} 请离了房间。`,
  ],
  lobbyCreated: [
    (p) => `${p.name} 创建了新牌桌，扫码即可邀请好友入座！`,
    (p) => `欢迎来到 ${p.name} 的德州扑克牌桌，祝各位手气长虹！`,
  ],
  gameStarted: [
    () => `洗牌发牌，本局正式开始！`,
    () => `牌局开启，祝各位好运！`,
    () => `新牌局发牌开始，请各位玩家注意盲注位置。`,
  ],
  handComplete: [
    (p) => {
      if (p.wonByFold) {
        return `${p.names} 因对手全部弃牌拿下底池，赢得 ${Number(p.winnings || 0).toLocaleString()} 筹码！`;
      }
      if (p.hasSidePotWinners && Array.isArray(p.breakdown) && p.breakdown.length > 1) {
        const details = p.breakdown
          .map((b) => `${b.name}（${translateHandName(b.handName)}，+${Number(b.amount || 0).toLocaleString()}）`)
          .join('；');
        return `主池/边池结算：${details}（总底池 ${Number(p.winnings || 0).toLocaleString()} 筹码）。`;
      }
      const handZh = translateHandName(p.hand);
      const isSplit = typeof p.isSplitPot === 'boolean'
        ? p.isSplitPot
        : String(p.names || '').includes(', ');
      if (isSplit) {
        return `平分底池！${p.names} 凭「${handZh}」共瓜分 ${Number(p.winnings || 0).toLocaleString()} 筹码。`;
      }
      return `${p.names} 凭「${handZh}」拿下底池，赢得 ${Number(p.winnings || 0).toLocaleString()} 筹码！`;
    },
    (p) => {
      if (p.wonByFold) {
        return `对手全弃，${p.names} 收入底池 ${Number(p.winnings || 0).toLocaleString()} 筹码！`;
      }
      if (p.hasSidePotWinners && Array.isArray(p.breakdown) && p.breakdown.length > 1) {
        const details = p.breakdown
          .map((b) => `${b.name} 凭「${translateHandName(b.handName)}」赢 ${Number(b.amount || 0).toLocaleString()}`)
          .join('；');
        return `主池/边池各自胜出：${details}！`;
      }
      const handZh = translateHandName(p.hand);
      const isSplit = typeof p.isSplitPot === 'boolean'
        ? p.isSplitPot
        : String(p.names || '').includes(', ');
      if (isSplit) {
        return `平分底池！${p.names} 以「${handZh}」平分 ${Number(p.winnings || 0).toLocaleString()} 筹码。`;
      }
      return `精彩对决！${p.names} 以「${handZh}」收入 ${Number(p.winnings || 0).toLocaleString()} 筹码。`;
    },
  ],
  fold: [
    (p) => `${p.name} 选择弃牌。`,
    (p) => `${p.name} 盖牌放弃本手。`,
    (p) => `${p.name} 弃牌观望。`,
  ],
  check: [
    (p) => `${p.name} 过牌。`,
    (p) => `${p.name} 敲桌过牌，继续观察。`,
  ],
  call: [
    (p) => `${p.name} 跟注 ${Number(p.amount || 0).toLocaleString()}。`,
    (p) => `${p.name} 跟进 ${Number(p.amount || 0).toLocaleString()} 筹码。`,
  ],
  bet: [
    (p) => `${p.name} 下注 ${Number(p.amount || 0).toLocaleString()}。`,
    (p) => `${p.name} 率先下注 ${Number(p.amount || 0).toLocaleString()} 筹码。`,
  ],
  raise: [
    (p) => `${p.name} 加注至 ${Number(p.amount || 0).toLocaleString()}！`,
    (p) => `${p.name} 强硬加注至 ${Number(p.amount || 0).toLocaleString()} 筹码。`,
  ],
  allin: [
    (p) => `全下 (All-in)！${p.name} 推出全部 ${Number(p.amount || 0).toLocaleString()} 筹码！`,
    (p) => `${p.name} 果断全下 (All-in)，压上 ${Number(p.amount || 0).toLocaleString()} 筹码！`,
  ],
  sideBetPlaced: [
    (p) => `${p.bettor} 外围竞猜下注 ${Number(p.amount || 0).toLocaleString()}，看好 ${p.target} 胜出。`,
  ],
  sideBetWin: [
    (p) => `外围竞猜命中！${p.bettor} 看好 ${p.target} 赢得 ${(p.amount + p.profit).toLocaleString()} 筹码。`,
  ],
  sideBetRefund: [
    (p) => `对手弃牌，${p.bettor} 的外围竞猜 ${Number(p.amount || 0).toLocaleString()} 筹码已原路退回。`,
  ],
  achievementEarned: [
    (p) => `🏆 ${p.player} 解锁成就「${p.name}」— ${p.desc}`,
  ],
  pause: [
    (p) => `⏸️ ${p.name} 暂停了牌局。`,
  ],
  resume: [
    (p) => `▶️ ${p.name} 恢复了牌局，继续行动！`,
  ],
  reset: [
    (p) => `${p.name} 重置了牌桌，所有玩家筹码与积分已归零重来。`,
  ],
  sitIn: [
    (p) => `${p.name} 已入座牌桌，筹码就绪。`,
    (p) => `${p.name} 坐上牌桌，准备开战！`,
  ],
  communityFlop: [
    () => `发翻牌圈（三张公共牌）。`,
  ],
  communityTurn: [
    () => `发转牌圈（第四张公共牌）。`,
  ],
  communityRiver: [
    () => `发河牌圈（第五张公共牌），决胜时刻！`,
  ],
};

export function getDealerMessage(event, params = {}) {
  const pool = messages[event];
  if (!pool || pool.length === 0) return null;
  const fn = pool[Math.floor(Math.random() * pool.length)];
  if (typeof fn !== 'function') return null;
  try {
    return fn(params);
  } catch {
    return null;
  }
}