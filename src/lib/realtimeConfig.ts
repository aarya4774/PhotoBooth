export function getRealtimeServerUrl(): string {
  const raw =
    process.env.REALTIME_SERVER_URL?.trim() ||
    process.env.NEXT_PUBLIC_REALTIME_URL?.trim() ||
    "";
  return raw.replace(/\/+$/, "");
}

export function isRunningOnVercel(): boolean {
  return process.env.VERCEL === "1";
}
