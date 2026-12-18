import type { AccountDay } from '@domain/aggregates/index.js';

/** Loads and saves the day of an account. */
export interface AccountDayRepository {
  /** The day as it stands; `undefined` when it does not exist. */
  find(accountNumber: string, date: string): Promise<AccountDay | undefined>;

  /** Stores it when it is new and replaces the stored one when it is not. */
  save(day: AccountDay): Promise<void>;
}
