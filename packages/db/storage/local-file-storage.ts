import { createHash } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type {
  FileStorage,
  SaveFileInput,
  StoredFile,
  StoredFileReference,
} from "@medora/core";

const __dirname = dirname(fileURLToPath(import.meta.url));

export interface LocalFileStorageOptions {
  rootDir?: string;
}

export class LocalFileStorage implements FileStorage {
  readonly storageProvider = "local";
  private readonly rootDir: string;

  constructor(options: LocalFileStorageOptions = {}) {
    this.rootDir =
      options.rootDir ?? resolve(__dirname, "..", ".local-storage");
  }

  async save(input: SaveFileInput): Promise<StoredFileReference> {
    const content =
      typeof input.content === "string"
        ? new TextEncoder().encode(input.content)
        : input.content;
    const checksum = createHash("sha256").update(content).digest("hex");
    const safeFilename = sanitizeFilename(input.originalFilename);
    const storageKey = `${input.patientId}/${checksum.slice(0, 12)}-${safeFilename}`;
    const absolutePath = this.resolveStorageKey(storageKey);

    await mkdir(dirname(absolutePath), { recursive: true });
    await writeFile(absolutePath, content);

    return {
      originalFilename: input.originalFilename,
      mimeType: input.mimeType,
      sizeBytes: content.byteLength,
      storageProvider: this.storageProvider,
      storageKey,
      checksum,
    };
  }

  async read(storageKey: string): Promise<StoredFile> {
    const absolutePath = this.resolveStorageKey(storageKey);
    const content = await readFile(absolutePath);

    return {
      originalFilename: storageKey.split("/").at(-1) ?? storageKey,
      mimeType: "application/octet-stream",
      sizeBytes: content.byteLength,
      storageProvider: this.storageProvider,
      storageKey,
      checksum: createHash("sha256").update(content).digest("hex"),
      content,
    };
  }

  async delete(storageKey: string): Promise<void> {
    const absolutePath = this.resolveStorageKey(storageKey);
    await rm(absolutePath, { force: true });
  }

  private resolveStorageKey(storageKey: string): string {
    const absoluteRoot = resolve(this.rootDir);
    const absolutePath = resolve(absoluteRoot, storageKey);

    if (!absolutePath.startsWith(absoluteRoot)) {
      throw new Error(`Invalid storage key outside storage root: ${storageKey}`);
    }

    return absolutePath;
  }
}

function sanitizeFilename(filename: string): string {
  return filename.replace(/[^a-zA-Z0-9._-]/g, "-").slice(0, 120) || "upload";
}
