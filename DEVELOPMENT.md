# 开发与发布

当前依赖、平台边界与验证步骤见 [兼容性说明](COMPATIBILITY.md)。

需要 Node.js 22 或更高版本，以及 pnpm 11.9.0。SDK 使用 `@tau/plugins` 到 `@xiongtao.xt/tau-plugins@0.68.0` 的公开别名，不依赖 Tau 主仓库或本机目录。

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm build
```

构建生成 `dist/xiaoyuzhou-<版本>.zip`。SDK、React 和 UI 由客户端提供，构建时保持 external。测试使用手写的页面片段，不访问网络。

插件 ID 为 `xiaoyuzhou`，与已保存音频的来源类型一致，不要更改。`src/provider.ts` 读取单集页面 `https://www.xiaoyuzhoufm.com/episode/<eid>` 内嵌的 `__NEXT_DATA__`，取标题、封面、节目名与 `enclosure.url`，缺失时退回 Open Graph 标签。音频引用只保存 `eid`，播放地址每次重新读取页面获得。

更新时同步修改 `package.json`、`manifest.json` 和 `CHANGELOG.md`，提交后推送同版本标签，GitHub Actions 会测试、构建并发布 ZIP 到 GitHub Release。
