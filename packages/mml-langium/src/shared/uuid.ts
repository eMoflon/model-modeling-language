import {randomBytes} from "node:crypto";
import {v4} from "uuid";

export function createUuid(): string {
    // Older VS Code extension hosts do not expose Web Crypto globally.
    return v4({random: randomBytes(16)});
}
