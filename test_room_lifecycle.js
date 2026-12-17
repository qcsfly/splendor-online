// 房间生命周期回归测试：验证"退出删房/顺延房主/无幽灵房/房间码不复用"
// 运行：node test_room_lifecycle.js   （需先能 require ws；不依赖真实网络，起本地服务）
const { spawn } = require('child_process');
const WebSocket = require('ws');

const PORT = 8099;
const URL = `ws://localhost:${PORT}`;
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ✅', m); } else { fail++; console.log('  ❌', m); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));

function client() {
  const ws = new WebSocket(URL);
  const st = { ws, room: null, you: null, lastRoom: null, lobby: null, fatal: null, msgs: [] };
  ws.on('message', raw => {
    const m = JSON.parse(raw.toString()); st.msgs.push(m);
    if (m.t === 'joined') { st.you = m.you; st.code = m.code; }
    if (m.t === 'room') st.lastRoom = m.room;
    if (m.t === 'lobby') st.lobby = m.rooms;
    if (m.t === 'error' && m.fatal) st.fatal = m.msg;
  });
  return new Promise((res, rej) => { ws.on('open', () => res(st)); ws.on('error', rej); });
}
const send = (c, o) => c.ws.send(JSON.stringify(o));
const waitFor = async (c, pred, timeout = 1500) => {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) { if (pred(c)) return true; await sleep(30); }
  return false;
};

(async () => {
  const srv = spawn('node', ['server.js'], { env: { ...process.env, PORT: String(PORT), OFFLINE_GRACE: '800', CLEAN_MS: '300' }, cwd: __dirname, stdio: ['ignore', 'pipe', 'pipe'] });
  srv.stdout.on('data', () => {}); srv.stderr.on('data', () => {});
  await sleep(600);

  try {
    // 测试1：房主独自离开→房间应删除（大厅不再出现该房）
    console.log('\n[1] 房主独自离开 → 房间消失');
    const a = await client(); send(a, { t: 'create', name: 'A' });
    await waitFor(a, c => c.code);
    const code1 = a.code;
    send(a, { t: 'leave' }); a.ws.close();
    await sleep(500);
    const b = await client(); send(b, { t: 'lobby' });
    await waitFor(b, c => c.lobby);
    ok(!b.lobby.some(r => r.code === code1), '房主离开后房间已从大厅移除');
    b.ws.close();

    // 测试2：房主离开但还有真人→房主顺延，房间保留且不"无主"
    console.log('\n[2] 房主离开、有真人留下 → 房主顺延');
    const h = await client(); send(h, { t: 'create', name: '房主' });
    await waitFor(h, c => c.code);
    const p = await client(); send(p, { t: 'join', code: h.code, name: '玩家' });
    await waitFor(p, c => c.you);
    send(h, { t: 'leave' }); h.ws.close();
    await sleep(400);
    ok(await waitFor(p, c => c.lastRoom && c.lastRoom.players.some(x => x.host)), '留下的真人被顺延为房主（房间不无主）');
    p.ws.close();

    // 测试3：房主离开、只剩AI→房间删除（不产生幽灵房）
    console.log('\n[3] 房主离开、房内仅剩AI → 房间删除');
    const h2 = await client(); send(h2, { t: 'create', name: '房主2' });
    await waitFor(h2, c => c.code);
    send(h2, { t: 'addAI' }); await sleep(200);
    const code3 = h2.code;
    send(h2, { t: 'leave' }); h2.ws.close();
    await sleep(500);
    const chk = await client(); send(chk, { t: 'lobby' });
    await waitFor(chk, c => c.lobby);
    ok(!chk.lobby.some(r => r.code === code3), '只剩AI时离开→房间彻底删除（无幽灵房）');
    chk.ws.close();

    // 测试4：连续建房，房间码不重复
    console.log('\n[4] 连续建房 → 房间码不碰撞');
    const codes = new Set(); let dup = false;
    for (let i = 0; i < 8; i++) {
      const c = await client(); send(c, { t: 'create', name: 'N' + i });
      await waitFor(c, x => x.code);
      if (codes.has(c.code)) dup = true; codes.add(c.code);
      send(c, { t: 'leave' }); c.ws.close(); await sleep(120);
    }
    ok(!dup, '多次建房未出现房间码重复');
  } catch (e) { fail++; console.log('  ❌ 测试异常', e.message); }
  finally { srv.kill(); }
  console.log(`\n结果：${pass} 通过 / ${fail} 失败`);
  process.exit(fail ? 1 : 0);
})();
