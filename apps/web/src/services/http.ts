export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
const headers = { "X-Courtyard": "web" };
async function request<T>(path: string, init: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch("/api/" + path, init);
  } catch {
    throw new ApiError("Check your connection and try again.", 0);
  }
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(json?.error || "Please try again.", res.status);
  return json;
}
export const api = <T>(path: string, data?: unknown) =>
  request<T>(
    path,
    data === undefined
      ? {}
      : {
          method: "POST",
          headers: { "Content-Type": "application/json", ...headers },
          body: JSON.stringify(data),
        },
  );
export const upload = <T>(path: string, body: Blob) =>
  request<T>(path, { method: "POST", headers, body });
/** Expired or missing session. */
export const signedOut = (e: unknown) =>
  e instanceof ApiError && e.status === 401;
