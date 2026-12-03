import { JarvisKnowledgeService } from './jarvis-knowledge.service';
import * as fs from 'fs';
import * as path from 'path';

describe('JarvisKnowledgeService — Herbario Sync, 128 Especies & Seguridad Clínica', () => {
  let service: JarvisKnowledgeService;

  beforeEach(() => {
    service = new JarvisKnowledgeService();
  });

  it('debe sincronizar todas las plantas desde G:\\Projects2\\PlantasMedicinales incluyendo Cannabis y metadatos de seguridad v5', () => {
    const report = service.syncHerbariumFromSource(true);
    expect(report.synced).toBe(true);
    expect(report.totalPlants).toBeGreaterThanOrEqual(128);

    const jsonPath = path.join(
      process.cwd(),
      'src',
      'jarvis',
      'knowledge',
      'plantas_medicinales.json',
    );
    expect(fs.existsSync(jsonPath)).toBe(true);
    const data = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));

    expect(data.metadata.version).toBeGreaterThanOrEqual(5);
    expect(data.metadata.resumenSeguridad).toBeDefined();
    expect(data.metadata.resumenSeguridad.total).toBeGreaterThanOrEqual(128);
    expect(data.metadata.resumenSeguridad.riesgoAlto).toBeGreaterThanOrEqual(30);
    expect(data.metadata.resumenSeguridad.conInteracciones).toBeGreaterThanOrEqual(50);
    expect(data.metadata.resumenSeguridad.evitarEmbarazo).toBeGreaterThanOrEqual(90);
    expect(data.metadata.resumenSeguridad.totalRestricciones).toBeGreaterThanOrEqual(350);

    const cannabis = data.plantas.find((p: any) => p.slug === 'cannabis');

    expect(cannabis).toBeDefined();
    expect(cannabis.nombre).toBe('Cannabis');
    expect(cannabis.nombreCientifico).toContain('Cannabis sativa L.');
    expect(cannabis.familia).toBe('Cannabaceae');
    expect(cannabis.imagen).toBe('/imagenes/cannabis.webp');
    expect(cannabis.imagenes).toEqual(
      expect.arrayContaining([
        '/imagenes/cannabis.webp',
        '/imagenes/cannabis-sativa-floracion.webp',
        '/imagenes/cannabis-hibrido-vegetativo.webp',
        '/imagenes/cannabis-sativa-vegetativo.webp',
      ]),
    );
    expect(cannabis.descripcion).toContain('Biología Reproductiva, Fotoperíodo y Sexado');
    expect(cannabis.descripcion).toContain('Perfil Químico del Ejemplar Masculino');
    expect(cannabis.nivelRiesgo).toBeDefined();
    expect(cannabis.estadoSeguridad).toBe('revisada');
    expect(Array.isArray(cannabis.evitarEn)).toBe(true);
    expect(cannabis.evitarEn.length).toBeGreaterThan(0);
  });

  it('debe recuperar la ficha completa de Cannabis e imágenes al consultar por cannabis, sativa, indica o CBD', async () => {
    service.syncHerbariumFromSource(false);

    const ctxCannabis = await service.extractRelevantContext(
      '¿Tenemos registrada la cannabis en el herbario y qué tipos o imágenes tiene?',
    );
    expect(ctxCannabis).not.toBeNull();
    expect(ctxCannabis).toContain('Cannabis');
    expect(ctxCannabis).toContain('/imagenes/cannabis-sativa-floracion.webp');
    expect(ctxCannabis).toContain('/imagenes/cannabis-hibrido-vegetativo.webp');
    expect(ctxCannabis).toContain('/imagenes/cannabis-sativa-vegetativo.webp');
    expect(ctxCannabis).not.toContain('[object Object]');

    const ctxSativa = await service.extractRelevantContext(
      '¿Cómo diferenciar cannabis sativa de un híbrido indica?',
    );
    expect(ctxSativa).not.toBeNull();
    expect(ctxSativa).toContain('Cannabis');
  });

  it('debe incluir las 128 especies del Boticario ampliado (flora patagónica + 6 nuevas especies) sin duplicados', async () => {
    const report = service.syncHerbariumFromSource(false);
    expect(report.totalPlants).toBeGreaterThanOrEqual(128);

    const jsonPath = path.join(
      process.cwd(),
      'src',
      'jarvis',
      'knowledge',
      'plantas_medicinales.json',
    );
    const data = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
    const slugs = data.plantas.map((p: any) => p.slug);
    expect(new Set(slugs).size).toBe(slugs.length);

    // Verificar especies patagónicas + las 6 nuevas especies incorporadas
    const expectedSlugs = [
      'calafate',
      'canelo',
      'paramela',
      'panil',
      'maqui',
      'radal',
      'palo-pichi',
      'bailahuen',
      'nancolahuen',
      'rosa-mosqueta',
      'jarilla',
      'neneo',
      'marrubio',
      'vara-de-oro',
      // 6 nuevas especies (commit c7c3f12)
      'burro',
      'chilca',
      'gordolobo',
      'santa-rita',
      'tilo',
      'yerba-del-pollo',
    ];
    for (const slug of expectedSlugs) {
      expect(slugs).toContain(slug);
    }

    const ctxParamela = await service.extractRelevantContext(
      '¿Para qué sirve la paramela de la Patagonia y cuáles son sus principios activos?',
    );
    expect(ctxParamela).not.toBeNull();
    expect(ctxParamela).toContain('Adesmia boronioides');

    const ctxToronjilCuyano = await service.extractRelevantContext(
      '¿Qué propiedades tiene el toronjil cuyano?',
    );
    expect(ctxToronjilCuyano).not.toBeNull();
    expect(ctxToronjilCuyano).toContain('Marrubium vulgare');

    // Verificar recuperación de las 6 especies nuevas y sus sinónimos/perfiles de seguridad
    const ctxBurro = await service.extractRelevantContext(
      '¿Para qué sirve el té de burro y qué precauciones tiene?',
    );
    expect(ctxBurro).not.toBeNull();
    expect(ctxBurro).toContain('Aloysia polystachya');
    expect(ctxBurro).toContain('Evitar En (Cuándo no usar)');
    expect(ctxBurro).not.toContain('[object Object]');

    const ctxGordolobo = await service.extractRelevantContext(
      '¿Cómo se prepara el gordolobo y qué cuidado hay que tener?',
    );
    expect(ctxGordolobo).not.toBeNull();
    expect(ctxGordolobo).toContain('Verbascum thapsus');
    expect(ctxGordolobo).toContain('COLAR SIEMPRE CON FILTRO FINO');

    const ctxChilca = await service.extractRelevantContext(
      '¿Para qué se usa la chilca y con qué planta tóxica no hay que confundirla?',
    );
    expect(ctxChilca).not.toBeNull();
    expect(ctxChilca).toContain('Baccharis salicifolia');
    expect(ctxChilca).toContain('Baccharis coridifolia');

    const ctxSantaRita = await service.extractRelevantContext(
      '¿Para qué sirve la buganvilla o santa rita?',
    );
    expect(ctxSantaRita).not.toBeNull();
    expect(ctxSantaRita).toContain('Bougainvillea spectabilis');
    expect(ctxSantaRita).toContain('Revisión clínica pendiente');

    const ctxTilo = await service.extractRelevantContext(
      '¿Qué propiedades tiene el tilo?',
    );
    expect(ctxTilo).not.toBeNull();
    expect(ctxTilo).toContain('Tilia');

    const ctxYerbaPollo = await service.extractRelevantContext(
      '¿Para qué sirve la yerba del pollo?',
    );
    expect(ctxYerbaPollo).not.toBeNull();
    expect(ctxYerbaPollo).toContain('Alternanthera pungens');

    // handleListCommand NO debe secuestrar preguntas de usos/precauciones sobre especies específicas
    const notAList = await service.handleListCommand(
      '¿Para qué sirven la paramela, el pañil y el radal entre las plantas medicinales de la Patagonia, y qué precauciones tienen?',
    );
    expect(notAList).toBeNull();

    // handleListCommand tampoco debe secuestrar consultas clínicas de "Cuándo no usar"
    const notASafetyList = await service.handleListCommand(
      'Mostrame las plantas prohibidas en el embarazo del herbario',
    );
    expect(notASafetyList).toBeNull();

    // Pero SÍ debe responder ante pedidos explícitos de listado del boticario
    const explicitList = await service.handleListCommand(
      'Mostrame la lista de plantas del boticario',
    );
    expect(explicitList).not.toBeNull();
    expect(explicitList).toContain('128 elementos registrados');
  });

  it('debe responder consultas clínicas de la guía "Cuándo no usar", grupos de riesgo, interacciones y revisión pendiente', async () => {
    service.syncHerbariumFromSource(false);

    // 1. Consulta por embarazo
    const ctxEmbarazo = await service.extractRelevantContext(
      '¿Qué plantas del herbario están prohibidas en el embarazo?',
    );
    expect(ctxEmbarazo).not.toBeNull();
    expect(ctxEmbarazo).toContain('GUÍA DE SEGURIDAD DEL HERBARIO OFICIAL');
    expect(ctxEmbarazo).toContain('Situación: Embarazo');
    expect(ctxEmbarazo).toContain('Ruda');
    expect(ctxEmbarazo).toContain('Sauce');

    // 2. Consulta por hipertensión (debe devolver contraindicadas, NO plantas que la tratan)
    const ctxHipertension = await service.extractRelevantContext(
      '¿Qué plantas del herbario NO debo usar si tengo hipertensión?',
    );
    expect(ctxHipertension).not.toBeNull();
    expect(ctxHipertension).toContain('Situación: Hipertensión o corazón');
    expect(ctxHipertension).toContain('Regaliz Silvestre');
    expect(ctxHipertension).toContain('Solupe');

    // 3. Consulta por interacciones con anticoagulantes
    const ctxAnticoag = await service.extractRelevantContext(
      '¿Qué plantas medicinales interactúan con anticoagulantes o warfarina?',
    );
    expect(ctxAnticoag).not.toBeNull();
    expect(ctxAnticoag).toContain('Interacciones Medicamentosas');
    expect(ctxAnticoag).toContain('Sauce');
    expect(ctxAnticoag).toContain('Ruda');

    // 4. Consulta por solo uso externo
    const ctxExterno = await service.extractRelevantContext(
      '¿Qué plantas del herbario son solo de uso externo y no se deben ingerir?',
    );
    expect(ctxExterno).not.toBeNull();
    expect(ctxExterno).toContain('Solo uso externo');

    // 5. Consulta por plantas con revisión clínica pendiente
    const ctxPendientes = await service.extractRelevantContext(
      '¿Qué plantas del herbario tienen revisión clínica pendiente?',
    );
    expect(ctxPendientes).not.toBeNull();
    expect(ctxPendientes).toContain('Especies con Revisión Clínica Pendiente');
    expect(ctxPendientes).toContain('Santa Rita');
    expect(ctxPendientes).toContain('Yerba del Pollo');

    // 6. Consulta por planta específica + interacción (Sauce + anticoagulantes)
    const ctxSauce = await service.extractRelevantContext(
      '¿Puedo tomar té de sauce si tomo anticoagulantes?',
    );
    expect(ctxSauce).not.toBeNull();
    expect(ctxSauce).toContain('Salix babylonica');
    expect(ctxSauce).toContain('PROHIBIDO');
    expect(ctxSauce).toContain('Anticoagulantes orales');
  });
});
