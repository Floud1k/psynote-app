export const REFERRAL_REPOSITORY = Symbol('ReferralRepository');

/** A colleague invited by `referrerId`; `rewardedAt` once both got their free month. */
export interface Referral {
  refereeId: string;
  referrerId: string;
  rewardedAt: Date | null;
}

export interface ReferralRepository {
  codeOf(userId: string): Promise<string | null>;
  /** False when the code is already taken (the caller draws another one). */
  saveCode(userId: string, code: string): Promise<boolean>;
  userByCode(code: string): Promise<string | null>;
  referralOf(refereeId: string): Promise<Referral | null>;
  add(refereeId: string, referrerId: string): Promise<void>;
  /** Atomically marks the referral rewarded; false when it already was (rewards are paid once). */
  markRewarded(refereeId: string, at: Date): Promise<boolean>;
  stats(referrerId: string): Promise<{ invited: number; rewarded: number }>;
  userCreatedAt(userId: string): Promise<Date | null>;
}

/** Free months each side gets when an invited colleague pays for the first time. */
export const REFERRAL_REWARD_MONTHS = 1;
/** A code can be applied this long after sign-up (the link is followed right before registering). */
export const REFERRAL_CLAIM_DAYS = 7;

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Short invite code without look-alike characters (0/O, 1/I). */
export function newReferralCode(random: (n: number) => Uint8Array, length = 8): string {
  return Array.from(random(length), (b) => ALPHABET[b % ALPHABET.length]).join('');
}

export function normalizeReferralCode(code: string): string {
  return code.trim().toUpperCase();
}
