import {expect, test, vi} from "vitest";
import {createUuid} from "../src/shared/uuid.js";

test("generates UUIDs without global Web Crypto", () => {
    vi.stubGlobal("crypto", undefined);
    try {
        const first = createUuid();
        const second = createUuid();
        expect(first).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
        expect(second).not.toBe(first);
    } finally {
        vi.unstubAllGlobals();
    }
});
