import {
  Callout,
  Flex,
  Text,
  Popover,
  IconButton,
  Switch,
} from "@radix-ui/themes";
import { useTranslation } from "react-i18next";
import React, { useCallback, useEffect, useMemo, Suspense } from "react";
// 代码块与节点列表请求并行加载：模块求值时就开始拉，节点数据到时多半已经就绪
const loadNodeDisplay = () => import("../components/NodeDisplay");
const NodeDisplay = React.lazy(loadNodeDisplay);
void loadNodeDisplay();
import { formatBytes, formatSpeed } from "@/utils/unitHelper";
import { useLiveData, useLiveDataMeta } from "../contexts/LiveDataContext";
import { useNodeList } from "@/contexts/NodeListContext";
import Loading from "@/components/loading";
import { Settings } from "lucide-react";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import type { LiveData } from "@/types/LiveData";
import { MOTION_DURATION } from "@/lib/motion";
import { AnimatedNumber, Collapse } from "@/components/motion";
import { Skeletonize, skeletonText } from "@/components/ui/skeleton";
import { CRTKpiRings } from "@/components/CRTUI";



const EMPTY_LIVE_DATA: LiveData = { online: [], data: {} };

const STATUS_CARD_VISIBILITY_DEFAULTS = {
  currentTime: true,
  currentOnline: true,
  trafficOverview: true,
  networkSpeed: true,
};

type StatusCardKey = keyof typeof STATUS_CARD_VISIBILITY_DEFAULTS;

/** 错误提示收起前的停留时间：轮询每次先清空 error 再请求，避免提示条每 5 秒开合一次 */
const ERROR_LINGER_MS = 1500;

const Index = () => {
  const [t] = useTranslation();
  const { live_data, showCallout } = useLiveData();
  const { nodeList, isLoading, error, refresh } = useNodeList();
  // 节点列表未到：卡片区用占位卡片的骨架；live 未到（且还没判定连接失败）：数值用小骨架
  const listLoading = isLoading && !nodeList;
  const liveLoading = live_data === null && showCallout;
  const statsLoading = listLoading || liveLoading;
  const liveUnavailable = live_data === null && !showCallout;
  const [shownError, setShownError] = React.useState<string | null>(error);
  if (error && error !== shownError) setShownError(error);
  useEffect(() => {
    if (error || !shownError) return;
    const id = window.setTimeout(() => setShownError(null), ERROR_LINGER_MS);
    return () => window.clearTimeout(id);
  }, [error, shownError]);
  const liveData = live_data?.data ?? EMPTY_LIVE_DATA;
  const onlineSet = useMemo(
    () => new Set(liveData.online),
    [liveData.online],
  );
  const [statusCardsVisibility, setStatusCardsVisibility] = useLocalStorage<
    Record<StatusCardKey, boolean>
  >("statusCardsVisibility", STATUS_CARD_VISIBILITY_DEFAULTS);

  const summaryStats = useMemo(() => {
    let totalUp = 0;
    let totalDown = 0;
    let speedUp = 0;
    let speedDown = 0;

    for (const node of nodeList ?? []) {
      if (!onlineSet.has(node.uuid)) continue;

      const record = liveData.data[node.uuid];
      if (!record) continue;

      totalUp += record.network.totalUp || 0;
      totalDown += record.network.totalDown || 0;
      speedUp += record.network.up || 0;
      speedDown += record.network.down || 0;
    }

    return {
      trafficText: `↑ ${formatBytes(totalUp)} / ↓ ${formatBytes(totalDown)}`,
      speedText: `↑ ${formatSpeed(speedUp)} / ↓ ${formatSpeed(speedDown)}`,
    };
  }, [liveData.data, nodeList, onlineSet]);

  const statusCards = useMemo(
    () => [
      {
        key: "currentTime" as const,
        title: t("current_time"),
        value: <CurrentTimeValue />,
        visible: statusCardsVisibility.currentTime,
      },
      {
        key: "currentOnline" as const,
        title: t("current_online"),
        value: (
          <Skeletonize as="span" loading={statsLoading} className="km-tabular-nums">
            {/* duration 单位是秒（之前写成 350 = 350 秒，数字几乎不动） */}
            {statsLoading ? (
              skeletonText(5)
            ) : (
              <>
                <AnimatedNumber value={onlineSet.size} duration={MOTION_DURATION.slower} /> /{" "}
                {nodeList?.length ?? 0}
              </>
            )}
          </Skeletonize>
        ),
        visible: statusCardsVisibility.currentOnline,
      },
      {
        key: "trafficOverview" as const,
        title: t("traffic_overview"),
        value: (
          <Skeletonize as="span" loading={statsLoading}>
            {statsLoading ? skeletonText(16) : summaryStats.trafficText}
          </Skeletonize>
        ),
        visible: statusCardsVisibility.trafficOverview,
      },
      {
        key: "networkSpeed" as const,
        title: t("network_speed"),
        value: (
          <Skeletonize as="span" loading={statsLoading}>
            {statsLoading ? skeletonText(18) : summaryStats.speedText}
          </Skeletonize>
        ),
        visible: statusCardsVisibility.networkSpeed,
      },
    ],
    [nodeList?.length, onlineSet.size, statsLoading, statusCardsVisibility, summaryStats, t],
  );

  const updateStatusCardVisibility = useCallback(
    (key: StatusCardKey, checked: boolean) => {
      setStatusCardsVisibility((current) => ({
        ...current,
        [key]: checked,
      }));
    },
    [setStatusCardsVisibility],
  );

  useEffect(() => {
    let interval: number | undefined;
    const stopPolling = () => {
      if (interval !== undefined) {
        window.clearInterval(interval);
        interval = undefined;
      }
    };
    const startPolling = () => {
      if (interval === undefined && !document.hidden) {
        interval = window.setInterval(refresh, 5000);
      }
    };
    const handleVisibilityChange = () => {
      stopPolling();
      if (!document.hidden) {
        refresh();
        startPolling();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    startPolling();
    return () => {
      stopPolling();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [refresh]);

  /*
    不再整页 early return：统计卡片与节点区照常渲染真实布局，缺数据的部分用 Skeletonize 画成骨架，
    数据到达时在同一批 DOM 上淡入，不重挂载、不跳高度。
  */
  return (
    <>
      <Callouts />
      {/*
        首页区块之间统一 section：提示条各自带 mb（收起时随高度一起收走），后面的区块用 mt。
        左右边距由 _layout 的 main 提供，区块自身不再加 mx。
      */}
      <section
        className="crt-info-strip"
        aria-label={t("crt.infoSummary", "Status summary")}
      >
        <div className="crt-info-pills">
          {statusCards.filter((card) => card.visible).map((card) => (
            <div
              className={`crt-info-pill pill-${card.key}`}
              key={card.key}
              title={`${card.title} ${card.value}`}
              aria-label={`${card.title} ${card.value}`}
            >
              <span className="crt-info-dot" aria-hidden="true" />
              <span className="crt-info-label">{card.title}</span>
              <span className="crt-info-value">{card.value}</span>
            </div>
          ))}
        </div>
        <div className="crt-info-settings">
          <Popover.Root>
            <Popover.Trigger>
              <IconButton
                variant="ghost"
                size="1"
                title={t("status_settings", "Status Settings")}
                aria-label={t("status_settings", "Status Settings")}
              >
                <Settings size={16} />
              </IconButton>
            </Popover.Trigger>
            <Popover.Content width="300px">
              <Flex direction="column" gap="4">
                <Text size="2" weight="bold">
                  {t("status_settings")}
                </Text>
                <Flex direction="column" gap="2">
                  {statusCards.map((card) => (
                    <StatusSettingSwitch
                      key={card.key}
                      label={card.title}
                      checked={card.visible}
                      onCheckedChange={(checked) =>
                        updateStatusCardVisibility(card.key, checked)
                      }
                    />
                  ))}
                </Flex>
              </Flex>
            </Popover.Content>
          </Popover.Root>
        </div>
      </section>
      <CRTKpiRings
        nodes={nodeList ?? []}
        liveData={liveData}
        onlineSet={onlineSet}
        loading={statsLoading}
        unavailable={liveUnavailable}
      />
      {/* 拉取节点失败：提示条展开在列表上方（停留一会儿再收起，轮询重试不会让它反复开合） */}
      <Collapse open={!!shownError} aria-hidden={!shownError}>
        <Callout.Root color="red" mt="5" className="km-callout km-callout-nodes-error">
          <Callout.Text>Error: {shownError ?? error}</Callout.Text>
        </Callout.Root>
      </Collapse>
      {/* 代码块未到时的占位与节点区骨架同形（卡片网格），且不触发整页 reveal */}
      <Suspense
        fallback={
          // 加载卡片铺满宽度，与节点区同一位置（上方 section）
          <div className="mt-km-section">
            <Loading reveal={false} />
          </div>
        }
      >
        <NodeDisplay
          nodes={nodeList ?? []}
          liveData={liveData}
          onlineSet={onlineSet}
          loading={listLoading}
          liveLoading={liveLoading}
        />
      </Suspense>
    </>
  );
};

//#region Callouts
/**
 * 单条提示条（surface 层）：常驻挂载，用 animate 在展开/收起两个姿态间切换。
 * 连接状态来回抖动时，高度弹簧会带着当前速度掉头，而不是卸载重挂再从 0 播一遍。
 * 收起时 inert，避免不可见的提示仍可被聚焦/朗读。
 */
const CalloutBanner = ({
  show,
  children,
}: {
  show: boolean;
  children: React.ReactNode;
}) => (
  <Collapse
    open={show}
    aria-hidden={!show}
    {...({ inert: !show } as object)}
  >
    {children}
  </Collapse>
);

const Callouts = React.memo(() => {
  const [t] = useTranslation();
  const { showCallout } = useLiveDataMeta();
  const ishttps = window.location.protocol === "https:";
  return (
    // 容器不开 layout：子项自己做高度弹簧，再叠一层尺寸补间会把提示文字拉伸
    <div className="km-callouts flex flex-col">
      <CalloutBanner show={!ishttps}>
        <Callout.Root
          mb="5"
          color="red"
          className="km-callout km-callout-https"
        >
          <Callout.Icon>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="24"
              viewBox="0 0 24 24"
            >
              <path
                fill="currentColor"
                d="M10.03 3.659c.856-1.548 3.081-1.548 3.937 0l7.746 14.001c.83 1.5-.255 3.34-1.969 3.34H4.254c-1.715 0-2.8-1.84-1.97-3.34zM12.997 17A.999.999 0 1 0 11 17a.999.999 0 0 0 1.997 0m-.259-7.853a.75.75 0 0 0-1.493.103l.004 4.501l.007.102a.75.75 0 0 0 1.493-.103l-.004-4.502z"
              />
            </svg>
          </Callout.Icon>
          <Callout.Text>
            <Text size="2" weight="medium">
              {t("warn_https")}
            </Text>
          </Callout.Text>
        </Callout.Root>
      </CalloutBanner>
      <CalloutBanner show={!showCallout}>
        <Callout.Root
          mb="5"
          id="callout"
          color="tomato"
          className="km-callout km-callout-websocket"
        >
          <Callout.Icon>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="24"
              height="24"
              viewBox="0 0 24 24"
            >
              <path
                fill="currentColor"
                d="M21.707 3.707a1 1 0 0 0-1.414-1.414L18.496 4.09a4.25 4.25 0 0 0-5.251.604l-1.068 1.069a1.75 1.75 0 0 0 0 2.474l3.585 3.586a1.75 1.75 0 0 0 2.475 0l1.068-1.068a4.25 4.25 0 0 0 .605-5.25zm-11 8a1 1 0 0 0-1.414-1.414l-1.47 1.47l-.293-.293a.75.75 0 0 0-1.06 0l-1.775 1.775a4.25 4.25 0 0 0-.605 5.25l-1.797 1.798a1 1 0 1 0 1.414 1.414l1.798-1.797a4.25 4.25 0 0 0 5.25-.605l1.775-1.775a.75.75 0 0 0 0-1.06l-.293-.293l1.47-1.47a1 1 0 0 0-1.414-1.414l-1.47 1.47l-1.586-1.586z"
              />
            </svg>
          </Callout.Icon>
          <Callout.Text>
            <Text size="2" weight="medium">
              {t("warn_websocket")}
            </Text>
          </Callout.Text>
        </Callout.Root>
      </CalloutBanner>
    </div>
  );
});
// #endregion Callouts
export default Index;

const CurrentTimeValue = React.memo(() => {
  const [currentTime, setCurrentTime] = React.useState(() =>
    new Date().toLocaleTimeString(),
  );

  React.useEffect(() => {
    let timer: number | undefined;
    const stop = () => {
      if (timer !== undefined) {
        window.clearInterval(timer);
        timer = undefined;
      }
    };
    const start = () => {
      if (timer === undefined && !document.hidden) {
        timer = window.setInterval(() => {
          setCurrentTime(new Date().toLocaleTimeString());
        }, 1000);
      }
    };
    const handleVisibilityChange = () => {
      if (document.hidden) {
        stop();
      } else {
        setCurrentTime(new Date().toLocaleTimeString());
        start();
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    start();
    return () => {
      stop();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  return <>{currentTime}</>;
});

type StatusSettingSwitchProps = {
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
};

const StatusSettingSwitch: React.FC<StatusSettingSwitchProps> = React.memo(
  ({ label, checked, onCheckedChange }) => {
    return (
      <Flex justify="between" align="center">
        <Text size="2">{label}</Text>
        <Switch checked={checked} onCheckedChange={onCheckedChange} />
      </Flex>
    );
  },
);