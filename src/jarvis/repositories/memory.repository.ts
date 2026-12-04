import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { Memory } from '@prisma/client';

export interface CreateMemoryData {
  content: string;
  category: string;
  importance?: number;
}

@Injectable()
export class MemoryRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: CreateMemoryData): Promise<Memory> {
    return this.prisma.memory.create({
      data: {
        content: data.content,
        category: data.category,
        importance: data.importance ?? 1,
      },
    });
  }

  async update(id: number, data: Partial<CreateMemoryData>): Promise<Memory> {
    return this.prisma.memory.update({
      where: { id },
      data: {
        ...data,
        lastAccessed: new Date(),
        updatedAt: new Date(),
      },
    });
  }

  async get(id: number): Promise<Memory | null> {
    const memory = await this.prisma.memory.findUnique({ where: { id } });
    if (memory) {
      // Actualizar lastAccessed al recuperar
      await this.prisma.memory.update({
        where: { id },
        data: { lastAccessed: new Date() },
      });
    }
    return memory;
  }

  async getByCategory(category: string, limit = 10): Promise<Memory[]> {
    return this.prisma.memory.findMany({
      where: { category },
      orderBy: [{ importance: 'desc' }, { lastAccessed: 'desc' }],
      take: limit,
    });
  }

  async getTopImportant(limit = 5): Promise<Memory[]> {
    return this.prisma.memory.findMany({
      orderBy: [{ importance: 'desc' }, { lastAccessed: 'desc' }],
      take: limit,
    });
  }

  async search(query: string, limit = 5): Promise<Memory[]> {
    const stopwords = new Set([
      'que', 'como', 'para', 'esta', 'este', 'estas', 'estos', 'una', 'uno',
      'unos', 'unas', 'con', 'del', 'las', 'los', 'por', 'sin', 'sobre',
      'llama', 'recordas', 'acordas', 'nueva', 'sesion', 'cual', 'donde',
      'quien', 'cuando', 'acordamos', 'mencione', 'dije', 'vigente', 'actual',
      'favorita', 'favorito', 'herramienta', 'proyecto',
    ]);
    const clean = query
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[¿?¡!.,;:()"']/g, ' ');
    const rawTerms = clean.split(/\s+/).filter((t) => t.length >= 3);
    const filteredTerms = rawTerms.filter((t) => !stopwords.has(t));
    const terms = filteredTerms.length > 0 ? filteredTerms : rawTerms;

    if (terms.length === 0) return this.getTopImportant(limit);

    // Traer candidatos amplios y rankear por cantidad de términos coincidentes + recencia (JCAE2-MEM-005)
    const candidates = await this.prisma.memory.findMany({
      where: {
        OR: terms.map((term) => ({
          content: { contains: term, mode: 'insensitive' as const },
        })),
      },
      orderBy: [{ createdAt: 'desc' }, { importance: 'desc' }],
      take: Math.max(limit * 6, 30),
    });

    const scored = candidates.map((m) => {
      const normContent = m.content
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
      const matches = terms.filter((t) => normContent.includes(t)).length;
      return { memory: m, matches };
    });

    scored.sort((a, b) => {
      if (b.matches !== a.matches) return b.matches - a.matches;
      const timeDiff = b.memory.createdAt.getTime() - a.memory.createdAt.getTime();
      if (timeDiff !== 0) return timeDiff;
      return b.memory.importance - a.memory.importance;
    });

    return scored.slice(0, limit).map((s) => s.memory);
  }

  async delete(id: number): Promise<void> {
    await this.prisma.memory.delete({ where: { id } });
  }

  async findAll(): Promise<Memory[]> {
    return this.prisma.memory.findMany({
      orderBy: [{ importance: 'desc' }, { category: 'asc' }],
    });
  }
}
