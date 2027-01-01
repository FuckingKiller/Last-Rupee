import type { ReactNode } from 'react'

const PATHS: Record<string, ReactNode> = {
  phone: (
    <>
      <rect x="6.5" y="2.5" width="11" height="19" rx="2.4" />
      <path d="M10.5 18.6h3" />
    </>
  ),
  pause: <path d="M8 5v14M16 5v14" />,
  map: <path d="M3.5 6.2 9 3.8l6 2.4 5.5-2.4v14L15 20.2l-6-2.4-5.5 2.4zM9 3.8v14M15 6.2v14" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  lock: (
    <>
      <rect x="5" y="11" width="14" height="9" rx="1.8" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </>
  ),
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  up: <path d="M12 20V5M5.5 11.5 12 5l6.5 6.5" />,
  down: <path d="M12 4v15M5.5 12.5 12 19l6.5-6.5" />,
  drift: <path d="M4 19c6 0 9-2.4 9-6.6 0-3.6-3-4.6-3-7.4M12 20c5.4-.6 8-3.4 8-7.4 0-3.4-2.4-4.6-2.4-7.6" />,
  bolt: <path d="M13 2.5 5 13.5h6l-1 8 8-11.5h-6z" fill="currentColor" stroke="none" />,
  jump: <path d="M6 19.5h12M12 15.5v-11M7.5 9 12 4.5 16.5 9" />,
  fist: (
    <path d="M6 11V8.2a1.6 1.6 0 0 1 3.2 0V7a1.6 1.6 0 0 1 3.2 0v.4a1.6 1.6 0 0 1 3.2 0v1a1.6 1.6 0 0 1 3 .8V14c0 3.6-2.4 6-6 6h-1.4C7.800 20 6 18 6 15zM6 11.500h6.500a1.700 1.700 0 0 1 0 3.400H10" />
  ),
  shield: <path d="M12 3.500l7 2.500v5.500c0 4.500-3 7.500-7 9-4-1.500-7-4.500-7-9V6z" />,
  horn: <path d="M4 10v4h3.5l7 4.5v-13L7.5 10zM18 9.2c1.4 1.6 1.4 4 0 5.6" />,
  camera: <path d="M4 8h3l1.6-2.5h6.8L17 8h3v11H4zM12 16.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z" />,
  radio: (
    <path d="M4 9h16v10H4zM7 9l9-5M8.5 16.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4zM14 12.4h3.5M14 15.6h3.5" />
  ),
  star: (
    <path
      d="m12 2.8 2.7 5.8 6.3.8-4.6 4.4 1.2 6.3-5.6-3.1-5.6 3.1 1.2-6.3L3 9.4l6.3-.8z"
      fill="currentColor"
      stroke="none"
    />
  ),
  box: <path d="M4 7.8 12 4l8 3.8v8.4L12 20l-8-3.8zM4 7.8l8 3.8 8-3.8M12 11.6V20" />,
  taxi: <path d="M4 17v-4.2l2-4.8h12l2 4.8V17zM9.5 8V5.5h5V8M4 12.8h16M7 17v2M17 17v2" />,
  flag: <path d="M6 21V4M6 5h12l-2.6 4L18 13H6" />,
  heart: (
    <path
      d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z"
      fill="currentColor"
      stroke="none"
    />
  ),
  car: <path d="M4 16.5v-4l2-4.5h12l2 4.5v4zM4 12.5h16M7 16.5v2M17 16.5v2" />,
  bag: <path d="M5 8.5h14L20 20H4zM9 8.5V7a3 3 0 0 1 6 0v1.5" />,
}

export function Icon({
  name,
  size = 22,
  className = '',
}: {
  name: keyof typeof PATHS | string
  size?: number
  className?: string
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.1}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  )
}
