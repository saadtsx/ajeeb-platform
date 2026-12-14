import { randomUUID } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import postgres from "postgres";
import { expect, it } from "vitest";
import { checkoutRequestFingerprint } from "../cart/checkout-fingerprint";
import { mergeCustomerOrderListItems } from "./reconcile";

const url = process.env.AJEEB_TEST_DATABASE_URL;
const explicit = process.env.npm_lifecycle_event === "test:orders";
const size = 500;
const uuid = (n: number) =>
  "00000000-0000-4000-8000-" + String(n).padStart(12, "0");

it.skipIf(!url && !explicit)(
  "matches checkout identities and recovers missed deliveries over PostgreSQL",
  async () => {
    if (!url || !["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
      throw Error("Set AJEEB_TEST_DATABASE_URL to a local test database");
    }
    const sql = postgres(url, { max: 1 });
    const listener = postgres(url);
    const channel = "ajeeb_" + randomUUID().replaceAll("-", "");
    const start = new Date();
    const received: { id: string; status: string; updatedAt: string }[] = [];
    try {
      // Only load this pure SQL function. Leave public tables and user accounts untouched.
      const schema = readFileSync("supabase/LIVE_SCHEMA_REFERENCE.sql", "utf8");
      const fn = schema.match(
        /CREATE OR REPLACE FUNCTION public\.checkout_request_fingerprint\([\s\S]*?\$function\$\s*;/,
      )?.[0];
      if (!fn) throw Error("Missing checkout SQL");
      await sql.unsafe(
        fn.replace(
          "public.checkout_request_fingerprint",
          "pg_temp.checkout_request_fingerprint",
        ),
      );
      const carts = Array.from({ length: size }, (_, i) => ({
        merchantId: uuid(i % 17),
        addressId: uuid(1000 + i),
        items: [3, 1, 3, 2].map((n, j) => ({
          productId: uuid(100 + n),
          quantity: ((i + j) % 7) + 1,
        })),
      }));
      const inputs = carts.map((c) => ({
        merchant: c.merchantId,
        address: c.addressId,
        items: c.items.map((item) => ({
          product_id: item.productId,
          quantity: item.quantity,
        })),
      }));
      const values = await sql`select pg_temp.checkout_request_fingerprint(
      (cart->>'merchant')::uuid, (cart->>'address')::uuid, cart->'items') as fingerprint
      from jsonb_array_elements(${sql.json(inputs)}::jsonb) with ordinality as t(cart,idx) order by idx`;
      expect(values.map((v) => v.fingerprint)).toEqual(
        carts.map(checkoutRequestFingerprint),
      );

      await sql`create temporary table replay_orders (id text primary key, status text, stamp timestamptz)`;
      await sql`insert into replay_orders select i::text, 'pending', clock_timestamp() from generate_series(1,${size}) i`;
      const subscribe = () =>
        listener.listen(channel, (payload) =>
          received.push(JSON.parse(payload)),
        );
      const subscription = await subscribe();
      async function advance(status: string) {
        await sql`with changed as (update replay_orders set status=${status}, stamp=clock_timestamp()
        returning id,status,stamp)
        select pg_notify(${channel}, json_build_object('id',id,'status',status,'updatedAt',stamp)::text)
        from changed`;
      }
      await advance("accepted");
      await expect.poll(() => received.length, { timeout: 5000 }).toBe(size);
      await subscription.unlisten();
      await advance("out_for_delivery");
      expect(received).toHaveLength(size);
      await subscribe();
      const snapshot =
        await sql`select id,status,to_char(stamp at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as "updatedAt" from replay_orders`;
      const item = (row: {
        id: string;
        status: string;
        updatedAt: string;
      }) => ({
        ...row,
        orderNumber: row.id,
        totalSar: 20,
        storeName: "Test",
        merchantId: uuid(1),
        createdAt: start.toISOString(),
      });
      const initial = received.map(item);
      const restored = mergeCustomerOrderListItems(
        initial,
        snapshot.map((r) =>
          item({
            id: r.id,
            status: r.status,
            updatedAt: r.updatedAt,
          }),
        ),
      );
      expect(
        restored.filter((r) => r.status === "out_for_delivery"),
      ).toHaveLength(size);
      await advance("delivered");
      await expect
        .poll(() => received.length, { timeout: 5000 })
        .toBe(size * 2);
      const delivered = received.slice(size).map(item);
      const final = mergeCustomerOrderListItems(restored, [
        ...delivered,
        ...delivered,
        ...initial,
      ]);
      expect(final).toHaveLength(size);
      expect(final.filter((r) => r.status === "delivered")).toHaveLength(size);
      const [version] = await sql`show server_version`;
      const report = {
        startedUTC: start.toISOString(),
        finishedUTC: new Date().toISOString(),
        postgres: version.server_version,
        transport: "local PostgreSQL LISTEN/NOTIFY",
        synthetic: true,
        checkoutMatches: values.length,
        notificationsReceived: received.length,
        missedWhileDisconnected: size,
        recoveredFromQuery: restored.length,
        duplicateRowsReplayed: delivered.length,
        staleRowsReplayed: initial.length,
        finalDelivered: final.length,
      };
      console.log(report);
      if (process.env.AJEEB_REPORT)
        writeFileSync(
          process.env.AJEEB_REPORT,
          JSON.stringify(report, null, 2) + "\n",
        );
    } finally {
      await Promise.all([sql.end(), listener.end()]);
    }
  },
  20000,
);
