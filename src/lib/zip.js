// A minimal zip writer. Photos are already compressed, so files are stored as is.

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, i) => {
  let c = i;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

// Fields are [byte width, value] pairs, little-endian
function record(fields) {
  const total = fields.reduce((sum, [width]) => sum + width, 0);
  const view = new DataView(new ArrayBuffer(total));
  let at = 0;
  for (const [width, value] of fields) {
    if (width === 2) view.setUint16(at, value, true);
    else view.setUint32(at, value, true);
    at += width;
  }
  return new Uint8Array(view.buffer);
}

export function createZip() {
  const files = [];
  const directory = [];
  let offset = 0;
  let directorySize = 0;
  const DATE = 0x21; // 1 January 1980, the earliest a zip can say

  return {
    async add(name, blob) {
      const nameBytes = new TextEncoder().encode(name);
      const crc = crc32(new Uint8Array(await blob.arrayBuffer()));
      const shared = [
        [2, 20],
        [2, 0],
        [2, 0],
        [2, 0],
        [2, DATE],
        [4, crc],
        [4, blob.size],
        [4, blob.size],
        [2, nameBytes.length],
        [2, 0],
      ];
      const header = record([[4, 0x04034b50], ...shared]);
      const entry = record([
        [4, 0x02014b50],
        [2, 20],
        ...shared,
        [2, 0],
        [2, 0],
        [2, 0],
        [4, 0],
        [4, offset],
      ]);
      files.push(header, nameBytes, blob);
      directory.push(entry, nameBytes);
      offset += header.length + nameBytes.length + blob.size;
      directorySize += entry.length + nameBytes.length;
    },
    finish() {
      const count = directory.length / 2;
      const end = record([
        [4, 0x06054b50],
        [2, 0],
        [2, 0],
        [2, count],
        [2, count],
        [4, directorySize],
        [4, offset],
        [2, 0],
      ]);
      return new Blob([...files, ...directory, end], {
        type: "application/zip",
      });
    },
  };
}
