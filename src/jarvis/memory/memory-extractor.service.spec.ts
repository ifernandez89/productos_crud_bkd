import { MemoryExtractorService } from './memory-extractor.service';

describe('MemoryExtractorService — JCAE-ID-001 Anti-Poisoning & Negation Guard', () => {
  let memoryRepo: { search: jest.Mock; create: jest.Mock };
  let service: MemoryExtractorService;

  beforeEach(() => {
    memoryRepo = {
      search: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockResolvedValue({ id: 99 }),
    };
    service = new MemoryExtractorService(memoryRepo as any);
  });

  it('NO guarda memoria falsa ante negación ("Yo no me llamo Char, ¿sabes quién soy?")', async () => {
    await service.extractAndSave('Yo no me llamo Char, ¿sabes quién soy?', 'sess-1');
    expect(memoryRepo.create).not.toHaveBeenCalled();
  });

  it('NO guarda nombres de artefactos STT ni aliases del asistente ("Me llamo Char", "Soy Jar")', async () => {
    await service.extractAndSave('Hola, me llamo Char en el audio', 'sess-2');
    await service.extractAndSave('Hola, soy JarBees asistente', 'sess-3');
    expect(memoryRepo.create).not.toHaveBeenCalled();
  });

  it('NO guarda cláusulas interrogativas ni palabras genéricas ("estoy trabajando en actualmente", "me interesa la segunda")', async () => {
    await service.extractAndSave('¿Acaso me llamo Carlos en tu base?', 'sess-4');
    await service.extractAndSave('Hoy estoy trabajando en actualmente varias cosas', 'sess-5');
    await service.extractAndSave('Me interesa la segunda opción del menú', 'sess-6');
    expect(memoryRepo.create).not.toHaveBeenCalled();
  });

  it('SÍ guarda hechos legítimos afirmativos sobre el usuario', async () => {
    await service.extractAndSave('Vivo en Paraná y trabajo con TypeScript', 'sess-7');
    const saved = memoryRepo.create.mock.calls.map((c) => c[0].content);
    expect(saved).toContain('El usuario vive en Paraná');
    expect(saved).toContain('El usuario usa/trabaja con TypeScript');
  });
});
