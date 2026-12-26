// Run the original mission suites against Bonsai in a disposable source copy.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const lab = fs.mkdtempSync(path.join(root, 'storage/loyal/j16-'));
const suites = ['stage3-real-code-12-missions', 'canary-18-missions'];
const selected = process.argv[2];
if (selected && !suites.includes(selected)) throw Error('Unknown suite');
const home = 'C:/AI/bonsai25';
const weights = home + '/Ternary-Bonsai-2.5-27B-PTQ1_0.gguf';
const binary = home + '/runtime/llama-server.exe';
for (const file of [weights, binary]) fs.accessSync(file);
console.log(lab);
for (const file of ['src', 'package.json', 'tsconfig.json', 'global.d.ts']) {
  const from = path.join(root, file);
  if (fs.existsSync(from))
    fs.cpSync(from, path.join(lab, file), { recursive: true });
}
const config = JSON.parse(
  fs.readFileSync(path.join(root, 'tsconfig.json'), 'utf8'),
);
config.compilerOptions.typeRoots = [path.join(root, 'node_modules/@types')];
fs.writeFileSync(path.join(lab, 'tsconfig.json'), JSON.stringify(config));
for (const name of ['canary-18-missions', 'stage3-real-code-12-missions']) {
  const file = path.join(lab, 'src/jarvis/verification', name + '.spec.ts');
  const data = fs
    .readFileSync(file, 'utf8')
    .replace(/'C:[^'\n]*?llama-server\.exe'/g, JSON.stringify(binary))
    .replace(
      /'C:[^'\n]*?qwen2\.5-coder-7b-q4_k_m\.gguf'/g,
      JSON.stringify(weights),
    )
    .replaceAll('qwen2.5-coder:7b', 'bonsai25')
    .replaceAll('Qwen2.5-Coder-7B', 'Bonsai 2.5');
  if (!data.includes(weights) || !data.includes(binary)) throw Error(name);
  fs.writeFileSync(file, data);
}
let failed = false;
for (const suite of selected ? [selected] : suites) {
  const fd = fs.openSync(path.join(lab, suite + '.log'), 'w');
  const result = spawnSync(
    process.execPath,
    [
      '--max-old-space-size=8192',
      path.join(root, 'node_modules/jest/bin/jest.js'),
      '--runInBand',
      '--verbose',
      '--json',
      '--outputFile=' + suite + '.json',
      suite + '.spec',
    ],
    {
      cwd: lab,
      windowsHide: true,
      env: {
        ...process.env,
        INFERENCE_FALLBACK_PROVIDER: 'ollama',
        PATH:
          path.join(root, 'storage/loyal/cuda/bin') +
          path.delimiter +
          process.env.PATH,
      },
      stdio: ['ignore', fd, fd],
    },
  );
  fs.closeSync(fd);
  if (result.error) throw result.error;
  console.log(suite, result.status);
  failed ||= result.status !== 0;
}
process.exitCode = failed ? 1 : 0;
