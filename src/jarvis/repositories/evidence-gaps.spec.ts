import { DocumentRepository } from './document.repository';
describe('JCAE-018 evidence gaps', () => {
  it('isolates documents and requests only active missing neighbors', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const repo = new DocumentRepository(
      { chunk: { findMany } } as any,
      null!,
      null!,
    );
    const a = { documentId: 7, id: 10 };
    await repo.evidenceGaps([a, { documentId: 8, id: 12 }], 7);
    await repo.evidenceGaps([a, { ...a, id: 11 }, { ...a, id: 12 }], 7);
    expect(findMany).not.toHaveBeenCalled();
    await repo.evidenceGaps([a, { ...a, id: 12 }], 7);
    expect(findMany.mock.calls[0][0].where).toEqual({
      documentId: 7,
      id: { in: [11] },
      revocationStatus: 'ACTIVE',
      revokedAt: null,
      document: { hidden: false, status: { not: 'quarantined' } },
    });
  });
});
