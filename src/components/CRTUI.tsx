import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Cpu, MemoryStick, HardDrive, Network } from "lucide-react";
import type { NodeBasicInfo } from "@/contexts/NodeListContext";
import type { LiveData } from "@/types/LiveData";
import { useNodeList } from "@/contexts/NodeListContext";
import { useLiveData } from "@/contexts/LiveDataContext";
import { formatBytes } from "@/utils/unitHelper";
import { computeTrafficQuotaUsed } from "@/utils/trafficQuota";
import { aggregateKpi } from "@/utils/crtMetrics";

export type RingTone = "gold" | "mint" | "lavender" | "coral";

function formatQuotaPercent(pct: number): string {
  const safe = Number.isFinite(pct) ? Math.max(0, pct) : 0;
  return `${safe < 10 ? safe.toFixed(1) : Math.round(safe)}%`;
}

function asciiWidth(size: number): number {
  return size >= 120 ? 26 : size >= 96 ? 20 : 14;
}

type RingGaugeProps = {
  value: number;
  label: string;
  display?: string;
  sublabel?: string;
  tone: RingTone;
  size?: number;
  loading?: boolean;
  hideLabel?: boolean;
};

/** CRT terminal gauge rendered as a monospace ASCII bar, e.g. [########............] 40%. */
export function RingGauge({
  value,
  label,
  display,
  sublabel,
  tone,
  size = 104,
  loading = false,
  hideLabel = false,
}: RingGaugeProps) {
  const width = asciiWidth(size);
  const safeValue = Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 0;
  const filled = loading || safeValue <= 0
    ? 0
    : Math.max(1, Math.min(width, Math.round((safeValue / 100) * width)));
  const shown = loading ? "—" : display ?? `${Math.round(safeValue)}%`;
  const long = shown.length > 6;
  const ariaLabel = [label, shown, sublabel && sublabel !== "—" ? sublabel : ""].filter(Boolean).join(": ");

  return (
    <div
      className={`crt-gauge crt-gauge-${tone} ${size >= 120 ? "is-lg" : size >= 96 ? "is-md" : "is-sm"}`}
      role="img"
      aria-label={ariaLabel}
    >
      {hideLabel ? (
        <div className={`crt-gauge-value crt-gauge-value-xl${long ? " is-long" : ""}`}>{shown}</div>
      ) : (
        <div className="crt-gauge-head">
          <span className="crt-gauge-label">{label}</span>
          <span className={`crt-gauge-value${long ? " is-long" : ""}`}>{shown}</span>
        </div>
      )}
      <div className="crt-gauge-bar" aria-hidden="true">
        <span className="crt-gauge-brk">[</span>
        <span className="crt-gauge-fill">{"#".repeat(filled)}</span>
        <span className="crt-gauge-empty">{".".repeat(width - filled)}</span>
        <span className="crt-gauge-brk">]</span>
      </div>
      {sublabel && <div className="crt-gauge-sub">{sublabel}</div>}
    </div>
  );
}

/** Overview KPI row: four terminal panels with ASCII resource bars. */
export function CRTKpiRings({
  nodes,
  liveData,
  onlineSet,
  loading = false,
  unavailable = false,
}: {
  nodes: NodeBasicInfo[];
  liveData: LiveData;
  onlineSet: ReadonlySet<string>;
  loading?: boolean;
  unavailable?: boolean;
}) {
  const { t } = useTranslation();
  const stats = useMemo(
    () => aggregateKpi(nodes, liveData, onlineSet),
    [nodes, liveData, onlineSet],
  );
  const pending = loading || unavailable;
  const dash = (value: string) => (pending ? "—" : value);
  const hasQuota = stats.trafficLimit > 0;
  const cpuSub = pending
    ? "—"
    : `${stats.onlineCount}/${stats.totalCount} ${t("nodeCard.online")}`;
  const trafficDisplay = pending || stats.onlineCount === 0
    ? "—"
    : hasQuota
      ? formatQuotaPercent(stats.trafficPercent ?? 0)
      : formatBytes(stats.trafficTotal);
  const trafficSub = pending || stats.onlineCount === 0
    ? "—"
    : hasQuota
      ? `${formatBytes(stats.quotaUsed)} / ${formatBytes(stats.trafficLimit)}`
      : "—";
  const cards = [
    {
      key: "cpu",
      tone: "gold" as const,
      icon: <Cpu size={16} />,
      title: "CPU",
      value: stats.cpu,
      display: dash(stats.cpuSamples > 0 ? `${Math.round(stats.cpu)}%` : "—"),
      sub: cpuSub,
    },
    {
      key: "memory",
      tone: "mint" as const,
      icon: <MemoryStick size={16} />,
      title: t("nodeCard.ram"),
      value: stats.memory,
      display: dash(stats.memTotal > 0 ? `${Math.round(stats.memory)}%` : "—"),
      sub: dash(stats.memTotal > 0 ? `${formatBytes(stats.memUsed)} / ${formatBytes(stats.memTotal)}` : "—"),
    },
    {
      key: "disk",
      tone: "lavender" as const,
      icon: <HardDrive size={16} />,
      title: t("nodeCard.disk"),
      value: stats.disk,
      display: dash(stats.diskTotal > 0 ? `${Math.round(stats.disk)}%` : "—"),
      sub: dash(stats.diskTotal > 0 ? `${formatBytes(stats.diskUsed)} / ${formatBytes(stats.diskTotal)}` : "—"),
    },
    {
      key: "traffic",
      tone: "coral" as const,
      icon: <Network size={16} />,
      title: t("nodeCard.totalTraffic"),
      value: stats.trafficPercent ?? 0,
      display: trafficDisplay,
      sub: trafficSub,
    },
  ];

  return (
    <section
      className={`crt-kpi-rings${pending ? " is-loading" : ""}`}
      aria-label={t("crt.resourceOverview")}
    >
      {cards.map((card, index) => (
        <article className={`crt-card crt-kpi-card tone-${card.tone}`} key={card.key}>
          <div className="crt-kpi-head">
            <span className={`crt-icon-chip chip-${card.tone}`} aria-hidden="true">
              {card.icon}
            </span>
            <h2 className="crt-kpi-title">{card.title}</h2>
            <span className="crt-kpi-index" aria-hidden="true">0{index + 1}</span>
          </div>
          <RingGauge
            value={card.value}
            label={card.title}
            display={card.display}
            sublabel={card.sub}
            tone={card.tone}
            size={104}
            loading={pending}
            hideLabel
          />
        </article>
      ))}
    </section>
  );
}

/** Compact three-line terminal gauges rendered inside each node card. */
export function CRTNodeGauges({
  cpu,
  memory,
  disk,
  loading = false,
  memoryDetail,
  diskDetail,
}: {
  cpu: number;
  memory: number;
  disk: number;
  loading?: boolean;
  memoryDetail?: string;
  diskDetail?: string;
}) {
  const { t } = useTranslation();
  return (
    <div className="crt-node-gauges">
      <div className="crt-node-gauge">
        <RingGauge value={cpu} label={t("admin.nodeDetail.cpu")} tone="gold" size={60} loading={loading} />
      </div>
      <div className="crt-node-gauge">
        <RingGauge
          value={memory}
          label={t("nodeCard.ram")}
          tone="mint"
          size={60}
          loading={loading}
          sublabel={!loading ? memoryDetail : undefined}
        />
      </div>
      <div className="crt-node-gauge">
        <RingGauge
          value={disk}
          label={t("nodeCard.disk")}
          tone="lavender"
          size={60}
          loading={loading}
          sublabel={!loading ? diskDetail : undefined}
        />
      </div>
    </div>
  );
}

/** Detail page: four terminal ASCII resource meters fed by the live record for one node. */
export function CRTDetailGauges({ uuid }: { uuid: string }) {
  const { t } = useTranslation();
  const { nodeList } = useNodeList();
  const { live_data } = useLiveData();
  const node = useMemo(
    () => nodeList?.find((n) => n.uuid === uuid),
    [nodeList, uuid],
  );
  const rec = live_data?.data?.data?.[uuid];
  const loading = !live_data;
  const memPct = node && node.mem_total > 0 && rec ? (rec.ram.used / node.mem_total) * 100 : 0;
  const diskPct = node && node.disk_total > 0 && rec ? (rec.disk.used / node.disk_total) * 100 : 0;
  const trafficUp = Number(rec?.network?.totalUp) || 0;
  const trafficDown = Number(rec?.network?.totalDown) || 0;
  const trafficTotal = trafficUp + trafficDown;
  const hasQuota = Boolean(node && Number.isFinite(node.traffic_limit) && node.traffic_limit > 0);
  const quotaUsed = hasQuota && node
    ? computeTrafficQuotaUsed(trafficUp, trafficDown, node.traffic_limit_type ?? "sum")
    : 0;
  const trafficPct = hasQuota && node ? (quotaUsed / node.traffic_limit) * 100 : null;
  const trafficSub = node && rec
    ? hasQuota && node
      ? `${formatBytes(quotaUsed)} / ${formatBytes(node.traffic_limit)}`
      : `↑ ${formatBytes(trafficUp)}  ↓ ${formatBytes(trafficDown)}`
    : undefined;

  return (
    <section className="crt-card crt-detail-gauges" aria-label={t("crt.nodeResourceUsage")}>
      <div className="crt-detail-gauge-item">
        <RingGauge
          value={rec?.cpu?.usage ?? 0}
          label="CPU"
          tone="gold"
          size={128}
          loading={loading || !rec}
        />
      </div>
      <div className="crt-detail-gauge-item">
        <RingGauge
          value={memPct}
          label={t("nodeCard.ram")}
          sublabel={node && rec ? `${formatBytes(rec.ram.used)} / ${formatBytes(node.mem_total)}` : undefined}
          tone="mint"
          size={128}
          loading={loading || !rec}
        />
      </div>
      <div className="crt-detail-gauge-item">
        <RingGauge
          value={diskPct}
          label={t("nodeCard.disk")}
          sublabel={node && rec ? `${formatBytes(rec.disk.used)} / ${formatBytes(node.disk_total)}` : undefined}
          tone="lavender"
          size={128}
          loading={loading || !rec}
        />
      </div>
      <div className="crt-detail-gauge-item">
        <RingGauge
          value={trafficPct ?? 0}
          label={t("nodeCard.totalTraffic")}
          display={trafficPct === null ? formatBytes(trafficTotal) : formatQuotaPercent(trafficPct)}
          sublabel={trafficSub}
          tone="coral"
          size={128}
          loading={loading || !rec}
        />
      </div>
    </section>
  );
}
