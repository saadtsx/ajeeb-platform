import { expect, it } from "vitest";
import {
  mergeCustomerOrderListItems,
  isSameOrNewerTimestamp,
} from "./reconcile";

const delivered = {
  id: "a",
  orderNumber: "42",
  merchantId: "b",
  totalSar: 22,
  storeName: "Demo",
  createdAt: "2026-12-01T09:00:00Z",
  updatedAt: "2026-12-01T10:00:00.123456Z",
  status: "delivered",
  customerActionRequired: false,
};

it("keeps a delivered order when a slower refresh returns an older row", () => {
  const stale = {
    ...delivered,
    status: "out_for_delivery",
    customerActionRequired: true,
    updatedAt: "2026-12-01T09:58:00Z",
  };
  expect(mergeCustomerOrderListItems([delivered], [stale])).toEqual([
    delivered,
  ]);
});

it("compares PostgreSQL microseconds even across different UTC offsets", () => {
  expect(
    isSameOrNewerTimestamp(
      "2026-12-01T13:00:00.123455+03:00",
      delivered.updatedAt,
    ),
  ).toBe(false);
  expect(
    isSameOrNewerTimestamp(
      "2026-12-01T13:00:00.123457+03:00",
      delivered.updatedAt,
    ),
  ).toBe(true);
});
