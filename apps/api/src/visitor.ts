/**
 * Names a visitor by address. One IPv6 connection holds a whole /64 of
 * addresses, so count those together or limits are trivial to avoid.
 */
export function visitor(ip = "local") {
  if (!ip.includes(":")) return ip;
  return ip.split("::")[0].split(":").slice(0, 4).join(":");
}
