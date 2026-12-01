import { definePlugin } from "@tau/plugins";
import { createXiaoyuzhouInstance } from "./provider";
declare const __PLUGIN_META__: { id: string; name: string; version: string };

export default definePlugin({
  id: __PLUGIN_META__.id,
  name: __PLUGIN_META__.name,
  version: __PLUGIN_META__.version,
  create: () => ({
    activate(context) {
      if (!context.audio) throw new Error("当前客户端不支持音频来源插件，请升级 Tau");
      context.audio.register({
        id: context.pluginId,
        name: "小宇宙",
        create: () => createXiaoyuzhouInstance(context.fetch),
      });
    },
  }),
});
