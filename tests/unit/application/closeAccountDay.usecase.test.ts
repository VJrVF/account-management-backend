import { CloseAccountDay } from '@application/usecases/index.js';
import { AccountDay } from '@domain/aggregates/index.js';
import { Money } from '@domain/value-objects/index.js';
import { InMemoryAccountDayRepository } from '@infrastructure/repository/inMemoryAccountDay.repository.js';

const COMMAND = {
  accountNumber: '104020010',
  date: '2026-11-16',
  reportedClosingInCents: 100_000,
  currency: 'PEN',
};

const repositoryWithTheDay = () =>
  new InMemoryAccountDayRepository([
    AccountDay.open({
      accountNumber: '104020010',
      date: '2026-11-16',
      openingBalance: Money.of(100_000, 'PEN'),
    }),
  ]);

describe('Closing the day of an account', () => {
  it('saves the day closed when the bank reports the calculated closing', async () => {
    const accountDayRepository = repositoryWithTheDay();

    await new CloseAccountDay({ accountDayRepository }).execute(COMMAND);

    const day = await accountDayRepository.find('104020010', '2026-11-16');
    expect(day?.status).toBe('CLOSED');
  });

  it('keeps the day open when the bank reports another closing', async () => {
    const accountDayRepository = repositoryWithTheDay();

    await expect(
      new CloseAccountDay({ accountDayRepository }).execute({
        ...COMMAND,
        reportedClosingInCents: 99_000,
      }),
    ).rejects.toMatchObject({ code: 'CLOSING_MISMATCH' });

    const day = await accountDayRepository.find('104020010', '2026-11-16');
    expect(day?.status).toBe('OPEN');
  });

  it('answers a day that does not exist', async () => {
    const accountDayRepository = new InMemoryAccountDayRepository();

    await expect(
      new CloseAccountDay({ accountDayRepository }).execute(COMMAND),
    ).rejects.toMatchObject({
      code: 'DAY_NOT_FOUND',
    });
  });
});
