import { useEffect, useRef, useState } from "react";
import { Button, Input } from "@tau/ui";
import { useI18n, type AudioPickerProps, type SelectedAudioItem } from "@tau/plugins";
import { messages } from "./i18n";
import { episodeIdFromUrl, resolveXiaoyuzhouEpisode } from "./provider";

export function XiaoyuzhouPicker({
  context,
  initialUrl = "",
  embedded = false,
  setLocked,
  onConfirm,
  onCancel,
}: AudioPickerProps) {
  const { t } = useI18n(messages);
  const [url, setUrl] = useState(initialUrl);
  const [analyzing, setAnalyzing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resolved, setResolved] = useState<SelectedAudioItem | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setLocked?.(analyzing || submitting);
  }, [analyzing, submitting, setLocked]);

  useEffect(
    () => () => {
      abortRef.current?.abort();
    },
    []
  );

  const reset = () => {
    abortRef.current?.abort();
    setResolved(null);
    setError(null);
  };

  const analyze = async () => {
    const trimmed = url.trim();
    if (!trimmed) {
      setError(t("picker.empty"));
      return;
    }
    if (!episodeIdFromUrl(trimmed)) {
      setError(t("picker.invalid"));
      return;
    }
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setAnalyzing(true);
    setError(null);
    try {
      const item = await resolveXiaoyuzhouEpisode(context.fetch, trimmed, controller.signal);
      if (controller.signal.aborted) return;
      setResolved(item);
    } catch (caught) {
      if (controller.signal.aborted) return;
      setError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      if (!controller.signal.aborted) setAnalyzing(false);
    }
  };

  const confirm = async () => {
    if (!resolved) return;
    setSubmitting(true);
    setError(null);
    try {
      await onConfirm({ items: [resolved] });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      setSubmitting(false);
    }
  };

  if (resolved) {
    return (
      <div className="flex flex-col gap-3.5">
        <div className="border-line-1 bg-surface-subtle rounded-tau-md flex items-center gap-3 border p-2.5">
          {resolved.cover && (
            <img
              src={resolved.cover}
              alt={resolved.title}
              referrerPolicy="no-referrer"
              className="rounded-tau-sm size-14 shrink-0 object-cover"
            />
          )}
          <div className="min-w-0 flex-1">
            <div className="text-tau-body text-ink-1 truncate font-semibold" title={resolved.title}>
              {resolved.title}
            </div>
            <div className="text-tau-sm text-ink-3 truncate">
              {resolved.author ?? t("provider.name")}
            </div>
          </div>
        </div>
        {error && (
          <p
            role="alert"
            className="bg-danger-soft text-danger text-tau-meta rounded-tau-sm px-3.5 py-2.5"
          >
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2 pt-1">
          <Button variant="secondary" size="sm" disabled={submitting} onClick={reset}>
            {t("picker.back")}
          </Button>
          <Button
            variant="primary"
            size="sm"
            loading={submitting}
            loadingText={t("picker.submitting")}
            onClick={() => void confirm()}
          >
            {t("picker.confirm")}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3.5">
      <label className="flex flex-col gap-1.5">
        <span className="flex items-center gap-2">
          <span className="text-ink-2 text-[12px]">{t("picker.urlLabel")}</span>
          <span className="text-ink-3 text-[11.5px]">{t("picker.urlHint")}</span>
        </span>
        <Input
          data-autofocus
          type="url"
          value={url}
          onChange={event => {
            setUrl(event.target.value);
            setError(null);
          }}
          placeholder={t("picker.urlPlaceholder")}
          disabled={analyzing}
          onKeyDown={event => {
            if (event.key === "Enter" && !analyzing && url.trim()) void analyze();
          }}
        />
      </label>
      {error && (
        <p
          role="alert"
          className="bg-danger-soft text-danger text-tau-meta rounded-tau-sm px-3.5 py-2.5"
        >
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2 pt-1">
        {!embedded && (
          <Button variant="secondary" size="sm" disabled={analyzing} onClick={onCancel}>
            {t("picker.cancel")}
          </Button>
        )}
        <Button
          variant="primary"
          size="sm"
          loading={analyzing}
          loadingText={t("picker.analyzing")}
          disabled={!url.trim()}
          onClick={() => void analyze()}
        >
          {t("picker.analyze")}
        </Button>
      </div>
    </div>
  );
}
