const fs = require('fs'),
  ts = require('typescript'),
  path = require('path');
const { chatCompletion, getGpuTelemetry } = require('./run-jcae018-fase1.cjs');
const result = [];
function check(files) {
  const opt = {
    strict: true,
    noEmit: true,
    skipLibCheck: true,
    types: [],
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.CommonJS,
  };
  const host = ts.createCompilerHost(opt);
  const all = new Map(
    Object.entries(files).map(([name, text]) => [path.resolve(name), text]),
  );
  const exists = host.fileExists,
    read = host.readFile;
  host.fileExists = (f) => all.has(path.resolve(f)) || exists(f);
  host.readFile = (f) => all.get(path.resolve(f)) ?? read(f);
  const program = ts.createProgram([...all.keys()], opt, host);
  return ts
    .getPreEmitDiagnostics(program)
    .map((d) => ts.flattenDiagnosticMessageText(d.messageText, ' '))
    .slice(0, 6);
}
const cases = [
  [
    'domain',
    'export type Item={id:number;label?:string}',
    'label',
    '(x:Item):string',
    'return x.label;',
    "import {label} from './service'; const v:string=label({id:1});",
  ],
  [
    'cache',
    'export type Cache=Map<string,number>',
    'get',
    '(x:Cache):number',
    'return x.get("k");',
    "import {get} from './service'; const v:number=get(new Map());",
  ],
  [
    'state',
    'export type State={ok:true;value:number}|{ok:false}',
    'read',
    '(x:State):number',
    'return x.value;',
    "import {read} from './service'; const v:number=read({ok:false});",
  ],
];
(async () => {
  for (const model of ['qwen3:8B', 'bonsai25']) {
    for (const [name, types, fn, signature, bug, consumer] of cases) {
      const header =
        'import type {' +
        signature.split(':')[1].split(')')[0] +
        "} from './" +
        name +
        "'; export function " +
        fn +
        signature +
        ' {';
      const files = {
        [name + '.ts']: types,
        'service.ts': header + bug + '}',
        'consumer.ts': consumer,
      };
      let errors = check(files);
      if (!errors.length) throw Error('expected failure');
      const messages = [
        {
          role: 'user',
          content:
            'TypeScript strict. Devolvé SOLO el cuerpo de la función sin llaves externas ni Markdown. Repará service.ts, conservá el valor si existe y usá cadena vacía o cero cuando falta. Archivos ' +
            JSON.stringify(files),
        },
      ];
      for (let attempt = 1; attempt <= 2; attempt++) {
        const r = await chatCompletion({ model, messages, maxTokens: 220 });
        if (!r.ok) throw Error(r.error);
        const body = r.content.trim().replace(/^\x60{3}\w*\s*|\x60{3}$/g, '');
        const acceptable =
          /^[^{}]{1,300}$/.test(body) &&
          !/@ts-|\bany\b|\/\/|\/\*|!\s*;/.test(body);
        files['service.ts'] = header + body + '}';
        errors = acceptable
          ? check(files)
          : [
              'Devolvé un cuerpo sin bloques anidados, comentarios, any ni aserciones.',
            ];
        const passed = !errors.length && r.finishReason === 'stop';
        result.push({
          model,
          name,
          attempt,
          body,
          errors,
          passed,
          ms: r.latencyMs,
        });
        if (passed) break;
        messages.push(
          { role: 'assistant', content: r.content },
          { role: 'user', content: 'Corregí el cuerpo. ' + errors.join(' ') },
        );
      }
    }
  }
  fs.writeFileSync(
    'storage/loyal/phase3-progress.json',
    JSON.stringify(result),
  );
  const gpu = getGpuTelemetry();
  const runs = [];
  for (let i = 0; i < 240; i++) {
    const key = 'N' + (1000 + i);
    const content =
      i % 2
        ? 'Devolvé sólo el valor sin etiquetas <dato>' + key + '</dato>'
        : 'Respondé únicamente JSON {"id":"' + key + '"}';
    const r = await chatCompletion({
      model: 'bonsai25',
      messages: [{ role: 'user', content }],
      maxTokens: 40,
    });
    if (!r.ok) throw Error(r.error);
    runs.push({
      ms: r.latencyMs,
      ok:
        r.content.replace(/\s/g, '') ===
        (i % 2 ? key : JSON.stringify({ id: key })),
      end: r.finishReason,
    });
  }
  fs.writeFileSync(
    'docs/JCAE-018-code.json',
    JSON.stringify({ result, gpu, after: getGpuTelemetry(), runs }, null, 2) +
      '\n',
  );
  console.log(result, runs.filter((x) => x.ok).length);
})();
