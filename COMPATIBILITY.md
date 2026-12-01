# 兼容性与开发验证

当前依赖 SDK 0.68.0、UI 0.7.1；插件版本与最低客户端版本以 manifest.json 为准。使用格式 3，仅声明 desktop。

## 平台边界

依赖 `context.audio` 音频提供方，移动宿主尚未接入。跨端能力以[官方 API 支持矩阵](https://github.com/LastKnightCoder/tau-plugin-template/blob/main/docs/portability.md)为准。

## 验证与发布

1. 使用正式 npm 依赖与仓库锁文件执行 `pnpm install --frozen-lockfile`，不注入本地 SDK。
2. 执行 `pnpm test`，再执行 `pnpm build`。
3. 作者客户端行为验收覆盖启用、在编辑器与白板添加单集、播放与续播、停用；构建或单测通过不等于已完成这些验收。
4. 发布时提高 package.json 与 manifest.json 版本，使用新 tag；不覆盖旧版本。
