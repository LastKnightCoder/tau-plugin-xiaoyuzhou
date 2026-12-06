import { definePlugin } from "@tau/plugins";
import { messages } from "./i18n";
import { XiaoyuzhouPicker } from "./picker";
import { createXiaoyuzhouInstance } from "./provider";
declare const __PLUGIN_META__: { id: string; name: string; version: string };

export default definePlugin({
  id: __PLUGIN_META__.id,
  name: __PLUGIN_META__.name,
  version: __PLUGIN_META__.version,
  i18n: messages,
  create: () => ({
    activate(context) {
      if (!context.audio) throw new Error("当前客户端不支持音频来源插件，请升级 Tau");
      context.audio.register({
        id: context.pluginId,
        name: context.i18n.t("provider.name"),
        picker: XiaoyuzhouPicker,
        create: () => createXiaoyuzhouInstance(context.fetch),
      });
    },
  }),
});
