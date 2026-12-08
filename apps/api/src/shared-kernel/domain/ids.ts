import { v7 } from 'uuid';

/** Time-ordered uuid v7, generated in the domain. */
export const newId = (): string => v7();

declare const ownerBrand: unique symbol;
/** Tenant identifier: the id of the user who owns the data. */
export type OwnerId = string & { readonly [ownerBrand]: true };
export const asOwnerId = (id: string): OwnerId => id as OwnerId;
