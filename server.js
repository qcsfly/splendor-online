/**
 * 声望宝石 · 实时联机版 服务器
 * SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 声望宝石 作者
 * -------------------------------------------------
 * 零依赖，只需 Node.js 18+（自带 WebSocket）。
 * 启动：  node server.js
 * 然后浏览器打开  http://localhost:8080
 * 同一局域网内其他设备打开  http://<你电脑的IP>:8080  即可联机
 * 部署到云服务器（公网IP）后，任何地方的朋友都能连。
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// Node 18+ 自带 WebSocket（全局）。若低于 18，请先 npm install ws
const WebSocket = globalThis.WebSocket || require('ws');

const PORT = process.env.PORT || 8080;
const COLORS = ['green', 'white', 'blue', 'black', 'red']; // 与前端一致的顺序
const GOLD = 'gold';

/* ---------------- 静态文件 ---------------- */
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const server = http.createServer((req, res) => {
  let p = req.url.split('?')[0];
  if (p === '/') p = '/index.html';
  const file = path.join(__dirname, p);
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404); res.end('Not found'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(buf);
  });
});

/* ---------------- 工具 ---------------- */
const rid = () => crypto.randomBytes(4).toString('hex');
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]]; } return a; }

/* ---------------- 卡牌数据（与单机版一致） ---------------- */
const CARD_DATA = {
  1: [[0, {}, [0, 1, 1, 1, 2]], [0, {}, [1, 1, 1, 0, 1]], [0, {}, [1, 1, 1, 1, 0]], [0, {}, [0, 0, 2, 0, 1]], [0, {}, [1, 0, 1, 1, 1]],
      [0, {}, [1, 1, 0, 1, 1]], [0, {}, [0, 1, 1, 2, 0]], [1, { w: 1 }, [0, 2, 1, 1, 0]], [1, { b: 1 }, [0, 0, 2, 1, 1]], [1, { g: 1 }, [1, 1, 0, 0, 2]],
      [1, { r: 1 }, [2, 0, 1, 1, 0]], [1, { k: 1 }, [1, 2, 0, 0, 1]], [1, { w: 1 }, [0, 0, 0, 2, 2]], [1, { g: 1 }, [2, 2, 0, 0, 0]], [1, { r: 1 }, [0, 1, 1, 2, 0]],
      [1, { b: 1 }, [1, 0, 0, 0, 3]], [1, { k: 1 }, [0, 0, 3, 1, 0]], [1, { g: 1 }, [0, 3, 1, 0, 0]], [1, { w: 1 }, [2, 0, 0, 3, 0]], [1, { b: 1 }, [0, 2, 0, 0, 2]],
      [1, { r: 1 }, [3, 1, 0, 0, 0]], [1, { k: 1 }, [1, 0, 2, 0, 2]], [1, { w: 1 }, [0, 1, 3, 0, 0]], [1, { b: 1 }, [2, 0, 0, 2, 0]], [1, { g: 1 }, [0, 0, 2, 0, 3]],
      [1, { r: 1 }, [0, 0, 0, 3, 1]], [1, { k: 1 }, [3, 0, 0, 1, 0]], [1, { w: 1 }, [1, 3, 0, 0, 0]], [1, { g: 1 }, [0, 0, 1, 3, 0]], [1, { b: 1 }, [0, 1, 0, 0, 3]],
      [1, { r: 1 }, [0, 2, 2, 0, 0]], [1, { k: 1 }, [2, 0, 0, 0, 2]], [1, { g: 1 }, [1, 0, 0, 3, 0]], [1, { w: 1 }, [0, 0, 3, 0, 1]], [1, { b: 1 }, [3, 0, 0, 0, 1]],
      [1, { r: 1 }, [0, 0, 1, 0, 3]], [1, { k: 1 }, [1, 0, 3, 0, 0]], [1, { g: 1 }, [2, 0, 1, 0, 2]], [1, { w: 1 }, [0, 2, 0, 2, 0]], [1, { r: 1 }, [1, 2, 0, 1, 0]]],
  2: [[1, {}, [3, 2, 2, 0, 0]], [1, {}, [0, 3, 0, 2, 2]], [1, {}, [2, 0, 0, 3, 2]], [1, {}, [0, 0, 3, 2, 3]], [1, {}, [2, 2, 3, 0, 0]],
      [2, { w: 1 }, [0, 0, 4, 2, 1]], [2, { b: 1 }, [4, 0, 0, 1, 2]], [2, { g: 1 }, [1, 2, 0, 4, 0]], [2, { r: 1 }, [2, 1, 2, 0, 3]], [2, { k: 1 }, [0, 3, 1, 3, 0]],
      [2, { w: 1 }, [0, 4, 0, 0, 3]], [2, { g: 1 }, [3, 0, 0, 0, 4]], [2, { b: 1 }, [0, 0, 4, 0, 2]], [2, { r: 1 }, [4, 2, 1, 0, 0]], [2, { k: 1 }, [0, 1, 3, 3, 0]],
      [2, { w: 2 }, [0, 0, 0, 5, 0]], [2, { g: 2 }, [5, 0, 0, 0, 0]], [2, { b: 2 }, [0, 5, 0, 0, 0]], [2, { r: 2 }, [0, 0, 0, 0, 5]], [2, { k: 2 }, [0, 0, 5, 0, 0]],
      [3, { w: 1 }, [4, 0, 0, 2, 3]], [3, { g: 1 }, [2, 3, 0, 0, 4]], [3, { b: 1 }, [0, 4, 3, 2, 0]], [3, { r: 1 }, [3, 0, 4, 3, 0]], [3, { k: 1 }, [0, 2, 2, 4, 0]],
      [3, { w: 1 }, [0, 0, 5, 0, 3]], [3, { g: 1 }, [3, 0, 0, 5, 0]], [3, { b: 1 }, [0, 3, 0, 0, 5]], [3, { r: 1 }, [5, 0, 3, 0, 0]], [3, { k: 1 }, [0, 0, 0, 3, 3]]],
  3: [[3, {}, [3, 3, 3, 3, 0]], [3, {}, [0, 3, 3, 3, 3]], [3, {}, [3, 0, 3, 3, 3]], [3, {}, [3, 3, 0, 3, 3]], [3, {}, [3, 3, 3, 0, 3]],
      [4, { w: 1 }, [4, 0, 0, 4, 3]], [4, { g: 1 }, [3, 4, 0, 0, 4]], [4, { b: 1 }, [4, 3, 4, 0, 0]], [4, { r: 1 }, [0, 4, 3, 4, 0]], [4, { k: 1 }, [0, 0, 4, 3, 4]],
      [4, { w: 2 }, [0, 0, 0, 0, 7]], [4, { g: 2 }, [7, 0, 0, 0, 0]], [4, { b: 2 }, [0, 7, 0, 0, 0]], [4, { r: 2 }, [0, 0, 0, 7, 0]], [4, { k: 2 }, [0, 0, 7, 0, 0]],
      [5, { w: 2 }, [0, 3, 5, 3, 3]], [5, { g: 2 }, [3, 3, 3, 5, 3]], [5, { b: 2 }, [5, 3, 3, 3, 3]], [5, { r: 2 }, [3, 5, 3, 3, 3]], [5, { k: 2 }, [3, 3, 3, 3, 5]]]
};
const NOBLES = [[3, { w: 3, b: 3, k: 3 }], [3, { g: 4, r: 4 }], [3, { b: 4, k: 4 }], [3, { g: 3, r: 3, w: 3 }], [3, { k: 4, w: 4 }],
                [3, { b: 3, r: 3, g: 3 }], [3, { r: 4, k: 4 }], [3, { g: 4, w: 4 }], [3, { b: 4, r: 4 }], [3, { w: 3, g: 3, k: 3 }]];

const BMAP = { g: 'green', w: 'white', b: 'blue', k: 'black', r: 'red' };
function mkCard(level, raw) {
  const cost = {}; COLORS.forEach((c, i) => { if (raw[2][i]) cost[c] = raw[2][i]; });
  return { id: rid(), level, pts: raw[0], bonus: raw[1] ? BMAP[Object.keys(raw[1])[0]] : null, cost };
}
function mkNoble(raw) { const req = {}; Object.entries(raw[1]).forEach(([k, v]) => req[BMAP[k]] = v); return { id: rid(), pts: raw[0], req }; }

/* ---------------- 房间 ---------------- */
const ROOMS = new Map();   // code -> room
const WSS = new Set();     // 所有在线连接

function genCode() {
  let c;
  do { c = Math.random().toString(36).slice(2, 8).toUpperCase(); } while (ROOMS.has(c));  // 碰撞去重，避免复用旧码
  return c;
}
function newRoom(hostName, roomName) {
  const code = genCode();
  ROOMS.set(code, {
    code, name: roomName || '牌桌', started: false,
    players: [{ id: rid(), name: hostName || '房主', host: true, ready: false }],
    state: null, logs: [], created: Date.now()
  });
  return ROOMS.get(code);
}
function publicRoom(r) {
  const out = { code: r.code, name: r.name, started: r.started, players: r.players.map(p => ({ id: p.id, name: p.name, host: !!p.host, ready: !!p.ready, online: !!p.ws, isAI: !!p.isAI })) };
  if (r.hostChanged) { out.hostChanged = r.hostChanged; r.hostChanged = null; }   // 一次性通知前端"房主换了"
  return out;
}
/* 房主顺延：房主席位没了（离开/被踢/掉线超时）时，把房主位给房间里第一个真人，
 * 都找不到就给第一个AI，保证房间永远不会出现"无主"锁死。返回是否发生了变更。 */
function ensureHost(r) {
  if (r.players.some(p => p.host)) return false;
  const next = r.players.find(p => !p.isAI) || r.players[0];
  if (!next) return false;
  next.host = true; next.ready = false;
  r.state = null; r.started = false;          // 房主变更→回到等待界面重开
  r.players.forEach(p => { if (p.id !== next.id) p.ready = false; });
  r.hostChanged = next.name;
  console.log(`[${r.code}] 房主已顺延给 ${next.name}`);
  return true;
}

/* ---------------- 游戏状态 ---------------- */
function startGame(room) {
  const n = room.players.length;
  const bankCount = { 2: 4, 3: 5, 4: 7 }[n] || 7;
  const decks = { 1: shuffle(CARD_DATA[1].map(r => mkCard(1, r))), 2: shuffle(CARD_DATA[2].map(r => mkCard(2, r))), 3: shuffle(CARD_DATA[3].map(r => mkCard(3, r))) };
  const boards = { 1: [], 2: [], 3: [] };
  for (const lv of [1, 2, 3]) for (let i = 0; i < 4; i++) boards[lv].push(decks[lv].pop());
  const bank = {}; COLORS.forEach(c => bank[c] = bankCount); bank[GOLD] = 5;
  const players = shuffle(room.players.slice()).map(p => ({
    id: p.id, name: p.name, isAI: !!p.isAI, gems: {}, bonus: {}, cards: [], reserved: [], nobles: [], score: 0, bought: 0
  }));
  const nobles = shuffle(NOBLES.map(mkNoble)).slice(0, n + 1);
  room.state = {
    bank, decks, boards, nobles, players,
    turn: 0, phase: 'play', firstPlayerDone: false, endPlayer: null,
    pendingNobles: [], lastAction: null, log: [`游戏开始！${players[0].name} 先手`]
  };
  room.started = true;
  room.players.forEach(p => p.ready = false);
}

const zero = () => ({ green: 0, white: 0, blue: 0, black: 0, red: 0, gold: 0 });
function total(o) { return Object.values(o).reduce((a, b) => a + b, 0); }
function canAfford(P, card) {
  let goldNeed = 0;
  for (const c of COLORS) { const pay = Math.max(0, (card.cost[c] || 0) - (P.bonus[c] || 0)); goldNeed += Math.max(0, pay - (P.gems[c] || 0)); }
  return goldNeed <= (P.gems[GOLD] || 0);
}
function checkNobles(P, st) {
  const got = [];
  st.nobles = st.nobles.filter(nb => {
    if (got.length < 1 && Object.entries(nb.req).every(([c, v]) => (P.bonus[c] || 0) >= v)) { P.nobles.push(nb); P.score += nb.pts; got.push(nb); st.log.push(`${P.name} 获得贵族来访 +${nb.pts}分！`); return false; }
    return true;
  });
  return got;
}
function enforceCap(P, st) {
  while (total(P.gems) > 10) {
    const opts = [];
    for (const c of [...COLORS, GOLD]) for (let i = 0; i < P.gems[c]; i++) opts.push(c);
    const c = opts[Math.floor(Math.random() * opts.length)]; P.gems[c]--; st.bank[c]++;
    st.log.push(`${P.name} 筹码超过10个，退回1个${c}`);
  }
}
function endTurn(st) {
  const P = st.players[st.turn];
  if (st.phase === 'play' && !st.firstPlayerDone && st.turn === 0) { st.firstPlayerDone = true; st.log.push(`首轮结束（${P.name} 已完成首轮）`); }
  if (st.phase === 'play' && P.score >= 15) { st.phase = 'endgame'; st.endPlayer = P.id; st.log.push(`🏁 ${P.name} 达到15分，进入终局！其余玩家再走最后一步`); }
  else {
    const order = st.players.map((_, i) => (st.turn + 1 + i) % st.players.length);
    const alive = st.phase === 'endgame' ? order.filter(i => st.players[i].id !== st.endPlayer) : order.slice(0, 1);
    if (alive.length === 0) { st.phase = 'over'; st.log.push(`🏆 对局结束！`); return; }
    st.turn = alive[0];
  }
  checkNobles(st.players[st.turn], st);   // 新回合开始时先结算该玩家贵族
}

/* ---------------- 动作处理 ---------------- */
function doAction(room, pid, msg) {
  const st = room.state;
  if (!st || st.phase === 'over') return;
  const idx = st.players.findIndex(p => p.id === pid);
  if (idx !== st.turn) return;                       // 不是你的回合
  const P = st.players[idx];

  if (msg.t === 'takeGems') {
    const list = (msg.items || []).filter(x => COLORS.includes(x.c) || x.c === GOLD);
    const n = list.length, uniq = new Set(list.map(x => x.c));
    const cnt = {}; list.forEach(x => cnt[x.c] = (cnt[x.c] || 0) + 1);
    if (msg.mode === 'diff') {
      if (n < 1 || n > 3 || uniq.size !== n) return;
      // 银行不足3色时允许少拿；否则必须3个不同色
      const avail = COLORS.filter(c => st.bank[c] > 0).length;
      if (avail >= 3 && n !== 3) return;
      if (n > avail) return;
      for (const c of uniq) if (st.bank[c] <= 0) return;
      for (const x of list) { st.bank[x.c]--; P.gems[x.c]++; }
    } else if (msg.mode === 'same') {
      const c = list[0] && list[0].c;
      if (!c || COLORS.includes(c) === false) return;
      if (n !== 2 || cnt[c] !== 2) return;
      if (st.bank[c] < 4) return;
      st.bank[c] -= 2; P.gems[c] += 2;
    } else return;
    st.log.push(`${P.name} 拿取${list.map(x => x.c).join('、')}`);
    enforceCap(P, st); checkNobles(P, st); endTurn(st);

  } else if (msg.t === 'reserve') {
    if (P.reserved.length >= 3) return;
    let card = null;
    if (msg.from === 'board') {
      const arr = st.boards[msg.level]; card = arr && arr.find(c => c.id === msg.id);
      if (!card) return;
      st.boards[msg.level] = arr.filter(c => c.id !== card.id);
      const d = st.decks[msg.level]; if (d.length) st.boards[msg.level].push(d.pop());
    } else if (msg.from === 'deck') {
      const d = st.decks[msg.level]; if (!d || !d.length) return;
      card = d.pop();
    } else return;
    P.reserved.push({ card, blind: msg.from === 'deck' });
    if (st.bank[GOLD] > 0) { st.bank[GOLD]--; P.gems[GOLD]++; }
    st.log.push(`${P.name} 保留1张Lv${card.level}卡${msg.from === 'deck' ? '（盲抽）' : ''}并拿走1黄金`);
    enforceCap(P, st); checkNobles(P, st); endTurn(st);

  } else if (msg.t === 'buy') {
    let card = null, from = null;
    const ri = (P.reserved || []).findIndex(r => r.card.id === msg.id);
    if (ri >= 0) { card = P.reserved[ri].card; from = 'reserved'; }
    else for (const lv of [1, 2, 3]) { const f = (st.boards[lv] || []).find(c => c.id === msg.id); if (f) { card = f; from = 'board'; break; } }
    if (!card || !canAfford(P, card)) return;
    for (const c of COLORS) { const pay = Math.max(0, (card.cost[c] || 0) - (P.bonus[c] || 0)); let use = Math.min(P.gems[c] || 0, pay); P.gems[c] -= use; st.bank[c] += use; }
    let g = Math.max(0, (card.cost[GOLD] || 0));
    // 用黄金补齐缺口
    for (const c of COLORS) { const pay = Math.max(0, (card.cost[c] || 0) - (P.bonus[c] || 0)); const have = Math.min(P.gems[c] || 0, pay); g += Math.max(0, pay - have); }
    g = Math.min(g, P.gems[GOLD] || 0); P.gems[GOLD] -= g; st.bank[GOLD] += g;
    if (card.bonus) P.bonus[card.bonus] = (P.bonus[card.bonus] || 0) + 1;
    P.score += card.pts; P.bought++; P.cards.push(card);
    if (from === 'reserved') P.reserved.splice(ri, 1);
    else { st.boards[card.level] = st.boards[card.level].filter(c => c.id !== card.id); const d = st.decks[card.level]; if (d.length) st.boards[card.level].push(d.pop()); }
    st.log.push(`${P.name} 买下Lv${card.level}卡${card.pts ? ' +' + card.pts + '分' : ''}`);
    checkNobles(P, st); endTurn(st);
  }
  st.lastAction = { by: P.name, t: msg.t, at: Date.now() };
  if (st.log.length > 200) st.log.splice(0, st.log.length - 200);
}

/* ---------------- AI 补位 ---------------- */
// 服务器端 AI：根据公开状态挑一个合法动作。策略：能买买高分 → 抢高分明牌 → 按需求攒宝石
function aiDecide(st, idx) {
  const P = st.players[idx];
  const cands = [];
  (P.reserved || []).forEach(r => cands.push({ card: r.card, from: 'reserved' }));
  for (const lv of [1, 2, 3]) (st.boards[lv] || []).forEach(c => cands.push({ card: c, from: 'board' }));
  const affordable = cands.filter(x => canAfford(P, x.card));
  const act = Math.random();

  // 1) 买得起就买，优先高分
  if (affordable.length && act < 0.6) {
    affordable.sort((a, b) => b.card.pts - a.card.pts);
    return { t: 'buy', id: affordable[0].card.id };
  }
  // 2) 保留位没满，抢一张高分明牌（≥3分）
  if ((P.reserved || []).length < 3 && act < 0.78) {
    const good = [];
    for (const lv of [2, 3]) for (const c of (st.boards[lv] || [])) if (c.pts >= 3) good.push(c);
    if (good.length) { good.sort((a, b) => b.pts - a.pts); const c = good[0]; return { t: 'reserve', from: 'board', level: c.level, id: c.id }; }
  }
  // 3) 拿宝石：综合“贵族需求 + 想要卡的成本缺口”给颜色打分
  const need = {}; COLORS.forEach(c => need[c] = 0);
  st.nobles.forEach(nb => { for (const [c, v] of Object.entries(nb.req)) if ((P.bonus[c] || 0) < v) need[c] = Math.max(need[c], v - (P.bonus[c] || 0)); });
  cands.forEach(x => { for (const c of COLORS) { const pay = Math.max(0, (x.card.cost[c] || 0) - (P.bonus[c] || 0)); if (pay > 0) need[c] = Math.max(need[c], 1); } });
  const avail = COLORS.filter(c => st.bank[c] > 0);
  const byNeed = a => (need[a] || 0);
  if (avail.length >= 3) {
    const pick3 = avail.slice().sort((a, b) => byNeed(b) - byNeed(a)).slice(0, 3);
    if (new Set(pick3).size === 3) return { t: 'takeGems', mode: 'diff', items: pick3.map(c => ({ c })) };
  }
  const sameC = avail.filter(c => st.bank[c] >= 4).sort((a, b) => byNeed(b) - byNeed(a))[0];
  if (sameC) return { t: 'takeGems', mode: 'same', items: [{ c: sameC }, { c: sameC }] };
  if (avail.length >= 3) { const p3 = avail.slice(0, 3); return { t: 'takeGems', mode: 'diff', items: p3.map(c => ({ c })) }; }
  return { t: 'takeGems', mode: 'diff', items: avail.map(c => ({ c })) };
}

// 若当前回合是 AI，延时自动走一步；走完广播会再次触发，形成 AI 连走
function scheduleAI(room) {
  if (!room || !room.state || room.state.phase === 'over') return;
  const P = room.state.players[room.state.turn];
  if (!P || !P.isAI) return;
  if (room.aiTimer) return;
  room.aiTimer = setTimeout(() => {
    room.aiTimer = null;
    if (!room.state || room.state.phase === 'over') return;
    const cur = room.state.players[room.state.turn];
    if (!cur || !cur.isAI) return;
    let action;
    try { action = aiDecide(room.state, room.state.turn); } catch (e) { action = { t: 'takeGems', mode: 'diff', items: [{ c: 'green' }] }; }
    doAction(room, cur.id, action);
    broadcastRoom(room);
  }, 900);
}

/* ---------------- 广播 ---------------- */
function stateFor(room, pid) { return room.state; }   // 全公开（保留卡也公开，盲抽卡 blind 标记）
function broadcastRoom(room) {
  const pub = publicRoom(room);
  for (const p of room.players) if (p.ws && p.ws.readyState === 1)
    p.ws.send(JSON.stringify({ t: 'room', room: pub, state: room.state ? stateFor(room, p.id) : null, you: p.id }));
  scheduleAI(room);
}
function broadcastLobby() {
  const list = [...ROOMS.values()].filter(r => !r.started && r.players.some(p => p.ws)).map(publicRoom);
  const msg = JSON.stringify({ t: 'lobby', rooms: list });
  for (const ws of WSS) if (ws.readyState === 1) ws.send(msg);
}

/* ---------------- WebSocket ---------------- */
// 兼容两种服务端：优先 ws 库（WebSocket.Server），否则尝试 Node 内置的 WebSocketServer
let wss;
function makeWss(ServerCtor) {
  const inst = new ServerCtor({ noServer: true });
  server.on('upgrade', (req, socket, head) => {
    inst.handleUpgrade(req, socket, head, (ws) => inst.emit('connection', ws, req));
  });
  return inst;
}
if (WebSocket.Server) {
  wss = makeWss(WebSocket.Server);
} else {
  let WSSrv = null;
  for (const id of ['node:ws', 'ws']) { try { WSSrv = require(id).WebSocketServer || require(id).Server; if (WSSrv) break; } catch (_) { } }
  if (!WSSrv) { console.error('❌ 找不到 WebSocket 服务端实现。请升级到 Node 22+，或执行：npm install ws'); process.exit(1); }
  wss = makeWss(WSSrv);
}
wss.on('connection', (ws) => {
  ws.id = rid(); ws.room = null; ws.pid = null; WSS.add(ws);
  broadcastLobby();
  ws.on('message', (raw) => {
    let m; try { m = JSON.parse(raw.toString()); } catch { return; }
    try { handle(ws, m); } catch (e) { console.error(e); }
  });
  ws.on('close', () => {
    WSS.delete(ws);
    if (ws.room && ROOMS.has(ws.room)) {
      const r = ROOMS.get(ws.room);
      const p = r.players.find(x => x.id === ws.pid);
      // 关键修复：只有“当前绑定的就是这个连接”时才置离线。
      // 否则重连时旧连接的延迟 close 会把新连接刚绑好的 p.ws 冲成 null，
      // 导致服务器误判玩家一直离线→转AI托管→“轮到手机玩家被AI跳过/连不上”。
      if (p && p.ws === ws) { p.ws = null; p.offlineAt = Date.now(); }
      broadcastRoom(r); broadcastLobby();
    }
  });
});

function handle(ws, m) {
  if (m.t === 'lobby') { ws.send(JSON.stringify({ t: 'lobby', rooms: [...ROOMS.values()].filter(r => !r.started).map(publicRoom) })); return; }
  if (m.t === 'create') {
    const r = newRoom(m.name, m.roomName); ws.room = r.code; ws.pid = r.players[0].id; r.players[0].ws = ws;
    ws.send(JSON.stringify({ t: 'joined', code: r.code, you: ws.pid })); broadcastRoom(r); broadcastLobby(); return;
  }
  if (m.t === 'join') {
    const r = ROOMS.get((m.code || '').toUpperCase());
    if (!r) { ws.send(JSON.stringify({ t: 'error', msg: '房间不存在' })); return; }
    if (r.started) { ws.send(JSON.stringify({ t: 'error', msg: '对局已开始' })); return; }
    if (r.players.length >= 4) { ws.send(JSON.stringify({ t: 'error', msg: '房间已满（最多4人）' })); return; }
    const p = { id: rid(), name: m.name || '玩家', ws }; r.players.push(p); ws.room = r.code; ws.pid = p.id;
    ws.send(JSON.stringify({ t: 'joined', code: r.code, you: p.id })); broadcastRoom(r); broadcastLobby(); return;
  }
  // 重连恢复：手机切后台/网络抖动后，用房间码+玩家ID把新连接绑回原来的席位
  if (m.t === 'rejoin') {
    const r = ROOMS.get((m.code || '').toUpperCase());
    if (!r) { ws.send(JSON.stringify({ t: 'error', msg: '房间不存在或已解散', fatal: true })); return; }
    const p = r.players.find(x => x.id === m.pid);
    if (!p) { ws.send(JSON.stringify({ t: 'error', msg: '你已不在该房间', fatal: true })); return; }
    if (p.ws && p.ws !== ws) {
      const old = p.ws;
      old.room = null; old.pid = null;                  // 摘牌：旧连接的延迟close不会再冲掉新绑定
      if (old.readyState === 1) { try { old.close(); } catch (_) { } }
    } else if (p.ws === ws) {
      // 同一条连接重复rejoin（前台后台反复切换）：直接补齐状态即可
      p.offlineAt = null; p.isAI = false;
      ws.room = r.code; ws.pid = p.id;
      ws.send(JSON.stringify({ t: 'joined', code: r.code, you: p.id, resumed: true }));
      broadcastRoom(r); broadcastLobby();
      if (r.started) scheduleAI(r);
      return;
    }
    p.ws = ws; p.offlineAt = null; p.isAI = false;      // 回来了，取消离线/AI托管
    ws.room = r.code; ws.pid = p.id;
    if (r.state) { const sp = r.state.players.find(x => x.id === p.id); if (sp) sp.isAI = false; }
    ws.send(JSON.stringify({ t: 'joined', code: r.code, you: p.id, resumed: true }));
    broadcastRoom(r); broadcastLobby();
    if (r.started) scheduleAI(r);
    return;
  }
  // 房主踢人：未开局直接移除；已开局把该席位转AI托管，避免回合卡死
  if (m.t === 'kick') {
    const r = ROOMS.get(ws.room); if (!r) return;
    const host = r.players.find(x => x.id === ws.pid);
    if (!host || !host.host) { ws.send(JSON.stringify({ t: 'error', msg: '只有房主能踢人' })); return; }
    const t = r.players.find(x => x.id === m.pid);
    if (!t || t.host) return;                            // 不能踢房主自己
    if (t.isAI) { r.players = r.players.filter(x => x.id !== m.pid); }  // AI直接删
    else if (!r.started) {                               // 未开局的真人直接删
      if (t.ws && t.ws.readyState === 1) { try { t.ws.send(JSON.stringify({ t: 'kicked' })); t.ws.close(); } catch (_) { } }
      r.players = r.players.filter(x => x.id !== m.pid);
    } else if (r.state) {                                // 已开局的真人：席位转AI托管，牌局继续
      t.isAI = true; t.ready = true; t.offlineAt = null;
      const sp = r.state.players.find(x => x.id === m.pid); if (sp) sp.isAI = true;
      r.state.log.push(`${t.name} 被移出，转为AI托管`);
    }
    ensureHost(r);                               // 若踢到房主（理论上不会），顺延
    broadcastRoom(r); broadcastLobby();
    if (r.started) scheduleAI(r);
    return;
  }
  // 房主解散房间：未开局直接删房；已开局则结束对局并删房，所有人退回大厅
  if (m.t === 'dissolve') {
    const r = ROOMS.get(ws.room); if (!r) return;
    const host = r.players.find(x => x.id === ws.pid);
    if (!host || !host.host) { ws.send(JSON.stringify({ t: 'error', msg: '只有房主能解散房间' })); return; }
    const code = r.code;
    // 通知房间内所有在线真人：房间已解散，回大厅
    for (const p of r.players) {
      if (p.ws && p.ws.readyState === 1) {
        try { p.ws.send(JSON.stringify({ t: 'dissolved', by: host.name })); } catch (_) { }
      }
    }
    ROOMS.delete(code);
    broadcastLobby();
    console.log(`[${code}] 房主 ${host.name} 解散房间（${r.started ? '对局中' : '等待中'}）`);
    return;
  }
  // 再来一局：仅房主、仅对局结束后可用。清空对局、保留房间和成员，回到等待界面
  if (m.t === 'restart') {
    const r = ROOMS.get(ws.room); if (!r) return;
    const host = r.players.find(x => x.id === ws.pid);
    if (!host || !host.host) { ws.send(JSON.stringify({ t: 'error', msg: '只有房主能重开一局' })); return; }
    if (!r.started || !r.state || r.state.phase !== 'over') { ws.send(JSON.stringify({ t: 'error', msg: '只有对局结束后才能再来一局' })); return; }
    r.started = false; r.state = null; r.logs = [];
    r.players.forEach(p => { p.ready = false; if (p.isAI) p.ready = true; });  // AI默认准备
    broadcastRoom(r); broadcastLobby();
    console.log(`[${r.code}] 房主 ${host.name} 重开一局`);
    return;
  }
  if (m.t === 'addAI') {
    const r = ROOMS.get(ws.room); if (!r || r.started) return;
    const host = r.players.find(x => x.id === ws.pid);
    if (!host || !host.host) { ws.send(JSON.stringify({ t: 'error', msg: '只有房主能添加AI' })); return; }
    if (r.players.length >= 4) { ws.send(JSON.stringify({ t: 'error', msg: '房间已满（最多4人）' })); return; }
    const aiCount = r.players.filter(x => x.isAI).length + 1;
    r.players.push({ id: rid(), name: 'AI-' + aiCount, host: false, ready: true, isAI: true, ws: null });
    broadcastRoom(r); broadcastLobby(); return;
  }
  if (m.t === 'removeAI') {
    const r = ROOMS.get(ws.room); if (!r || r.started) return;
    const host = r.players.find(x => x.id === ws.pid);
    if (!host || !host.host) { ws.send(JSON.stringify({ t: 'error', msg: '只有房主能移除AI' })); return; }
    // 移除最后一个 AI
    for (let i = r.players.length - 1; i >= 0; i--) if (r.players[i].isAI) { r.players.splice(i, 1); break; }
    broadcastRoom(r); broadcastLobby(); return;
  }
  if (m.t === 'ready') {
    const r = ROOMS.get(ws.room); if (!r) return;
    const p = r.players.find(x => x.id === ws.pid); if (p) p.ready = !p.ready;
    if (r.players.length >= 2 && r.players.every(x => x.ready || x.host)) { startGame(r); broadcastRoom(r); broadcastLobby(); }
    else broadcastRoom(r); return;
  }
  if (m.t === 'leave') {
    const r = ROOMS.get(ws.room);
    const pid = ws.pid;
    ws.room = null; ws.pid = null;                       // 先解绑连接，避免后续误用旧房间
    if (r) {
      const p = r.players.find(x => x.id === pid);
      const wasHost = p && p.host;
      if (r.started && r.state) {
        // 对局中离开：席位转AI托管，牌局不卡死（与掉线托管一致）
        if (p) { p.isAI = true; p.ready = true; p.ws = null; p.offlineAt = null; }
        const sp = r.state.players.find(x => x.id === pid); if (sp) sp.isAI = true;
        r.state.log.push(`${p ? p.name : '玩家'} 离开，转为AI托管`);
        broadcastRoom(r); scheduleAI(r);
      } else {
        // 等待中离开：移除该玩家
        r.players = r.players.filter(x => x.id !== pid);
        const humans = r.players.filter(x => !x.isAI);
        if (humans.length === 0) {
          ROOMS.delete(r.code);                          // 没真人了→整房删除（含只剩AI的情况），房间彻底消失
        } else if (wasHost) {
          ensureHost(r);                                 // 房主走了但还有人→顺延房主，杜绝无主幽灵房
        }
        broadcastRoom(r); broadcastLobby();
      }
    }
    return;
  }
  if (m.t === 'act') {
    const r = ROOMS.get(ws.room); if (!r) return;
    doAction(r, ws.pid, m.action || {}); broadcastRoom(r); return;
  }
  if (m.t === 'chat') {
    const r = ROOMS.get(ws.room); if (!r || !r.state) return;
    r.state.log.push(`${r.players.find(x => x.id === ws.pid)?.name || '?'}：${(m.msg || '').slice(0, 100)}`);
    broadcastRoom(r); return;
  }
}

server.listen(PORT, () => {
  console.log(`\n  💎 声望宝石 · 联机版已启动`);
  console.log(`  本机访问： http://localhost:${PORT}`);
  console.log(`  局域网：   http://${localIP()}:${PORT}`);
  console.log(`  公网部署： 把 PORT=${PORT} 的端口开放，朋友用  http://<你的公网IP>:${PORT}\n`);
});

/* ---------------- 离线回收 ----------------
 * 掉线后给一段宽限（OFFLINE_GRACE），期间重连可原席位恢复；
 * 超时仍未回来：未开局的房间把其移除（没人了就删房），
 * 已开局则把该席位转成AI托管，避免轮到他时整个牌局卡死。 */
const OFFLINE_GRACE = Number(process.env.OFFLINE_GRACE) || 30000;   // 30秒宽限
setInterval(() => {
  const now = Date.now();
  let lobbyDirty = false;
  for (const [code, r] of ROOMS) {
    if (!r.started) {
      const before = r.players.length;
      r.players = r.players.filter(p => {
        if (p.isAI) return true;
        if (!p.ws && p.offlineAt && now - p.offlineAt > OFFLINE_GRACE) return false;  // 超时真人踢出
        return true;
      });
      const humans = r.players.filter(p => !p.isAI);
      if (humans.length === 0) { ROOMS.delete(code); lobbyDirty = true; continue; }   // 没人了删房
      if (ensureHost(r)) { broadcastRoom(r); lobbyDirty = true; }                     // 房主掉线→顺延
      else if (r.players.length !== before) { broadcastRoom(r); lobbyDirty = true; }
    } else if (r.state && r.state.phase !== 'over') {
      let changed = false;
      for (const p of r.players) {
        if (!p.isAI && !p.ws && p.offlineAt && now - p.offlineAt > OFFLINE_GRACE) {
          p.isAI = true; p.ready = true; p.offlineAt = null; changed = true;          // 掉线太久→AI托管
          const sp = r.state.players.find(x => x.id === p.id); if (sp) sp.isAI = true;
          r.state.log.push(`${p.name} 掉线，转为AI托管`);
        }
      }
      if (changed) { broadcastRoom(r); scheduleAI(r); }
    }
  }
  if (lobbyDirty) broadcastLobby();
}, Number(process.env.CLEAN_MS) || 5000);
function localIP() {
  const os = require('os'); const ifs = os.networkInterfaces();
  for (const k in ifs) for (const a of ifs[k]) if (a.family === 'IPv4' && !a.internal) return a.address;
  return '127.0.0.1';
}
