import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../app.module';
import { configureApp } from '../app.setup';
import { PrismaService } from '../prisma/prisma.service';

describe('HealthController (GET /api/v1/health)', () => {
  let app: INestApplication;
  let checkConnectionMock: jest.Mock<Promise<boolean>, []>;

  beforeAll(async () => {
    checkConnectionMock = jest.fn<Promise<boolean>, []>();

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue({
        isDatabaseConfigured: () => true,
        checkConnection: checkConnectionMock,
        onModuleInit: async () => undefined,
        onModuleDestroy: async () => undefined,
      })
      .compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  beforeEach(() => {
    checkConnectionMock.mockReset();
  });

  it('returns 200 ok when PostgreSQL is reachable', async () => {
    checkConnectionMock.mockResolvedValue(true);

    const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200);

    expect(res.body).toEqual({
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

  it('returns 200 degraded when PostgreSQL is unreachable', async () => {
    checkConnectionMock.mockResolvedValue(false);

    const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200);

    expect(res.body).toEqual({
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

  it('registers /api/v1/health in Swagger OpenAPI document', async () => {
    const docsRes = await request(app.getHttpServer()).get('/api/docs-json').expect(200);

    expect(docsRes.body.paths).toHaveProperty('/api/v1/health');
  });
});
