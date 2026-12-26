import { ModelRouterService } from '../aichat/utils/model-router.service';
import { resolveTranslatorModel } from './ollama-config';

describe('Traducción de Jar', () => {
  const original = process.env.OLLAMA_TRADUCTOR_MODEL;
  afterEach(() => {
    if (original === undefined) delete process.env.OLLAMA_TRADUCTOR_MODEL;
    else process.env.OLLAMA_TRADUCTOR_MODEL = original;
  });

  it('usa Qwen3 por defecto aunque la variable esté vacía', () => {
    process.env.OLLAMA_TRADUCTOR_MODEL = ' ';
    expect(resolveTranslatorModel()).toBe('qwen3:8b');
  });

  it('respeta el mismo modelo en modo manual y automático', () => {
    process.env.OLLAMA_TRADUCTOR_MODEL = ' modelo-local ';
    const router = new ModelRouterService();
    expect(router.routeToModel('Hello', 'traductor').model).toBe('modelo-local');
    expect(router.routeToModel('Traduce este contrato', 'auto').model).toBe('modelo-local');
  });
});
