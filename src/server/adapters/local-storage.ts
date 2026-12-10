import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { env } from "@/lib/env";
import type { StorageProvider } from "./types";

const TYPES: Record<string, string> = {
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".webp": "image/webp", ".gif": "image/gif", ".svg": "image/svg+xml", ".csv": "text/csv",
};

/** Development file storage on local disk. Files are served by /api/files/[...key] (Phase 6). */
export class LocalStorageProvider implements StorageProvider {
  readonly key = "local";

  private resolve(key: string) {
    const root = path.resolve(env().UPLOAD_DIR);
    const full = path.resolve(root, key);
    // Refuse path traversal such as "../../etc/passwd".
    if (full !== root && !full.startsWith(root + path.sep)) throw new Error("Invalid storage key");
    return full;
  }

  async put(key: string, data: Uint8Array) {
    const full = this.resolve(key);
    await fs.mkdir(path.dirname(full), { recursive: true });
    await fs.writeFile(full, data);
    return { url: `/api/files/${key}` };
  }

  async get(key: string) {
    try {
      const data = await fs.readFile(this.resolve(key));
      return { data: new Uint8Array(data), contentType: TYPES[path.extname(key).toLowerCase()] ?? "application/octet-stream" };
    } catch {
      return null;
    }
  }

  async delete(key: string) {
    await fs.rm(this.resolve(key), { force: true });
  }
}
