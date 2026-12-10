import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AppEnvironment } from '../config/env.validation';
import { PrismaService } from './prisma.service';

describe('PrismaService', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('skips connection and returns false from checkConnection when DATABASE_URL is unset', async () => {
    const warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const configService = {
      get: jest.fn().mockReturnValue(undefined),
    } as unknown as ConfigService<AppEnvironment, true>;

    const service = new PrismaService(configService);
    const connectSpy = jest.spyOn(service, '$connect').mockResolvedValue(undefined);

    await service.onModuleInit();

    expect(service.isDatabaseConfigured()).toBe(false);
    expect(connectSpy).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalledTimes(1);
    await expect(service.checkConnection()).resolves.toBe(false);
  });

  it('connects on init, verifies SELECT 1, and disconnects on destroy when DATABASE_URL is set', async () => {
    const logSpy = jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    const configService = {
      get: jest.fn().mockReturnValue('postgresql://postgres:secret@localhost:5432/cadence'),
    } as unknown as ConfigService<AppEnvironment, true>;

    const service = new PrismaService(configService);
    const connectSpy = jest.spyOn(service, '$connect').mockResolvedValue(undefined);
    const queryRawSpy = jest.spyOn(service, '$queryRaw').mockResolvedValue([{ '?column?': 1 }]);
    const disconnectSpy = jest.spyOn(service, '$disconnect').mockResolvedValue(undefined);

    await service.onModuleInit();
    const healthy = await service.checkConnection();
    await service.onModuleDestroy();

    expect(service.isDatabaseConfigured()).toBe(true);
    expect(connectSpy).toHaveBeenCalledTimes(1);
    expect(queryRawSpy).toHaveBeenCalledTimes(1);
    expect(healthy).toBe(true);
    expect(disconnectSpy).toHaveBeenCalledTimes(1);
    expect(logSpy).toHaveBeenCalledTimes(1);
  });
});
