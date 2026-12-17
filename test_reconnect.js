const { spawn } = require('child_process');
const srv = spawn('node', ['server.js'], { env: { ...process.env, PORT: '8095' }, cwd: __dirname });
srv.stdout.on('data', d => process.stdout.write('[srv] ' + d));
srv.stderr.on('data', d => process.stderr.write('[srv:err] ' + d));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const URL = `ws://localhost:8095`;
function mkClient(name) {
  const ws = new WebSocket(URL);
  const st = { ws, name, msgs: [], YOU: null, ROOM: null, open: false };
  ws.onopen = () => { st.open = true; };
  ws.onmessage = e => { const m = JSON.parse(e.data); st.msgs.push(m);
    if (m.t === 'joined') st.YOU = m.you;
    if (m.t === 'room') { st.ROOM = m.room; st.ST = m.state; } };
  return st;
}
const send = (c, o) => { if (!c.open) console.log('!! send before open', o.t); c.ws.send(JSON.stringify(o)); };
const waitOpen = async c => { for (let i = 0; i < 40 && !c.open; i++) await sleep(25); };
const last = (c, t) => [...c.msgs].reverse().find(m => m.t === t);
let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) { pass++; console.log('  ✅', msg); } else { fail++; console.log('  ❌', msg); } };
const dbg = c => console.log('   DBG', c.name, JSON.stringify(c.msgs.slice(0, 4)).slice(0, 500));
(async () => {
  await sleep(800);
  console.log('\n[测试1] 掉线 → rejoin 恢复');
  const a = mkClient('房主'); await waitOpen(a);
  send(a, { t: 'create', name: '房主' }); await sleep(200);
  const code = a.YOU && (last(a, 'joined') || {}).code; const pidA = a.YOU;
  if (!code) dbg(a);
  ok(!!code && !!pidA, '建房成功 code=' + code);
  a.ws.close(); await sleep(200);
  const a2 = mkClient('房主重连'); await waitOpen(a2);
  send(a2, { t: 'rejoin', code, pid: pidA }); await sleep(250);
  const joined = last(a2, 'joined');
  if (!joined || !joined.resumed) dbg(a2);
  ok(joined && joined.resumed && a2.YOU === pidA, 'rejoin 恢复同一席位（resumed）');
  ok(a2.ROOM && a2.ROOM.code === code, '重连后回到原房间');

  console.log('\n[测试2] rejoin 非法席位被拒');
  const bad = mkClient('坏人'); await waitOpen(bad);
  send(bad, { t: 'rejoin', code, pid: 'not-exist' }); await sleep(200);
  ok(last(bad, 'error') && last(bad, 'error').fatal, '非法rejoin返回fatal错误');
  bad.ws.close();

  console.log('\n[测试3] 房主踢人');
  const b = mkClient('玩家B'); await waitOpen(b);
  send(b, { t: 'join', code, name: '玩家B' }); await sleep(200);
  ok(a2.ROOM && a2.ROOM.players.length === 2, 'B加入后房间2人');
  const pidB = b.YOU;
  send(a2, { t: 'kick', pid: pidB }); await sleep(250);
  ok(last(b, 'kicked'), '被踢客户端收到kicked');
  ok(a2.ROOM && a2.ROOM.players.length === 1, '踢出后房间剩1人');
  b.ws.close();

  console.log('\n[测试4] 宽限期内房间保留');
  const c = mkClient('房主C'); await waitOpen(c);
  send(c, { t: 'create', name: '房主C' }); await sleep(150);
  const codeC = c.YOU && last(c, 'joined').code;
  c.ws.close(); await sleep(300);
  const probe = mkClient('探针'); await waitOpen(probe);
  send(probe, { t: 'join', code: codeC, name: '探针' }); await sleep(200);
  ok(!last(probe, 'error') || probe.ROOM, '宽限内(30s)房间仍保留，可加入');
  probe.ws.close();

  console.log('\n[测试5] 对局中踢人 → 转AI托管');
  const h = mkClient('H'); await waitOpen(h); send(h, { t: 'create', name: 'H' }); await sleep(150);
  const codeH = last(h, 'joined').code;
  const p2 = mkClient('P2'); await waitOpen(p2); send(p2, { t: 'join', code: codeH, name: 'P2' }); await sleep(150);
  send(h, { t: 'ready' }); await sleep(50); send(p2, { t: 'ready' }); await sleep(300);
  ok(h.ST || h.ROOM?.started, '对局已开始 started=' + (h.ROOM && h.ROOM.started));
  send(h, { t: 'kick', pid: p2.YOU }); await sleep(300);
  const turnedAI = h.ROOM && h.ROOM.players.find(p => p.id === p2.YOU);
  ok(turnedAI && turnedAI.isAI, '对局中被踢玩家转为AI托管（牌局继续）');
  console.log(`\n结果：${pass} 通过 / ${fail} 失败`);
  srv.kill(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); srv.kill(); process.exit(1); });
