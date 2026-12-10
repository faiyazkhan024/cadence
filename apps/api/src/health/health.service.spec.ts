import type { PrismaService } from '../prisma/prisma.service';
import { HealthService } from './health.service';

describe('HealthService', () => {
  it('returns ok when database checkConnection succeeds', async () => {
    const prismaMock = {
      checkConnection: jest.fn().mockResolvedValue(true),
    } as unknown as PrismaService;

    const service = new HealthService(prismaMock);
    const result = await service.getHealth();

    expect(prismaMock.checkConnection).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      status: 'ok',
      timestamp: expect.any(String),
      uptime: expect.any(Number),
      version: expect.any(String),
      services: {
        api: 'up',
        database: 'up',
      },
    });
  });

  it('returns degraded when database checkConnection fails', async () => {
    const prismaMock = {
      checkConnection: jest.fn().mockResolvedValue(false),
    } as unknown as PrismaService;

    const service = new HealthService(prismaMock);
    const result = await service.getHealth();

    expect(prismaMock.checkConnection).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      status: 'degraded',
      timestamp: expect.any(String),
      uptime: expect.any(Number),
      version: expect.any(String),
      services: {
        api: 'up',
        database: 'down',
      },
    });
  });
});
