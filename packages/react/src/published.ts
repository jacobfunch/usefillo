import { FilloError, type FilloClient, type PublishedForm } from "@usefillo/core";
import { useCallback, useEffect, useRef, useState } from "react";

export function usePublishedForm(
  client: FilloClient | undefined,
  target: string | undefined,
  loadOnMount: boolean,
  onError?: (error: FilloError) => void,
) {
  type Snapshot = { target: string; client: FilloClient } & (
    | { form: PublishedForm; error?: undefined }
    | { error: FilloError; form?: undefined }
  );
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const generation = useRef(0);
  const onErrorRef = useRef(onError);
  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  const refresh = useCallback(async () => {
    if (!client || !target) return;
    const request = ++generation.current;
    const published = await client.getForm(target);
    if (request === generation.current) setSnapshot({ client, target, form: published });
  }, [client, target]);

  useEffect(() => {
    setSnapshot(null);
    let active = true;
    if (loadOnMount && client && target) {
      void refresh().catch((cause: unknown) => {
        if (!active) return;
        const error = cause instanceof FilloError ? cause : new FilloError("This form could not be loaded.", 0);
        setSnapshot({ client, target, error });
        onErrorRef.current?.(error);
      });
    }
    return () => {
      active = false;
      generation.current += 1;
    };
  }, [client, target, loadOnMount, refresh]);

  const current = snapshot?.target === target && snapshot?.client === client ? snapshot : null;
  const published = current?.form;
  const origin = client?.baseUrl || globalThis.location?.origin;
  const storageSettingsUrl = published?.uploadsAvailable === false && origin
    ? `${origin}/forms/${encodeURIComponent(published.id)}/settings#file-storage`
    : undefined;
  return { published, loadError: current?.error, refresh, storageSettingsUrl };
}
