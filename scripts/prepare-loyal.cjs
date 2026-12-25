// Generate the local combined preset without changing the stock profile or .env.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve('storage/loyal');
const model = path.join(root, 'loyal-6gb.gguf');
const base = fs
  .readFileSync(
    process.env.LLAMACPP_PRESETS_PATH || 'src/jarvis/llm/models_presets.ini',
    'utf8',
  )
  .trimEnd();
if (!fs.existsSync(model) || /\[loyal:27b\]/i.test(base))
  throw Error('Se requiere Loyal y un preset base sin Loyal');
const profile = [
  base,
  '',
  '[loyal:27b]',
  'model = ' + model,
  'ctx-size = 16384',
  'n-gpu-layers = 99',
  'alias = loyal:27b,loyal',
  'reasoning = on',
  'reasoning-format = deepseek',
  'reasoning-budget = 1024',
  '',
].join('\n');
const file = path.join(root, 'router.ini');
if (fs.existsSync(file)) {
  const normalized = (s) => s.trim().replace(/\r\n/g, '\n');
  if (normalized(fs.readFileSync(file, 'utf8')) !== normalized(profile))
    throw Error('El preset local difiere. Revisar antes de sustituir ' + file);
} else fs.writeFileSync(file, profile, { flag: 'wx' });
console.log(file);
