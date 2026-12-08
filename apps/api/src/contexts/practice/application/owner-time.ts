import type { LocalNow } from '../../../shared-kernel/application/clock.js';
import type { OwnerId } from '../../../shared-kernel/domain/ids.js';

export const OWNER_TIME = Symbol('OwnerTime');

/** Wall-clock "now" in the owner's time zone. */
export interface OwnerTime {
  now(owner: OwnerId): Promise<LocalNow>;
}
