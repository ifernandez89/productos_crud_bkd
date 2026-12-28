import { Injectable, Logger, Optional } from '@nestjs/common';
import axios from 'axios';
import { resolveIntentModel } from '../../../shared/ollama-config';
import { DisciplinesCatalogService } from '../../knowledge/disciplines-catalog.service';
import { CapabilityRegistryService } from '../../config/capability-registry.service';
import { InferenceGatewayService } from '../../llm/inference-gateway.service';
import { MathCapability } from '../../capabilities/math.capability';

// ── Tipos ─────────────────────────────────────────────────────────────────────

export type IntentType =
  | 'LOCAL' // El LLM puede responder con su conocimiento base
  | 'WEB' // Requiere búsqueda web (DuckDuckGo → API → Playwright)
  | 'URL' // El usuario pegó una URL para scrapear
  | 'RAG' // Buscar en documentos/biblioteca local
  | 'TOOL' // Tool directa (clima, matemáticas, economía, etc.)
  | 'SPORTS' // Partido, goles, resultado — va a API deportiva primero
  | 'ASTROLOGY' // Clima astrológico, posiciones planetarias — calculado en tiempo real
  | 'REPEAT' // Repetir última respuesta
  | 'CALENDAR' // Consultar o agendar en Google Calendar
  | 'TASKS' // Consultar o agendar en Google Tasks
  | 'GMAIL' // Leer, buscar o redactar correos en Gmail
  | 'DRIVE' // Buscar, leer o sincronizar archivos de Google Drive
  | 'YOUTUBE' // Buscar videos o info de YouTube
  | 'SITE_SEARCH'; // Búsqueda dirigida en un sitio específico

export interface IntentResult {
  intent: IntentType;
  confidence: 'high' | 'medium' | 'low';
  reason: string; // para logging
  urls?: string[]; // si intent === 'URL'
  sportsQuery?: string; // si intent === 'SPORTS', la query limpia
  siteSearch?: {
    site: string; // dominio, ej. "elonce.com"
    query: string; // búsqueda de texto
  };
}

// ── Servicio ──────────────────────────────────────────────────────────────────

@Injectable()
export class IntentRouterService {
  private readonly logger = new Logger(IntentRouterService.name);

  // Ollama URL para clasificación rápida (llamada directa, sin LangChain overhead)
  private readonly OLLAMA_URL = 'http://localhost:11434/api/generate';
  private readonly CLASSIFIER_MODEL = resolveIntentModel();

  constructor(
    @Optional()
    private readonly disciplinesCatalog?: DisciplinesCatalogService,
    @Optional()
    private readonly capabilityRegistry?: CapabilityRegistryService,
    @Optional()
    private readonly inferenceGateway?: InferenceGatewayService,
  ) {}

  // ── API pública ─────────────────────────────────────────────────────────────

  async classify(message: string): Promise<IntentResult> {
    // Para mensajes largos (historial pegado), clasificar solo las primeras 200 chars
    const classifyText = message.length > 300 ? message.slice(0, 200) : message;

    // 1. Reglas determinísticas de alta confianza (instantáneas, sin LLM)
    const fastResult = this.fastClassify(message);

    // Logging de diagnóstico — visible en logs para detectar bugs de routing
    this.logger.log(
      JSON.stringify({
        query: message.slice(0, 80),
        detectedIntent: fastResult.intent,
        confidence: fastResult.confidence,
        reason: fastResult.reason,
      }),
    );

    // Si la confianza es high O medium → no gastar tiempo en el LLM
    if (
      fastResult.confidence === 'high' ||
      fastResult.confidence === 'medium'
    ) {
      this.logger.log(
        `[intent:fast] ${fastResult.intent} (${fastResult.confidence}) — "${message.slice(0, 60)}"`,
      );
      return this.applyCapabilityGate(fastResult);
    }

    // 2. Clasificador LLM solo para casos de baja confianza — usa texto truncado
    try {
      const llmResult = await this.llmClassify(classifyText);
      this.logger.log(
        `[intent:llm] ${llmResult.intent} — "${message.slice(0, 60)}"`,
      );
      return this.applyCapabilityGate(llmResult);
    } catch {
      this.logger.warn(`[intent] LLM no disponible, usando fast classify`);
      // Si fast dice LOCAL con low confidence, mantener LOCAL como base segura
      return this.applyCapabilityGate({
        ...fastResult,
        intent: 'LOCAL',
        confidence: 'medium',
        reason: 'LLM unavailable → LOCAL fallback',
      });
    }
  }

  private applyCapabilityGate(result: IntentResult): IntentResult {
    if (!this.capabilityRegistry) return result;
    const evalSupport = this.capabilityRegistry.evaluateIntentSupport(result.intent);
    if (evalSupport.supported) return result;
    return {
      ...result,
      intent: evalSupport.effectiveIntent as IntentType,
      reason: `${result.reason} [${evalSupport.reason}]`,
    };
  }

  // ── Clasificación rápida (reglas) ────────────────────────────────────────────

  private isExplanatoryQuery(n: string): boolean {
    return /(?:como se forma|por que se produce|por que ocurre|que es (?:un |una |el |la |los |las )?|en que consiste|como funciona|que produce|que causa|explicame|explica |defini |definir |que diferencias? (?:existe|existen) entre|cual(?:es)? (?:es|son) la(?:s)? diferencias? entre|por que (?:un |una |el |la |los |las |dos |algunos? |suele |se |puede |no )|por que vemos|como puede la energia|como se puede demostrar|como investigarias|demuestra (?:que )?|demostra (?:que )?|es posible que|se puede afirmar que|cual(?: fue| es)? el resultado de|de que se trato|de que se hablo en)/i.test(
      n,
    );
  }

  private fastClassify(message: string): IntentResult {
    // Si el mensaje es muy largo (ej: el usuario pegó historial de conversación),
    // clasificar solo por las primeras 200 chars para evitar falsos positivos.
    // El historial anterior puede contener palabras de deportes, goles, etc. que
    // confunden el clasificador. La intención real siempre está al inicio.
    const classifyText = message.length > 300 ? message.slice(0, 200) : message;

    const n = this.normalize(classifyText);
    const urls = this.extractUrls(message); // URLs: buscar en el mensaje completo

    // SITE_SEARCH — alta confianza
    const siteSearch = this.extractSiteSearchFromText(classifyText);
    if (siteSearch) {
      return {
        intent: 'SITE_SEARCH',
        confidence: 'high',
        reason: `site search detected for: ${siteSearch.site}`,
        siteSearch,
      };
    }

    // REPEAT — orden explícita de repetir mensaje/respuesta anterior
    const isExplicitRepeat =
      /^(?:repet[ií]|repite|repetir|dilo de nuevo|decilo de nuevo|reiter[aá]|otra vez)[\s!?.]*$/i.test(n.trim()) ||
      /(?:repet[ií]|repite|repetir|dilo de nuevo|decilo de nuevo)\s+(?:el\s+|la\s+|tu\s+|mi\s+|lo\s+)?(?:mensaje|respuesta|ultimo|ultima|lo que dijiste|lo anterior)/i.test(n);
    const isPeriodicExpression = /\b(se repite|repite cada|repitiendo|periodicidad|frecuencia)\b/i.test(n);
    if (isExplicitRepeat && !isPeriodicExpression) {
      return { intent: 'REPEAT', confidence: 'high', reason: 'repeat keyword' };
    }

    // CALENDAR — alta confianza (excluir si es redacción explícita de correo/email con destinatario)
    const isExplicitEmailDraft =
      /\b(redacta(?:r)?|escribi(?:r)?|envia(?:r)?|manda(?:r)?|borrador)\b[\s\S]{0,40}\b(correo|email|mail)\b/i.test(
        n,
      ) && /[\w.@+-]+@[\w.]+/.test(n);
    if (
      !isExplicitEmailDraft &&
      /(calendario|agenda|reunion|citas|que tengo hoy|que tengo mañana|eventos de hoy|eventos proximos|agendar|agendame)/i.test(
        n,
      )
    ) {
      // Excluir si pregunta por "calendario maya/hebreo" que es una tool genérica
      if (!/(maya|tzolkin|haab|hebreo)/i.test(n)) {
        return {
          intent: 'CALENDAR',
          confidence: 'high',
          reason: 'calendar keyword',
        };
      }
    }

    // AUTOBIOGRAPHICAL / EPISODIC MEMORY — alta confianza (va a LOCAL + Memory)
    if (
      /(?:que\s+(?:hablamos|conversamos|discutimos|investigamos|probamos|decidimos|acordamos|concluimos)|que\s+estuvimos\s+(?:investigando|hablando|probando|discutiendo)|cuando\s+(?:hablamos|conversamos|discutimos|investigamos|mencionamos|tratamos)|como\s+evoluciono\s+nuestra\s+(?:evaluacion|opinion|arquitectura|investigacion|idea)|en\s+nuestras?\s+(?:conversaciones|sesiones)\s+(?:anteriores|previas|pasadas)|tenemos\s+registros?\s+de\s+haber\s+hablado)/i.test(
        n,
      )
    ) {
      return {
        intent: 'LOCAL',
        confidence: 'high',
        reason: 'autobiographical episodic memory query',
      };
    }

    // TASKS — alta confianza
    if (
      /(tareas pendientes|lista de tareas|tareas para hoy|recordame|recuerdame|anotar tarea|anota una tarea|mis pendientes|que tenemos pendiente|que quedo pendiente|cuales son los pendientes|que tengo pendiente)/i.test(
        n,
      )
    ) {
      return { intent: 'TASKS', confidence: 'high', reason: 'tasks keyword' };
    }

    // GMAIL — alta confianza (JCAE-INT-001: exigir intención real de correo/buzón y excluir consultas de código/regex)
    const isCodeOrTechEmailMention =
      /\b(typescript|javascript|python|sql|html|css|regex|expresion regular|funcion|function|codigo|code|script|clase|interfaz|validar|valide|validacion|dto|schema|formulario|input|campo|unittest|test unitario|algoritmo|arquitectura|microservicio)\b/i.test(
        n,
      );
    const hasExplicitGmailOrMailbox =
      /\b(gmail|bandeja de entrada|mi bandeja|correos? de hoy|correos? importantes?|correos? recibidos?|mensajes? recibidos?|busca(?:r|me)? en mi correo|revisa(?:r)? (?:mi |los )?correos?|leer (?:mis |los )?correos?|mis correos?|mi correo|mis emails?|mis mails?)\b/i.test(
        n,
      );
    const hasEmailActionIntent =
      /\b(revisa(?:r)?|lee(?:r)?|mostra(?:r|me)?|lista(?:r)?|busca(?:r|me)?|redacta(?:r)?|escribi(?:r)?|envia(?:r)?|manda(?:r)?|crea(?:r)?|tengo|recibi|llegaron)\b[\s\S]{0,40}\b(correos?|emails?|mails?|borrador(?:es)?\s+de\s+(?:correo|email|mail)|draft\s+(?:de\s+)?(?:correo|email|mail))\b/i.test(
        n,
      ) ||
      /\b(borrador|redacta(?:r)?|escribi(?:r)?)\b[\s\S]{0,40}\b(?:a|para)\s+[\w.@+-]+@[\w.]+/i.test(
        n,
      );

    if (
      hasExplicitGmailOrMailbox ||
      (hasEmailActionIntent && !isCodeOrTechEmailMention)
    ) {
      return { intent: 'GMAIL', confidence: 'high', reason: 'gmail keyword' };
    }

    // Consultas explícitas de generación/análisis de código → LOCAL (alta confianza)
    if (
      isCodeOrTechEmailMention &&
      /\b(escribi|crea|genera|implementa|refactoriza|programa|hace|armame|dame|explica|debuggea|corregi)\b/i.test(
        n,
      ) &&
      !/\b(gmail|google drive|google calendar|youtube|busca en internet|busca en la web)\b/i.test(
        n,
      )
    ) {
      return {
        intent: 'LOCAL',
        confidence: 'high',
        reason: 'code generation/technical query',
      };
    }

    // DRIVE — alta confianza
    if (
      /(google drive|mi drive|busca en drive|archivo en drive|subir a drive|sincronizar drive|documentos de drive)/i.test(
        n,
      )
    ) {
      return { intent: 'DRIVE', confidence: 'high', reason: 'drive keyword' };
    }

    // YOUTUBE — alta confianza
    if (
      /(youtube|busca un video|buscar video|canal de youtube|playlist de youtube|video de youtube)/i.test(
        n,
      )
    ) {
      return {
        intent: 'YOUTUBE',
        confidence: 'high',
        reason: 'youtube keyword',
      };
    }
    // YouTube por URL directa
    if (/(youtu\.be|youtube\.com\/watch)/i.test(n)) {
      return { intent: 'YOUTUBE', confidence: 'high', reason: 'youtube url' };
    }

    // URL — alta confianza
    if (urls.length > 0) {
      return {
        intent: 'URL',
        confidence: 'high',
        reason: 'URL detectada',
        urls,
      };
    }

    // SPORTS — alta confianza (verificar ANTES que TOOL para evitar conflictos con "hora")
    const sportsPattern =
      /(partido|goles?|resultado\s+(?:del?|de|final)\s+(?:partido|juego|partidazo|clasico|derbi|encuentro|torneo|campeonato|mundial|copa|final|serie|fecha|liga|match)|score|marcador|gan[oó]|perdi[oó]|empat[oó]|clasific[oó]|eliminad|jugaron|jug[oó]|copa|mundial|champions|liga|fixture|tabla\s+de\s+posiciones|\bposiciones\b|pr[oó]ximo partido|siguiente partido)/i;
    const timePattern =
      /(hoy|ayer|esta semana|anoche|reciente|ultimo partido|ultimo juego|en el partido|proximo|siguiente|cuando juega|cuando es el)/i;
    if (
      (sportsPattern.test(n) ||
        (timePattern.test(n) && /(seleccion|argentina|equipo|futbol)/i.test(n))) &&
      !/(premio\s+nobel|oscar|grammy|pulitzer|loteria|elecciones)/i.test(n)
    ) {
      const sportsQuery = this.extractSportsQuery(message);
      // Si hay señal temporal O menciona equipos → alta confianza
      // "cuando es el proximo partido de argentina" → SPORTS, no TOOL(hora)
      return {
        intent: 'SPORTS',
        confidence: 'high',
        reason:
          'sports keyword' + (timePattern.test(n) ? ' + time signal' : ''),
        sportsQuery,
      };
    }

    // Identidad del usuario y memoria personal — debe ir a LOCAL (con soporte de LLM + memoria)
    // NUNCA desviar a TOOL directa si el usuario pregunta quién es o qué se sabe sobre él
    const personalIdentityPattern =
      /(quien soy|quién soy|que sabes (sobre|de) mi|qué sabes (sobre|de) mi|sabes algo de mi|como me llamo|cómo me llamo|te acordas de mi|te acordás de mí|mi nombre|mis proyectos|mi perfil|sobre mi|acerca de mi)/i;
    if (personalIdentityPattern.test(n)) {
      return {
        intent: 'LOCAL',
        confidence: 'high',
        reason: 'personal identity and memory query',
      };
    }

    // Consultas explicativas y conceptuales (Física, Ciencia, Meteorología Teórica, etc.)
    // Deben resolverse con conocimiento del modelo (LOCAL) evitando secuestro por TOOL meteorológica o ASTROLOGY.
    if (this.isExplanatoryQuery(n) && !/(mi |mis |sobre mi|acerca de mi)/i.test(n)) {
      if (!/(busca(r)? en internet|busca(r)? en la web|googlea)/i.test(n)) {
        return {
          intent: 'LOCAL',
          confidence: 'high',
          reason: 'explanatory/conceptual query',
        };
      }
    }

    // Aritmética determinista de fechas (DateMathTool)
    if (
      /(cuantos dias faltan|dias para terminar el ano|dias para fin de ano|cuanto falta para fin de ano|dentro de \d+ (dias|semanas|meses)|hace \d+ (dias|semanas|meses)|que fecha (sera|va a ser|es) dentro de|que dia cae|a que hora termina|a que hora finaliza|cada \d+ dias|se repite cada \d+|proximas? \d* ?fechas?)/i.test(
        n,
      )
    ) {
      return { intent: 'TOOL', confidence: 'high', reason: 'date_math tool' };
    }

    // Balance de potencia, energía y autonomía determinista (PowerBalanceTool)
    if (
      /(autonomia|bateria|baterias|inversor|consumo en wh|paneles solares|instalacion solar)/i.test(n) &&
      /(wh|w|kwh|kw|ah|eficiencia|cuantas horas)/i.test(n) &&
      !this.isExplanatoryQuery(n)
    ) {
      return { intent: 'TOOL', confidence: 'high', reason: 'power_balance tool' };
    }

    // TOOL directa — alta confianza (clima, math, economía, calendarios)
    // NOTA: esto va DESPUÉS de SPORTS para evitar que "hora del partido" se clasifique como TOOL
    // ⚠️ Excluir "clima astrológico/astral/zodiacal/lunar" → eso es ASTROLOGY calculado, no meteorología
    if (
      /(clima|temperatura|tiempo en|pronostico|lluvia|hace calor|hace frio)/i.test(
        n,
      ) &&
      !/(astr|zodiac|lunar|horoscopo|signo)/i.test(n) &&
      !/(sensor|sensores|termometro|ebullicion|fusion|corporal|fiebre|cpu|gpu|motor|horno|experimento|hipotesis|kelvin|termodinamica)/i.test(
        n,
      ) &&
      !this.isExplanatoryQuery(n)
    ) {
      return { intent: 'TOOL', confidence: 'high', reason: 'weather tool' };
    }
    if (
      /(?:cotizacion|valor|precio|cuanto (?:esta|vale|sale|cotiza)|a cuanto (?:esta|cotiza)|subio|bajo|cerro)\b[\s\S]{0,25}\b(?:dolar|euro|blue|mep|ccl)|\bdolar\s+(?:hoy|blue|oficial|mep|ccl|bolsa|tarjeta|turista|cripto|en argentina|actual)\b|\b(?:cotizacion del dolar|dolar blue|dolar oficial|riesgo pais|inflacion)\b/i.test(
        n,
      )
    ) {
      return { intent: 'TOOL', confidence: 'high', reason: 'economy tool' };
    }
    if (
      MathCapability.isUnicodeArithmeticExpression(message) ||
      /(\d+\s*[\+\*\/\^]\s*\d|\d+\s+-\s+\d|raiz cuadrada|logaritmo|calcula |integral |derivada )/i.test(
        n,
      )
    ) {
      return { intent: 'TOOL', confidence: 'high', reason: 'math tool' };
    }
    // ⚠️ NOTA: luna/fase lunar ya NO van a TOOL — van a ASTROLOGY (ver bloque debajo)
    if (
      /(solsticio|amanecer|atardecer)/i.test(n) &&
      !/(astro|zodiac|lunar|astrolog|signo)/i.test(n)
    ) {
      return { intent: 'TOOL', confidence: 'high', reason: 'astronomy tool' };
    }
    if (
      /(eclipse solar|eclipse lunar)/i.test(n) &&
      !/(carta|astrolog|horoscopo)/i.test(n)
    ) {
      return { intent: 'TOOL', confidence: 'high', reason: 'eclipse tool' };
    }
    if (/(feriado|asueto|dia no laborable)/i.test(n)) {
      return { intent: 'TOOL', confidence: 'high', reason: 'holiday tool' };
    }
    // Hora y Fecha: solo si NO es contexto deportivo ni acertijo/problema matemático ("¿En qué hora el frasco...?")
    if (
      /(?:(?<!\ben\s)que hora|hora actual|hora en|zona horaria|que dia|qué día|dia es hoy|día es hoy|que fecha|qué fecha|fecha actual|fecha de hoy|dia actual|en que dia|en qué día|en que fecha|en qué fecha|cual es la fecha|cuál es la fecha|sabes que dia|sabes qué día|sabes que fecha|sabes qué fecha|no me dijiste la fecha|dime la fecha|decime la fecha)/i.test(
        n,
      ) &&
      !/(partido|juego|match|bacterias|duplica|frasco|tarda|mitad|estaba|llena)/i.test(
        n,
      )
    ) {
      return { intent: 'TOOL', confidence: 'high', reason: 'time_date tool' };
    }
    if (
      /(calendario maya|tzolkin|haab|calendario hebreo|fecha hebrea)/i.test(n)
    ) {
      return { intent: 'TOOL', confidence: 'high', reason: 'calendar tool' };
    }

    // ── CONSULTAS PANORÁMICAS DE DISCIPLINAS (Ciencia, Astrología, Física, etc.) ──
    // Deben ir ANTES de ASTROLOGY y RAG para evitar secuestro por herramientas en tiempo real
    // (ej: AstrologyTool) o fragmentos aislados de la biblioteca.
    if (this.disciplinesCatalog) {
      const disciplineMatch =
        this.disciplinesCatalog.detectDisciplineQuery(classifyText);
      if (disciplineMatch) {
        return {
          intent: 'LOCAL',
          confidence: 'high',
          reason: `panoramic discipline query: ${disciplineMatch.key}`,
        };
      }
    }

    // ── ASTROLOGY — DEBE ir ANTES del bloque WEB para que "hoy"/"esta noche" no sean capturados ──
    // ⚠️ CRÍTICO: el bloque WEB tiene "hoy", "ayer", "esta semana" → capturaría queries astrológicos
    //             si ASTROLOGY no va primero.

    // Palabras clave explícitas de astrología — alta confianza
    if (
      /(astrolog|horoscopo|carta astral|signo del zodiaco|retrogrado|aspectos astrologicos|transitos|revolucion solar)/i.test(
        n,
      )
    ) {
      return {
        intent: 'ASTROLOGY',
        confidence: 'high',
        reason: 'explicit astrology keyword',
      };
    }

    // Aspectos astronómicos y eventos celestes calculables (conjunciones, oposiciones, etc.)
    if (
      /(conjuncion|conjunciones|oposicion|oposiciones|aspectos planetarios|eventos astronomicos|aspecto astronomico|efemerides)/i.test(
        n,
      )
    ) {
      return {
        intent: 'ASTROLOGY',
        confidence: 'high',
        reason: 'astronomical aspect query',
      };
    }

    // Posiciones planetarias — alta confianza
    if (
      /(luna en |sol en |mercurio en |venus en |marte en |jupiter en |saturno en |posicion(es)? planet)/i.test(
        n,
      )
    ) {
      return {
        intent: 'ASTROLOGY',
        confidence: 'high',
        reason: 'planetary position query',
      };
    }

    // Energías y clima astrológico / astral / cósmico — alta confianza
    if (
      /(energia (del dia|lunar|astral|cosmica|de hoy|de esta noche|de esta semana)|clima (astral|astrologico|zodiac|cosmico|celeste)|panorama (astral|astrologico|cosmico)|cielo (astral|astrologico|de hoy)|energia espiritual)/i.test(
        n,
      )
    ) {
      return {
        intent: 'ASTROLOGY',
        confidence: 'high',
        reason: 'astrology energy query',
      };
    }

    // "qué dicen los astros", "qué hay en el cielo", "astrología para esta noche"
    if (
      /(que dicen los astros|que hay en el cielo|astros (de|para|esta)|astrologia para|que pasa (en el cielo|con los astros|con los planetas))/i.test(
        n,
      )
    ) {
      return {
        intent: 'ASTROLOGY',
        confidence: 'high',
        reason: 'astrology sky query',
      };
    }

    // Luna y fases — ASTROLOGY (solo si es consulta sobre fases/signo zodiacal, NO mecánica celeste ni física)
    const isPhysicalMoonQuery = /(misma cara|acoplamiento|marea|rotacion|traslacion|orbita|gravedad|distancia|crater|alunizaje)/i.test(n);
    if (
      /(fase lunar|luna llena|luna nueva|luna creciente|luna menguante|donde esta la luna|como esta la luna|que signo|que signo es|signo lunar)/i.test(
        n,
      ) &&
      !isPhysicalMoonQuery &&
      !/(clima|temperatura|lluvia|meteorolog|precipitacion)/i.test(n)
    ) {
      return {
        intent: 'ASTROLOGY',
        confidence: 'high',
        reason: 'moon/astrology query',
      };
    }

    // Planetas en contexto astrológico (sin "clima" ni "meteorología")
    if (
      /(mercurio retrogrado|venus retrograda|marte retrogrado|planetas visibles|que planetas hay|signo del mes)/i.test(
        n,
      )
    ) {
      return {
        intent: 'ASTROLOGY',
        confidence: 'high',
        reason: 'astrology planet retrograde',
      };
    }

    // RAG — alta confianza (buscar en mis documentos)
    if (
      /(busca en mis|busca en los pdfs|en mi biblioteca|en mis documentos|en mis notas|segun mis archivos)/i.test(
        n,
      )
    ) {
      return {
        intent: 'RAG',
        confidence: 'high',
        reason: 'explicit RAG request',
      };
    }

    // RAG — consultas sobre contenido de la biblioteca personal (autores y temas conocidos)
    // ⚠️ CRÍTICO: sin este bloque, preguntas como "¿qué dice Monroe sobre X?" o
    //             "qué es el plano astral?" van a WEB (gemma3:1b las manda a noticias).
    //             Este bloque matchea ANTES del clasificador LLM → alta confianza garantizada.
    if (
      /(plano astral|proyeccion astral|proyección astral|viaje astral|viajes astrales|cuerpo astral|cordon de plata|cordón de plata|desdoblamiento astral|out of body|experiencia fuera del cuerpo|\bobe\b)/i.test(n) ||
      /(monroe|leadbeater|muldoon|ziewe|oliver fox|sylvan muldoon|hereward carrington|jurgen ziewe)/i.test(n) ||
      /(jung|carl jung|freud|sigmund freud|nietzsche|blavatsky|grinberg|krishnamurti|levi|eliphas)/i.test(n) ||
      /(inconsciente colectivo|arquetipo|sombra jungiana|anima animus|psicologia analitica|psicología analítica)/i.test(n) ||
      /(cabala|cábala|kabbalah|sefirot|arbol de la vida|árbol de la vida|zohar|misticismo)/i.test(n) ||
      /(teosofia|teosofía|teosófica|teosofica|madame blavatsky|hermética|hermetica|hermetismo)/i.test(n)
    ) {
      return {
        intent: 'RAG',
        confidence: 'high',
        reason: 'library topic keyword matched (corpus known)',
      };
    }


    // RAG con categoría específica — resumen temático
    if (
      /(resumen|resumir|resumime|que dice|que dicen|informacion|info)\s+(sobre|de|acerca de)\s+\w+/i.test(
        n,
      )
    ) {
      return {
        intent: 'RAG',
        confidence: 'high',
        reason: 'category summary request',
      };
    }

    // RAG — consultas sobre existencia de documentos
    if (
      /(tenemos|hay|existe|tenes)\s+.*(documentos?|pdfs?|archivos?|informacion|info|datos?).*(sobre|de|acerca de)/i.test(
        n,
      )
    ) {
      return {
        intent: 'RAG',
        confidence: 'high',
        reason: 'document existence query',
      };
    }

    // RAG — "mis documentos de X"
    if (/(mis|los|tus)\s+(documentos?|pdfs?|archivos?)\s+(de|sobre)/i.test(n)) {
      return {
        intent: 'RAG',
        confidence: 'high',
        reason: 'my documents query',
      };
    }

    // RAG — resumen de documento individual
    if (
      /(resumen|puntos clave|items relevantes|lo mas importante)\s+(?:de|del)\s+(?:documento|pdf|libro)/i.test(
        n,
      )
    ) {
      return {
        intent: 'RAG',
        confidence: 'high',
        reason: 'document summary request',
      };
    }

    // LOCAL — alta confianza (conversación trivial, identidad del asistente)
    // Patrón base: saludos simples
    const trivialPattern =
      /^(hola|buenas|buen dia|buenos dias|buenas tardes|buenas noches|gracias|de nada|ok|dale|si|no|perfecto|genial|excelente|entendido|claro|listo|ciao|chau|adios|como estas|como andas|que tal|como va|hola como estas|hola que tal|hola como andas)[\s!?.,]*$/i;
    if (trivialPattern.test(n.trim())) {
      return {
        intent: 'LOCAL',
        confidence: 'high',
        reason: 'trivial greeting',
      };
    }

    // LOCAL — saludos sociales con contexto temporal o afectivo
    // Captura: "como estas tanto tiempo!", "cuánto tiempo sin hablar!",
    //           "hace mucho que no te escribía", "que tal, ya pasó tiempo", etc.
    // ⚠️ CRÍTICO: sin este bloque, el LLM puede clasificar estos mensajes como RAG
    //             y disparar ingesta de documentos — BUG reportado 2026-07-28.
    if (
      /\b(tanto tiempo|cuanto tiempo|hace mucho|cuánto tiempo|hace rato|tiempo sin|sin hablar|sin escribir|sin escribirte|sin hablarnos|sin vernos)\b/i.test(
        n,
      ) &&
      !/(busca|buscar|documenta|archivo|pdf|informacion|info|noticias|partido|resultado)/i.test(
        n,
      )
    ) {
      return {
        intent: 'LOCAL',
        confidence: 'high',
        reason: 'social greeting with temporal context',
      };
    }

    // LOCAL — frases de cierre o emoción conversacional
    if (
      /^(que bien|que bueno|me alegra|me alegro|que pena|que mal|lo siento|disculpa|perdon|gracias por|igual gracias|te entiendo|entendido|tiene sentido|me parece bien|me parece|suena bien|dale va|va por eso)[\s!?.,]*/i.test(
        n.trim(),
      )
    ) {
      return {
        intent: 'LOCAL',
        confidence: 'high',
        reason: 'social/emotional conversational phrase',
      };
    }

    // Chistes — alta confianza (LOCAL)
    if (/^(chiste|contame un chiste|cuentame un chiste|decime un chiste|hace un chiste|decime algo gracioso)$/i.test(n.trim().replace(/[?¿!¡.]/g, ''))) {
      return {
        intent: 'LOCAL',
        confidence: 'high',
        reason: 'joke request',
      };
    }

    // Historial de conversación — alta confianza (LOCAL)
    if (
      /(donde quedamos|donde habiamos quedado|donde quedamos ayer|que estabamos haciendo|de que hablabamos|que vimos ayer|que hicimos ayer)/i.test(
        n,
      )
    ) {
      return {
        intent: 'LOCAL',
        confidence: 'high',
        reason: 'conversation history query',
      };
    }

    if (
      /(quien eres|como te llamas|que eres|que podes hacer|sos un bot|eres un bot)/i.test(
        n,
      )
    ) {
      return {
        intent: 'LOCAL',
        confidence: 'high',
        reason: 'identity question',
      };
    }
    if (/^(recorda|guarda|anota|mi nombre es|me llamo|prefiero que)/i.test(n)) {
      return { intent: 'LOCAL', confidence: 'high', reason: 'memory command' };
    }

    // WEB — pedido explícito (alta confianza)
    if (
      /(busca(r)? en internet|busca(r)? en la web|busca(r)? en google|googlea(r)?|navega(r)?|chequea(r)? online|fijate en internet|investiga(r)? en la web|search on internet|search the web)/i.test(
        n,
      )
    ) {
      return {
        intent: 'WEB',
        confidence: 'high',
        reason: 'explicit web search request',
      };
    }

    // WEB — señales claras pero no definitivas (excluye 'hoy' y 'ayer' para evitar falsos positivos)
    if (
      /(noticias|noticia|ultima hora|novedades|esta semana|precio de|cotizacion|cuando es|donde queda)/i.test(
        n,
      )
    ) {
      return {
        intent: 'WEB',
        confidence: 'medium',
        reason: 'web signal keyword',
      };
    }

    // Dudoso → LLM va a clasificar
    return {
      intent: 'LOCAL',
      confidence: 'low',
      reason: 'uncertain — needs LLM classification',
    };
  }

  // ── Clasificación LLM ────────────────────────────────────────────────────────

  private async llmClassify(message: string): Promise<IntentResult> {
    const prompt = `Clasificá la siguiente pregunta en UNA de estas categorías:
- LOCAL: el asistente puede responder con su conocimiento base (conceptos, definiciones, código, conversación)
- WEB: requiere información actualizada de internet (noticias, eventos recientes, precios actuales)
- SPORTS: es sobre un partido, resultado, goles o evento deportivo reciente
- RAG: el usuario quiere buscar en sus propios documentos/archivos/PDFs
- TOOL: requiere una herramienta específica (clima, calculadora, hora, economía)
- ASTROLOGY: es sobre astrología, horóscopo, posiciones planetarias, la luna, energías astrológicas
- SITE_SEARCH: es una búsqueda dirigida dentro de un sitio específico (ej. "buscar X en Y", "noticias de X en Y")

Respondé SOLO con la palabra de la categoría. Sin explicaciones.

Pregunta: "${message}"
Categoría:`;

    let rawContent = '';
    let viaSource: 'gateway' | 'ollama' = 'ollama';

    // JCAE-INT-002: Priorizar InferenceGateway (llama.cpp GPU) para evitar depender de Ollama en clasificación de intención
    if (this.inferenceGateway) {
      try {
        const gwRes = await this.inferenceGateway.generate({
          messages: [{ role: 'user', content: prompt }],
          temperature: 0,
          maxTokens: 32,
          think: false,
          timeoutMs: process.env.JARBEES_BONSAI_ENABLED === 'true' ? 25_000 : 8_000,
        });
        rawContent = gwRes?.content ?? '';
        viaSource = 'gateway';
      } catch (gwErr: any) {
        this.logger.warn(
          `[intent:llm] InferenceGateway falló (${gwErr?.message ?? gwErr}), usando fallback Ollama...`,
        );
      }
    }

    if (!rawContent) {
      const response = await axios.post(
        this.OLLAMA_URL,
        {
          model: this.CLASSIFIER_MODEL,
          prompt,
          stream: false,
          options: {
            temperature: 0,
            num_predict: 150,
            ...(process.env.JARBEES_INTENT_CPU === 'true' ? { num_gpu: 0 } : {}),
          },
          think: false, // desactiva chain-of-thought en phi4-mini-reasoning y qwen3
        },
        { timeout: 8_000 },
      );
      rawContent = response.data?.response ?? '';
      viaSource = 'ollama';
    }

    const raw: string = rawContent
      .replace(/<think>[\s\S]*?<\/think>/gi, '') // strip chain-of-thought (phi4-mini, qwen3)
      .trim()
      .toUpperCase();

    // Mapear respuesta del LLM a IntentType
    const validIntents: IntentType[] = [
      'LOCAL',
      'WEB',
      'SPORTS',
      'RAG',
      'TOOL',
      'ASTROLOGY',
      'SITE_SEARCH',
    ];
    const matched = validIntents.find((i) => raw.startsWith(i));

    if (matched === 'SITE_SEARCH') {
      const extracted = this.extractSiteSearchFromText(message);
      if (extracted) {
        return {
          intent: 'SITE_SEARCH',
          confidence: 'high',
          reason: `LLM (${viaSource}) classified as SITE_SEARCH & extracted: ${extracted.site}`,
          siteSearch: extracted,
        };
      }
      return {
        intent: 'WEB',
        confidence: 'medium',
        reason:
          `LLM (${viaSource}) classified as SITE_SEARCH but could not extract details → WEB fallback`,
      };
    }

    return {
      intent: matched ?? 'WEB', // si el LLM alucina, WEB es el fallback más útil
      confidence: matched ? 'high' : 'low',
      reason: `LLM (${viaSource}) classified as: ${raw}`,
    };
  }

  // ── Utilidades ───────────────────────────────────────────────────────────────

  extractUrls(message: string): string[] {
    const regex = /https?:\/\/[^\s<>"')\]]+/gi;
    const matches = message.match(regex) ?? [];
    return [...new Set(matches.map((u) => u.replace(/[.,;:!?)]+$/, '')))];
  }

  private extractSportsQuery(message: string): string {
    // Normalizar la query para búsqueda deportiva
    return message
      .replace(/[?¿!¡]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /**
   * Extrae los parámetros de búsqueda en un sitio específico si la query coincide.
   */
  private extractSiteSearchFromText(
    message: string,
  ): { site: string; query: string } | null {
    const n = this.normalize(message);
    const cleanN = n.replace(/[?¿!¡.]/g, '').trim();

    // Alias de sitios conocidos — se usa en todos los patrones
    const siteAliasMap: Record<string, string> = {
      elonce: 'elonce.com',
      'el once': 'elonce.com',
      'once digital': 'elonce.com',
      'elonce digital': 'elonce.com',
      'el once digital': 'elonce.com',
      infobae: 'infobae.com',
      'la nacion': 'lanacion.com.ar',
      uno: 'unoentrerios.com.ar',
      'uno entre rios': 'unoentrerios.com.ar',
      apf: 'apfdigital.com.ar',
      'apf digital': 'apfdigital.com.ar',
      analisis: 'analisisdigital.com.ar',
      'analisis digital': 'analisisdigital.com.ar',
      'el entre rios': 'elentrerios.com',
      'mi parana': 'mi.parana.gob.ar',
      'parana gob': 'parana.gob.ar',
      tyc: 'tycsports.com',
      'tyc sports': 'tycsports.com',
      tycsports: 'tycsports.com',
      ole: 'ole.com.ar',
      promiedos: 'promiedos.com.ar',
      conicet: 'conicet.gov.ar',
      fayerwayer: 'fayerwayer.com',
      xataka: 'xataka.com',
      muycomputer: 'muycomputer.com',
      techcrunch: 'techcrunch.com',
      'ars technica': 'arstechnica.com',
      huggingface: 'huggingface.co',
      'hugging face': 'huggingface.co',
      devto: 'dev.to',
      'dev.to': 'dev.to',
      github: 'github.com',
      npm: 'npmjs.org',
      nestjs: 'nestjs.com',
      'mystery planet': 'mysteryplanet.com.ar',
      'rolling stone': 'rollingstone.com.ar',
      'los 40': 'los40.com.ar',
      los40: 'los40.com.ar',
      wikipedia: 'es.wikipedia.org',
      youtube: 'youtube.com',
      espn: 'espndeportes.espn.com',
      clarin: 'clarin.com',
      perfil: 'perfil.com',
      cronica: 'cronica.com.ar',
      pagina12: 'pagina12.com.ar',
      'pagina 12': 'pagina12.com.ar',
    };

    // Preserve dots in known hosts before the general punctuation cleanup.
    const directed = /^(?:busca|buscar)\s+(.+?)\s+en\s+(?:www\.)?([a-z0-9.-]+?)\s*[?!.]*$/i.exec(n.trim());
    if (directed && Object.values(siteAliasMap).includes(directed[2])) {
      return { site: directed[2], query: directed[1].trim() };
    }

    // ── Patrón 0: "revisa X", "abrí X", "chequeá X" — detección directa del sitio ──
    // "revisa el once digital y dame 6 noticias"
    // "revisá infobae"
    // "abrí elonce"
    const revisaMatch = cleanN.match(
      /^(?:revis[ae]|abre|abri|chequea|cheque[ae]|entr[ae]\s+a|mir[ae])\s+(.+?)(?:\s+y\s+.*)?$/i,
    );
    if (revisaMatch) {
      const siteRaw = revisaMatch[1].trim();
      const domain = this.resolveSiteAlias(siteRaw, siteAliasMap);
      if (domain) {
        // Extraer la query del resto del mensaje
        const afterSite = cleanN.replace(revisaMatch[0], '').trim();
        const query = afterSite || 'noticias actuales';
        return { site: domain, query };
      }
    }

    // ── Patrón 1: "dame N noticias del/de elonce/infobae" ──
    // "dame 8 noticias titulares del once digital"
    // "dame las últimas noticias de elonce"
    // "Puedes darme 6 titulares de noticias en mystery planet?"
    const dameMatch = cleanN.match(
      /(?:dame|dime|mostrame|muestrame|conseguime|busca|trae|darme|darnos)\s+.*?(?:noticias?|titulares?|novedades?|actualidad).*?(?:de(?:l)?|en|desde)\s+(.+?)(?:\s*$)/i,
    );
    if (dameMatch) {
      const siteRaw = dameMatch[1].trim();
      const domain = this.resolveSiteAlias(siteRaw, siteAliasMap);
      if (domain) {
        return { site: domain, query: cleanN };
      }
    }

    // ── Patrón 2: "noticias de/en X" ──
    const enPattern =
      /(?:noticias?|novedades?|info|informacion|que paso|buscar?|busca|encontrar?|encontra)\s+(?:de|sobre|en|desde)?\s*(.+?)\s+\ben\s+([a-z0-9\s.-]+)$/i;
    let match = enPattern.exec(cleanN);
    if (match) {
      const domain = this.resolveSiteAlias(match[2].trim(), siteAliasMap);
      if (domain) return { site: domain, query: match[1].trim() };
    }

    // ── Patrón 3: "que dice Y sobre X" ──
    match =
      /(?:que dice|que dicen|segun|buscar en)\s+([a-z0-9\s.-]+)\s+sobre\s+(.+)$/i.exec(
        cleanN,
      );
    if (match) {
      const domain = this.resolveSiteAlias(match[1].trim(), siteAliasMap);
      if (domain) return { site: domain, query: match[2].trim() };
    }

    // ── Patrón 4: "buscar en Y: X" ──
    match = /(?:buscar en|busca en)\s+([a-z0-9\s.-]+)(?::|\s+)\s*(.+)$/i.exec(
      cleanN,
    );
    if (match) {
      const domain = this.resolveSiteAlias(match[1].trim(), siteAliasMap);
      if (domain) return { site: domain, query: match[2].trim() };
    }

    // ── Patrón 5: "X en Y" — solo si hay intención explícita de búsqueda/noticias y Y es un alias real ──
    const hasSearchIntent = /(?:noticias?|titulares?|buscar?|busca|info|informacion|que dice|actualidad)/i.test(cleanN);
    if (hasSearchIntent) {
      match = /(.+?)\s+\ben\s+([a-z0-9\s.-]+)$/i.exec(cleanN);
      if (match) {
        const falseSites = [
          'argentina',
          'parana',
          'entre rios',
          'el mundo',
          'cancha',
          'vivo',
          'directo',
          'ingles',
          'español',
          'casa',
          'internet',
          'una computadora',
          'computadora',
          'un lugar',
        ];
        const siteRaw = match[2].trim();
        if (!falseSites.includes(siteRaw)) {
          const domain = this.resolveSiteAlias(siteRaw, siteAliasMap);
          if (domain) return { site: domain, query: match[1].trim() };
        }
      }
    }

    return null;
  }

  /**
   * Resuelve un alias o nombre de sitio a su dominio real.
   * Evita estrictamente que palabras cortas (como 'uno') hagan match difuso con 'una'.
   */
  private resolveSiteAlias(
    raw: string,
    aliases: Record<string, string>,
  ): string | null {
    const clean = raw.trim().toLowerCase();
    if (aliases[clean]) return aliases[clean];

    const cleanWords = clean.split(/\s+/);

    // Para alias cortos (<= 4 letras como 'uno', 'ole', 'apf', 'tyc'):
    // EXIGIR coincidencia exacta de palabra, JAMÁS fuzzy ni substring parcial
    for (const [key, domain] of Object.entries(aliases)) {
      if (key.length <= 4) {
        if (cleanWords.includes(key) && cleanWords.length <= 3) {
          return domain;
        }
      }
    }

    // Búsqueda por subcadena exacta SOLO para alias largos (>= 5 letras)
    const matchedKey = Object.keys(aliases).find(
      (key) => key.length >= 5 && (clean === key || cleanWords.includes(key)),
    );
    if (matchedKey) return aliases[matchedKey];

    // Búsqueda tolerante a typos SOLO para palabras largas (>= 5 letras)
    const fuzzyKey = Object.keys(aliases).find((key) => {
      if (key.length < 5) return false;
      const keyWords = key.split(/\s+/);
      const matched = keyWords.filter((kw) =>
        kw.length >= 5 && cleanWords.some((cw) => cw === kw || this.levenshtein(cw, kw) <= 1),
      );
      return matched.length >= Math.ceil(keyWords.length * 0.75);
    });
    if (fuzzyKey) return aliases[fuzzyKey];

    // Si parece un dominio real con punto
    if (/^[a-z0-9-]+\.[a-z.]{2,}$/i.test(clean)) return clean;

    return null;
  }

  /** Distancia de Levenshtein simplificada para strings cortos */
  private levenshtein(a: string, b: string): number {
    if (Math.abs(a.length - b.length) > 2) return 99;
    const dp: number[][] = Array.from({ length: a.length + 1 }, (_, i) =>
      Array.from({ length: b.length + 1 }, (_, j) =>
        i === 0 ? j : j === 0 ? i : 0,
      ),
    );
    for (let i = 1; i <= a.length; i++) {
      for (let j = 1; j <= b.length; j++) {
        dp[i][j] =
          a[i - 1] === b[j - 1]
            ? dp[i - 1][j - 1]
            : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
      }
    }
    return dp[a.length][b.length];
  }

  private normalize(input: string): string {
    return input
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/["'«»“”]/g, '')
      .toLowerCase();
  }
}
