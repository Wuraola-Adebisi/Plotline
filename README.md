# Plotline

Live: https://www.tryplotlinestudio.com

Delivery dates that stay honest when a client is late. Paste a proposal and Plotline builds a plan that marks every step waiting on the client. When something arrives late, only the steps after it move, and the client sees the new date and the reason on a shared link.

## Run it

Needs Node.js 22.12 or newer.

```powershell
npm install
npm run dev
```

The site and the API run together. Projects are saved in `plotline.db`, a local SQLite file that Git ignores. No keys are needed.

| Command | What it does |
| --- | --- |
| `npm test` | Tests the schedule, the reader and the API |
| `npm run lint` | Runs ESLint |
| `npm run build` | Checks types and builds to `dist` |
| `npm run preview` | Serves the build with the API |
| `npm run stats` | Shows how many steps were read correctly, plus agreed and shared projects |

## How it works

| Part | Where | Notes |
| --- | --- | --- |
| Reader | `shared/read/` | Turns a proposal into steps, and a client's message into a new date. The test reader uses rules |
| Quote check | `shared/read/check.ts` | A step has to quote the proposal. If the line is not there, it is marked as a suggestion |
| Schedule | `shared/schedule.ts` | Works out dates and who moved delivery. Plain arithmetic, never a model |
| Update | `shared/message.ts` | Drafts the message to the client from the schedule |
| Plan line | `src/components/PlotLine.tsx` | Draws the project as one line that passes between you and the client |
| Client page | `src/components/ClientView.tsx` | What the client needs to do, the delivery date, why it moved and progress |
| API | `server/app.ts` | One handler, used by Vite locally and by `api/index.ts` on Vercel |
| Database | `server/db.ts` | Creates its own tables on first use |

### How delays are split

The project is replayed in the order things finished. Each step is charged only with the working days it moved delivery itself, so nobody is charged for a delay they inherited. The parts always add up to the total, and a test checks that on 300 random projects. When a client marks work as sent, their clock stops until it is accepted or sent back. A client can also pick a new date, and sees the delivery each date leads to first.

## The test reader

There is no language model yet. The test reader uses rules and works best when a proposal lists one step per line. It misses steps buried in long paragraphs. The site says so in its questions section.

`npm run stats` shows the share of steps people kept exactly as read. Use it to compare any new reader. To see live numbers, put the Turso values in `.env` first.

## Connecting Amazon Bedrock

`server/bedrock.ts` holds the prompts, the answer formats and the steps. The network call is not written yet. Everything after the reader stays the same.

Add accounts and a usage limit per account first, because every read will cost money. Update the privacy page and the "Is this AI?" answer in the same release.

## Deploying to Vercel

Vercel wipes the disk between requests, so a local SQLite file cannot hold data there. Create a hosted SQLite database with Turso and set these for Production and Preview:

- `TURSO_DATABASE_URL`
- `TURSO_AUTH_TOKEN`
- `VITE_SITE_URL`

Open `/api/health` after the deploy. It returns `{"ok":true}` when the database is connected. Without a database the homepage and sample project still work, and saving shows a clear message.

## Limits of this version

- No accounts. A cookie ties projects to one browser, and a private link opens them on another device.
- No email. You copy the update and send it yourself.
- No rate limit on the API.
- Up to 60 steps in a project and 100 projects in a workspace.
