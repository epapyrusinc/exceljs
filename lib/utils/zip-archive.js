const fs = require('fs');
const {EventEmitter} = require('events');
const {PassThrough, Readable} = require('stream');
const {WritableStream} = require('stream/web');

const {zipjs, getCompressionLevel, createDataReader, normalizeEntryName} = require('./zip');

// StreamBuf only delivers data to piped destinations, and ends itself if piped once it holds data,
// so callers pipe each source into a PassThrough as soon as it is appended, as archiver did
function pipeThrough(nodeReadable) {
  const passThrough = new PassThrough();
  nodeReadable.on('error', error => passThrough.destroy(error));
  nodeReadable.pipe(passThrough);
  return passThrough;
}

// Writable.toWeb would pass Uint8Array chunks, which StreamBuf rejects
function toWebWritable(nodeWritable) {
  return new WritableStream({
    write(chunk) {
      return new Promise((resolve, reject) => {
        const ok = nodeWritable.write(Buffer.from(chunk), error => {
          if (error) reject(error);
        });
        if (ok === false) {
          nodeWritable.once('drain', resolve);
        } else {
          resolve();
        }
      });
    },
    close() {
      nodeWritable.end();
    },
    abort(reason) {
      if (nodeWritable.destroy) nodeWritable.destroy(reason);
    },
  });
}

// The subset of the archiver API used by the streaming WorkbookWriter.
// Entries are written one at a time, in append order, so each worksheet streams straight into the zip.
class ZipArchive extends EventEmitter {
  constructor(options) {
    super();
    this.level = getCompressionLevel(options);
    this.queue = Promise.resolve();
  }

  pipe(stream) {
    this.zipWriter = new zipjs.ZipWriter(toWebWritable(stream), {
      level: this.level,
      // zip.js otherwise adds zip64 to entries of unknown size and an extended timestamp to all, which archiver did not
      zip64: false,
      extendedTimestamp: false,
      useWebWorkers: false,
    });
    return stream;
  }

  _run(step) {
    this.queue = this.queue
      .then(() => (this.error ? undefined : step()))
      .catch(error => {
        if (!this.error) {
          this.error = error;
          this.emit('error', error);
        }
      });
  }

  _enqueue(name, getReader) {
    this._run(() => this.zipWriter.add(normalizeEntryName(name), getReader()));
    return this;
  }

  append(source, options) {
    if (source && typeof source.pipe === 'function') {
      const passThrough = pipeThrough(source);
      return this._enqueue(options.name, () => Readable.toWeb(passThrough));
    }
    return this._enqueue(options.name, () => createDataReader(source, options));
  }

  file(filename, options) {
    return this._enqueue(options.name, () => Readable.toWeb(fs.createReadStream(filename)));
  }

  finalize() {
    this._run(() => this.zipWriter.close());
    return this.queue;
  }
}

module.exports = ZipArchive;
