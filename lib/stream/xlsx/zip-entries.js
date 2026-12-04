const fs = require('fs');
const nodeStream = require('stream');
const {TransformStream} = require('stream/web');

const {zipjs, normalizeEntryName} = require('../../utils/zip');

// Reads a zip file in place, so the streaming reader never holds the whole file in memory
class FileZipReader extends zipjs.Reader {
  constructor(filename) {
    super();
    this.filename = filename;
  }

  async init() {
    super.init();
    this.handle = await fs.promises.open(this.filename, 'r');
    this.size = (await this.handle.stat()).size;
  }

  async readUint8Array(index, length) {
    const buffer = Buffer.alloc(length);
    const {bytesRead} = await this.handle.read(buffer, 0, length, index);
    return new Uint8Array(buffer.buffer, buffer.byteOffset, bytesRead);
  }

  async close() {
    if (this.handle) await this.handle.close();
  }
}

// A Node stream over one entry's data, decompressed only once something reads it
function createEntryStream(entry) {
  let reader;
  const stream = new nodeStream.Readable({
    async read() {
      try {
        if (!reader) {
          const {readable, writable} = new TransformStream();
          entry.getData(writable).catch(error => stream.destroy(error));
          reader = readable.getReader();
        }
        const {done, value} = await reader.read();
        this.push(done ? null : Buffer.from(value.buffer, value.byteOffset, value.byteLength));
      } catch (error) {
        this.destroy(error);
      }
    },
    destroy(error, callback) {
      if (reader) reader.cancel(error).catch(() => {});
      callback(error);
    },
  });
  stream.path = normalizeEntryName(entry.filename);
  stream.autodrain = () => {
    if (!stream.readableEnded) stream.destroy();
  };
  return stream;
}

module.exports = {FileZipReader, createEntryStream};
