import { ToolResultValidatorService } from './tool-result-validator.service';

describe('ToolResultValidatorService — Closed-Loop Tool Output Validation', () => {
  let validator: ToolResultValidatorService;

  beforeAll(() => {
    validator = new ToolResultValidatorService();
  });

  it('debe detectar que una hora estática no resuelve una pregunta de duración y recuperarla con DateMathTool', () => {
    const query =
      'Si un evento comienza a las 23:30 y dura 150 minutos, ¿a qué hora termina?';
    const fakeToolOutput = 'Hora actual: 18:16 (ART), sábado 31 de octubre de 2026.';

    const validation = validator.validateToolResult(query, 'direct_tool', fakeToolOutput);

    expect(validation.valid).toBe(true); // Recuperado
    expect(validation.effectiveAnswer).toContain('02:00 hs (del día siguiente)');
  });

  it.each([
    'Si el tren sale de Retiro a las 08:45, tarda 35 minutos y cuesta 2400 pesos. Indica estacion, hora de llegada y precio.',
    'El tren sale a las 08:45, tarda 35 minutos y cuesta 2400 pesos. A que hora llega y cuanto cuesta?',
  ])('conserva el calculo cuando la consulta pide otros datos: %s', (query) => {
    const direct = validator.validateToolResult(query, 'direct_tool', 'Hora actual: 18:16');
    expect(direct).toMatchObject({ valid: false, fallbackToLLM: true });
    expect(direct.verifiedPartialAnswer).toContain('09:20');
    const recovered = validator.validateToolResult(query, 'direct_tool', direct.verifiedPartialAnswer);
    expect(recovered).toEqual(direct);
  });

  it.each([
    'El tren sale de Retiro a las 08:45, tarda 35 minutos y cuesta 2400 pesos. A que hora llega?',
    'El tren sale de Retiro a las 08:45 y tarda 35 minutos. Indica la hora de llegada a la estacion.',
  ])('mantiene la respuesta directa cuando solo se solicita la hora: %s', (query) => {
    const result = validator.validateToolResult(query, 'direct_tool', 'Hora actual: 18:16');
    expect(result).toMatchObject({ valid: true, fallbackToLLM: false });
    expect(result.effectiveAnswer).toContain('09:20');
    expect(result.verifiedPartialAnswer).toBeUndefined();
  });

  it('debe invalidar una búsqueda web fallida si la consulta es conceptual y derivar a LLM', () => {
    const query =
      '¿Cómo investigarías experimentalmente si un material conduce mejor el calor que otro?';
    const fakeFailure =
      'No encontré resultados en internet para: "¿Cómo investigarías experimentalmente..."';

    const validation = validator.validateToolResult(query, 'direct_tool', fakeFailure);

    expect(validation.valid).toBe(false);
    expect(validation.fallbackToLLM).toBe(true);
    expect(validation.reason).toContain('Búsqueda web sin resultados en consulta conceptual');
  });

  it('debe invalidar una carta astrológica devuelta ante una consulta física de la Luna', () => {
    const query = '¿Por qué vemos siempre prácticamente la misma cara de la Luna desde la Tierra?';
    const fakeAstrology = '🌌 **Clima Astrológico para sábado, 31 de octubre de 2026**\n\n**Luna 🌖 (61% iluminada)**';

    const validation = validator.validateToolResult(query, 'astrology_calculated', fakeAstrology);

    expect(validation.valid).toBe(false);
    expect(validation.fallbackToLLM).toBe(true);
  });
});

