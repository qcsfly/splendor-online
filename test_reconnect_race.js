// 复现“手机切后台重连：旧连接延迟close把新绑定冲掉”的竞态
// 启动真实服务器，用两个 WebSocket 模拟同一玩家的“旧连接/新连接”
const { spawn } = require('child_process');
const path = require('path');
let WS; try { WS = require('ws'); } catch (e) { console.log('需要 ws：npm i ws'); process.exit(1); }

const PORT = 8099;
const srv = spawn('node', [path.join(__dirname, 'server.js')], {
  env: { ...process.env, PORT: String(PORT), OFFLINE_GRACE: '30000', CLEAN_MS: '1000' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let srvOut = ''; srv.stdout.on('data', d => srvOut += d); srv.stderr.on('data', d => srvOut += d);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const url = `ws://127.0.0.1:${PORT}`;
function mk() { const ws = new WS(url); ws.pid = null; ws.msgs = []; ws.on('message', m => { const j = JSON.parse(m); ws.msgs.push(j); if (j.t === 'joined') ws.pid = j.you; }); return ws; }
const wait = (ws, t, n = 40) => new Promise((res, rej) => { let i = 0; const f = setInterval(() => { const m = ws.msgs.find(x => x.t === t); if (m || i++ > n) { clearInterval(f); m ? res(m) : rej(new Error('超时等' + t)); } }, 25); });

let pass = 0, fail = 0;
const ok = (c, m) => { c ? (pass++, console.log('  ✅ ' + m)) : (fail++, console.log('  ❌ ' + m)); };

(async () => {
  await sleep(700);
  console.log('[场景] 手机玩家A建房 → 旧连接“切后台” → 新连接rejoin → 旧连接延迟close到达');
  const A1 = mk(); await new Promise(r => A1.on('open', r));
  A1.send(JSON.stringify({ t: 'create', name: '手机A' }));
  const j1 = await wait(A1, 'joined'); const code = j1.code, pid = j1.you;

  // 新连接 rejoin（此时旧连接还没真正close，模拟手机回前台）
  const A2 = mk(); await new Promise(r => A2.on('open', r));
  A2.send(JSON.stringify({ t: 'rejoin', code, pid }));
  const j2 = await wait(A2, 'joined');
  ok(j2.resumed === true, '新连接 rejoin 成功 resumed');

  // 旧连接此时才延迟触发 close（竞点）
  A1.close(); await sleep(300);

  // 用“加入第二个玩家并准备开局”检验 A 是否仍在线（没被冲成离线/AI）
  const B = mk(); await new Promise(r => B.on('open', r));
  B.send(JSON.stringify({ t: 'join', code, name: '玩家B' })); await wait(B, 'joined');
  await sleep(200);
  // 查看房间广播里 A 的在线状态
  const roomMsg = [...A2.msgs].reverse().find(m => m.t === 'room');
  const me = roomMsg && roomMsg.room && roomMsg.room.players.find(p => p.id === pid);
  ok(me && !me.isAI, '旧连接延迟close后，A 没有被误判为AI/离线（竞态已修复）');
  ok(me && me.online !== false, 'A 仍显示为在线');

  console.log('[场景] 同一连接重复 rejoin（前后台反复切换）不报错');
  A2.send(JSON.stringify({ t: 'rejoin', code, pid }));
  const j3 = await wait(A2, 'joined');
  ok(j3.resumed === true, '重复 rejoin 仍返回 resumed');

  A2.close(); B.close();
  console.log(`\n结果：${pass} 通过 / ${fail} 失败`);
  srv.kill(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error('测试异常', e, srvOut); srv.kill(); process.exit(1); });
