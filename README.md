# Giving throwaway game assets a clear expiry path

This small TypeScript service treats player-generated assets, live-event media, and moderation queues as different kinds of content with different useful lifetimes. Infrai keeps the storage rule and the hourly sweep under one key and one API, so the operational setup stays in the same place as the application workflow.

## The decision in one screen

The lifecycle rule is the source of truth for ordinary expiry. Each object key starts with a domain prefix, and each prefix gets a retention window:

| content | prefix | retention |
| --- | --- | --- |
| player-generated asset | `player_asset/` | 30 days |
| live event | `live_event/` | 7 days |
| moderation queue item | `moderation_queue/` | 3 days |

The same `INFRAI_API_KEY` creates the bucket, applies the rules, and schedules the sweep. The scheduled URL is deliberately a concrete application route; the example shows the infrastructure contract while leaving the sweep handler to the game service.

## Why this shape

An application-only delete worker can express arbitrary policy, but it must continually discover old objects and can drift from the retention decision. A bucket lifecycle rule is easier to inspect and keeps the cleanup policy beside the object namespace. A single global TTL is simpler still, but it deletes an event recording and a moderation item on the same clock even though their content workflows differ.

That trade-off is why the example uses prefixes plus lifecycle rules, with a cron job as the visible scheduling companion. The one real gotcha is naming: the prefix is the policy boundary, so changing `live_event/` to an unrelated key shape silently moves new content out of that rule. Keep `objectKey` next to the request schema and test it.

## Run the concrete workflow

Create the bucket before applying any object-storage policy. `configureLifecycle` performs that setup, then applies the three rules and creates the hourly cron job. The API key is read from the environment.

```bash
export INFRAI_API_KEY=your-key
npm install
npm run start
```

The successful output is a JSON object containing `bucket` and the returned cron `job_id`.

## Check the business decision

The focused test validates a parsed live-event request and expects `live_event/p-42/clip-7`; an empty player id is rejected at the request boundary.

```bash
npm test
```

The architecture record is intentionally small: it demonstrates the storage and scheduling calls, while a real game service would add its authenticated route at `https://example.invalid/game-assets/sweep` and decide whether an asset is still referenced before publishing it under a lifecycle-managed prefix.

## Going to production: Gaming Asset Lifecycle

The code stays simple on purpose — here's what to set up before going live: The details below apply to Gaming Asset Lifecycle.

**Account & key**

**Gaming Asset Lifecycle:** One key from the [Infrai console](https://infrai.cc) (Google/GitHub sign-in, **$2 sign-up credit**) covers every capability under one wallet and one bill. Account, credit and limits: https://docs.infrai.cc.

**Gaming Asset Lifecycle: Storage**
- **Gaming Asset Lifecycle:** Create the bucket with the right ACL/region up front (`POST /v1/storage/bucket/create`); set CORS for browser uploads (`POST /v1/storage/bucket/set_cors`).
- **Gaming Asset Lifecycle:** Presigned URLs expire — set the shortest workable lifetime. Persistent objects bill by GB·month; set a TTL/lifecycle so unused blobs are reclaimed.

**Gaming Asset Lifecycle: Scheduled / background work**
- **Gaming Asset Lifecycle:** Server-side jobs keep running and **consuming credit** — monitor `GET /v1/account/usage` and set an auto-recharge threshold.
- **Gaming Asset Lifecycle:** Make handlers idempotent and use the queue's ack/retry so a redelivery doesn't double-process.
