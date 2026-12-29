import type { SVGProps } from 'react'

/**
 * Small hand-written icon set (stroke-based, 20x20). Kept local instead
 * of adding an icon library dependency for a handful of glyphs — if the
 * app ends up needing many more, that trade-off should be revisited.
 * Never use emoji as icons — add a new SVG here instead.
 */

export type IconProps = SVGProps<SVGSVGElement>

const base: IconProps = {
  width: 20,
  height: 20,
  viewBox: '0 0 20 20',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.6,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
}

export function DashboardIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="2.5" y="2.5" width="6.5" height="6.5" rx="1.2" />
      <rect x="11" y="2.5" width="6.5" height="9.5" rx="1.2" />
      <rect x="2.5" y="11.5" width="6.5" height="6" rx="1.2" />
      <rect x="11" y="14.5" width="6.5" height="3" rx="1.2" />
    </svg>
  )
}

export function OrdersIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M4 5h12l-1 11.5a1 1 0 0 1-1 .9H6a1 1 0 0 1-1-.9L4 5Z" />
      <path d="M7 5V3.8A2.3 2.3 0 0 1 9.3 1.5h1.4A2.3 2.3 0 0 1 13 3.8V5" />
      <path d="M7 9h6" />
    </svg>
  )
}

export function ProductsIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M10 2 17.5 6v8L10 18 2.5 14V6Z" />
      <path d="M2.5 6 10 10l7.5-4" />
      <path d="M10 10v8" />
    </svg>
  )
}

export function InventoryIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="2.5" y="4" width="15" height="12" rx="1.4" />
      <path d="M2.5 8.5h15" />
      <path d="M7 4v-.5A1.5 1.5 0 0 1 8.5 2h3A1.5 1.5 0 0 1 13 3.5V4" />
    </svg>
  )
}

export function StoreIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M3 7.5 4.3 3h11.4L17 7.5" />
      <path d="M3 7.5a2.3 2.3 0 0 0 4.7 0 2.3 2.3 0 0 0 4.6 0 2.3 2.3 0 0 0 4.7 0" />
      <path d="M4 10.5V17h12v-6.5" />
      <path d="M8.5 17v-3.5h3V17" />
    </svg>
  )
}

export function ChevronsLeftIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M12 4 6.5 10 12 16" />
      <path d="M8 4 2.5 10 8 16" />
    </svg>
  )
}

export function ChevronRightIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M7.5 5 12.5 10 7.5 15" />
    </svg>
  )
}

export function ChevronDownIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M5 7.5 10 12.5 15 7.5" />
    </svg>
  )
}

export function MailIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="2.5" y="4.5" width="15" height="11" rx="1.6" />
      <path d="m3 5.5 7 5.5 7-5.5" />
    </svg>
  )
}

export function LockIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="4" y="9" width="12" height="8" rx="1.6" />
      <path d="M6.5 9V6.5a3.5 3.5 0 0 1 7 0V9" />
    </svg>
  )
}

export function EyeIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M2 10s2.8-5.5 8-5.5S18 10 18 10s-2.8 5.5-8 5.5S2 10 2 10Z" />
      <circle cx="10" cy="10" r="2.3" />
    </svg>
  )
}

export function EyeOffIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M3 3l14 14" />
      <path d="M9.4 4.6C13.9 4.2 18 10 18 10a13 13 0 0 1-3.1 3.6M6.1 5.9A13.5 13.5 0 0 0 2 10s3.6 5.5 8 5.5c1.2 0 2.3-.3 3.3-.8" />
      <path d="M8.1 8.1a2.3 2.3 0 0 0 3.2 3.3" />
    </svg>
  )
}

export function LogoutIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M8 17H4.5A1.5 1.5 0 0 1 3 15.5v-11A1.5 1.5 0 0 1 4.5 3H8" />
      <path d="M13 14l4-4-4-4" />
      <path d="M17 10H7.5" />
    </svg>
  )
}

export function UsersIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="7.5" cy="6.5" r="3" />
      <path d="M2 17c.4-3.2 2.7-5 5.5-5s5.1 1.8 5.5 5" />
      <path d="M13 3.8a3 3 0 0 1 0 5.4" />
      <path d="M14.5 12.3c1.8.5 3.2 2 3.5 4.7" />
    </svg>
  )
}

export function MapPinIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M10 17.5s5.5-4.7 5.5-9A5.5 5.5 0 0 0 4.5 8.5c0 4.3 5.5 9 5.5 9Z" />
      <circle cx="10" cy="8.5" r="2" />
    </svg>
  )
}

export function SearchIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="9" cy="9" r="5.5" />
      <path d="m13.2 13.2 3.8 3.8" />
    </svg>
  )
}

export function SlidersIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M3 6h7M14 6h3M3 14h3M10 14h7" />
      <circle cx="12" cy="6" r="1.8" />
      <circle cx="8" cy="14" r="1.8" />
    </svg>
  )
}

export function CopyIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="7" y="7" width="9.5" height="9.5" rx="1.6" />
      <path d="M13 7V5a1.5 1.5 0 0 0-1.5-1.5H5A1.5 1.5 0 0 0 3.5 5v6.5A1.5 1.5 0 0 0 5 13h2" />
    </svg>
  )
}

export function HistoryIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M3 10a7 7 0 1 0 2.1-5" />
      <path d="M3 3.8V6.5h2.7" />
      <path d="M10 6.5V10l2.4 1.5" />
    </svg>
  )
}

export function TagIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M2.8 10.4V3.8a1 1 0 0 1 1-1h6.6l6.8 6.8a1 1 0 0 1 0 1.4l-5.2 5.2a1 1 0 0 1-1.4 0Z" />
      <circle cx="6.8" cy="6.8" r="1.1" />
    </svg>
  )
}

export function ArrowUpDownIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M6.5 16.5v-13M3.5 6.5l3-3 3 3" />
      <path d="M13.5 3.5v13M10.5 13.5l3 3 3-3" />
    </svg>
  )
}

export function BoxesIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="2.5" y="10" width="7" height="7" rx="1.2" />
      <rect x="10.5" y="10" width="7" height="7" rx="1.2" />
      <rect x="6.5" y="3" width="7" height="7" rx="1.2" />
    </svg>
  )
}

export function LayersIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="m10 2.5 7.5 4-7.5 4-7.5-4Z" />
      <path d="m2.5 10 7.5 4 7.5-4" />
      <path d="m2.5 13.5 7.5 4 7.5-4" />
    </svg>
  )
}

export function ListChecksIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="m3 5 1.6 1.6L7.5 3.7" />
      <path d="m3 12 1.6 1.6L7.5 10.7" />
      <path d="M10.5 5h6.5M10.5 12h6.5M10.5 16h6.5M10.5 8.5h3" />
    </svg>
  )
}

export function ExternalLinkIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M11.5 3H17v5.5" />
      <path d="M17 3 9.5 10.5" />
      <path d="M15 11.5V15a1.5 1.5 0 0 1-1.5 1.5h-8A1.5 1.5 0 0 1 4 15V7a1.5 1.5 0 0 1 1.5-1.5H9" />
    </svg>
  )
}

/** The Shopify logo (the official colour glyph) — the "Open in Shopify" mark. Not tinted by the text colour. */
export function ShopifyIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 110 125" fill="none" aria-hidden="true" {...props}>
      <path
        d="M95.3034 24.4264C95.2142 23.8016 94.6818 23.4645 94.2276 23.4248C93.7839 23.3851 85.0724 23.2562 85.0724 23.2562C85.0724 23.2562 77.7913 16.1459 77.0712 15.422C76.351 14.6981 74.9499 14.9163 74.3977 15.075C74.3977 15.075 73.0262 15.5014 70.7375 16.2154C70.3527 14.9658 69.7901 13.4288 68.9813 11.8917C66.3865 6.91353 62.5882 4.28561 58.0004 4.2757H57.9811C57.6651 4.2757 57.3496 4.30546 57.0237 4.3352C56.8855 4.17654 56.7573 4.00795 56.6097 3.8592C54.6068 1.70728 52.0417 0.666034 48.9735 0.755286C43.044 0.923871 37.1443 5.22773 32.3594 12.8735C28.9853 18.2483 26.43 25.0115 25.6999 30.2376C18.8926 32.3597 14.1274 33.8373 14.0287 33.867C10.5954 34.948 10.4869 35.0571 10.0331 38.3097C9.68776 40.7691 0.700012 110.642 0.700012 110.642L76.0449 123.742L108.701 115.58C108.711 115.59 95.3821 25.0511 95.3034 24.4264ZM66.9585 17.3955C65.2226 17.931 63.2494 18.5458 61.1083 19.2201C61.0687 16.2054 60.7037 12.0008 59.303 8.38119C63.8115 9.22414 66.0215 14.3411 66.9585 17.3955ZM57.1718 20.4399C53.2254 21.6696 48.914 23.0083 44.593 24.3569C45.8065 19.6763 48.1151 15.0155 50.9467 11.971C52.0021 10.8406 53.4721 9.57121 55.2184 8.84726C56.8563 12.2785 57.2115 17.1475 57.1718 20.4399ZM49.1018 4.71204C50.4925 4.68229 51.6668 4.98967 52.6633 5.65412C51.065 6.48714 49.5158 7.68704 48.0559 9.25389C44.2871 13.3098 41.4063 19.6168 40.252 25.6957C36.6609 26.8163 33.1486 27.9071 29.9225 28.9087C31.9647 19.3491 39.9462 4.97979 49.1018 4.71204Z"
        fill="#4AC93E"
      />
      <path
        d="M95.3034 24.4264C95.2142 23.8016 94.6818 23.4645 94.2276 23.4248C93.7839 23.3851 85.0724 23.2562 85.0724 23.2562C85.0724 23.2562 77.7913 16.1459 77.0712 15.422C76.351 14.6981 74.9499 14.9163 74.3977 15.075C74.3977 15.075 73.0262 15.5014 70.7375 16.2154C70.3527 14.9658 69.7901 13.4288 68.9813 11.8917C66.3865 6.91353 62.5882 4.28561 58.0004 4.2757H57.9811C57.6651 4.2757 57.3496 4.30546 57.0237 4.3352C56.8855 4.17654 56.7573 4.00795 56.6097 3.8592C54.6068 1.70728 52.0417 0.666034 48.9735 0.755286C43.044 0.923871 37.1443 5.22773 32.3594 12.8735C28.9853 18.2483 26.43 25.0115 25.6999 30.2376C18.8926 32.3597 14.1274 33.8373 14.0287 33.867C10.5954 34.948 10.4869 35.0571 10.0331 38.3097C9.68776 40.7691 0.700012 110.642 0.700012 110.642L76.0449 123.742L108.701 115.58C108.711 115.59 95.3821 25.0511 95.3034 24.4264ZM66.9585 17.3955C65.2226 17.931 63.2494 18.5458 61.1083 19.2201C61.0687 16.2054 60.7037 12.0008 59.303 8.38119C63.8115 9.22414 66.0215 14.3411 66.9585 17.3955ZM57.1718 20.4399C53.2254 21.6696 48.914 23.0083 44.593 24.3569C45.8065 19.6763 48.1151 15.0155 50.9467 11.971C52.0021 10.8406 53.4721 9.57121 55.2184 8.84726C56.8563 12.2785 57.2115 17.1475 57.1718 20.4399ZM49.1018 4.71204C50.4925 4.68229 51.6668 4.98967 52.6633 5.65412C51.065 6.48714 49.5158 7.68704 48.0559 9.25389C44.2871 13.3098 41.4063 19.6168 40.252 25.6957C36.6609 26.8163 33.1486 27.9071 29.9225 28.9087C31.9647 19.3491 39.9462 4.97979 49.1018 4.71204Z"
        fill="url(#shopify-glyph-a)"
        fillOpacity="0.4"
        style={{ mixBlendMode: 'overlay' }}
      />
      <path
        d="M94.2038 23.4327C93.7601 23.3931 85.0486 23.2641 85.0486 23.2641C85.0486 23.2641 77.7675 16.1539 77.0474 15.4299C76.7809 15.1622 76.4159 15.0234 76.031 14.9639V123.75L108.677 115.588C108.677 115.588 95.3583 25.0491 95.2692 24.4343C95.1904 23.8195 94.6476 23.4724 94.2038 23.4327Z"
        fill="url(#shopify-glyph-b)"
        fillOpacity="0.18"
      />
      <path
        d="M57.9524 40.3085L54.164 54.5687C54.164 54.5687 49.9313 52.6349 44.9196 52.9524C37.5697 53.4181 37.4907 58.0794 37.5597 59.2494C37.9643 65.6258 54.6573 67.024 55.5943 81.9587C56.3343 93.7097 49.389 101.752 39.3948 102.387C27.398 103.15 20.7879 96.0303 20.7879 96.0303L23.3333 85.1519C23.3333 85.1519 29.9828 90.1995 35.3104 89.8521C38.7831 89.6339 40.0262 86.7882 39.9078 84.775C39.3849 76.4548 25.7899 76.9405 24.9316 63.2757C24.2113 51.7724 31.7291 40.1101 48.3135 39.059C54.6771 38.6722 57.9524 40.3085 57.9524 40.3085Z"
        fill="white"
      />
      <path
        d="M57.9524 40.3085L54.164 54.5687C54.164 54.5687 49.9313 52.6349 44.9196 52.9524C37.5697 53.4181 37.4907 58.0794 37.5597 59.2494C37.9643 65.6258 54.6573 67.024 55.5943 81.9587C56.3343 93.7097 49.389 101.752 39.3948 102.387C27.398 103.15 20.7879 96.0303 20.7879 96.0303L23.3333 85.1519C23.3333 85.1519 29.9828 90.1995 35.3104 89.8521C38.7831 89.6339 40.0262 86.7882 39.9078 84.775C39.3849 76.4548 25.7899 76.9405 24.9316 63.2757C24.2113 51.7724 31.7291 40.1101 48.3135 39.059C54.6771 38.6722 57.9524 40.3085 57.9524 40.3085Z"
        fill="url(#shopify-glyph-c)"
        fillOpacity="0.25"
      />
      <path
        d="M48.3279 39.3026C51.4859 39.1106 53.8729 39.4222 55.4656 39.7781C56.2621 39.9561 56.8605 40.1459 57.2576 40.2899C57.4306 40.3526 57.5655 40.4064 57.6619 40.4471L53.9988 54.2332C53.8753 54.1827 53.7112 54.1166 53.5096 54.0418C53.0281 53.8631 52.3344 53.6283 51.4832 53.4041C49.7823 52.9561 47.4439 52.5469 44.9041 52.7078C41.1744 52.9441 39.2377 54.251 38.2547 55.699C37.2801 57.1347 37.2795 58.6576 37.3152 59.2635V59.2654C37.4238 60.9729 38.6216 62.3143 40.2664 63.5818C41.0935 64.2192 42.0493 64.8491 43.0633 65.5047C44.0798 66.1619 45.1562 66.8461 46.2371 67.5965C50.5558 70.5945 54.8879 74.6193 55.3494 81.9744C55.716 87.7977 54.1782 92.6824 51.3299 96.1863C48.4823 99.6891 44.3121 101.829 39.3797 102.142C33.4348 102.521 28.8274 100.945 25.7078 99.2781C24.1478 98.4444 22.9597 97.5875 22.1629 96.9402C21.7645 96.6167 21.4635 96.3463 21.2635 96.157C21.1746 96.0729 21.1064 96.0041 21.0574 95.9549L23.4871 85.5672C23.6814 85.706 23.9642 85.9038 24.3201 86.1395C25.0319 86.6106 26.0374 87.2354 27.2108 87.8494C29.474 89.0338 32.4023 90.1996 35.0692 90.1092L35.326 90.0965C37.1345 89.9828 38.3801 89.1811 39.1531 88.1326C39.9205 87.0916 40.2144 85.8185 40.1522 84.7606H40.1531L40.1522 84.7596C40.0165 82.6019 39.0298 81.0185 37.6395 79.6522C36.2614 78.298 34.4589 77.1319 32.6912 75.8318C30.9117 74.5231 29.1415 73.062 27.7615 71.0897C26.3845 69.1212 25.3884 66.6325 25.1766 63.2606C24.8201 57.5664 26.5026 51.8397 30.3192 47.408C34.1335 42.9791 40.0944 39.8255 48.3289 39.3035L48.3279 39.3026Z"
        stroke="white"
        strokeWidth="0.490513"
      />
      <defs>
        <linearGradient
          id="shopify-glyph-a"
          x1="54.7006"
          y1="0.75"
          x2="54.7006"
          y2="123.742"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0.25" stopOpacity="0" />
          <stop offset="1" />
        </linearGradient>
        <linearGradient
          id="shopify-glyph-b"
          x1="92.3542"
          y1="14.9639"
          x2="96.5647"
          y2="156.84"
          gradientUnits="userSpaceOnUse"
        >
          <stop />
          <stop offset="1" />
        </linearGradient>
        <linearGradient
          id="shopify-glyph-c"
          x1="39.3701"
          y1="38.9998"
          x2="39.3701"
          y2="102.444"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0.245192" stopColor="#57C518" stopOpacity="0" />
          <stop offset="1" stopColor="#57C518" />
        </linearGradient>
      </defs>
    </svg>
  )
}

export function ArrowUpRightIcon(props: IconProps) {
  // Small diagonal arrow: the "this card is clickable" mark.
  return (
    <svg {...base} {...props}>
      <path d="M6 14 14 6" />
      <path d="M7.5 6H14v6.5" />
    </svg>
  )
}

export function ImageIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="2.5" y="3.5" width="15" height="13" rx="1.6" />
      <circle cx="7" cy="8" r="1.4" />
      <path d="m3 15 4.5-4.5 3 3 2-2L17 15.5" />
    </svg>
  )
}

export function ArrowLeftIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M16 10H4.5" />
      <path d="M9.5 5 4.5 10l5 5" />
    </svg>
  )
}

/** Indeterminate spinner — pair with Tailwind's `animate-spin`. */
export function SpinnerIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M10 2.5a7.5 7.5 0 1 0 7.5 7.5" />
    </svg>
  )
}

export function GoogleIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" {...props}>
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.9c1.7-1.57 2.7-3.87 2.7-6.62Z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.9-2.26c-.8.55-1.84.87-3.06.87-2.35 0-4.34-1.59-5.05-3.72H.95v2.33A9 9 0 0 0 9 18Z"
      />
      <path
        fill="#FBBC05"
        d="M3.95 10.71a5.4 5.4 0 0 1 0-3.42V4.96H.95a9 9 0 0 0 0 8.08l3-2.33Z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.32 0 2.51.46 3.44 1.35l2.58-2.58C13.47.99 11.43.18 9 .18a9 9 0 0 0-8.05 4.78l3 2.33C4.66 5.17 6.65 3.58 9 3.58Z"
      />
    </svg>
  )
}

export function PlayIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M6 4.5v11l9-5.5-9-5.5z" />
    </svg>
  )
}

export function ClockIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="10" cy="10" r="7.5" />
      <path d="M10 5.8V10l3 2" />
    </svg>
  )
}

export function TimerIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="10" cy="11.2" r="6.3" />
      <path d="M10 8.2v3.2l1.8 1.2" />
      <path d="M8 2.5h4" />
      <path d="m15.2 5.2 1-1" />
    </svg>
  )
}

export function AlertTriangleIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M10 3 18 16.5H2Z" />
      <path d="M10 8v3.5" />
      <path d="M10 14.2v.1" />
    </svg>
  )
}

export function CheckCircleIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="10" cy="10" r="7.5" />
      <path d="m6.5 10 2.3 2.3L13.8 7.6" />
    </svg>
  )
}

/** A solid circle (the current colour) with a contrasting ✕ — for "out of stock" style states. */
export function XCircleIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="10" cy="10" r="8" fill="currentColor" stroke="none" />
      <path
        d="m7.2 7.2 5.6 5.6M12.8 7.2l-5.6 5.6"
        strokeWidth={1.8}
        style={{ stroke: 'var(--color-accent-contrast)' }}
      />
    </svg>
  )
}

export function DollarSignIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M10 2.5v15" />
      <path d="M13.5 5.8c0-1.3-1.6-2.3-3.5-2.3s-3.5 1-3.5 2.3S8 8 10 8s3.5 1 3.5 2.3-1.6 2.4-3.5 2.4-3.5-1-3.5-2.4" />
    </svg>
  )
}

export function PoundIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M13.5 5.5c-.5-1.3-1.8-2-3.2-2-2 0-3.3 1.4-3.3 3.3v3.4" />
      <path d="M4.5 10.2h7" />
      <path d="M7 10.2v2.4c0 1.6-.7 2.8-2 3.9h10" />
    </svg>
  )
}

export function FilterIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M3 4h14l-5.5 6.5v5L8.5 17v-6.5Z" />
    </svg>
  )
}

export function CalendarIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="3" y="4" width="14" height="13" rx="1.6" />
      <path d="M3 8h14" />
      <path d="M7 2.5V5.5M13 2.5V5.5" />
    </svg>
  )
}

/** A calendar with a tick — a person's own leave. */
export function CalendarCheckIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="3" y="4" width="14" height="13" rx="1.6" />
      <path d="M3 8h14" />
      <path d="M7 2.5V5.5M13 2.5V5.5" />
      <path d="m7.4 12.4 1.8 1.8 3.4-3.6" />
    </svg>
  )
}

/** A clipboard with a tick — requests waiting to be approved. */
export function ClipboardCheckIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="4" y="3.5" width="12" height="14" rx="1.6" />
      <path d="M7.5 3.5V2.6h5v.9" />
      <path d="m7.4 11 1.8 1.8 3.4-3.6" />
    </svg>
  )
}

export function ActivityIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M2 10h3.2l2.1-5.6 3.4 11.2L12.8 10H18" />
    </svg>
  )
}

export function RefreshIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M16.5 10a6.5 6.5 0 1 1-1.9-4.6" />
      <path d="M16.5 3.5v3.2h-3.2" />
    </svg>
  )
}

export function UndoIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M7.5 4 3.5 8l4 4" />
      <path d="M3.5 8H12a4.5 4.5 0 0 1 0 9H8" />
    </svg>
  )
}

export function PencilIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M12.9 3.6a1.7 1.7 0 0 1 2.4 0l1.1 1.1a1.7 1.7 0 0 1 0 2.4L7.6 15.9l-3.9.9.9-3.9 8.3-9.3Z" />
      <path d="m11.4 5.2 3.4 3.4" />
    </svg>
  )
}

/** A drawing pin; pass `fill="currentColor"` for the pinned (filled) look. */
export function PinIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M10 14v4.5M7.2 3h5.6l-.8 5.4L14.8 11v2.2H5.2V11L8 8.4 7.2 3Z" />
    </svg>
  )
}

export function ColumnsIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="3" y="4" width="14" height="12" rx="2" />
      <path d="M8 4v12M12.5 4v12" />
    </svg>
  )
}

/** Six dots in two columns: the handle a row is dragged by. */
export function GripIcon(props: IconProps) {
  return (
    <svg {...base} fill="currentColor" stroke="none" {...props}>
      <circle cx="7.5" cy="5" r="1.3" />
      <circle cx="12.5" cy="5" r="1.3" />
      <circle cx="7.5" cy="10" r="1.3" />
      <circle cx="12.5" cy="10" r="1.3" />
      <circle cx="7.5" cy="15" r="1.3" />
      <circle cx="12.5" cy="15" r="1.3" />
    </svg>
  )
}

export function TrashIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M3.5 5.5h13" />
      <path d="M7.5 5.5V4a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v1.5" />
      <path d="m5 5.5.8 10a1.2 1.2 0 0 0 1.2 1.1h6a1.2 1.2 0 0 0 1.2-1.1l.8-10" />
      <path d="M8.5 9v4.5M11.5 9v4.5" />
    </svg>
  )
}

export function CheckIcon(props: IconProps) {
  return (
    <svg {...base} strokeWidth={2} {...props}>
      <path d="m4.5 10.5 3.6 3.6 7.4-8" />
    </svg>
  )
}

export function PlusIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M10 4.5v11M4.5 10h11" />
    </svg>
  )
}

export function XIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M5 5l10 10M15 5 5 15" />
    </svg>
  )
}

export function SunIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="10" cy="10" r="3.5" />
      <path d="M10 2.5v2M10 15.5v2M17.5 10h-2M4.5 10h-2M15.3 4.7l-1.4 1.4M6.1 13.9l-1.4 1.4M15.3 15.3l-1.4-1.4M6.1 6.1 4.7 4.7" />
    </svg>
  )
}

export function MoonIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M17 11.8A7.2 7.2 0 0 1 8.2 3a7.2 7.2 0 1 0 8.8 8.8Z" />
    </svg>
  )
}

export function MonitorIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="2.5" y="3.5" width="15" height="10" rx="1.4" />
      <path d="M7 17h6M10 13.5V17" />
    </svg>
  )
}

export function UserCogIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="9" cy="6.5" r="3" />
      <path d="M2.8 17c.6-3 3-5 6.2-5" />
      <circle cx="15" cy="14.5" r="2.3" />
      <path d="M15 10.8v1M15 17.2v1M18.2 12.4l-.9.5M11.8 16.1l-.9.5M18.2 16.6l-.9-.5M11.8 12.9l-.9-.5" />
    </svg>
  )
}

// --- Rich-text editor toolbar -------------------------------------------------

export function BoldIcon(props: IconProps) {
  return (
    <svg {...base} strokeWidth={2} {...props}>
      <path d="M6 4h4.5a3 3 0 0 1 0 6H6zM6 10h5.5a3 3 0 0 1 0 6H6z" />
    </svg>
  )
}

export function ItalicIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M8 4h6M6 16h6M11.5 4 8.5 16" />
    </svg>
  )
}

export function UnderlineIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M6 3.5v6a4 4 0 0 0 8 0v-6M4.5 17h11" />
    </svg>
  )
}

export function TextColorIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="m5.5 13.5 4.5-10 4.5 10M7.2 10h5.6M4.5 17h11" />
    </svg>
  )
}

export function AlignLeftIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M4 5h12M4 9h8M4 13h12M4 17h8" />
    </svg>
  )
}

export function AlignCenterIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M4 5h12M6 9h8M4 13h12M6 17h8" />
    </svg>
  )
}

export function AlignRightIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M4 5h12M8 9h8M4 13h12M8 17h8" />
    </svg>
  )
}

export function AlignJustifyIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M4 5h12M4 9h12M4 13h12M4 17h12" />
    </svg>
  )
}

export function LinkIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M8.5 11.5a3 3 0 0 0 4.2 0l2.8-2.8a3 3 0 0 0-4.2-4.2l-.9.9" />
      <path d="M11.5 8.5a3 3 0 0 0-4.2 0l-2.8 2.8a3 3 0 0 0 4.2 4.2l.9-.9" />
    </svg>
  )
}

export function VideoIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="10" cy="10" r="7" />
      <path d="m8.5 7 4 3-4 3z" />
    </svg>
  )
}

export function TableIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="3" y="4" width="14" height="12" rx="1.5" />
      <path d="M3 8.5h14M3 12.5h14M8 4v12M12.5 4v12" />
    </svg>
  )
}

export function BulletListIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M8 5.5h8M8 10h8M8 14.5h8" />
      <circle cx="4.5" cy="5.5" r=".6" />
      <circle cx="4.5" cy="10" r=".6" />
      <circle cx="4.5" cy="14.5" r=".6" />
    </svg>
  )
}

export function OrderedListIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M8.5 5.5h7.5M8.5 10h7.5M8.5 14.5h7.5" />
      <path d="M3.5 4.5 5 4v3M3.5 9.2c.6-.9 2-.5 1.9.4-.1.6-1.2 1-1.9 1.6h2M3.4 13.6h1.6l-1 1.2c.8-.2 1.2.3 1.1.8-.2.7-1.2.8-1.8.3" />
    </svg>
  )
}

export function IndentIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M4 4.5h12M9 8.5h7M9 12.5h7M4 16.5h12M4 8l2.5 2.5L4 13" />
    </svg>
  )
}

export function OutdentIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M4 4.5h12M9 8.5h7M9 12.5h7M4 16.5h12M6.5 8 4 10.5 6.5 13" />
    </svg>
  )
}

export function ClearFormattingIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="10" cy="10" r="6.5" />
      <path d="m5.4 14.6 9.2-9.2" />
    </svg>
  )
}

export function CodeIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="m7 6-4 4 4 4M13 6l4 4-4 4M11.2 4.5 8.8 15.5" />
    </svg>
  )
}

export function PlusCircleIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="10" cy="10" r="7.5" />
      <path d="M10 6.5v7M6.5 10h7" />
    </svg>
  )
}

export function DownloadIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M10 3v9.5M6.5 9.5 10 13l3.5-3.5M3.5 14.5v1.2a1.3 1.3 0 0 0 1.3 1.3h10.4a1.3 1.3 0 0 0 1.3-1.3v-1.2" />
    </svg>
  )
}

/** A stack of discs: data / a database. */
export function DatabaseIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <ellipse cx="10" cy="5" rx="6" ry="2.5" />
      <path d="M4 5v10c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5V5M4 10c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5" />
    </svg>
  )
}

/** A spreadsheet file (Excel): a tile with a cross-through "X". Filled, 32px. */
export function ExcelFileIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 32 32" width={32} height={32} aria-hidden="true" {...props}>
      <rect
        x="5"
        y="3"
        width="22"
        height="26"
        rx="3.5"
        fill="currentColor"
        opacity="0.16"
      />
      <rect x="2" y="9" width="17" height="17" rx="3.5" fill="currentColor" />
      <path
        d="m7.3 14.8 6.4 6.4m0-6.4-6.4 6.4"
        fill="none"
        stroke="var(--color-accent-contrast)"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M22 10h3M22 14.5h3M22 19h3M22 23.5h3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  )
}

/** A text/CSV file: a page with a folded corner and "CSV" on it. Filled, 32px. */
export function CsvFileIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 32 32" width={32} height={32} aria-hidden="true" {...props}>
      <path
        d="M9 3h10.5L26 9.5V27a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"
        fill="currentColor"
        opacity="0.18"
      />
      <path d="M19.5 3v5a1.5 1.5 0 0 0 1.5 1.5h5" fill="currentColor" opacity="0.35" />
      <text
        x="16.5"
        y="23.5"
        textAnchor="middle"
        fontSize="7.5"
        fontWeight="700"
        fontFamily="inherit"
        fill="currentColor"
      >
        CSV
      </text>
    </svg>
  )
}

export function InfoIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="10" cy="10" r="7.5" />
      <path d="M10 9v4.5" />
      <path d="M10 6.5h.01" />
    </svg>
  )
}

export function UploadIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M10 13V3.5" />
      <path d="m6.5 7 3.5-3.5L13.5 7" />
      <path d="M3.5 12.5v2A1.5 1.5 0 0 0 5 16h10a1.5 1.5 0 0 0 1.5-1.5v-2" />
    </svg>
  )
}

export function NotePlusIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M11 3H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V8" />
      <path d="M14 3v4M12 5h4" />
      <path d="M7 11h6M7 14h4" />
    </svg>
  )
}

export function CloudUploadIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M6.2 14.5a3.7 3.7 0 0 1-.5-7.36 4.6 4.6 0 0 1 8.9 1A3.2 3.2 0 0 1 14 14.5" />
      <path d="M10 17v-6.5" />
      <path d="m7.5 12.8 2.5-2.5 2.5 2.5" />
    </svg>
  )
}

export function PaperclipIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="m16 9.2-6.1 6.1a3.9 3.9 0 0 1-5.5-5.5l6.6-6.6a2.6 2.6 0 0 1 3.7 3.7l-6.6 6.6a1.3 1.3 0 0 1-1.8-1.8l6-6" />
    </svg>
  )
}

export function ShirtIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="m7 3-4.5 2.3 1.4 3.2 2.1-.9V17h8V7.6l2.1.9 1.4-3.2L13 3a3 3 0 0 1-6 0Z" />
    </svg>
  )
}

export function PaletteIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M10 2.5a7.5 7.5 0 1 0 0 15c1.1 0 1.7-.8 1.7-1.6 0-1.4-1.1-1.6-1.1-2.7 0-.8.7-1.4 1.6-1.4h1.9a3.3 3.3 0 0 0 3.4-3.2C17.5 5.2 14.2 2.5 10 2.5Z" />
      <circle cx="6.4" cy="9.4" r=".9" />
      <circle cx="8.6" cy="5.9" r=".9" />
      <circle cx="12.6" cy="6.1" r=".9" />
    </svg>
  )
}

/** Three bulleted lines: a list view. */
export function ListIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M7 5h10M7 10h10M7 15h10" />
      <path d="M3.2 5h.01M3.2 10h.01M3.2 15h.01" />
    </svg>
  )
}

export function GridIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="3" y="3" width="5.5" height="5.5" rx="1.3" />
      <rect x="11.5" y="3" width="5.5" height="5.5" rx="1.3" />
      <rect x="3" y="11.5" width="5.5" height="5.5" rx="1.3" />
      <rect x="11.5" y="11.5" width="5.5" height="5.5" rx="1.3" />
    </svg>
  )
}

export function ShoppingCartIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M2 3h2l2 10h9.5L17.5 6H5" />
      <circle cx="7.5" cy="16.5" r="1.2" />
      <circle cx="14" cy="16.5" r="1.2" />
    </svg>
  )
}

export function TruckIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M2 5h10v9H2z" />
      <path d="M12 8h3.2l2.8 3v3h-6" />
      <circle cx="5.8" cy="15.2" r="1.5" />
      <circle cx="14.5" cy="15.2" r="1.5" />
    </svg>
  )
}

export function MinusIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M4 10h12" />
    </svg>
  )
}

export function PhoneIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M5.2 2.8h2.4l1.2 3.4-1.7 1.2a9.4 9.4 0 0 0 4.7 4.7l1.2-1.7 3.4 1.2v2.4a1.6 1.6 0 0 1-1.7 1.6A12.6 12.6 0 0 1 3.6 4.5 1.6 1.6 0 0 1 5.2 2.8Z" />
    </svg>
  )
}

export function GlobeIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="10" cy="10" r="7.5" />
      <path d="M2.5 10h15" />
      <path d="M10 2.5c2.2 2.1 3.3 4.6 3.3 7.5s-1.1 5.4-3.3 7.5c-2.2-2.1-3.3-4.6-3.3-7.5S7.8 4.6 10 2.5Z" />
    </svg>
  )
}

export function ShieldCheckIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M10 2.5 16 4.7v4.8c0 3.6-2.5 6.3-6 8-3.5-1.7-6-4.4-6-8V4.7L10 2.5Z" />
      <path d="m7.2 10 2 2 3.6-3.8" />
    </svg>
  )
}

export function CreditCardIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="2.5" y="4.5" width="15" height="11" rx="1.8" />
      <path d="M2.5 8.5h15" />
      <path d="M5.5 12.5h3" />
    </svg>
  )
}

export function ArchiveIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="2.5" y="3.5" width="15" height="4" rx="1" />
      <path d="M3.5 7.5v7.2a1.3 1.3 0 0 0 1.3 1.3h10.4a1.3 1.3 0 0 0 1.3-1.3V7.5" />
      <path d="M8 11h4" />
    </svg>
  )
}

export function FileTextIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M11.5 2.5H6a1.5 1.5 0 0 0-1.5 1.5v12A1.5 1.5 0 0 0 6 17.5h8a1.5 1.5 0 0 0 1.5-1.5V6.5l-4-4Z" />
      <path d="M11.5 2.5v4h4" />
      <path d="M7.5 10.5h5M7.5 13.5h5" />
    </svg>
  )
}

export function BarcodeIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M3 4.5v11M6 4.5v11M9 4.5v11M13 4.5v11M16 4.5v11" />
      <path d="M11 4.5v11" strokeWidth="2.4" />
    </svg>
  )
}

/** A pointing hand: something done by hand (a manual setup). */
export function HandIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M7.5 10.5V4.2a1.4 1.4 0 0 1 2.8 0V9m0-1.6a1.4 1.4 0 0 1 2.8 0V10m0-1.2a1.4 1.4 0 0 1 2.8 0v4.2A4.5 4.5 0 0 1 11.4 17.5H10a4.5 4.5 0 0 1-3.6-1.8L3.8 12.2a1.4 1.4 0 0 1 2.2-1.7l1.5 1.6" />
    </svg>
  )
}

/** A lightning bolt: something that happens on its own (a smart setup). */
export function BoltIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M11.2 2 4.5 11h4.8l-.9 7 6.7-9H10.3l.9-7Z" />
    </svg>
  )
}

export function BarChartIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M4 16.5v-5M10 16.5v-13M16 16.5v-8" />
    </svg>
  )
}

/** A spreadsheet file: a filled sheet marked with an X, beside its ruled page. */
export function ExcelIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M9 3h7.5v14H9M12 7h4.5M12 10h4.5M12 13h4.5" />
      <rect x="2" y="5" width="10" height="10" rx="1.5" fill="currentColor" />
      <path d="m5 8 4 4m0-4-4 4" stroke="var(--color-bg)" />
    </svg>
  )
}

export function UserPlusIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="8" cy="6.5" r="3" />
      <path d="M2.5 16.5c.6-3 2.8-4.5 5.5-4.5s4.9 1.5 5.5 4.5" />
      <path d="M15.5 6v5M13 8.5h5" />
    </svg>
  )
}

export function BellIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M5 13.5V9a5 5 0 0 1 10 0v4.5l1.5 1.5h-13L5 13.5Z" />
      <path d="M8.5 17.2a1.8 1.8 0 0 0 3 0" />
    </svg>
  )
}

export function CalendarXIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="3" y="4" width="14" height="13" rx="1.6" />
      <path d="M3 8h14" />
      <path d="M7 2.5V5.5M13 2.5V5.5" />
      <path d="m8 10.8 4 4M12 10.8l-4 4" />
    </svg>
  )
}

export function UserIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="10" cy="6.5" r="3" />
      <path d="M4.5 17v-1.5a4 4 0 0 1 4-4h3a4 4 0 0 1 4 4V17" />
    </svg>
  )
}

export function CoinsIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <ellipse cx="12.5" cy="5" rx="4.5" ry="2" />
      <path d="M17 5v7c0 1.1-2 2-4.5 2M17 8.5c0 1.1-2 2-4.5 2" />
      <ellipse cx="7.5" cy="10" rx="4.5" ry="2" />
      <path d="M3 10v5c0 1.1 2 2 4.5 2s4.5-.9 4.5-2v-5M3 12.5c0 1.1 2 2 4.5 2s4.5-.9 4.5-2" />
    </svg>
  )
}

export function TrendingUpIcon(props: IconProps) {
  // A line rising to the right, with an arrow head: a salary increase.
  return (
    <svg {...base} {...props}>
      <path d="M2.5 14.5 8 9l3.5 3.5L17.5 6.5" />
      <path d="M13 6.5h4.5V11" />
    </svg>
  )
}
