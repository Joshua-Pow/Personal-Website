import { env } from "cloudflare:workers";

export interface SpotifyWorkerEnv {
  SPOTIFY_CLIENT_ID?: string;
  SPOTIFY_CLIENT_SECRET?: string;
  SPOTIFY_REFRESH_TOKEN?: string;
}

export function getWorkerEnv() {
  // SAFETY: Spotify secrets are optional Worker bindings missing from CloudflareEnv.
  return env as CloudflareEnv & SpotifyWorkerEnv;
}

function hasIncomingCf(
  request: Request
): request is Request & { cf: IncomingRequestCfProperties } {
  return "cf" in request && request.cf !== undefined;
}

export function getRequestCf(request: Request) {
  return hasIncomingCf(request) ? request.cf : undefined;
}
