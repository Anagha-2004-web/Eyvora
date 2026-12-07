import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const CHROME = 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9333;
const ORIGIN = 'http://localhost:5173';
const AUTH_PATH = path.join(process.env.LOCALAPPDATA || os.tmpdir(), 'Temp', 'opencode', 'eyvora_auth.json');
const OUT = path.resolve('C:\\Users\\HP\\Desktop\\project\\deck\\capture\\shots');
fs.mkdirSync(OUT, { recursive: true });

const auth = JSON.parse(fs.readFileSync(AUTH_PATH, 'utf8').replace(/^\uFEFF/, ''));
const token = auth.token;
const user = JSON.stringify(auth.user || { email: auth.email, role: 'admin' });

const only = (process.argv.find((a) => a.startsWith('--only=')) || '').replace('--only=', '');
const opacityArg = (process.argv.find((a) => a.startsWith('--opacity=')) || '').replace('--opacity=', '');
const pidArg = (process.argv.find((a) => a.startsWith('--pid=')) || '').replace('--pid=', '');
const wanted = new Set(only ? only.split(',') : ['products', 'admin', 'checkout']);

const shots = [
  { name: 'products', url: `${ORIGIN}/products`, w: 1600, h: 900, wait: 'h1', text: 'Find your frame', scroll: 0 },
  { name: 'admin', url: `${ORIGIN}/admin`, w: 1600, h: 900, wait: 'h1', text: 'Admin dashboard', scroll: 0 },
  { name: 'checkout', url: `${ORIGIN}/checkout`, w: 1600, h: 900, wait: 'h1', text: 'Checkout', scroll: 0 },
  { name: 'cart', url: `${ORIGIN}/cart`, w: 1600, h: 900, wait: 'h1', text: 'Shopping cart', scroll: 0 },
  { name: 'tryon', url: `${ORIGIN}/try-on?productId=${pidArg || 98}`, w: 1451, h: 1080, wait: 'h1', text: 'Virtual Try-On', scroll: 0, upload: path.resolve('C:\\Users\\HP\\Desktop\\project\\deck\\capture\\portrait_small.jpg') },
];

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

async function waitForHttp(url, timeout = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    try {
      const res = await fetch(url);
      if (res.ok) return await res.json();
    } catch {}
    await sleep(200);
  }
  throw new Error('Chrome did not start listening on ' + url);
}

const profileDir = path.join(os.tmpdir(), 'eyvora-chrome-' + Date.now());
const chrome = spawn(CHROME, [
  '--headless=new',
  '--hide-scrollbars',
  '--enable-unsafe-swiftshader',
  '--use-gl=angle',
  '--use-angle=swiftshader',
  '--no-first-run',
  '--no-default-browser-check',
  '--disable-extensions',
  '--disable-background-networking',
  '--force-color-profile=srgb',
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${profileDir}`,
  'about:blank',
], { stdio: 'ignore' });

let ws;
try {
  const version = await waitForHttp(`http://127.0.0.1:${PORT}/json/version`);
  console.log('Chrome', version.Browser);

  const target = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });

  let msgId = 0;
  const pending = new Map();
  const consoleErrors = [];
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id) {
      const p = pending.get(msg.id);
      if (!p) return;
      pending.delete(msg.id);
      if (msg.error) p.reject(new Error(msg.error.message));
      else p.resolve(msg.result);
      return;
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      consoleErrors.push(msg.params.exceptionDetails?.exception?.description || msg.params.exceptionDetails?.text);
    }
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      consoleErrors.push(msg.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
    }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++msgId;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' ' + (r.exceptionDetails.exception?.description || ''));
    return r.result.value;
  };
  const waitReady = async (selector, text) => {
    const start = Date.now();
    let last = null;
    while (Date.now() - start < 25000) {
      try {
        last = await evaluate(`(() => {
          document.fonts && document.fonts.status;
          const el = document.querySelector(${JSON.stringify(selector)});
          const imgs = [...document.images];
          return {
            ready: document.readyState,
            has: !!el,
            text: el ? el.textContent : '',
            match: ${text ? `!!(el && el.textContent.includes(${JSON.stringify(text)}))` : 'true'},
            pending: imgs.filter((i) => !i.complete).length,
          };
        })()`);
        if (last.ready === 'complete' && last.has && last.match && last.pending === 0) {
          await evaluate('document.fonts ? document.fonts.ready.then(() => true) : true');
          await sleep(900);
          return last;
        }
      } catch {}
      await sleep(200);
    }
    throw new Error(`Timed out waiting for ${selector} ${text || ''}: ${JSON.stringify(last)}`);
  };
  const hideScrollbars = async () => {
    await evaluate(`(() => {
      if (document.getElementById('__capture_style')) return true;
      const s = document.createElement('style');
      s.id = '__capture_style';
      s.textContent = 'html{scrollbar-width:none!important}html::-webkit-scrollbar,body::-webkit-scrollbar{display:none!important}';
      document.head.appendChild(s);
      return true;
    })()`);
  };

  await send('Page.enable');
  await send('Runtime.enable');

  // Seed auth on the app origin so protected routes render.
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 800, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: ORIGIN + '/' });
  await waitReady('body', null);
  await evaluate(`localStorage.setItem('eyvora_token', ${JSON.stringify(token)}); localStorage.setItem('eyvora_user', ${JSON.stringify(user)}); localStorage.setItem('eyvora_recommended_size', JSON.stringify({size:'L',confidence:'high',updatedAt:new Date().toISOString()})); true`);
  console.log('auth seeded for', JSON.parse(user).email);

  for (const shot of shots) {
    if (!wanted.has(shot.name)) continue;
    consoleErrors.length = 0;
    await send('Emulation.setDeviceMetricsOverride', {
      width: shot.w, height: shot.h, deviceScaleFactor: 1.5, mobile: false,
      screenWidth: shot.w, screenHeight: shot.h,
    });
    await send('Page.navigate', { url: shot.url });
    await waitReady(shot.wait, shot.text);
    await hideScrollbars();
    if (shot.upload) {
      const startModel = Date.now();
      while (Date.now() - startModel < 40000) {
        const txt = await evaluate('document.body.innerText');
        if (txt.includes('Model ready')) break;
        if (txt.includes('Could not load the face tracking model')) throw new Error('face model failed to load');
        await sleep(300);
      }
      const b64 = fs.readFileSync(shot.upload).toString('base64');
      await evaluate(`(async () => {
        const res = await fetch('data:image/jpeg;base64,${b64}');
        const blob = await res.blob();
        const file = new File([blob], 'portrait.jpg', { type: 'image/jpeg' });
        const dt = new DataTransfer();
        dt.items.add(file);
        const input = document.querySelector('input[type=file]');
        if (!input) throw new Error('file input not found');
        input.files = dt.files;
        input.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
      })()`);
      const startUpload = Date.now();
      let detected = false;
      while (Date.now() - startUpload < 30000) {
        const txt = await evaluate('document.body.innerText');
        if (txt.includes('Face detected on your photo')) { detected = true; break; }
        if (txt.includes('No face detected') || txt.includes('Face detection failed')) break;
        await sleep(300);
      }
      console.log('face detected:', detected);
      console.log(JSON.stringify(await evaluate(`(() => {
        const img = document.querySelector('img[alt="Uploaded portrait"]');
        return {
          tail: document.body.innerText.slice(-420),
          img: img ? { complete: img.complete, nw: img.naturalWidth, nh: img.naturalHeight } : null,
        };
      })()`)));
      await sleep(3000);
    }
    if (shot.scroll) await evaluate(`window.scrollTo(0, ${shot.scroll}); true`);
    if (shot.name === 'tryon' && opacityArg) {
      const applied = await evaluate(`(() => {
        const input = document.getElementById('opacity');
        if (!input) return null;
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        setter.call(input, ${JSON.stringify(opacityArg)});
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
        const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.startsWith('3D:'));
        return { value: input.value, threeD: btn ? btn.textContent : null };
      })()`);
      console.log('opacity applied:', JSON.stringify(applied));
      await sleep(1500);
    }
    await sleep(500);
    const { data } = await send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false });
    const suffix = shot.name === 'tryon' && opacityArg ? `_opacity_${opacityArg}` : '';
    const file = path.join(OUT, shot.name + suffix + '.png');
    fs.writeFileSync(file, Buffer.from(data, 'base64'));
    console.log('saved', file, fs.statSync(file).size, 'bytes', consoleErrors.length ? 'ERRORS: ' + consoleErrors.slice(0, 3).join(' | ') : '');
  }

  await send('Browser.close').catch(() => {});
} finally {
  try { ws && ws.close(); } catch {}
  try { chrome.kill(); } catch {}
}
