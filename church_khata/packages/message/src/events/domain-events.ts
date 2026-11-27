export type DomainEventName =
  | "OFFERING_VERIFIED"
  | "TRANSFER_REQUESTED"
  | "TRANSFER_CLEARED"
  | "TRANSFER_ACCEPTED"
  | "ROSTER_SWAP_REQUESTED"
  | "ROSTER_SWAP_APPROVED";

export interface DomainEvent<T = any> {
  eventId: string;
  eventName: DomainEventName;
  tenantId: string;
  branchId: string;
  timestamp: string;
  payload: T;
}

