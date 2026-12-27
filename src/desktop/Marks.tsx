// Control paths taken from the rendered reference.
export function External() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path
        fill="currentColor"
        d="M3.33 14c-.36 0-.68-.13-.94-.39A1.28 1.28 0 0 1 2 12.67V3.33c0-.36.13-.68.39-.94.26-.26.58-.39.94-.39H8v1.33H3.33v9.34h9.34V8H14v4.67c0 .36-.13.68-.39.94-.26.26-.58.39-.94.39H3.33Zm3.14-3.53-.94-.94 6.2-6.2H9.33V2H14v4.67h-1.33V4.27l-6.2 6.2Z"
      />
    </svg>
  )
}

export function Arrow() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <path fill="currentColor" d="M4.27 12.67 3.33 11.73 10.4 4.67H4V3.33h8.67V12h-1.34V5.6l-7.06 7.07Z" />
    </svg>
  )
}

export function Down() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path
        fill="currentColor"
        d="M8 14.67 3.33 10l.94-.95 3.06 3.07V7.33h1.34v4.79l3.06-3.05.94.93L8 14.67ZM7.33 6V4h1.34v2H7.33Zm0-3.33V1.33h1.34v1.34H7.33Z"
      />
    </svg>
  )
}

export function Tail() {
  return (
    <svg className="bubble-tail" viewBox="42 44 19 14" aria-hidden="true">
      <path
        fill="#fff"
        d="M43.2523 45.569C49.832 44.1854 53.7727 44.511 59.7471 45.6565C60.3661 45.7752 60.4087 46.6801 59.8225 46.9116C56.5601 48.1996 54.6814 50.3215 54.4294 56.4515C54.4075 56.9837 53.7588 57.2542 53.3801 56.8796L42.959 46.5724C42.6224 46.2394 42.789 45.6664 43.2523 45.569Z"
      />
    </svg>
  )
}
