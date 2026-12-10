import { getSpotifyEmbedConfig } from "./embed-url";

export function isBareEmbedPreview(href: string) {
  return getSpotifyEmbedConfig(href) !== null;
}
