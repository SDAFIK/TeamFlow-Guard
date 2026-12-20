import { api, ApiError } from "./api";

// Only idempotent reads may retry. Avoid repeating a successful guest signup or AI request.
export async function workspaceRead<T>(path: string): Promise<T> {
  const read = () => api<T>(path, { signal: AbortSignal.timeout(12000) });
  try {
    return await read();
  } catch (error) {
    const transient = error instanceof ApiError
      ? [408, 500, 502, 503, 504].includes(error.status)
      : error instanceof TypeError || (error instanceof Error && error.name === "TimeoutError");
    if (!transient) throw error;
    await new Promise(resolve => setTimeout(resolve, 450));
    return read();
  }
}
