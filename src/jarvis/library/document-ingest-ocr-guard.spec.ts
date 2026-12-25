import { assessPdfTextLayer, DocumentIngestService } from './document-ingest.service';

describe('DocumentIngestService — JCAE-010 Scanned PDF / Zero-Chunk Guard', () => {
  it('detecta PDF escaneado solo-imagen con 0 caracteres', () => {
    const res = assessPdfTextLayer('', 106);
    expect(res.usable).toBe(false);
    expect(res.needsOcr).toBe(true);
    expect(res.charsPerPage).toBe(0);
    expect(res.reason).toContain('SCANNED_IMAGE_ONLY');
  });

  it('detecta PDF multipágina con solo numeración o marcas de agua (< 30 chars/página)', () => {
    const sparseText = Array.from({ length: 50 }, (_, i) => `${i + 1}`).join('\n');
    const res = assessPdfTextLayer(sparseText, 50);
    expect(res.usable).toBe(false);
    expect(res.needsOcr).toBe(true);
    expect(res.charsPerPage).toBeLessThan(30);
    expect(res.reason).toContain('LOW_TEXT_DENSITY');
  });

  it('acepta PDFs con capa de texto real (>= 30 chars/página)', () => {
    const realText = 'La teoría sintérgica propone una interacción entre el campo neuronal y la lattice. '.repeat(20);
    const res = assessPdfTextLayer(realText, 10);
    expect(res.usable).toBe(true);
    expect(res.needsOcr).toBe(false);
    expect(res.charsPerPage).toBeGreaterThan(100);
  });

  it('marca status=needs_ocr (y nunca ready) cuando processDocumentEmbeddings recibe 0 chunks', async () => {
    const updateDocumentStatus = jest.fn().mockResolvedValue(undefined);
    const svc = new DocumentIngestService(
      { updateDocumentStatus } as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
    );

    await (svc as any).processDocumentEmbeddings(59, []);
    expect(updateDocumentStatus).toHaveBeenCalledWith(59, 'needs_ocr');
    expect(updateDocumentStatus).not.toHaveBeenCalledWith(59, 'ready');
  });
});
