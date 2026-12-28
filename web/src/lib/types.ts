import type { Address } from 'viem';

export type StatusState = {
  kind: 'pending' | 'success' | 'error';
  message: string;
  hash?: string;
};

export type ActivityItem = {
  id: string;
  label: string;
  hash: string;
  time: number;
};

export type CustodianState = {
  address: Address;
  isCustodian: boolean;
  submitted: boolean;
};

export type ActionResult = { hash?: string; selectFundId?: bigint } | void;

export type RunAction = (label: string, fn: () => Promise<ActionResult>) => Promise<boolean>;
