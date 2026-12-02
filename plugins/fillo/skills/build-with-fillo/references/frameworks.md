# Framework integration

Start with the ID of an existing published form. Install the package with the application's package manager. Keep a compatible installed version when it supports the requested API.

## React and Next.js

```tsx
"use client";
import { FilloForm } from "@usefillo/react";
import "@usefillo/react/styles.css";

export function SupportForm({ formId, orderId }: { formId: string; orderId: string }) {
  return <FilloForm formId={formId} context={{ orderId }} />;
}
```

Use the ID returned by Fillo. Keep reusable placement data such as an order ID in `context`. Use `initialData` to prefill a declared answer. Theme tokens, scoped CSS, and `appearance` can match the host; `components` replaces built-in field renderers and `customComponents` supplies named custom fields. Ship a new component to every placement before publishing a question that references it. A bespoke layout must accommodate newly published fields.

## DOM, Vue, Svelte, and Astro

```ts
import { renderForm } from "@usefillo/dom";
import "@usefillo/dom/styles.css";

const form = renderForm(container, { formId, context: { orderId } });
```

Mount after the DOM exists. Destroy the mounted instance during component cleanup. The browser bundle and custom element are documented in [the embed guide](https://fillo.so/docs/embed).

Use the app's typography, tokens, focus styling and spacing. Verify every supported color scheme. Leave the optional Fillo stylesheet out if the host supplies all styles. Local schema fixtures can use explicit render-only mode for component development.
