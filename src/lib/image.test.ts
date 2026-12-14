import { test } from "node:test";
import assert from "node:assert/strict";
import { sniffImage } from "./image";

const bytes = (...n: number[]) => Uint8Array.from([...n, ...new Array(16).fill(0)]);

test("recognises real images by content", () => {
  assert.equal(sniffImage(bytes(0x89, 0x50, 0x4e, 0x47))?.ext, "png");
  assert.equal(sniffImage(bytes(0xff, 0xd8, 0xff, 0xe0))?.ext, "jpg");
  const webp = Uint8Array.from([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0, 0]);
  assert.equal(sniffImage(webp)?.ext, "webp");
});

test("rejects scripts, svg and empty files", () => {
  assert.equal(sniffImage(new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'></svg>")), null);
  assert.equal(sniffImage(new TextEncoder().encode("<script>alert(1)</script>")), null);
  assert.equal(sniffImage(new Uint8Array()), null);
});
