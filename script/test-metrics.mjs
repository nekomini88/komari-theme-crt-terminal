import assert from "node:assert/strict";
import { build } from "esbuild";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import i18next from "i18next";
import { initReactI18next } from "react-i18next";

const dir = await mkdtemp(path.join(tmpdir(), "crt-metrics-"));
const outfile = path.join(dir, "crtMetrics.mjs");
const uiDir = await mkdtemp(path.join(process.cwd(), ".tmp-crt-ui-"));
const uiOutfile = path.join(uiDir, "PriceTags.mjs");
try {
  await build({
    entryPoints: ["src/utils/crtMetrics.ts"],
    bundle: true,
    format: "esm",
    platform: "node",
    outfile,
    logLevel: "silent",
  });
  const { aggregateKpi } = await import(pathToFileURL(outfile).href);
  const B = 1024 ** 3;
  const nodes = [
    { uuid: "metered", mem_total: 8 * B, disk_total: 100 * B, traffic_limit: 1000 * B, traffic_limit_type: "max" },
    { uuid: "sum", mem_total: 8 * B, disk_total: 100 * B, traffic_limit: 200 * B, traffic_limit_type: "sum" },
    { uuid: "unmetered", mem_total: 4 * B, disk_total: 50 * B, traffic_limit: 0, traffic_limit_type: undefined },
    { uuid: "offline", mem_total: 4 * B, disk_total: 50 * B, traffic_limit: 100 * B, traffic_limit_type: "sum" },
  ];
  const records = {
    metered: { cpu: { usage: 2 }, ram: { used: 2 * B }, disk: { used: 50 * B }, network: { totalUp: 100 * B, totalDown: 40 * B } },
    sum: { cpu: { usage: 12 }, ram: { used: 6 * B }, disk: { used: 25 * B }, network: { totalUp: 40 * B, totalDown: 60 * B } },
    unmetered: { cpu: { usage: 28 }, ram: { used: 2 * B }, disk: { used: 5 * B }, network: { totalUp: 500 * B, totalDown: 500 * B } },
    offline: { cpu: { usage: 99 }, ram: { used: 4 * B }, disk: { used: 50 * B }, network: { totalUp: 900 * B, totalDown: 900 * B } },
  };
  const live = { online: ["metered", "sum", "unmetered"], data: records };

  // 1. Online-only aggregation, weighted memory/disk, CPU average.
  const r = aggregateKpi(nodes, live, new Set(live.online));
  assert.equal(r.onlineCount, 3);
  assert.equal(r.totalCount, 4);
  assert.equal(r.cpuSamples, 3);
  assert.ok(Math.abs(r.cpu - (2 + 12 + 28) / 3) < 1e-9);
  assert.equal(r.memUsed, 10 * B);
  assert.equal(r.memTotal, 20 * B);
  assert.equal(r.memory, 50);
  assert.equal(r.diskUsed, 80 * B);
  assert.equal(r.diskTotal, 250 * B);
  assert.equal(r.disk, 32);

  // 2. Quota follows per-node type: max(100,40)=100, sum=100 -> 200 / 1200.
  assert.equal(r.quotaUsed, 200 * B);
  assert.equal(r.trafficLimit, 1200 * B);
  assert.ok(Math.abs(r.trafficPercent - (200 / 1200) * 100) < 1e-9);
  assert.notEqual(r.trafficPercent, ((140 + 100 + 1000) / 1200) * 100);

  // 3. Unmetered nodes contribute to cumulative traffic only, not the quota.
  assert.equal(r.trafficTotal, 1240 * B);

  // 4. No metered online node -> null quota, cumulative traffic retained.
  const r2 = aggregateKpi([nodes[2]], { online: ["unmetered"], data: records }, new Set(["unmetered"]));
  assert.equal(r2.trafficLimit, 0);
  assert.equal(r2.trafficPercent, null);
  assert.equal(r2.quotaUsed, 0);
  assert.equal(r2.trafficTotal, 1000 * B);

  // 5. No samples -> zeros, no NaN, no traffic quota percentage.
  const r3 = aggregateKpi([nodes[0]], { online: [], data: {} }, new Set());
  assert.equal(r3.cpuSamples, 0);
  assert.equal(r3.cpu, 0);
  assert.equal(r3.memory, 0);
  assert.equal(r3.disk, 0);
  assert.equal(r3.trafficPercent, null);
  assert.ok(Number.isFinite(r3.cpu));

  // 6. PriceTags renders IP badges even for free (price=0) nodes.
  await i18next.use(initReactI18next).init({
    lng: "zh_CN",
    resources: {
      zh_CN: {
        translation: {
          common: {
            free: "免费", monthly: "月", annual: "年", expired: "已过期",
            expired_in: "余{{days}}天", long_term: "长期", once: "一次性",
            semi_annual: "半年", quarterly: "季", triennial: "三年",
            quinquennial: "五年", biennial: "两年",
          },
          nodeCard: { time_day: "天" },
        },
      },
    },
  });
  await build({
    entryPoints: ["src/components/PriceTags.tsx"],
    bundle: true,
    format: "esm",
    platform: "node",
    outfile: uiOutfile,
    jsx: "automatic",
    logLevel: "silent",
    external: ["react", "react-dom", "react-i18next", "@radix-ui/themes"],
  });
  const PriceTags = (await import(pathToFileURL(uiOutfile).href)).default;
  const freeMarkup = renderToStaticMarkup(
    React.createElement(PriceTags, { price: 0, tags: "", ip4: "203.0.113.1", ip6: "2001:db8::1" }),
  );
  const paidMarkup = renderToStaticMarkup(
    React.createElement(PriceTags, { price: 10, tags: "", ip4: "203.0.113.1", ip6: "2001:db8::1" }),
  );
  assert.ok(freeMarkup.includes("V4") && freeMarkup.includes("V6"), "free node keeps V4/V6 badges");
  assert.ok(paidMarkup.includes("V4") && paidMarkup.includes("V6"), "paid node shows V4/V6 badges");

  // 7. Compact metadata: price + expiry inline, V4/V6 preserved, expiry warning classes, free node clean.
  const far = Date.now() + 200 * 24 * 60 * 60 * 1000;
  const compactPaid = renderToStaticMarkup(
    React.createElement(PriceTags, { price: 10, currency: "$", billing_cycle: 365, tags: "", ip4: "203.0.113.1", ip6: "2001:db8::1", compact: true, expired_at: far }),
  );
  assert.ok(compactPaid.includes("km-price-tags-compact"), "compact wrapper class");
  assert.ok(compactPaid.includes("$10/年") && compactPaid.includes("crt-node-meta"), "compact price text");
  assert.ok(compactPaid.includes("V4") && compactPaid.includes("V6"), "compact keeps V4/V6 badges");
  const compactSoon = renderToStaticMarkup(
    React.createElement(PriceTags, { price: 10, currency: "$", billing_cycle: 365, tags: "", compact: true, expired_at: Date.now() + 5 * 24 * 60 * 60 * 1000 }),
  );
  assert.ok(compactSoon.includes("crt-node-expiry") && compactSoon.includes("is-danger"), "expiring soon keeps warning color");
  const compactFree = renderToStaticMarkup(
    React.createElement(PriceTags, { price: 0, tags: "", ip4: "203.0.113.1", ip6: "2001:db8::1", compact: true }),
  );
  assert.ok(compactFree.includes("V4") && compactFree.includes("V6") && !compactFree.includes("crt-node-meta"), "compact free node keeps IP badges without price meta");
  console.log("crtMetrics tests: 7 groups passed");
} finally {
  await rm(dir, { recursive: true, force: true });
  await rm(uiDir, { recursive: true, force: true });
}
