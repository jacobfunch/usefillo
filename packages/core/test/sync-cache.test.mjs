import assert from "node:assert/strict";
import test from "node:test";
import { defineForm, syncCodeForm } from "../dist/index.js";

const form = defineForm({
  id: "contact", title: "Contact", pages: [{ id: "p1", blocks: [{ id: "name", kind: "short_text", label: "Name" }] }],
});

test("legacy handle mounts share pending lookups and read again after publication", async () => {
  const resolvers = [];
  const client = {
    key: "pk_test", baseUrl: "https://api.example.test",
    syncForm: () => new Promise((resolve) => resolvers.push(resolve)),
  };
  const old = syncCodeForm(client, form);
  assert.equal(syncCodeForm(client, form), old);
  const fresh = syncCodeForm(client, form, { bypassCache: true });
  assert.equal(resolvers.length, 2);
  resolvers[0]({ formId: "stable-form", definitionRevision: "before" });
  await old;
  assert.equal(syncCodeForm(client, form), fresh);
  resolvers[1]({ formId: "stable-form", definitionRevision: "after" });
  assert.equal((await fresh).definitionRevision, "after");
  const remount = syncCodeForm(client, form);
  assert.equal(resolvers.length, 3);
  resolvers[2]({ formId: "stable-form", accepting: false });
  assert.equal((await remount).accepting, false);
});

test("an installed page with an old saved handle must receive the latest questions", async () => {
  const old = { formId: "stale-id", slug: "old", status: "published", ts: Date.now() };
  const calls = [];
  const { mock } = await import("node:test");
  const storage = globalThis.localStorage;
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true, value: { getItem: mock.fn(() => JSON.stringify(old)) },
  });
  try {
    const client = {
      key: "pk_old", baseUrl: "https://api.example.test",
      syncForm: async (...args) => {
        calls.push(args);
        return { formId: "stable-id", canonical: true, resolvedSchema: form.schema, definitionRevision: "current" };
      },
    };
    const result = await syncCodeForm(client, form);
    assert.equal(calls.length, 1);
    assert.equal(globalThis.localStorage.getItem.mock.calls.length, 0);
    assert.equal(result.formId, "stable-id");
    assert.equal(result.resolvedSchema, form.schema);
  } finally {
    Object.defineProperty(globalThis, "localStorage", { configurable: true, value: storage });
  }
});
