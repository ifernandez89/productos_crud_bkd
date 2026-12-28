import { ModelRadarService, assess } from './model-radar.service';
import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const model = {
  id: 'nvidia/Cascade-30B-A3B',
  sha: 'a'.repeat(40),
  lastModified: '2026-12-24',
  pipeline_tag: 'text-generation',
};
describe('JMR-001', () => {
  it('counts all experts and blocks unsupported architectures and heavy files', () => {
    expect(assess(model).score).toBe(0);
    expect(assess({ ...model, id: 'nvidia/Dory2.0-4B-GGUF' }).score).toBe(0);
    expect(assess({ ...model, id: 'nvidia/Test-4B' }, 8243634912).score).toBe(
      0,
    );
    expect(
      assess({ ...model, id: 'nvidia/Test-4B-GGUF' }, 2700000000).score,
    ).toBeGreaterThan(50);
  });
  it('deduplicates scans, persists cooldown, detects revisions and keeps state on network failure', async () => {
    const dir = await fs.mkdtemp(join(tmpdir(), 'jmr-'));
    const service = () =>
      Object.assign(new ModelRadarService(), {
        dir,
      }) as unknown as ModelRadarService;
    let sha = model.sha;
    const mock = jest.spyOn(global, 'fetch').mockImplementation(async (url) => {
      const owner = new URL(String(url)).searchParams.get('author');
      return new Response(
        JSON.stringify([
          {
            ...model,
            id: owner + '/coder-4B',
            sha: owner === 'nvidia' ? sha : model.sha,
          },
        ]),
      );
    });
    const time = jest.spyOn(Date, 'now').mockReturnValue(200000000);
    try {
      const s = service();
      const [first] = await Promise.all([s.scan(), s.scan()]);
      expect(first.changes).toHaveLength(3);
      await service().scan();
      expect(mock).toHaveBeenCalledTimes(3);
      time.mockReturnValue(300000000);
      expect((await s.scan()).changes).toHaveLength(0);
      time.mockReturnValue(400000000);
      sha = 'b'.repeat(40);
      const next = await s.scan();
      expect(next.changes).toHaveLength(1);
      time.mockReturnValue(500000000);
      mock.mockRejectedValue(new Error('offline'));
      await expect(s.scan()).rejects.toThrow();
      expect((await s.read()).at).toBe(next.at);
    } finally {
      time.mockRestore();
      mock.mockRestore();
      await fs.rm(dir, { recursive: true, force: true });
    }
  });
});
