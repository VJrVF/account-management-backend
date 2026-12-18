import { CloseAccountDay } from '@application/usecases/index.js';
import { AccountDay } from '@domain/aggregates/index.js';
import { Movement } from '@domain/entities/index.js';
import { Money } from '@domain/value-objects/index.js';
import { CloseAccountDayController } from '@infrastructure/presentation/http/v1/closeAccountDay.controller.js';
import { configureApp } from '@infrastructure/presentation/http/configureApp.js';
import { InMemoryAccountDayRepository } from '@infrastructure/repository/inMemoryAccountDay.repository.js';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';

const URL = '/v1/account-days/104020010/2026-11-16/closings';
const CLOSING = {
  reportedClosingInCents: 115_000,
  currency: 'PEN',
};

describe('POST /v1/account-days/:accountNumber/:date/closings', () => {
  let app: INestApplication;
  let repository: InMemoryAccountDayRepository;
  const httpServer = () => app.getHttpServer() as Parameters<typeof request>[0];

  beforeEach(async () => {
    // The example of the business: 1,000.00 plus a credit of 250.00 minus a debit of 100.00 is 1,150.00.
    const day = AccountDay.open({
      accountNumber: '104020010',
      date: '2026-11-16',
      openingBalance: Money.of(100_000, 'PEN'),
    });
    day.addMovement(new Movement('CREDIT', Money.of(25_000, 'PEN'), 'Cobranza'));
    day.addMovement(new Movement('DEBIT', Money.of(10_000, 'PEN'), 'Proveedor'));
    repository = new InMemoryAccountDayRepository([day]);
    const module = await Test.createTestingModule({
      controllers: [CloseAccountDayController],
      providers: [
        {
          provide: CloseAccountDay,
          useFactory: () => new CloseAccountDay({ accountDayRepository: repository }),
        },
      ],
    }).compile();
    app = module.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('answers 201 and keeps the day closed', async () => {
    await request(httpServer()).post(URL).send(CLOSING).expect(201);

    const day = await repository.find('104020010', '2026-11-16');
    expect(day?.status).toBe('CLOSED');
  });

  it('answers 422 when the body is badly written', async () => {
    await request(httpServer())
      .post(URL)
      .send({ ...CLOSING, reportedClosingInCents: 1_150.5 })
      .expect(422);
  });

  it('answers 400 with the difference when the closing of the bank does not match', async () => {
    const response = await request(httpServer())
      .post(URL)
      .send({ ...CLOSING, reportedClosingInCents: 114_000 })
      .expect(400);

    expect(response.body).toEqual({
      error: {
        code: 'CLOSING_MISMATCH',
        message: 'El saldo informado por el banco no cuadra con el calculado.',
        details: [
          'Al banco le faltan 1000 centavos de PEN: informa 114000 y el saldo calculado es 115000.',
        ],
      },
    });
    const day = await repository.find('104020010', '2026-11-16');
    expect(day?.status).toBe('OPEN');
  });

  it('answers 400 when the day is already closed', async () => {
    await request(httpServer()).post(URL).send(CLOSING).expect(201);

    const response = await request(httpServer()).post(URL).send(CLOSING).expect(400);

    const body = response.body as { error: { code: string } };
    expect(body.error.code).toBe('DAY_CLOSED');
  });
});
