import { run } from "./tui.mjs";
import { state } from "./worker.mjs";
import os from "node:os";
run(os.homedir(), state);
