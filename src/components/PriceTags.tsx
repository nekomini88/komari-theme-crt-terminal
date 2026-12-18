import React from "react";
import { Badge, Flex } from "@radix-ui/themes";
import { useTranslation } from "react-i18next";

const PriceTags = React.memo(({
  price = 0,
  billing_cycle = 30,
  currency = "￥",
  expired_at = Date.now() + 30 * 24 * 60 * 60 * 1000,
  tags = "",
  ip4 = "",
  ip6 = "",
  compact = false,
  ...props
}: {
  expired_at?: string | number;
  price?: number;
  billing_cycle?: number;
  currency?: string;
  tags?: string;
  ip4?: any;
  ip6?: any;
  compact?: boolean;
} & React.ComponentProps<typeof Flex>) => {
  const [t] = useTranslation();

  const ipTags = (
    <>
      {ip4 && (
        <Badge size="1" variant="soft" className="text-sm" color="green">
          <label className="flex justify-center items-center gap-1 text-xs">
            <div className="border-2 rounded-4xl border-green-500"></div>
            V4
          </label>
        </Badge>
      )}

      {ip6 && (
        <Badge size="1" variant="soft" className="text-sm" color="green">
          <label className="flex justify-center items-center gap-1 text-xs">
            <div className="border-2 rounded-4xl border-green-500"></div>
            V6
          </label>
        </Badge>
      )}
    </>
  );

  const billingLabel = (() => {
    if (billing_cycle >= 27 && billing_cycle <= 32) return t("common.monthly");
    if (billing_cycle >= 87 && billing_cycle <= 95) return t("common.quarterly");
    if (billing_cycle >= 175 && billing_cycle <= 185) return t("common.semi_annual");
    if (billing_cycle >= 360 && billing_cycle <= 370) return t("common.annual");
    if (billing_cycle >= 720 && billing_cycle <= 750) return t("common.biennial");
    if (billing_cycle >= 1080 && billing_cycle <= 1150) return t("common.triennial");
    if (billing_cycle >= 1800 && billing_cycle <= 1850) return t("common.quinquennial");
    if (billing_cycle == -1) return t("common.once");
    return `${billing_cycle} ${t("nodeCard.time_day")}`;
  })();
  const priceLabel = price == -1 ? t("common.free") : `${currency}${price}/${billingLabel}`;

  const expiredDate = new Date(expired_at);
  const diffDays = Math.ceil(
    (expiredDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24),
  );
  const expiryColor =
    diffDays <= 0 || diffDays <= 7 ? "red" : diffDays <= 15 ? "orange" : "green";
  const expiryLabel =
    diffDays <= 0
      ? t("common.expired")
      : diffDays > 36500
        ? t("common.long_term")
        : t("common.expired_in", { days: diffDays });

  if (compact) {
    return (
      <Flex gap="1" {...props} wrap="wrap" className="km-price-tags km-price-tags-compact">
        {ipTags}
        {price != 0 && (
          <span className="crt-node-meta" title={`${priceLabel} · ${expiryLabel}`}>
            <span>{priceLabel}</span>
            <span className="crt-node-meta-sep">·</span>
            <span className={diffDays <= 15 ? `crt-node-expiry ${diffDays <= 7 ? "is-danger" : "is-warn"}` : undefined}>
              {expiryLabel}
            </span>
          </span>
        )}
        <CustomTags tags={tags} />
      </Flex>
    );
  }

  if (price == 0) {
    return (
      <Flex gap="1" {...props} wrap="wrap" className="km-price-tags">
        {ipTags}
        <CustomTags tags={tags} />
      </Flex>
    );
  }

  return (
    <Flex gap="1" {...props} wrap="wrap" className="km-price-tags">
      {ipTags}
      <Badge color="iris" size="1" variant="soft" className="text-sm">
        <label className="text-xs">{priceLabel}</label>
      </Badge>
      <Badge color={expiryColor} size="1" variant="soft" className="text-sm">
        <label className="text-xs">{expiryLabel}</label>
      </Badge>
      <CustomTags tags={tags} />
    </Flex>
  );
});
PriceTags.displayName = "PriceTags";

const CustomTags = ({ tags }: { tags?: string }) => {
  if (!tags || tags.trim() === "") {
    return <></>;
  }
  const tagList = tags.split(";").filter((tag) => tag.trim() !== "");
  const colors: Array<
    | "ruby"
    | "gray"
    | "gold"
    | "bronze"
    | "brown"
    | "yellow"
    | "amber"
    | "orange"
    | "tomato"
    | "red"
    | "crimson"
    | "pink"
    | "plum"
    | "purple"
    | "violet"
    | "iris"
    | "indigo"
    | "blue"
    | "cyan"
    | "teal"
    | "jade"
    | "green"
    | "grass"
    | "lime"
    | "mint"
    | "sky"
  > = [
    "ruby",
    "gray",
    "gold",
    "bronze",
    "brown",
    "yellow",
    "amber",
    "orange",
    "tomato",
    "red",
    "crimson",
    "pink",
    "plum",
    "purple",
    "violet",
    "iris",
    "indigo",
    "blue",
    "cyan",
    "teal",
    "jade",
    "green",
    "grass",
    "lime",
    "mint",
    "sky",
  ];

  // 解析带颜色的标签
  const parseTagWithColor = (tag: string) => {
    const colorMatch = tag.match(/<(\w+)>$/);
    if (colorMatch) {
      const color = colorMatch[1].toLowerCase();
      const text = tag.replace(/<\w+>$/, "");
      // 检查颜色是否在支持的颜色列表中
      if (colors.includes(color as any)) {
        return { text, color: color as (typeof colors)[number] };
      }
    }
    return { text: tag, color: null };
  };

  return (
    <>
      {tagList.map((tag, index) => {
        const { text, color } = parseTagWithColor(tag);
        const badgeColor = color || colors[index % colors.length];

        return (
          <Badge
            key={index}
            color={badgeColor}
            variant="soft"
            className="text-sm"
          >
            <label className="text-xs">{text}</label>
          </Badge>
        );
      })}
    </>
  );
};

export default PriceTags;
