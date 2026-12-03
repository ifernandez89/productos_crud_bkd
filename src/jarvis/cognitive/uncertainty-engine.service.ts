import { Injectable, Logger } from '@nestjs/common';
import { EvidenceReport } from '../knowledge/evidence.service';

export interface UncertaintyReport {
  confidenceScore: number;
  uncertaintyScore: number; // 100 - confidenceScore
  unknowns: string[];
  riskFactors: string[];
  uncertaintyWarningDirectives: string;
}

@Injectable()
export class UncertaintyEngineService {
  private readonly logger = new Logger(UncertaintyEngineService.name);

  /**
   * QICA 2.0: Evalúa la incertidumbre y determina la frontera de lo desconocido.
   */
  evaluateUncertainty(
    userQuery: string,
    retrievedChunks: any[] = [],
    evidenceReport?: EvidenceReport,
  ): UncertaintyReport {
    this.logger.log(`[QICA:UncertaintyEngine] Evaluando fronteras de incertidumbre para la consulta...`);

    const unknowns: string[] = [];
    const riskFactors: string[] = [];

    let confidenceScore = evidenceReport ? evidenceReport.confidenceScore : 75;

    const isMathOrDeterministic =
      /(\d+\s*[\+\-\*\/\^]\s*\d|calcula |exactamente|operacion|algebra)/i.test(userQuery);

    const isAutobiographicalMemory =
      /\b(qu[eé]\s+(?:hablamos|conversamos|discutimos|investigamos|probamos|decidimos|acordamos|concluimos)|qu[eé]\s+estuvimos\s+(?:investigando|hablando|probando|discutiendo)|cu[aá]ndo\s+(?:hablamos|conversamos|discutimos|investigamos|mencionamos|tratamos)|c[oó]mo\s+evolucion[oó]\s+nuestra\s+(?:evaluaci[oó]n|opini[oó]n|arquitectura|investigaci[oó]n|idea)|en\s+nuestras?\s+(?:conversaciones|sesiones)\s+(?:anteriores|previas|pasadas))\b/i.test(
        userQuery,
      );

    const asksLocalLibraryOrDocs =
      /\b(biblioteca|documento|documentos|libro|libros|pdf|archivo|archivos|herbario|minsal|corpus|manual)\b/i.test(
        userQuery,
      );

    if (retrievedChunks.length === 0) {
      if (isMathOrDeterministic || isAutobiographicalMemory) {
        confidenceScore = 95; // Operaciones deterministas y consultas de memoria episódica PostgreSQL no dependen de RAG documental
      } else if (asksLocalLibraryOrDocs) {
        confidenceScore = Math.min(confidenceScore, 40);
        unknowns.push('No se encontraron fragmentos locales específicos para esta consulta.');
        riskFactors.push('Posible dependencia del conocimiento general del modelo.');
      } else {
        // JCAE-RAG-003: Consultas generales o de razonamiento no requieren documentos locales; no degradar ni inyectar jerga RAG
        confidenceScore = Math.max(confidenceScore, 75);
      }
    } else if (retrievedChunks.length < 3) {
      confidenceScore = Math.min(confidenceScore, 65);
      unknowns.push('Cobertura limitada de contexto (menos de 3 fragmentos recuperados).');
    }

    if (evidenceReport && evidenceReport.authorsHallucinated.length > 0) {
      confidenceScore = Math.max(0, confidenceScore - 15 * evidenceReport.authorsHallucinated.length);
      riskFactors.push(`Inconsistencia en autores detectados: ${evidenceReport.authorsHallucinated.join(', ')}`);
    }

    const queryLower = userQuery.toLowerCase();
    if (queryLower.includes('futuro') || queryLower.includes('predicción') || queryLower.includes('tendencia')) {
      unknowns.push('Evolución futura no verificable en el presente.');
    }
    if (queryLower.includes('costo') || queryLower.includes('precio') || queryLower.includes('adopción')) {
      unknowns.push('Variables económicas o cuantitativas no verificadas en fuentes locales.');
    }

    const uncertaintyScore = Math.max(0, 100 - confidenceScore);

    let uncertaintyWarningDirectives = '';
    if (confidenceScore < 60 && unknowns.length > 0) {
      uncertaintyWarningDirectives = `\n[CALIBRACIÓN EPISTÉMICA (Certidumbre: ${confidenceScore}%)]: Respondé con honestidad y sin inventar datos sobre: ${unknowns.join('; ')}. PROHIBIDO usar jerga interna del sistema como "documentos RAG" o "chunks" en tu respuesta al usuario.\n`;
    }

    return {
      confidenceScore,
      uncertaintyScore,
      unknowns,
      riskFactors,
      uncertaintyWarningDirectives,
    };
  }
}
