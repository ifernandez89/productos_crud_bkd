import type {
  ILLMProvider,
  LLMGenerateOptions,
  LLMGenerateResponse,
} from './llm-provider.interface';

export const LOYAL_MODEL = 'loyal:27b';

export function wantsLoyal(message: string): boolean {
  const text = message
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\bbonsai(?:25)?\b/g, 'loyal')
    .trim();
  if (/\b(?:no (?:uses|usar|utilices)|sin) (?:a )?loyal\b/.test(text))
    return false;
  if (
    /^(?:por favor[, ]+)?(?:usa loyal|loyal(?=:)|razona en profundidad|analiza en profundidad|resuelve paso a paso|resolve paso a paso)\b/.test(
      text,
    )
  )
    return true;
  if (
    /\b(?:ruta critica|camino critico|tiempo minimo|duracion minima|planificacion optima)\b/.test(
      text,
    ) &&
    /\b(?:tareas?|dependencias?|paralelo|simultaneas?|etapas?)\b/.test(text)
  )
    return true;

  // Require both a concrete objective and multiple constraints for implicit routing.
  const quantities = text.match(/\b\d+(?:[.,]\d+)?\b/g) ?? [];
  if (
    quantities.length < 3 ||
    !/\b(?:cuant[oa]s?|calcula|determina|optimiza|minimiza|maximiza|averigua)\b/.test(
      text,
    )
  )
    return false;
  return (
    [
      /\b(?:despacha\w*|reservad\w*|inventario|existencias)\b/,
      /\b(?:defectuos\w*|danad\w*|devuel\w*|llegan|reciben|despacha\w*)\b/,
      /\b(?:paralelo|simultane\w*|depend\w*|por hora|por minuto)\b/,
      /\b(?:despues|antes|tras|luego|mientras|junt[oa]s)\b/,
      /\b(?:velocidad|distancia|km|kilometros|horas|minutos)\b/,
    ].filter((pattern) => pattern.test(text)).length >= 2
  );
}

const normalize = (s: string) => s.normalize('NFC').replace(/\s+/g, ' ').trim();

// Only check complete binary equalities. Never evaluate model-generated code.
export function reviewReason(
  answer: string,
  question: string,
): string | undefined {
  const text = answer.trim();
  if (!text || /^sin respuesta[.!]?$/i.test(text)) return 'sin respuesta';
  for (const line of text.split('\n')) {
    const equation =
      /^(-?\d{1,12})\s*([+\-×*])\s*(-?\d{1,12})\s*=\s*(-?\d{1,25})[.]?$/.exec(
        line.trim(),
      );
    if (equation) {
      const [, a, op, b, total] = equation;
      const x = BigInt(a),
        y = BigInt(b);
      if ((op === '+' ? x + y : op === '-' ? x - y : x * y) !== BigInt(total))
        return 'igualdad incorrecta';
    }
  }
  const source = question.match(
    /(?:^|\n)\s*(?:fuente|fragmento|ficha):\s*([\s\S]+?)(?:\n\s*pregunta:|$)/i,
  )?.[1];
  if (source) {
    const evidence = normalize(source);
    const angle = /^<([^<>]+)>$/.exec(text);
    if (angle && /cita (literal|textual)/i.test(question)) {
      const literal = normalize(angle[1]);
      if (!literal || !evidence.includes(literal)) return 'cita sin respaldo';
      return undefined;
    }
    const quoted = [...text.matchAll(/«([^»]+)»|“([^”]+)”|"([^"]+)"/g)];
    if (
      quoted.some(
        (m) =>
          !normalize(m[1] ?? m[2] ?? m[3]) ||
          !evidence.includes(normalize(m[1] ?? m[2] ?? m[3])),
      )
    )
      return 'cita sin respaldo';
    if (!quoted.length && /\b(?:cita literal|cita textual)\b/i.test(question))
      return 'falta cita';
  }
  if (
    /\b(?:no estoy segur[oa]|no puedo confirmar|datos contradictorios|no tengo certeza|no puedo determinar)\b/i.test(
      text,
    )
  )
    return 'incertidumbre';
}

function interrupted(error: unknown) {
  const code = (error as { code?: string })?.code;
  return (
    /timeout de espera en cola|cancelada por el cliente/i.test(String(error)) ||
    ['ABORTED', 'QUEUE_TIMEOUT', 'PREEMPTED_BY_FOREGROUND'].includes(code ?? '')
  );
}

// Both calls use the gateway's single GPU queue and explicit local provider.
export async function reasonLocally(
  gateway: Pick<ILLMProvider, 'generate'>,
  messages: LLMGenerateOptions['messages'],
  question?: string,
  onReview?: (reason: string) => void,
): Promise<LLMGenerateResponse> {
  const last = messages[messages.length - 1]?.content;
  const input = question ?? (typeof last === 'string' ? last : '');
  const options: LLMGenerateOptions = {
    messages,
    think: true,
    temperature: 0,
    maxTokens: 2048,
    timeoutMs: 90000,
    allowRemoteFallback: false,
  };
  let reason: string | undefined;
  try {
    const result = await gateway.generate({
      ...options,
      model: 'llamacpp:' + (process.env.JARBEES_BONSAI_ENABLED === 'true' ? 'bonsai25' : LOYAL_MODEL),
    });
    reason = reviewReason(result.content, input);
    if (!reason) return result;
  } catch (error) {
    if (interrupted(error)) throw error;
    reason = 'fallo local';
  }
  onReview?.(reason);
  const check = [...messages];
  if (reason !== 'fallo local' && reason !== 'sin respuesta') {
    const directive =
      'Resolvé de forma independiente. Verificá cada cálculo. Si hay una fuente, solo citá texto literal de ella. Si falta evidencia, indicá qué falta sin inventar.';
    const first = check[0];
    if (first?.role === 'system' && typeof first.content === 'string') {
      check[0] = { ...first, content: first.content + '\n' + directive };
    } else {
      check.unshift({ role: 'system', content: directive });
    }
  }

  const second = await gateway.generate({
    ...options,
    messages: check,
    model: 'llamacpp:qwen3:8b',
  });
  const issue = reviewReason(second.content, input);
  if (!issue || issue === 'incertidumbre') return second;
  return {
    ...second,
    content:
      'No pude verificar el resultado con los datos disponibles. Necesito revisar las cifras o la fuente antes de confirmarlo.',
  };
}
