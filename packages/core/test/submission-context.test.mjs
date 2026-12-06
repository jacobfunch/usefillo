import assert from "node:assert/strict";
import test from "node:test";
import { createClient, createFormController, parseSubmissionContext } from "../dist/index.js";

const schema = {
  version: 1,
  title: "Support",
  settings: {},
  pages: [{ id: "support", blocks: [{ id: "message", kind: "short_text", label: "Message" }] }],
};

test("submission context keeps bounded primitive values without adding answer fields", async () => {
  const submissions = [];
  const form = createFormController({
    form: schema,
    formId: "fictional-support",
    context: { orderId: "order-a" },
    client: {
      startSession: async () => null,
      reportProgress() {},
      submit: async (_id, data, meta) => {
        submissions.push({ data, context: meta.context });
        return { ok: true, responseId: "fictional-response" };
      },
    },
  });
  form.setValue("message", "Please help");
  form.setContext({ context: { orderId: "order-b", retries: 2, subscribed: false, note: null } });
  await form.submit();
  assert.deepEqual(submissions, [{
    data: { message: "Please help" },
    context: { orderId: "order-b", retries: 2, subscribed: false, note: null },
  }]);
  form.destroy();
});

test("context rejects nested values, unsafe keys, oversized values and excessive keys", () => {
  for (const context of [
    null,
    [],
    { nested: {} },
    { values: [] },
    { value: Number.NaN },
    { value: Infinity },
    { value: "x".repeat(2049) },
    { constructor: "unsafe" },
    JSON.parse('{"__proto__":"unsafe"}'),
    Object.fromEntries(Array.from({ length: 21 }, (_, index) => [`key${index}`, index])),
    Object.fromEntries(Array.from({ length: 8 }, (_, index) => [`key${index}`, "界".repeat(1000)])),
  ]) {
    assert.equal(parseSubmissionContext(context).ok, false);
  }
  assert.deepEqual(parseSubmissionContext({ orderId: "a", absent: undefined }), {
    ok: true,
    context: { orderId: "a" },
  });
});

test("invalid context fails before the client sends a request", async () => {
  let requests = 0;
  const client = createClient({
    fetch: async () => {
      requests++;
      throw new Error("unexpected request");
    },
  });
  await assert.rejects(
    client.submit("fictional-support", {}, { context: { nested: {} } }),
    (error) => error.code === "invalid_context",
  );
  assert.equal(requests, 0);
});
