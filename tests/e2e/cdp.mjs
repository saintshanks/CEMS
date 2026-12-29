import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const electronPath = require('electron');
const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function findFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      server.close(() => resolve(port));
    });
  });
}

class CdpClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
    this.consoleErrors = [];
    this.exceptions = [];
    this.closed = false;
  }

  async connect() {
    await new Promise((resolve, reject) => {
      const ws = new WebSocket(this.wsUrl);
      this.ws = ws;
      const timer = setTimeout(() => reject(new Error('CDP WebSocket connect timeout')), 10000);
      ws.addEventListener('open', () => {
        clearTimeout(timer);
        resolve();
      });
      ws.addEventListener('error', (event) => {
        clearTimeout(timer);
        reject(new Error(`CDP WebSocket error: ${event?.message || 'unknown'}`));
      });
      ws.addEventListener('close', () => {
        this.closed = true;
        for (const { reject: rejectPending } of this.pending.values()) {
          rejectPending(new Error('CDP connection closed'));
        }
        this.pending.clear();
      });
      ws.addEventListener('message', (event) => {
        let message;
        try {
          message = JSON.parse(typeof event.data === 'string' ? event.data : String(event.data));
        } catch {
          return;
        }
        if (message.id) {
          const pending = this.pending.get(message.id);
          if (!pending) return;
          this.pending.delete(message.id);
          if (message.error) pending.reject(new Error(`${pending.method}: ${message.error.message || 'CDP error'}`));
          else pending.resolve(message.result);
          return;
        }
        if (message.method === 'Runtime.consoleAPICalled' && message.params?.type === 'error') {
          const text = (message.params.args || []).map((arg) => arg.value ?? arg.description ?? '').join(' ');
          this.consoleErrors.push(text);
        }
        if (message.method === 'Runtime.exceptionThrown') {
          const details = message.params?.exceptionDetails;
          this.exceptions.push(details?.exception?.description || details?.text || 'Unknown exception');
        }
        const callbacks = this.listeners.get(message.method);
        if (callbacks) {
          for (const callback of callbacks) {
            try {
              callback(message.params);
            } catch {
              // Listener errors should not break the CDP loop.
            }
          }
        }
      });
    });
    await Promise.all([
      this.send('Runtime.enable'),
      this.send('Page.enable'),
      this.send('DOM.enable'),
    ]);
  }

  on(method, callback) {
    if (!this.listeners.has(method)) this.listeners.set(method, []);
    this.listeners.get(method).push(callback);
  }

  send(method, params = {}) {
    if (this.closed) return Promise.reject(new Error('CDP connection closed'));
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject, method });
      try {
        this.ws.send(JSON.stringify({ id, method, params }));
      } catch (error) {
        this.pending.delete(id);
        reject(error);
      }
    });
  }

  async evaluate(expression, options = {}) {
    const result = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: options.awaitPromise !== false,
      returnByValue: true,
      userGesture: true,
      ...(options.contextId ? { contextId: options.contextId } : {}),
    });
    if (result.exceptionDetails) {
      const details = result.exceptionDetails;
      const desc = details.exception?.description || details.text || 'Evaluation failed';
      throw new Error(`CDP evaluate failed: ${desc}`);
    }
    return result.result?.value;
  }

  async waitFor(expression, { timeout = 15000, interval = 150, label = expression } = {}) {
    const start = Date.now();
    let lastError = null;
    while (Date.now() - start < timeout) {
      try {
        const value = await this.evaluate(expression);
        if (value) return value;
      } catch (error) {
        lastError = error;
      }
      await sleep(interval);
    }
    throw new Error(`Timed out waiting for ${label}${lastError ? ` (last error: ${lastError.message})` : ''}`);
  }

  close() {
    try {
      this.ws?.close();
    } catch {
      // Ignore.
    }
  }
}

export async function launchCems({
  profileDir,
  exportDir,
  extraEnv = {},
  executable = electronPath,
  appArgs = [projectRoot],
  cwd = projectRoot,
  launchTimeoutMs = 30000,
}) {
  const port = await findFreePort();
  const args = [
    ...appArgs,
    `--remote-debugging-port=${port}`,
    '--remote-allow-origins=*',
  ];
  const env = {
    ...process.env,
    CEMS_USER_DATA_DIR: profileDir,
    CEMS_E2E: '1',
    CEMS_E2E_EXPORT_DIR: exportDir,
    ELECTRON_ENABLE_LOGGING: '1',
    ...extraEnv,
  };
  delete env.CEMS_DEV_URL;
  delete env.VITE_DEV_SERVER_URL;

  const child = spawn(executable, args, {
    cwd,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: false,
  });
  let stdout = '';
  let stderr = '';
  child.stdout.on('data', (chunk) => {
    stdout += chunk.toString();
  });
  child.stderr.on('data', (chunk) => {
    stderr += chunk.toString();
  });
  let exited = false;
  let exitInfo = null;
  child.on('exit', (code, signal) => {
    exited = true;
    exitInfo = { code, signal };
  });

  const deadline = Date.now() + launchTimeoutMs;
  let target = null;
  while (Date.now() < deadline) {
    if (exited) {
      throw new Error(`Electron exited before CDP target was available (code=${exitInfo?.code}, signal=${exitInfo?.signal}).\nSTDOUT:\n${stdout}\nSTDERR:\n${stderr}`);
    }
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/list`);
      if (response.ok) {
        const targets = await response.json();
        target = targets.find((item) => item.type === 'page' && typeof item.url === 'string' && item.url.includes('index.html'))
          || targets.find((item) => item.type === 'page');
        if (target?.webSocketDebuggerUrl) break;
      }
    } catch {
      // Retry until CDP endpoint is ready.
    }
    await sleep(200);
  }
  if (!target?.webSocketDebuggerUrl) {
    try { child.kill(); } catch {}
    throw new Error(`Timed out waiting for Electron CDP target.\nSTDOUT:\n${stdout}\nSTDERR:\n${stderr}`);
  }

  const cdp = new CdpClient(target.webSocketDebuggerUrl);
  await cdp.connect();
  // Best-effort foregrounding so Chromium's occlusion/visibility heuristics do
  // not pause requestAnimationFrame while the E2E suite drives the UI.
  await cdp.send('Page.bringToFront').catch(() => {});

  const waitExit = (timeoutMs = 15000) =>
    new Promise((resolve) => {
      if (exited) {
        resolve(exitInfo);
        return;
      }
      const timer = setTimeout(() => {
        try { child.kill(); } catch {}
        resolve({ code: null, signal: 'timeout', killed: true });
      }, timeoutMs);
      child.once('exit', (code, signal) => {
        clearTimeout(timer);
        resolve({ code, signal });
      });
    });

  const close = async () => {
    cdp.close();
    try {
      if (!exited) child.kill();
    } catch {}
    await waitExit(5000);
  };

  return {
    child,
    cdp,
    port,
    close,
    waitExit,
    getLogs: () => ({ stdout, stderr }),
    get exited() { return exited; },
  };
}

export function assert(condition, message) {
  if (!condition) throw new Error(`Assertion failed: ${message}`);
}

export function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(`Assertion failed: ${message} (expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)})`);
  }
}
