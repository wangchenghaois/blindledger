# BlindLedger web app

Vite + React 19 + TypeScript frontend for BlindLedger (Zama FHEVM on BNB Smart Chain testnet).

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # static bundle in dist/
```

Deployment info (contract address, fund ids, evidence) is generated into `src/contracts/deployment.ts` and
`src/demo/accounts.ts` by `node ../scripts/export-frontend.mjs` at the repository root.

See the root [README](../README.md) for the full project documentation.
