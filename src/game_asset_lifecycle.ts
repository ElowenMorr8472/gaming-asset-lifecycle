import { z } from "zod";
import { infrai } from "./infrai_client.ts";

export const gameAssetRequest = z.object({
  playerId: z.string().min(1),
  assetId: z.string().min(1),
  kind: z.enum(["player_asset", "live_event", "moderation_queue"]),
});

export type GameAssetRequest = z.infer<typeof gameAssetRequest>;

export function objectKey(input: GameAssetRequest): string {
  return `${input.kind}/${input.playerId}/${input.assetId}`;
}

const bucket = "throwaway-game-assets";
const sweepUrl = "https://example.invalid/game-assets/sweep";

export async function configureLifecycle(): Promise<{ job_id: string }> {
  await infrai.storage.bucket.create({ name: bucket, idempotency_key: "game-assets-bucket-v1" });
  await infrai.storage.bucket.set_lifecycle(bucket, {
    rules: [
      { prefix: "player_asset/", expire_days: 30 },
      { prefix: "live_event/", expire_days: 7 },
      { prefix: "moderation_queue/", expire_days: 3 },
    ],
    idempotency_key: "game-assets-lifecycle-v1",
  });
  return infrai.cron.create({
    cron_expr: "0 * * * *",
    task: sweepUrl,
    idempotency_key: "game-assets-sweep-v1",
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const job = await configureLifecycle();
  console.log(JSON.stringify({ bucket, sweep: job.job_id }));
}
