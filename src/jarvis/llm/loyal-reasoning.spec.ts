import { reasonLocally, wantsLoyal } from './loyal-reasoning';
describe('Loyal local', () => {
  it.each([
    'Usá Loyal para resolver esto',
    'Loyal: planificá',
    '¿Duración mínima de tareas en paralelo?',
    'Analizá en profundidad este problema',
  ])('elige razonamiento para %s', (s) => expect(wantsLoyal(s)).toBe(true));
  it.each([
    'Hola',
    '¿Qué es Loyal?',
    'Sin Loyal, tiempo mínimo de tareas en paralelo',
    'Usa Loyalties',
    'Tengo dos tareas',
  ])('respeta consultas normales: %s', (s) =>
    expect(wantsLoyal(s)).toBe(false),
  );
  const messages = [{ role: 'user' as const, content: 'problema' }];
  it('pide razonamiento local y conserva metadatos', async () => {
    const generate = jest
      .fn()
      .mockResolvedValue({ content: '21', model: 'loyal:27b' });
    expect((await reasonLocally({ generate }, messages)).model).toBe(
      'loyal:27b',
    );
    expect(generate).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'llamacpp:loyal:27b',
        think: true,
        allowRemoteFallback: false,
        messages,
      }),
    );
    expect(generate).toHaveBeenCalledTimes(1);
  });
  it.each(['', 'Sin respuesta', 'fallo'])(
    'recupera por Qwen local ante %s',
    async (s) => {
      const generate = jest.fn();
      if (s === 'fallo') generate.mockRejectedValueOnce(new Error('offline'));
      else generate.mockResolvedValueOnce({ content: s });
      generate.mockResolvedValueOnce({ content: '42', model: 'qwen3:8b' });
      expect((await reasonLocally({ generate }, messages)).content).toBe('42');
      expect(generate).toHaveBeenLastCalledWith(
        expect.objectContaining({
          model: 'llamacpp:qwen3:8b',
          messages,
          allowRemoteFallback: false,
        }),
      );
    },
  );
  it('no reintenta una cancelación', async () => {
    const generate = jest
      .fn()
      .mockRejectedValue(
        Object.assign(new Error('abort'), { code: 'ABORTED' }),
      );
    await expect(reasonLocally({ generate }, messages)).rejects.toThrow(
      'abort',
    );
    expect(generate).toHaveBeenCalledTimes(1);
  });
});

describe('JCAE-008', () => {
  it.each([
    'Hay 250 piezas, 80 reservadas y llegan 54. ¿Cuántas quedan libres?',
    'Un motor produce 20 unidades por hora y otro 12. ¿Cuántas hacen en 4 horas?',
  ])('detecta múltiples restricciones en %s', (s) =>
    expect(wantsLoyal(s)).toBe(true),
  );
  it.each([
    '¿Cuánto es 1 + 2 + 3?',
    'No usar Loyal. Duración mínima de tareas en paralelo',
    'Tengo 3 pedidos, 2 facturas y 1 recibo',
  ])('mantiene la ruta habitual para %s', (s) =>
    expect(wantsLoyal(s)).toBe(false),
  );
  const messages = [
    { role: 'user' as const, content: 'Loyal: comprobá el resultado' },
  ];
  it.each([
    '8 × 7 = 57',
    'No estoy seguro',
    '2 - 10 = 8',
    '999999999999 * 999999999999 = 1',
  ])('revisa una sola vez %s', async (content) => {
    const generate = jest
      .fn()
      .mockResolvedValueOnce({ content })
      .mockResolvedValueOnce({ content: '8 × 7 = 56', model: 'qwen3:8b' });
    const result = await reasonLocally({ generate }, messages);
    expect(generate).toHaveBeenCalledTimes(2);
    expect(result.model).toBe('qwen3:8b');
    expect(generate.mock.calls[1][0]).toMatchObject({
      model: 'llamacpp:qwen3:8b',
      allowRemoteFallback: false,
    });
  });
  it('no presenta citas sin verificar aunque coincidan ambos modelos', async () => {
    const generate = jest.fn().mockResolvedValue({ content: '«azul»' });
    const r = await reasonLocally(
      { generate },
      messages,
      'Fuente: rojo\nPregunta: ¿azul?',
    );
    expect(r.content).toContain('No pude verificar');
    expect(generate).toHaveBeenCalledTimes(2);
  });
  it('acepta una cita literal con espacios normalizados', async () => {
    const generate = jest.fn().mockResolvedValue({ content: '«rojo y azul»' });
    await reasonLocally({ generate }, messages, 'Ficha: rojo  y azul');
    expect(generate).toHaveBeenCalledTimes(1);
  });
  it('acepta una igualdad cierta sin consulta adicional', async () => {
    const generate = jest.fn().mockResolvedValue({ content: '15 - 23 = -8' });
    await reasonLocally({ generate }, messages);
    expect(generate).toHaveBeenCalledTimes(1);
  });
});
it('comprueba citas con delimitadores simples y evita omitir evidencia ante duda', async () => {
  const { reviewReason } = await import('./loyal-reasoning');
  const question = 'Devolvé una cita literal.\nFuente: texto real';
  expect(reviewReason('<texto real>', question)).toBeUndefined();
  expect(reviewReason('<otro texto>', question)).toBe('cita sin respaldo');
  expect(reviewReason('No estoy seguro: «otro texto»', question)).toBe(
    'cita sin respaldo',
  );
});
