// AUTO-GENERATED testnet-only burner wallets for the public Demo Mode.
// These keys hold BNB Smart Chain TESTNET faucet funds only and have NO real value.
// Never send real assets to these addresses.
export type DemoRole = 'manager' | 'custodianA' | 'custodianB' | 'custodianC' | 'auditor';
export interface DemoAccount {
  role: DemoRole;
  label: string;
  address: `0x${string}`;
  privateKey: `0x${string}`;
}

export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    "role": "manager",
    "label": "Fund Manager",
    "address": "0xa94bB36a978A0b027Cd069101E404A7358c6f73C",
    "privateKey": "0x3fd0c0008ee0c908b31c25a6cde1ce7abe30f0d6193203f1500f648d22d42e9f"
  },
  {
    "role": "custodianA",
    "label": "Custodian A",
    "address": "0xDa7c48EE3DC657634C6bd7F8f68170BFBaBc532A",
    "privateKey": "0xfa238b08962e9574c5267f62d88dfd6533c529c8bd15264cf9aad00b4c259796"
  },
  {
    "role": "custodianB",
    "label": "Custodian B",
    "address": "0x5f9A577b26B8698EA0F9054B71405eDE7b1372cD",
    "privateKey": "0x1fd9880f70231273c4018d441f97cd75bd6bf6f91b9575736e6bb6181c0f6817"
  },
  {
    "role": "custodianC",
    "label": "Custodian C",
    "address": "0x7d7E952c66B0130797282f69Ad8a3aAAf27f8D12",
    "privateKey": "0x7610f8b10ad5e27fdc5c4cc155740ae58b00c23b7dd28c32a1d9b15d799a0c28"
  },
  {
    "role": "auditor",
    "label": "Auditor",
    "address": "0x1a36658b792237f7fBcab61dd4DB122cEc0395Da",
    "privateKey": "0xd7ef7f74649d62051163c0a8097c15fdd7cde09ff76ce12349aa7d88393b29d3"
  }
];
