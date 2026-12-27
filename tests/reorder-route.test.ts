import assert from "node:assert/strict";
import test from "node:test";
import { createOrderPlan, handleReorderPost, OrderConflict } from "../lib/admin-reorder";
import { reorderSchema } from "../lib/schemas";
import { readSavedOrder } from "../lib/admin-client";

test("malformed reorder JSON returns the invalid-payload 422 without starting a transaction", async () => {
  let transactionCalls = 0;
  const response = await handleReorderPost(
    {
      json: async () => {
        throw new SyntaxError("Unexpected end of JSON input");
      },
    },
    {
      authorize: async () => null,
      commit: async () => {
        transactionCalls += 1;
        return [];
      },
      revalidate: () => {},
    },
  );

  assert.equal(response.status, 422);
  assert.deepEqual(await response.json(), { error: "参数无效" });
  assert.equal(transactionCalls, 0);
});

const base = ["a", "b", "c"].map((id, order) => ({ id, order, featured: false }));
const moved = [base[1], base[0], base[2]].map((item, order) => ({ ...item, order }));
const flagged = base.map((item) => ({ ...item, featured: item.id === "c" }));

test("reordering keeps independent featured edits and updates only moved rows", () => {
  const { items, updates } = createOrderPlan(moved, base, flagged);
  assert.deepEqual(items[2], flagged[2]);
  assert.deepEqual(updates, [{ id: "b", data: { order: 0 } }, { id: "a", data: { order: 1 } }]);
  const retry = createOrderPlan(moved, base, items);
  assert.deepEqual(retry.updates, []);
});

test("a feature-only save respects a newer order and never renumbers legacy ties", () => {
  const current = moved.map((item) => ({ ...item, order: 0 }));
  const { items, updates } = createOrderPlan(flagged, base, current);
  assert.deepEqual(items.map((row) => row.id), ["b", "a", "c"]);
  assert.deepEqual(updates, [{ id: "c", data: { featured: true } }]);
});

test("an overlapping reorder, additions or removals conflict without saving stale data", async () => {
  assert.throws(() => createOrderPlan(moved, base, [...base].reverse()), OrderConflict);
  assert.throws(() => createOrderPlan(moved, base, base.slice(1)), OrderConflict);
  assert.throws(() => createOrderPlan(moved, base, [...base, { ...base[0], id: "d" }]), OrderConflict);
  assert.equal(reorderSchema.safeParse({ items: moved, previous: base.slice(0, 2) }).success, false);
  let invalidated = false;
  const res = await handleReorderPost({ json: async () => ({ items: moved, previous: base }) }, {
    authorize: async () => null, commit: async () => { throw new OrderConflict(); },
    revalidate: () => { invalidated = true; },
  });
  assert.equal(res.status, 409);
  assert.equal(invalidated, false);
});

test("the order receipt must include every requested ID and a usable sequence", async () => {
  const read = (items: unknown) => readSavedOrder(Response.json({ success: true, items }), base);
  assert.deepEqual(await read(moved), moved);
  for (const invalid of [undefined, null, [], moved.slice(1), [...base.slice(1), base[1]],
    base.map((item) => ({ ...item, id: "other" })), base.map((item) => ({ ...item, featured: "no" }))]) {
    await assert.rejects(read(invalid), /未能确认/);
  }
});
