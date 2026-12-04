const zipjs = require('@zip.js/zip.js');

zipjs.configure({useWebWorkers: false});

function getCompressionLevel(options = {}) {
  if (options.store) return 0;
  return options.zlib && options.zlib.level !== undefined ? options.zlib.level : 6;
}

function toUint8Array(data) {
  if (data instanceof Uint8Array) return data;
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  if (ArrayBuffer.isView(data)) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  throw new Error(`Unsupported zip data: ${Object.prototype.toString.call(data)}`);
}

function createDataReader(data, options) {
  if (options && options.base64) {
    return new zipjs.Uint8ArrayReader(toUint8Array(Buffer.from(data, 'base64')));
  }
  if (typeof data === 'string') {
    return new zipjs.TextReader(data);
  }
  return new zipjs.Uint8ArrayReader(toUint8Array(data));
}

// archiver stripped leading slashes from entry names; zip.js keeps them
function normalizeEntryName(name) {
  return name.replace(/^\/+/, '');
}

module.exports = {
  zipjs,
  getCompressionLevel,
  createDataReader,
  normalizeEntryName,
};
