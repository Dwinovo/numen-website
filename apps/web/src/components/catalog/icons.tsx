/** 资源页用到的几个线条小图标，跟随文字颜色和字号；都是装饰，读屏软件跳过 */

const stroke = {
  viewBox: "0 0 16 16",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

export const SearchIcon = () => (
  <svg {...stroke} aria-hidden="true">
    <circle cx="7" cy="7" r="5" />
    <path d="m11 11 3.5 3.5" />
  </svg>
);

export const DownloadIcon = () => (
  <svg {...stroke} aria-hidden="true">
    <path d="M8 2.5v8M4.5 7 8 10.5 11.5 7M3 13.5h10" />
  </svg>
);

export const HeartIcon = () => (
  <svg {...stroke} aria-hidden="true">
    <path d="M8 13.5S2.5 10.2 2.5 6.3A2.8 2.8 0 0 1 8 5a2.8 2.8 0 0 1 5.5 1.3c0 3.9-5.5 7.2-5.5 7.2Z" />
  </svg>
);

export const ClockIcon = () => (
  <svg {...stroke} aria-hidden="true">
    <circle cx="8" cy="8" r="6" />
    <path d="M8 4.8V8l2.2 1.4" />
  </svg>
);

export const CheckIcon = () => (
  <svg {...stroke} strokeWidth={2} aria-hidden="true">
    <path d="m3.5 8.5 3 3 6-7" />
  </svg>
);
