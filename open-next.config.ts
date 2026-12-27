// OpenNext for Cloudflare: how the hosted site caches (see docs/adr/0003-hosting.md).
import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import kvIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/kv-incremental-cache";
import memoryQueue from "@opennextjs/cloudflare/overrides/queue/memory-queue";

export default defineCloudflareConfig({
  // "use cache" entries and prerendered pages live in Workers KV (binding NEXT_INC_CACHE_KV). The ADR
  // picked R2, but R2 needs a card on the account; KV is on the Free plan. KV is eventually
  // consistent (up to about a minute), which is fine: data changes only on re-import or rescoring.
  incrementalCache: kvIncrementalCache,
  // Pages cached for an hour are refreshed in the background through the worker itself
  // (binding WORKER_SELF_REFERENCE), de-duplicated per isolate. No tag cache: nothing calls
  // revalidateTag or revalidatePath, entries just expire through cacheLife.
  queue: memoryQueue,
});
