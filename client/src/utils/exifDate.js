// The day a photo was taken, read from its EXIF data ("YYYY-MM-DD"), or ""
// when the file doesn't say (not a JPEG, or the phone left it out). Only the
// first 128 KB are read: EXIF sits at the start of the file. No library: it
// walks the JPEG's APP1 block for DateTimeOriginal (0x9003), falling back to
// DateTime (0x0132).

const ORIGINAL = 0x9003;
const DATETIME = 0x0132;
const EXIF_IFD = 0x8769;

function readTags(view, tiff, ifd, little) {
  const tags = {};
  if (ifd + 2 > view.byteLength) return tags;
  const count = view.getUint16(ifd, little);
  for (let i = 0; i < count; i++) {
    const at = ifd + 2 + i * 12;
    if (at + 12 > view.byteLength) break;
    const tag = view.getUint16(at, little);
    const type = view.getUint16(at + 2, little);
    const n = view.getUint32(at + 4, little);
    if (type === 2 && n >= 19) {
      const off = tiff + view.getUint32(at + 8, little);
      if (off + 19 <= view.byteLength) {
        let s = "";
        for (let k = 0; k < 19; k++) s += String.fromCharCode(view.getUint8(off + k));
        tags[tag] = s;
      }
    } else if (type === 4) {
      tags[tag] = view.getUint32(at + 8, little);
    }
  }
  return tags;
}

function fromExif(buffer) {
  const view = new DataView(buffer);
  if (view.byteLength < 4 || view.getUint16(0) !== 0xffd8) return "";
  let at = 2;
  while (at + 4 <= view.byteLength) {
    const marker = view.getUint16(at);
    const size = view.getUint16(at + 2);
    if (marker === 0xffe1 && at + 10 <= view.byteLength && view.getUint32(at + 4) === 0x45786966) {
      const tiff = at + 10;
      const little = view.getUint16(tiff) === 0x4949;
      const ifd0 = tiff + view.getUint32(tiff + 4, little);
      const first = readTags(view, tiff, ifd0, little);
      const exif = first[EXIF_IFD] ? readTags(view, tiff, tiff + first[EXIF_IFD], little) : {};
      const text = exif[ORIGINAL] || first[DATETIME] || "";
      const m = /^(\d{4}):(\d{2}):(\d{2})/.exec(text);
      return m && m[1] !== "0000" ? `${m[1]}-${m[2]}-${m[3]}` : "";
    }
    if ((marker & 0xff00) !== 0xff00 || marker === 0xffda) break; // not a marker, or the picture itself starts
    at += 2 + size;
  }
  return "";
}

export async function photoDate(file) {
  try {
    if (!/jpe?g$/i.test(file.type) && !/\.jpe?g$/i.test(file.name || "")) return "";
    return fromExif(await file.slice(0, 128 * 1024).arrayBuffer());
  } catch {
    return "";
  }
}

// Today in this device's time zone, "YYYY-MM-DD"
export function todayHere() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
