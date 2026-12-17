const starts = (data: Uint8Array, bytes: number[], at = 0) =>
  bytes.every((byte, i) => data[at + i] === byte);
/** Trust the bytes, not the client's content type. */
export function imageType(data: Uint8Array) {
  if (starts(data, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (starts(data, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    return "image/png";
  // "RIFF", a length, then "WEBP"
  if (
    starts(data, [0x52, 0x49, 0x46, 0x46]) &&
    starts(data, [0x57, 0x45, 0x42, 0x50], 8)
  )
    return "image/webp";
  return null;
}
