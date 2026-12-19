# TAPSI Backend

Node.js + Express API for **TAPSI (Trust-Aware Predictive Safety Intelligence)**. It serves the monthly rule-based risk dataset for Indian tourist locations and provides passwordless one-time-code (OTP) authentication over SMS or email.

## Quick start

Requirements: **Node.js 20+**

```bash
cd Backend
npm install
npm run setup   # creates .env with fresh random secrets (run once)
npm run dev     # starts the API with --watch on http://localhost:8000
npm test        # runs the node:test suite against an in-memory SQLite DB