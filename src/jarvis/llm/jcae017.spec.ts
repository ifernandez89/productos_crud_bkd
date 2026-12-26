import { LlamaCppProvider } from './llamacpp.provider';
import { VisionService } from '../tools/vision/vision.service';
import {
  resolveCoderModel,
  resolveVisionModel,
} from '../../shared/ollama-config';
import { wantsLoyal, reasonLocally } from './loyal-reasoning';
import { SpecialistCapabilityRouterService } from './specialist-capability-router.service';

describe('JCAE-017', () => {
  const original = process.env;
  beforeEach(() => {
    process.env = {
      ...original,
      JARBEES_BONSAI_ENABLED: 'true',
      LLAMACPP_BASE_URL: 'http://127.0.0.1:8080',
    };
  });
  afterEach(() => {
    process.env = original;
  });
  it.each([
    'loyal:27b',
    'coder',
    'qwen2.5-coder:7b',
    'yemifo/qwen25-vl-3b-q4km:latest',
  ])('resuelve %s', (model) => {
    expect(new LlamaCppProvider().verifyModelAlias(model)).toMatchObject({
      resolvedAlias: 'bonsai25',
      isRegisteredPreset: true,
      expectedGgufFile: 'Ternary-Bonsai-2.5-27B-PTQ1_0.gguf',
    });
  });
  it('mantiene el chat en Qwen y usa Bonsai para especialistas', () => {
    expect(new LlamaCppProvider().resolveModelAlias('qwen3:8b')).toBe(
      'qwen3:8b',
    );
    expect(resolveCoderModel()).toBe('bonsai25');
    expect(resolveVisionModel()).toBe('bonsai25');
    expect(
      new SpecialistCapabilityRouterService().routeRequest({
        messages: [],
        images: ['test'],
      }),
    ).toMatchObject({ selectedModel: 'bonsai25', provider: 'llamacpp' });
  });
  it('razona en local y respeta negaciones', async () => {
    expect(wantsLoyal('usa bonsai para este cálculo')).toBe(true);
    expect(wantsLoyal('no uses bonsai')).toBe(false);
    const generate = jest.fn().mockResolvedValue({ content: 'resultado' });
    await reasonLocally({ generate }, [{ role: 'user', content: 'Razona' }]);
    expect(generate).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'llamacpp:bonsai25',
        think: true,
        allowRemoteFallback: false,
      }),
    );
  });
  it('envía imágenes por el gateway local y rechaza truncamientos', async () => {
    const generate = jest
      .fn()
      .mockResolvedValueOnce({ content: 'texto' })
      .mockResolvedValueOnce({ content: 'incompleto', completionTokens: 2048 });
    const service = new VisionService({ generate } as any);
    expect(await service.extractText('/9j/test')).toBe('texto');
    expect(generate.mock.calls[0][0].messages[0].content[1].image_url.url).toBe(
      'data:image/jpeg;base64,/9j/test',
    );
    expect(generate.mock.calls[0][0].allowRemoteFallback).toBe(false);
    await expect(service.extractText('test')).rejects.toThrow('incompleta');
  });
  it('no envía imágenes a hosts remotos', async () => {
    process.env.LLAMACPP_BASE_URL = 'https://example.org/';
    const generate = jest.fn();
    await expect(
      new VisionService({ generate } as any).extractText('test'),
    ).rejects.toThrow('local');
    expect(generate).not.toHaveBeenCalled();
  });
});
