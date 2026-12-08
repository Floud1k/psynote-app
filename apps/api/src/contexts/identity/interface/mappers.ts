import type { MeResponse, SubscriptionView } from '@psynote/contracts';
import type { User } from '../domain/user.js';

export function toMe(
  user: User,
  subscription: SubscriptionView | null,
  impersonatedBy: string | null,
  legalAccepted: boolean,
): MeResponse {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    subscription,
    impersonatedBy,
    legalAccepted,
  };
}
