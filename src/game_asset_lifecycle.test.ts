import assert from "node:assert/strict";
import { gameAssetRequest, objectKey } from "./game_asset_lifecycle.ts";

const parsed = gameAssetRequest.parse({ playerId: "p-42", assetId: "clip-7", kind: "live_event" });
assert.equal(objectKey(parsed), "live_event/p-42/clip-7");
assert.throws(() => gameAssetRequest.parse({ playerId: "", assetId: "clip-7", kind: "live_event" }));
console.log("asset prefix decision passed");
