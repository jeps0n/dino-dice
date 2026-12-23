export function DinoEgg() {
  return <svg className="dino-egg" viewBox="0 0 40 48" aria-hidden="true">
    <path
      d="M20 3 C10 3 4 23 4 31 C4 41 11 45 20 45 C29 45 36 41 36 31 C36 23 30 3 20 3Z"
      fill="var(--purple-master)"
      stroke="var(--purple-lavender)"
      strokeWidth="1.2"
    />
    <g fill="var(--purple-detail)">
      <ellipse cx="15" cy="15" rx="4" ry="5" transform="rotate(25 15 15)"/>
      <ellipse cx="27" cy="26" rx="5" ry="3.5" transform="rotate(-30 27 26)"/>
      <ellipse cx="12" cy="34" rx="3.5" ry="4"/>
      <ellipse cx="24" cy="40" rx="3" ry="2"/>
    </g>
  </svg>;
}
