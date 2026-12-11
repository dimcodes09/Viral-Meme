# The Final Battle

Washington vs Ezhuthachan. One site, one tap, no login. Voting closes 15 December 2026.

Built with Next.js. Votes are stored in Upstash Redis.

## Run it

```bash
npm install
npm run dev
```

Without database settings, votes are kept in memory for local testing only. For real counting, copy `env.example` to `.env.local` and fill in the two Upstash values.

Image credits are on the `/credits` page. This is a fan page and is not affiliated with anyone pictured.
