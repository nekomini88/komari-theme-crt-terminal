import type { NodeBasicInfo } from "../contexts/NodeListContext";
import type { LiveData } from "../types/LiveData";
import { computeTrafficQuotaUsed } from "./trafficQuota";

export type CRTKpiAggregates = {
  cpu: number;
  cpuSamples: number;
  memory: number;
  disk: number;
  trafficPercent: number | null;
  onlineCount: number;
  totalCount: number;
  memUsed: number;
  memTotal: number;
  diskUsed: number;
  diskTotal: number;
  trafficTotal: number;
  quotaUsed: number;
  trafficLimit: number;
};

/**
 * Aggregate the home KPI rings over online nodes.
 * - Memory / disk are weighted by each online node's capacity.
 * - Traffic quota only includes online nodes with `traffic_limit > 0`, and
 *   follows each node's own accounting type (sum/max/min/up/down) so the KPI
 *   matches the node card. Unmetered nodes only contribute to `trafficTotal`.
 */
export function aggregateKpi(
  nodes: NodeBasicInfo[],
  liveData: LiveData | undefined,
  onlineSet: ReadonlySet<string>,
): CRTKpiAggregates {
  let cpuSum = 0;
  let cpuCount = 0;
  let memUsed = 0;
  let memTotal = 0;
  let diskUsed = 0;
  let diskTotal = 0;
  let trafficTotal = 0;
  let quotaUsed = 0;
  let trafficLimit = 0;
  let onlineCount = 0;

  for (const node of nodes) {
    if (!onlineSet.has(node.uuid)) continue;
    onlineCount += 1;
    const rec = liveData?.data?.[node.uuid];
    if (!rec) continue;
    const cpuUsage = Number(rec.cpu?.usage);
    if (Number.isFinite(cpuUsage)) {
      cpuSum += cpuUsage;
      cpuCount += 1;
    }
    if (node.mem_total > 0) {
      const used = Number(rec.ram?.used);
      if (Number.isFinite(used)) {
        memUsed += Math.max(0, used);
        memTotal += node.mem_total;
      }
    }
    if (node.disk_total > 0) {
      const used = Number(rec.disk?.used);
      if (Number.isFinite(used)) {
        diskUsed += Math.max(0, used);
        diskTotal += node.disk_total;
      }
    }
    const up = Number(rec.network?.totalUp) || 0;
    const down = Number(rec.network?.totalDown) || 0;
    trafficTotal += up + down;
    if (Number.isFinite(node.traffic_limit) && node.traffic_limit > 0) {
      quotaUsed += computeTrafficQuotaUsed(up, down, node.traffic_limit_type ?? "sum");
      trafficLimit += node.traffic_limit;
    }
  }

  return {
    cpu: cpuCount ? cpuSum / cpuCount : 0,
    cpuSamples: cpuCount,
    memory: memTotal > 0 ? (memUsed / memTotal) * 100 : 0,
    disk: diskTotal > 0 ? (diskUsed / diskTotal) * 100 : 0,
    trafficPercent: trafficLimit > 0 ? (quotaUsed / trafficLimit) * 100 : null,
    onlineCount,
    totalCount: nodes.length,
    memUsed,
    memTotal,
    diskUsed,
    diskTotal,
    trafficTotal,
    quotaUsed,
    trafficLimit,
  };
}
