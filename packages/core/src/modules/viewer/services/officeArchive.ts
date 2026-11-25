import {BlobReader, ZipReader, type FileEntry} from '@zip.js/zip.js';

const maxPartBytes = 16 * 1024 * 1024;
const maxTotalBytes = 48 * 1024 * 1024;

/** Reads bounded Office archive parts from local bytes only. */
export class OfficeArchive {

  /** ZIP reader owned by this preview request. */
  private readonly reader: ZipReader<Blob>;

  /** Indexed file parts, excluding directory entries. */
  private readonly parts = new Map<string, FileEntry>();

  /** Actual extracted bytes across all parts read by the preview. */
  private total = 0;

  /** Opens a seekable archive without extracting its contents. */
  constructor(blob: Blob) {
    this.reader = new ZipReader(new BlobReader(blob), {useWebWorkers: false});
  }

  /** Indexes entry names with a bound on archive size and abortable loading. */
  async index(signal: AbortSignal): Promise<void> {
    for await (const entry of this.reader.getEntriesGenerator()) {
      signal.throwIfAborted();
      if (this.parts.size >= 12000)
        throw new Error('Office archive contains too many parts.');
      if (!entry.directory) this.parts.set(entry.filename, entry);
    }
  }

  /** Extracts one bounded part without trusting the size declared by the archive. */
  async read(
    path: string,
    signal: AbortSignal
  ): Promise<Uint8Array<ArrayBuffer>[]> {
    const entry = this.parts.get(path);
    if (!entry) return [];
    if (entry.uncompressedSize > maxPartBytes)
      throw new Error('Office preview part is too large.');
    let size = 0;
    const chunks: Uint8Array<ArrayBuffer>[] = [];
    await entry.getData(
      new WritableStream<Uint8Array>({
        write: (chunk) => {
          signal.throwIfAborted();
          size += chunk.byteLength;
          this.total += chunk.byteLength;
          if (size > maxPartBytes || this.total > maxTotalBytes)
            throw new Error('Office preview exceeds its expanded size limit.');
          chunks.push(new Uint8Array(chunk));
        },
      }),
      {signal, checkSignature: true}
    );
    return chunks;
  }

  /** Releases ZIP reader resources. */
  close() {
    return this.reader.close();
  }
}
