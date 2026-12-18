import { AccountDay } from '@domain/aggregates/index.js';
import { Movement } from '@domain/entities/index.js';
import { Money } from '@domain/value-objects/index.js';

const dayOf = () =>
  AccountDay.open({
    accountNumber: '104020010',
    date: '2026-11-16',
    openingBalance: Money.of(100_000, 'PEN'),
  });

/** The example of the business: 1,000.00 plus a credit of 250.00 minus a debit of 100.00 is 1,150.00. */
const dayOfTheExample = () => {
  const day = dayOf();
  day.addMovement(new Movement('CREDIT', Money.of(25_000, 'PEN'), 'Cobranza'));
  day.addMovement(new Movement('DEBIT', Money.of(10_000, 'PEN'), 'Proveedor'));
  return day;
};

describe('The day of an account', () => {
  it('calculates its closing as the opening plus the credits minus the debits', () => {
    const day = dayOf();
    day.addMovement(new Movement('CREDIT', Money.of(25_000, 'PEN'), 'Cobranza'));
    day.addMovement(new Movement('DEBIT', Money.of(10_000, 'PEN'), 'Proveedor'));

    expect(day.calculatedClosing.cents).toBe(115_000);
  });

  it('starts open and without movements', () => {
    const day = dayOf();

    expect(day.status).toBe('OPEN');
    expect(day.movements).toHaveLength(0);
    expect(day.calculatedClosing.cents).toBe(100_000);
  });

  it('refuses a movement in another currency than the account', () => {
    const day = dayOf();

    expect(() => day.addMovement(new Movement('CREDIT', Money.of(1, 'USD'), 'Cobranza'))).toThrow(
      expect.objectContaining({ code: 'CURRENCY_MISMATCH' }) as Error,
    );
    expect(day.movements).toHaveLength(0);
  });

  it('refuses a movement when the day is closed', () => {
    const day = AccountDay.read({
      accountNumber: '104020010',
      date: '2026-11-16',
      openingBalance: Money.of(100_000, 'PEN'),
      status: 'CLOSED',
    });

    expect(() => day.addMovement(new Movement('CREDIT', Money.of(1, 'PEN'), 'Cobranza'))).toThrow(
      expect.objectContaining({ code: 'DAY_CLOSED' }) as Error,
    );
  });

  it('closes when the bank reports the calculated closing', () => {
    const day = dayOfTheExample();

    day.close(Money.of(115_000, 'PEN'));

    expect(day.status).toBe('CLOSED');
  });

  it('stays open and tells how much the bank is short when it reports less', () => {
    const day = dayOfTheExample();

    expect(() => day.close(Money.of(114_000, 'PEN'))).toThrow(
      expect.objectContaining({
        code: 'CLOSING_MISMATCH',
        details: [
          'Al banco le faltan 1000 centavos de PEN: informa 114000 y el saldo calculado es 115000.',
        ],
      }) as Error,
    );
    expect(day.status).toBe('OPEN');
  });

  it('stays open and tells how much the bank is over when it reports more', () => {
    const day = dayOfTheExample();

    expect(() => day.close(Money.of(116_000, 'PEN'))).toThrow(
      expect.objectContaining({
        code: 'CLOSING_MISMATCH',
        details: [
          'Al banco le sobran 1000 centavos de PEN: informa 116000 y el saldo calculado es 115000.',
        ],
      }) as Error,
    );
    expect(day.status).toBe('OPEN');
  });

  it('refuses a closing in another currency than the account', () => {
    const day = dayOfTheExample();

    expect(() => day.close(Money.of(115_000, 'USD'))).toThrow(
      expect.objectContaining({ code: 'CURRENCY_MISMATCH' }) as Error,
    );
    expect(day.status).toBe('OPEN');
  });

  it('refuses to be closed again', () => {
    const day = dayOfTheExample();
    day.close(Money.of(115_000, 'PEN'));

    expect(() => day.close(Money.of(115_000, 'PEN'))).toThrow(
      expect.objectContaining({ code: 'DAY_CLOSED' }) as Error,
    );
  });

  it('refuses a movement once it is closed', () => {
    const day = dayOfTheExample();
    day.close(Money.of(115_000, 'PEN'));

    expect(() => day.addMovement(new Movement('CREDIT', Money.of(1, 'PEN'), 'Cobranza'))).toThrow(
      expect.objectContaining({ code: 'DAY_CLOSED' }) as Error,
    );
    expect(day.movements).toHaveLength(2);
  });
});
