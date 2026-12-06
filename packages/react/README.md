<p align="center">
  <a href="https://fillo.so">
    <img src="https://fillo.so/brand/readme-banner.png" alt="Fillo — forms inside your product, with your UI." />
  </a>
</p>

<p align="center">
  <a href="https://fillo.so/docs">Docs</a> ·
  <a href="https://fillo.so/guides">Guides</a> ·
  <a href="https://fillo.so/examples">Examples</a> ·
  <a href="https://fillo.so/changelog">Changelog</a>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@usefillo/react"><img src="https://img.shields.io/npm/v/@usefillo/react" alt="npm version" /></a>
  <img src="https://img.shields.io/npm/l/@usefillo/react" alt="MIT license" />
</p>

React components and hooks for embedding [Fillo](https://fillo.so) forms **natively inside your product** — rendered in your own DOM, with your styles, on your route. No iframe.

```sh
npm i @usefillo/react
```

`react` and `react-dom` (18 or 19) are peer dependencies.

The default stylesheet inherits the host page's CSS `color-scheme` and font. If your theme provider only toggles a class or data attribute, pass its resolved mode as `theme={{ colorScheme: "light" | "dark" }}`. Use `"auto"` only for a deliberately system-driven page. A fixed hex `background` automatically selects a readable palette unless you explicitly choose one.

## Embed your form

Create or edit the form in Fillo or through your authorized agent. Publish it and copy its ID from Share.

```tsx
"use client";
import { FilloForm } from "@usefillo/react";
import "@usefillo/react/styles.css";

export function Support({ formId, orderId }: { formId: string; orderId: string }) {
  return <FilloForm formId={formId} context={{ orderId }} />;
}
```

New questions load from the published definition. Use `context` for app-supplied response metadata and `initialData` for prefilled answers. See [editing and migration](https://fillo.so/docs/authoring) for existing JSX and schema-sync placements.

## Style it with your own classes

```tsx
<FilloForm
  formId={formId}
  appearance={{
    theme: { primary: "#4f46e5", radius: "12px" },
    classNames: {
      control: "rounded-xl border-zinc-200 data-[invalid]:border-red-400",
      option: "rounded-lg border p-3 data-[selected]:border-indigo-600",
      button: (s) => (s.variant === "primary" ? "bg-indigo-600 text-white" : ""),
    },
    fields: { nps: { control: "grid grid-cols-11 gap-1" } },
  }}
/>
```

Every rendered part carries a named slot and state attributes
(`data-invalid`, `data-selected`, …), and the default stylesheet is
cascade-layered so your utilities always win. Styling contract:
[fillo.so/docs/styling](https://fillo.so/docs/styling).

## Go fully headless

Every part is replaceable — and every embed method is free:

- `components` / `customComponents` — swap any field kind for your own
- `<FilloProvider>` + `<FormField>` / `useField()` — your layout, Fillo's engine
- `useFilloController()` — the bare engine for total control

For a headless form with human verification, `useFillo().challenge` provides the published site key and bridge URL for your widget. Pass `getChallengeToken` and `onChallengeFailed` to `FilloProvider` to supply the current token and reset it when verification fails.

Headless guide: [fillo.so/docs/custom-ui](https://fillo.so/docs/custom-ui).

## Links

- **Docs:** [fillo.so/docs](https://fillo.so/docs)
- **Authoring guide:** [fillo.so/docs/authoring](https://fillo.so/docs/authoring)
- **Website:** [fillo.so](https://fillo.so)

MIT licensed.
