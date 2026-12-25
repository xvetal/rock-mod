import type { RockSandboxClientStoppingHandler } from "@rock-sandbox/types/client";
import { RockMod, type ClientStoppingHandler } from "rock-mod/client";

const client = RockMod.instance;
const cleanup: ClientStoppingHandler = async () => {};
const native: RockSandboxClientStoppingHandler = cleanup;
const supported: boolean = client.onStopping(native);
void supported;
client.onStopping(() => {});
// @ts-expect-error Shutdown is local to the client, not a player event.
client.onStopping((player: unknown) => {});
// @ts-expect-error Cleanup promises must resolve to void.
client.onStopping(async () => 1);
