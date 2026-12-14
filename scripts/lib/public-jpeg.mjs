// Retain compressed image data, ICC, JPEG color interpretation and EXIF orientation.
// Other APP/COM segments (including GPS, XMP, IPTC, previews and maker notes) are not needed on the site.
const starts = (bytes, ascii) => bytes.subarray(0, ascii.length).equals(Buffer.from(ascii, 'latin1'));

function orientationOfExif(tiff) {
  const little = starts(tiff, 'II');
  const fail = () => { throw new Error('无效的 JPEG EXIF 朝向信息'); };
  if (tiff.length < 8 || (!little && !starts(tiff, 'MM'))) fail();
  const u16 = offset => little ? tiff.readUInt16LE(offset) : tiff.readUInt16BE(offset);
  const u32 = offset => little ? tiff.readUInt32LE(offset) : tiff.readUInt32BE(offset);
  if (u16(2) !== 42) fail();
  const ifd = u32(4);
  if (ifd === 0) return undefined;
  if (ifd < 8 || ifd + 2 > tiff.length) fail();
  const count = u16(ifd);
  if (ifd + 2 + count * 12 + 4 > tiff.length) fail();
  for (let off = ifd + 2; off < ifd + 2 + count * 12; off += 12) {
    if (u16(off) !== 0x0112) continue;
    const value = u16(off + 8);
    if (u16(off + 2) !== 3 || u32(off + 4) !== 1 || value < 1 || value > 8) fail();
    return value;
  }
}

function orientationSegment(value) {
  const segment = Buffer.from('ffe100224578696600004d4d002a00000008000101120003000000010000000000000000', 'hex');
  segment.writeUInt16BE(value, 28);
  return segment;
}

export function publicJpeg(bytes) {
  const fail = () => { throw new Error('转换结果不是完整的 JPEG 照片'); };
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) fail();
  const output = [bytes.subarray(0, 2)];
  let pos = 2, inScan = false, sawFrame = false, sawScan = false, orientation;
  while (pos < bytes.length) {
    if (inScan) {
      const scanStart = pos;
      while (pos < bytes.length) {
        const start = bytes.indexOf(0xff, pos);
        if (start === -1) fail();
        pos = start + 1;
        while (bytes[pos] === 0xff) pos++;
        const code = bytes[pos];
        if (code === 0x00 || (code >= 0xd0 && code <= 0xd7)) { pos++; continue; }
        output.push(bytes.subarray(scanStart, start));
        pos = start;
        break;
      }
      inScan = false;
    }
    const start = pos;
    if (bytes[pos++] !== 0xff) fail();
    while (bytes[pos] === 0xff) pos++;
    const marker = bytes[pos++];
    if (marker === 0xd9) {
      if (!sawFrame || !sawScan) fail();
      output.push(bytes.subarray(start, pos));
      const afterJfif = output[1]?.[1] === 0xe0 ? 2 : 1;
      if (orientation !== undefined) output.splice(afterJfif, 0, orientationSegment(orientation));
      return Buffer.concat(output); // Discard trailers and any secondary embedded image.
    }
    if (marker < 0xc0 || (marker >= 0xd0 && marker <= 0xd8) || pos + 2 > bytes.length) fail();
    const len = bytes.readUInt16BE(pos), end = pos + len;
    if (len < 2 || end > bytes.length) fail();
    const payload = bytes.subarray(pos + 2, end);
    if (marker === 0xe1 && starts(payload, 'Exif\0\0')) {
      const value = orientationOfExif(payload.subarray(6));
      if (value !== undefined && orientation !== undefined && value !== orientation) fail();
      if (value !== undefined) orientation = value;
    }
    const jfif = marker === 0xe0 && payload.length === 14 && starts(payload, 'JFIF\0');
    const icc = marker === 0xe2 && payload.length >= 14 && starts(payload, 'ICC_PROFILE\0');
    const adobe = marker === 0xee && payload.length === 12 && starts(payload, 'Adobe');
    const metadata = (marker >= 0xe0 && marker <= 0xef) || marker === 0xfe;
    if (!metadata || jfif || icc || adobe) output.push(bytes.subarray(start, end));
    if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker)) sawFrame = true;
    if (marker === 0xda) {
      if (!sawFrame || len < 6) fail();
      inScan = true;
      sawScan = true;
    }
    pos = end;
  }
  fail();
}
