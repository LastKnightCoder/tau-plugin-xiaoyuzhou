import { expect, it, vi } from "vitest";
import { createXiaoyuzhouInstance, episodeIdFromUrl, parseEpisodePage } from "./provider";

const eid = "67591bfabdb9877a97fc764f";
const pageUrl = `https://www.xiaoyuzhoufm.com/episode/${eid}`;
const signal = () => new AbortController().signal;

const nextData = (episode: Record<string, unknown>) =>
  `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify({
    props: { pageProps: { episode } },
  })}</script>`;

const page = (episode: Record<string, unknown>, head = "") =>
  `<html><head>${head}</head><body>${nextData(episode)}</body></html>`;

it("只识别小宇宙单集链接，分享参数不影响识别", () => {
  expect(episodeIdFromUrl(`${pageUrl}?s=eyJ1IjoiNWUy`)).toBe(eid);
  expect(episodeIdFromUrl(`https://xiaoyuzhoufm.com/episode/${eid}/`)).toBe(eid);
  expect(episodeIdFromUrl("https://www.xiaoyuzhoufm.com/podcast/5e284e14418a84a04626b89f")).toBe(
    null
  );
  expect(episodeIdFromUrl(`https://xiaoyuzhoufm.com.evil.test/episode/${eid}`)).toBe(null);
  expect(episodeIdFromUrl("不是链接")).toBe(null);
});

it("从页面内嵌数据读出标题、单集封面、节目名与音频地址", () => {
  const episode = parseEpisodePage(
    page({
      title: "Ep. 77 40 is the new 20",
      payType: "FREE",
      enclosure: { url: "https://media.xyzcdn.net/a.m4a" },
      image: { picUrl: "https://image.xyzcdn.net/episode.jpg" },
      podcast: { title: "跨越职场边界", image: { picUrl: "https://image.xyzcdn.net/show.png" } },
    })
  );
  expect(episode).toEqual({
    title: "Ep. 77 40 is the new 20",
    audioUrl: "https://media.xyzcdn.net/a.m4a",
    cover: "https://image.xyzcdn.net/episode.jpg",
    podcast: "跨越职场边界",
  });
});

it("单集没有自己的封面时用节目封面；内嵌数据缺失时退回 Open Graph 标签", () => {
  expect(
    parseEpisodePage(
      page({
        title: "第一期",
        media: { source: { url: "https://media.xyzcdn.net/b.mp3" } },
        podcast: { image: { picUrl: "https://image.xyzcdn.net/show.png" } },
      })
    ).cover
  ).toBe("https://image.xyzcdn.net/show.png");
  expect(
    parseEpisodePage(
      '<meta property="og:title" content="A &amp; B"/>' +
        '<meta property="og:audio" content="https://media.xyzcdn.net/c.m4a"/>'
    )
  ).toEqual({ title: "A & B", audioUrl: "https://media.xyzcdn.net/c.m4a" });
});

it("付费单集与找不到音频的页面给出可读的失败原因", () => {
  expect(() =>
    parseEpisodePage(
      page({ title: "会员专享", payType: "PAY_EPISODE", enclosure: { url: "https://x/a.m4a" } })
    )
  ).toThrow("付费单集");
  expect(() => parseEpisodePage("<html></html>")).toThrow("没有在页面中找到");
});

it("引用只保存单集 ID，每次播放重新读取页面拿当前音频地址", async () => {
  const fetch = vi.fn(
    async () =>
      new Response(page({ title: "第二期", enclosure: { url: "https://media.xyzcdn.net/d.m4a" } }))
  );
  const instance = createXiaoyuzhouInstance(fetch as unknown as typeof globalThis.fetch);
  const resolved = await instance.resolveUrl!(`${pageUrl}?s=abc`, signal());
  expect(resolved.ref).toEqual({ eid });
  expect(await instance.getPlayback(resolved.ref, signal())).toEqual({
    url: "https://media.xyzcdn.net/d.m4a",
  });
  expect(fetch).toHaveBeenLastCalledWith(pageUrl, expect.anything());
});

it("节目下架时提示已下架", async () => {
  const fetch = vi.fn(async () => new Response("", { status: 404 }));
  const instance = createXiaoyuzhouInstance(fetch as unknown as typeof globalThis.fetch);
  await expect(instance.getPlayback({ eid }, signal())).rejects.toThrow("已下架");
});
