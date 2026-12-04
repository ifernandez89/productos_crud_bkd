const { AsyncLocalStorage } = require('node:async_hooks');
const { spawn } = require('node:child_process');
const { randomBytes, randomUUID, scryptSync } = require('node:crypto');
const { readFileSync, writeFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');

if (process.argv[2] === '--server') {
  const target = new URL(process.env.DATABASE_URL);
  const allowed = { '/jarbees_jpe001_http_base': '14041', '/jarbees_jpe001_http_head': '14042' };
  if (!['localhost', '127.0.0.1', '[::1]'].includes(target.hostname) ||
      !allowed[target.pathname] || allowed[target.pathname] !== process.env.PORT ||
      process.env.LLAMACPP_BASE_URL !== 'http://127.0.0.1:18080') {
    throw new Error('El servidor de benchmark requiere una copia y puerto de evaluación.');
  }
  const local = createRequire(path.join(process.cwd(), 'package.json'));
  local('reflect-metadata');
  local('ts-node/register/transpile-only');
  const { NestFactory } = local('@nestjs/core');
  const { AppModule } = local('./src/app.module.ts');
  NestFactory.create(AppModule, { logger: false, abortOnError: false }).then(async (app) => {
    const traces = new AsyncLocalStorage();
    const axios = local('axios');
    const activeCalls = new WeakMap();
    axios.interceptors.request.use((config) => {
      const trace = traces.getStore();
      if (trace && config.url === process.env.LLAMACPP_BASE_URL + '/v1/chat/completions') {
        const started = performance.now();
        activeCalls.set(config, { trace, started });
        trace.firstCallMs ??= Math.round(started - trace.started);
      }
      return config;
    });
    const record = (config, response) => {
      const call = config && activeCalls.get(config);
      if (!call) return;
      const { timings, usage } = response?.data ?? {};
      call.trace.calls.push({
        ms: Math.round(performance.now() - call.started),
        status: response?.status ?? null,
        promptMs: timings?.prompt_ms ?? null,
        generationMs: timings?.predicted_ms ?? null,
        promptTokens: usage?.prompt_tokens ?? timings?.prompt_n ?? null,
        completionTokens: usage?.completion_tokens ?? timings?.predicted_n ?? null,
        tokensPerSecond: timings?.predicted_per_second ?? null,
      });
    };
    axios.interceptors.response.use(
      (response) => { record(response.config, response); return response; },
      (error) => { record(error.config, error.response); return Promise.reject(error); },
    );
    app.use((req, res, next) => {
      const id = req.headers['x-jcae-lab-sample'];
      if (req.method !== 'POST' || req.url !== '/api/jarbees/query' || typeof id !== 'string') return next();
      const trace = { started: performance.now(), firstCallMs: null, calls: [] };
      res.once('finish', () => {
        const { started, ...metrics } = trace;
        process.send({ type: 'trace', id, ...metrics });
      });
      traces.run(trace, next);
    });
    app.setGlobalPrefix('api');
    await app.listen(Number(process.env.PORT), '127.0.0.1');
    process.send('ready');
    process.on('message', async (message) => {
      if (message !== 'close') return;
      await app.close();
      process.exit(0);
    });
  }).catch((error) => {
    process.send({ error: error.code || error.name, type: 'bootstrap' });
    process.exitCode = 1;
  });
} else {
  run().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

async function run() {
  const { parse } = require('dotenv');
  const [snapshotRoot, output, roundsArg = '3'] = process.argv.slice(2);
  const rounds = Number(roundsArg);
  if (!Number.isInteger(rounds) || rounds < 1 || rounds > 3) throw new Error('Rondas permitidas: 1 a 3.');
  if (!snapshotRoot || !output) throw new Error('Indicar directorio de snapshots y destino JSON.');
  const url = new URL(parse(readFileSync('.env.staging')).DATABASE_URL);
  if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
    throw new Error('Se requiere PostgreSQL local.');
  }
  const endpoint = 'http://127.0.0.1:18080';
  const health = await fetch(endpoint + '/health', { signal: AbortSignal.timeout(5000) });
  if (!health.ok) throw new Error('llama.cpp no está listo.');
  const prompts = [
    'Explica brevemente la teoria de Muldoon y Carrington sobre la proyeccion astral segun los documentos de la biblioteca.',
    'Segun el corpus de la biblioteca, que tipos de evidencia distingue el tratado de Muldoon y Carrington?',
    'Explica brevemente como funciona la memoria episodica.',
    'Describe como organizar un herbario y clasificar las plantas.',
  ];
  const configurations = [
    { revision: 'b85cff9', db: 'jarbees_jpe001_http_base', port: 14041 },
    { revision: 'dde9eed', db: 'jarbees_jpe001_http_head', port: 14042 },
  ];
  const password = randomBytes(24).toString('hex');
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  const passwordHash = ['scrypt', 'N=16384,r=8,p=1', salt.toString('hex'), hash.toString('hex')].join(String.fromCharCode(36));
  const operatorId = 'jpe001-eval';
  const jwtSecret = randomBytes(48).toString('hex');
  const variants = [];
  const result = { suite: 'JPE-001 HTTP', provider: 'llamacpp', model: 'qwen3:8b', samples: {} };
  const request = async (origin, route, body, token, traceId) => {
    const start = performance.now();
    const response = await fetch(origin + route, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}), ...(traceId ? { 'x-jcae-lab-sample': traceId } : {}) },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(75000),
    });
    const json = await response.json();
    return { status: response.status, ms: Math.round(performance.now() - start), json };
  };
  try {
    for (const config of configurations) {
      url.pathname = '/' + config.db;
      const cwd = path.resolve(snapshotRoot, config.revision);
      const env = Object.fromEntries(
        Object.entries(process.env).filter(([key]) => /^(path|systemroot|windir|systemdrive|comspec|temp|tmp|pathext|userprofile|localappdata|appdata|programdata|programfiles|number_of_processors)$/i.test(key)),
      );
      const child = spawn(process.execPath, [__filename, '--server'], {
        cwd,
        env: {
          ...env,
          DATABASE_URL: url.href,
          PORT: String(config.port),
          NODE_ENV: 'test',
          JWT_SECRET: jwtSecret,
          JARBEES_OPERATOR_ID: operatorId,
          MASTER_PASSWORD_HASH: passwordHash,
          JARBEES_STORAGE_DIR: path.join(cwd, 'storage'),
          JARBEES_INSTANCE_MUTEX_PORT: String(config.port + 1000),
          LLAMACPP_AUTO_START: 'false',
          LLAMACPP_BASE_URL: endpoint,
          LLAMACPP_DEFAULT_MODEL: 'qwen3:8b',
          INFERENCE_DEFAULT_PROVIDER: 'llamacpp',
          INFERENCE_PRIMARY_PROVIDER: 'llamacpp',
          INFERENCE_FALLBACK_PROVIDER: 'llamacpp',
          OLLAMA_EMBEDDING_MODEL: 'bge-m3:latest',
          RAG_MIN_SIMILARITY: '0.55',
        },
        stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
      });
      const origin = 'http://127.0.0.1:' + config.port;
      const samples = [];
      const variant = { ...config, child, origin, samples };
      variants.push(variant);
      result.samples[config.revision] = samples;
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(config.revision + ' bootstrap timeout')), 40000);
        const done = (error) => {
          clearTimeout(timer);
          if (error) reject(error); else resolve();
        };
        child.once('error', done);
        child.once('exit', (code) => done(new Error(config.revision + ' process exit ' + code)));
        child.once('message', (message) => done(message === 'ready' ? null : new Error(config.revision + ' ' + message.type + ' ' + message.error)));
      });
      variant.traces = new Map();
      child.on('message', (message) => { if (message.type === 'trace') variant.traces.set(message.id, message); });
      const login = await request(origin, '/api/auth/login', { operatorId, password });
      if (login.status !== 200 || !login.json.access_token) {
        throw new Error(config.revision + ' login HTTP ' + login.status + ' ' + String(login.json.message).slice(0, 180));
      }
      variant.token = login.json.access_token;
      console.log(config.revision + ' listo');
    }
    const query = async (variant, prompt) => {
      const traceId = randomUUID();
      try {
        const { ms, json, status } = await request(variant.origin, '/api/jarbees/query', {
          message: prompt, sessionId: randomUUID(), provider: 'llamacpp',
        }, variant.token, traceId);
        for (let i = 0; i < 10 && !variant.traces.has(traceId); i += 1) await delay(20);
        const trace = variant.traces.get(traceId);
        variant.traces.delete(traceId);
        return {
          inference: trace ? { firstCallMs: trace.firstCallMs, calls: trace.calls } : null,
          status, ms, provider: json.provider ?? null, model: json.model ?? null,
          sources: Array.isArray(json.sources) ? json.sources.length : 0,
          answered: typeof json.answer === 'string' && json.answer.trim().length > 0,
        };
      } catch (error) {
        return { error: error.name };
      }
    };
    for (const variant of variants) {
      result.samples[variant.revision + '-warmup'] = await query(variant, 'Que significa percepcion? Responde en una frase.');
    }
    for (let round = 0; round < rounds; round += 1) {
      for (const [index, prompt] of prompts.entries()) {
        for (const variant of round % 2 ? [...variants].reverse() : variants) {
          const sample = await query(variant, prompt);
          variant.samples.push({ round: round + 1, query: index + 1, ...sample });
          writeFileSync(output, JSON.stringify(result, null, 2) + '\n');
          console.log(variant.revision, 'round', round + 1, 'query', index + 1, sample.status ?? sample.error, sample.ms ?? '', sample.provider ?? '', 'sources', sample.sources ?? '');
        }
      }
    }
  } finally {
    await Promise.all(variants.map(async ({ child }) => {
      if (child.connected) child.send('close');
      for (let i = 0; child.exitCode === null && i < 30; i += 1) await delay(100);
      if (child.exitCode === null) child.kill();
    }));
  }
}
