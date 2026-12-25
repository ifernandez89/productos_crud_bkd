import {
  CoreContextService,
  resolveAuthenticatedUserDisplay,
} from './core-context.service';
import { JarvisPromptBuilderService } from './jarvis-prompt-builder.service';
import { JarvisService } from '../jarvis.service';

describe('JCAE-ID-001 — Identidad JarBees, Logueo de Ignacio, Paraná y Anti-Inversión', () => {
  it('resuelve correctamente al usuario autenticado por logueo (@ifernandez89 -> Ignacio Fernández)', () => {
    const resolved = resolveAuthenticatedUserDisplay(
      { name: 'Ignacio Fernández (@ifernandez89)' },
      { userId: 'ifernandez89', role: 'admin' },
    );
    expect(resolved.displayName).toBe('Ignacio Fernández (@ifernandez89)');
    expect(resolved.shortName).toBe('Ignacio');
    expect(resolved.loginId).toBe('ifernandez89');
  });

  it('CoreContext usa Paraná (nunca Tala) y separa explícitamente asistente JarBees del usuario', async () => {
    const core = new CoreContextService(
      undefined,
      { getIdentity: () => ({ name: 'jarbees', language: 'es-AR', country: 'Argentina', timezone: 'America/Argentina/Buenos_Aires', personality: { tone: 'amigable', verbosity: 'media' } }) } as any,
    );

    const res = await core.buildCoreContext({
      profileOverride: { name: 'Ignacio Fernández (@ifernandez89)', language: 'es-AR', country: 'Argentina' },
      authenticatedUser: { userId: 'ifernandez89', role: 'admin' },
    });

    expect(res.lineCount).toBeLessThanOrEqual(CoreContextService.MAX_LINES);
    expect(res.markdown).toContain('JarBees (alias "Jar")');
    expect(res.markdown).toContain('NO sos Ignacio');
    expect(res.markdown).toContain('Paraná, Entre Ríos, 3100, Argentina');
    expect(res.markdown).not.toContain('Tala');
    expect(res.markdown).toContain('[logueo: ifernandez89]');
  });

  it('JarvisPromptBuilder incluye contrato estricto de separación de roles, Paraná y regla anti-Char', async () => {
    const core = new CoreContextService();
    const builder = new JarvisPromptBuilderService(
      {
        getOrCreate: jest.fn().mockResolvedValue({
          id: 1,
          name: 'Ignacio Fernández (@ifernandez89)',
          country: 'Argentina',
          language: 'es-AR',
          timezone: 'America/Argentina/Buenos_Aires',
          preferences: JSON.stringify({ location: 'Paraná, Entre Ríos, 3100, Argentina' }),
        }),
      } as any,
      {
        getIdentity: () => ({
          name: 'JarBees',
          language: 'es-AR',
          country: 'Argentina',
          timezone: 'America/Argentina/Buenos_Aires',
          personality: { tone: 'amigable', verbosity: 'media' },
        }),
      } as any,
      { getCapabilities: () => ({}) } as any,
      { findRelevant: () => [] } as any,
      { get: jest.fn().mockResolvedValue(null) } as any,
      { getRecentMessages: jest.fn().mockResolvedValue([]) } as any,
      {} as any,
      { search: jest.fn().mockResolvedValue([{ id: 9, content: 'Vive en Paraná, Entre Ríos.' }]) } as any,
      {} as any,
      {} as any,
      { extractRelevantContext: jest.fn().mockResolvedValue(null) } as any,
      {} as any,
      {} as any,
      { formatContextForQuery: () => null } as any,
      { formatContextForQuery: () => null } as any,
      undefined,
      core,
    );

    const ctx = await builder.buildJarvisContext(
      'Yo no me llamo Char, ¿sabes quién soy?',
      'sess-id-test',
      true,
      false,
      6,
      undefined,
      false,
      undefined,
      'auto',
      'NOT_AUTHORIZED',
      { userId: 'ifernandez89', role: 'admin' },
    );

    expect(ctx.systemPrompt).toContain('VOS sos el asistente JarBees (alias "Jar")');
    expect(ctx.systemPrompt).toContain('JAMÁS digas "Soy Ignacio"');
    expect(ctx.systemPrompt).toContain('Paraná, Entre Ríos, 3100, Argentina');
    expect(ctx.systemPrompt).not.toContain('Tala');
    expect(ctx.userPrompt).toContain('NO DEL ASISTENTE JARBEES');
  });

  it('sanitizeAssistantIdentityInversion repara determinísticamente la respuesta real defectuosa #1036', () => {
    const brokenReply =
      '¡Oh, disculpá! No quería ofenderte, pero me equivoqué al llamarte Char. ' +
      'Soy Ignacio, el que vive en Paraná, Entre Ríos. Soy el que trabaja en proyectos como ArcheoScope y JarBees Mobile.';

    const res = JarvisService.prototype.sanitizeAssistantIdentityInversion(
      brokenReply,
      'Ignacio',
      'JarBees',
    );

    expect(res.repaired).toBe(true);
    expect(res.text).toContain('Soy JarBees, tu asistente. Vos sos Ignacio');
    expect(res.text).toContain('Vos trabajás en proyectos como ArcheoScope');
    expect(res.text).not.toMatch(/\bSoy Ignacio\b/i);

    const charGreeting = JarvisService.prototype.sanitizeAssistantIdentityInversion(
      '¡Hola, Char! ¿En qué te ayudo hoy?',
      'Ignacio',
      'JarBees',
    );
    expect(charGreeting.repaired).toBe(true);
    expect(charGreeting.text).toContain('¡Hola, Ignacio!');
  });
});
