import { Body, Controller, INestApplication, Post } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { IsNotEmpty, IsString } from 'class-validator';
import request from 'supertest';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';
import { PrismaService } from './prisma/prisma.service';

class ProbeDto {
  @IsString()
  @IsNotEmpty()
  title!: string;
}

@Controller('probe')
class ProbeController {
  @Post()
  echo(@Body() dto: ProbeDto): { title: string } {
    return { title: dto.title };
  }
}

describe('NestJS Core Setup (configureApp)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [ProbeController],
    })
      .overrideProvider(PrismaService)
      .useValue({
        isDatabaseConfigured: () => false,
        checkConnection: async () => false,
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

  it('serves OpenAPI JSON and Swagger UI at /api/docs', async () => {
    const docsRes = await request(app.getHttpServer()).get('/api/docs-json').expect(200);
    expect(docsRes.body.info.title).toBe('Cadence API');

    await request(app.getHttpServer()).get('/api/docs').expect(200);
  });

  it('returns standardized ApiErrorResponse with field details on validation failure', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/probe')
      .send({ title: '', extraField: 'blocked' })
      .expect(400);

    expect(res.body).toEqual(
      expect.objectContaining({
        success: false,
        statusCode: 400,
        error: 'Bad Request',
        message: 'Validation failed',
        path: '/api/v1/probe',
        timestamp: expect.any(String),
      }),
    );
    expect(res.body.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: 'title', code: 'isNotEmpty' }),
        expect.objectContaining({ field: 'extraField', code: 'whitelistValidation' }),
      ]),
    );
  });

  it('returns standardized ApiErrorResponse for unknown routes', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/non-existent').expect(404);

    expect(res.body).toEqual(
      expect.objectContaining({
        success: false,
        statusCode: 404,
        path: '/api/v1/non-existent',
        timestamp: expect.any(String),
      }),
    );
  });
});
