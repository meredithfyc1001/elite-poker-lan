// frontend/src/hooks/useChatSync.js
import { useState, useEffect, useRef } from 'react';
import { TOAST_DURATION, SIDE_BET_WIN_DURATION, CHAT_AUTO_CLOSE_DELAY, SPEECH_BUBBLE_DURATION } from '../constants.js';

export function useChatSync(ws, gameState, playerName = '') {
  const [chatMessages, setChatMessages] = useState([]);
  const [showChat, setShowChat] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [speechBubbles, setSpeechBubbles] = useState([]);
  const [systemMessage, setSystemMessage] = useState(null);
  const [achievementToast, setAchievementToast] = useState(null);
  const [sideBetWin, setSideBetWin] = useState(null);

  const bubbleTimersRef = useRef({});
  const chatAutoCloseRef = useRef(null);
  const systemTimerRef = useRef(null);
  const achievementTimerRef = useRef(null);
  const sideBetTimerRef = useRef(null);
  const gameStateRef = useRef(gameState);
  const showChatRef = useRef(showChat);
  const playerNameRef = useRef(playerName);

  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);

  useEffect(() => {
    showChatRef.current = showChat;
    if (showChat) {
      setUnreadCount(0);
    }
  }, [showChat]);

  useEffect(() => {
    playerNameRef.current = playerName;
  }, [playerName]);

  useEffect(() => {
    return () => {
      Object.values(bubbleTimersRef.current).forEach((id) => clearTimeout(id));
      bubbleTimersRef.current = {};
      if (chatAutoCloseRef.current) clearTimeout(chatAutoCloseRef.current);
      if (systemTimerRef.current) clearTimeout(systemTimerRef.current);
      if (achievementTimerRef.current) clearTimeout(achievementTimerRef.current);
      if (sideBetTimerRef.current) clearTimeout(sideBetTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!ws) return;

    const scheduleSystemMessage = (text, duration = TOAST_DURATION) => {
      setSystemMessage(text);
      if (systemTimerRef.current) clearTimeout(systemTimerRef.current);
      systemTimerRef.current = setTimeout(() => {
        setSystemMessage(null);
        systemTimerRef.current = null;
      }, duration);
    };

    const handleMessage = (event) => {
      let data;
      try {
        data = JSON.parse(event.data);
      } catch {
        return;
      }

      if (data.type === 'chat') {
        let isDuplicate = false;
        setChatMessages((prev) => {
          if (prev.length > 0 && prev[prev.length - 1].text === data.message && prev[prev.length - 1].sender === data.sender) {
            isDuplicate = true;
            return prev;
          }
          return [...prev, { sender: data.sender, text: data.message, isSystem: false }];
        });
        if (!isDuplicate && !showChatRef.current && data.sender !== 'Dealer' && data.sender !== playerNameRef.current) {
          setUnreadCount((c) => Math.min(99, c + 1));
        }
        const currentGameState = gameStateRef.current;
        const senderPlayer = currentGameState?.players?.find((p) => p.name === data.sender);
        if (senderPlayer) {
          const newBubble = { id: Date.now() + Math.random(), playerId: senderPlayer.id, text: data.message };
          setSpeechBubbles((prev) => [...prev.filter((b) => b.playerId !== senderPlayer.id), newBubble]);
          if (bubbleTimersRef.current[senderPlayer.id]) clearTimeout(bubbleTimersRef.current[senderPlayer.id]);
          bubbleTimersRef.current[senderPlayer.id] = setTimeout(() => {
            setSpeechBubbles((prev) => prev.filter((b) => b.id !== newBubble.id));
            delete bubbleTimersRef.current[senderPlayer.id];
          }, SPEECH_BUBBLE_DURATION);
        }
      } else if (data.type === 'system') {
        scheduleSystemMessage(data.text, TOAST_DURATION);
      } else if (data.type === 'passwordSet') {
        scheduleSystemMessage(data.message || '房间密码已更新', 2500);
      } else if (data.type === 'achievement') {
        setAchievementToast({ player: data.playerName, name: data.name, desc: data.desc });
        if (achievementTimerRef.current) clearTimeout(achievementTimerRef.current);
        achievementTimerRef.current = setTimeout(() => {
          setAchievementToast(null);
          achievementTimerRef.current = null;
        }, SIDE_BET_WIN_DURATION);
      } else if (data.type === 'sideBetWin') {
        setSideBetWin({
          bettorName: data.bettorName,
          targetName: data.targetName,
          amount: data.amount,
          profit: data.profit,
          total: data.amount + data.profit,
          refunded: !!data.refunded,
        });
        if (sideBetTimerRef.current) clearTimeout(sideBetTimerRef.current);
        sideBetTimerRef.current = setTimeout(() => {
          setSideBetWin(null);
          sideBetTimerRef.current = null;
        }, SIDE_BET_WIN_DURATION);
      } else if (data.type === 'sitInSuccess') {
        scheduleSystemMessage('你已成功入座！', 2000);
      } else if (data.type === 'privateMessage') {
        const msg = {
          sender: data.sender,
          text: data.message,
          isPrivate: true,
          sent: data.sent || false,
          target: data.target,
        };
        setChatMessages((prev) => [...prev, msg]);
        if (!showChatRef.current && !data.sent) {
          setUnreadCount((c) => Math.min(99, c + 1));
        }
      }
    };

    ws.addEventListener('message', handleMessage);
    return () => ws.removeEventListener('message', handleMessage);
  }, [ws]);

  const openChatTemporarily = () => {
    setShowChat(true);
    if (chatAutoCloseRef.current) clearTimeout(chatAutoCloseRef.current);
    chatAutoCloseRef.current = setTimeout(() => {
      setShowChat(false);
      chatAutoCloseRef.current = null;
    }, CHAT_AUTO_CLOSE_DELAY);
  };

  return { chatMessages, showChat, setShowChat, unreadCount, openChatTemporarily, speechBubbles, systemMessage, achievementToast, sideBetWin };
}