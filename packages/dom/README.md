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
  <a href="https://www.npmjs.com/package/@usefillo/dom"><img src="https://img.shields.io/npm/v/@usefillo/dom" alt="npm version" /></a>
  <img src="https://img.shields.io/npm/l/@usefillo/dom" alt="MIT license" />
</p>

Framework-agnostic DOM renderer, web component, and standalone browser bundle for [Fillo](https://fillo.so) — forms that render **inside your own product**, no iframe. Use it with Vue, Svelte, Astro, or plain browser JavaScript.

```sh
npm i @usefillo/dom
```

```ts
import { renderForm } from "@usefillo/dom";
import "@usefillo/dom/styles.css"; // optional default theme — or bring your own

renderForm("#fillo-form", {
  formId: "cust-feedback",
  onSubmitted: (id) => console.log("response", id),
});
```

Get the actual ID from Share on a published form. Mount the renderer after the element exists and call the returned instance’s `destroy()` method on unmount. Set `context` to attach scalar app values to a submission, or `initialData` to prefill a declared answer. Native placements load the published Fillo definition.

For a page without a build step:

```html
<div id="fillo-form"></div>
<script src="https://unpkg.com/@usefillo/dom/dist/standalone.global.js"></script>
<script>
  Fillo.renderForm("#fillo-form", { formId: "your-published-form-id" });
</script>
```

## Links

- **Docs:** [fillo.so/docs](https://fillo.so/docs)
- **Website:** [fillo.so](https://fillo.so)

MIT licensed.
