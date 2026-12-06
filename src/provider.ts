import type { AudioInstance, AudioRef, SelectedAudioItem } from "@tau/plugins";

type Fetch = typeof globalThis.fetch;

const HOSTS = new Set(["xiaoyuzhoufm.com", "www.xiaoyuzhoufm.com"]);
const EPISODE_PATH = /^\/episode\/([0-9a-f]{24})\/?$/i;

/** 从单集页面链接取出单集 ID；不是小宇宙单集链接时返回 null。 */
export function episodeIdFromUrl(url: string): string | null {
  try {
    const parsed = new URL(url.trim());
    if (!/^https?:$/.test(parsed.protocol) || !HOSTS.has(parsed.hostname.toLowerCase()))
      return null;
    return EPISODE_PATH.exec(parsed.pathname)?.[1]?.toLowerCase() ?? null;
  } catch {
    return null;
  }
}

export const episodePageUrl = (eid: string) => `https://www.xiaoyuzhoufm.com/episode/${eid}`;

export interface Episode {
  title: string;
  cover?: string;
  podcast?: string;
  audioUrl: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);

const text = (value: unknown) =>
  typeof value === "string" && value.trim() ? value.trim() : undefined;

const httpUrl = (value: unknown) => {
  const url = text(value);
  return url && /^https?:\/\//i.test(url) ? url : undefined;
};

function decodeEntities(value: string) {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function meta(html: string, property: string) {
  const pattern = new RegExp(
    `<meta[^>]+property=["']${property}["'][^>]+content=["']([^"']*)["']`,
    "i"
  );
  const value = pattern.exec(html)?.[1];
  return value ? decodeEntities(value) : undefined;
}

function nextEpisode(html: string): Record<string, unknown> | undefined {
  const match = /<script[^>]+id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i.exec(html);
  if (!match) return undefined;
  try {
    const data: unknown = JSON.parse(match[1]);
    const episode =
      isRecord(data) && isRecord(data.props) && isRecord(data.props.pageProps)
        ? data.props.pageProps.episode
        : undefined;
    return isRecord(episode) ? episode : undefined;
  } catch {
    return undefined;
  }
}

const picture = (value: unknown) => (isRecord(value) ? httpUrl(value.picUrl) : undefined);

/** 解析单集页面：优先读页面内嵌的单集数据，缺失时退回 Open Graph 标签。 */
export function parseEpisodePage(html: string): Episode {
  const episode = nextEpisode(html);
  if (episode?.payType && episode.payType !== "FREE")
    throw new Error("付费单集暂不支持添加");
  const podcast = isRecord(episode?.podcast) ? episode.podcast : undefined;
  const media = isRecord(episode?.media) ? episode.media : undefined;
  const audioUrl =
    httpUrl(isRecord(episode?.enclosure) ? episode.enclosure.url : undefined) ??
    httpUrl(isRecord(media?.source) ? media.source.url : undefined) ??
    httpUrl(meta(html, "og:audio"));
  const title = text(episode?.title) ?? text(meta(html, "og:title"));
  if (!audioUrl || !title) throw new Error("没有在页面中找到这期节目的音频，请确认链接是否正确");
  const cover = picture(episode?.image) ?? picture(podcast?.image) ?? httpUrl(meta(html, "og:image"));
  const podcastTitle = text(podcast?.title);
  return {
    title,
    audioUrl,
    ...(cover ? { cover } : {}),
    ...(podcastTitle ? { podcast: podcastTitle } : {}),
  };
}

async function fetchEpisode(fetch: Fetch, eid: string, signal: AbortSignal): Promise<Episode> {
  const response = await fetch(episodePageUrl(eid), { signal });
  if (response.status === 404) throw new Error("这期节目不存在或已下架");
  if (!response.ok) throw new Error(`读取小宇宙页面失败（HTTP ${response.status}）`);
  return parseEpisodePage(await response.text());
}

function readRef(ref: AudioRef) {
  const eid = typeof ref.eid === "string" ? ref.eid : "";
  if (!/^[0-9a-f]{24}$/i.test(eid)) throw new Error("缺少小宇宙单集信息，请重新添加");
  return eid;
}

export async function resolveXiaoyuzhouEpisode(
  fetch: Fetch,
  url: string,
  signal: AbortSignal
): Promise<SelectedAudioItem> {
  const eid = episodeIdFromUrl(url);
  if (!eid) throw new Error("请粘贴小宇宙单集链接");
  const episode = await fetchEpisode(fetch, eid, signal);
  return {
    title: episode.title,
    ...(episode.cover ? { cover: episode.cover } : {}),
    ...(episode.podcast ? { author: episode.podcast } : {}),
    url: episodePageUrl(eid),
    ref: { eid },
  };
}

export function createXiaoyuzhouInstance(fetch: Fetch): AudioInstance {
  return {
    matches: url => episodeIdFromUrl(url) !== null,
    resolveUrl: (url, signal) => resolveXiaoyuzhouEpisode(fetch, url, signal),
    // 音频地址随节目更新可能变化，每次播放前重新读取
    async getPlayback(ref, signal) {
      return { url: (await fetchEpisode(fetch, readRef(ref), signal)).audioUrl };
    },
  };
}
