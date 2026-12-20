const icons = {
  sound:'M3 10h4l5-5v18l-5-5H3z M16 9q6 5 0 10M20 5q10 9 0 18',
  mute:'M3 10h4l5-5v18l-5-5H3z M17 10l8 8m0-8-8 8',
  full:'M4 11V4h7m6 0h7v7m0 6v7h-7m-6 0H4v-7',
  exit:'M11 4v7H4m13-7v7h7m-7 13v-7h7m-13 7v-7H4',
  book:'M14 8Q9 4 2 5v17q7-1 12 2 5-3 12-2V5Q19 4 14 8v16M6 11l4 1m-4 3 4 1m8-4 4-1m-4 5 4-1',
  close:'M6 6l16 16M6 22 22 6',
  warrior:'M10 18L23 3h3l-2 6-12 11M5 14l9 9M3 25l6-6m-7 4 3 3',
  farmer:'M4 25 20 9M16 13Q15 5 25 3q-1 10-9 10zM12 17Q5 15 9 6q6 5 3 11zM8 21q-7-1-5-10 6 4 5 10zM12 17q3 7 12 2-6-5-12-2zM8 21q1 7 11 4-6-6-11-4z',
  miner:'M3 23 19 7l3 3L6 26zM5 3Q24 2 25 23 17 10 5 3z',
  ore:'M2 16l6-8 8-5 9 8-2 11-12 3zM2 16l13-2 10-3M15 14l1-11m-1 11-4 11',
  gold:'M25 14A11 11 0 1 0 3 14a11 11 0 1 0 22 0M14 7l5 7-5 7-5-7z',
  heart:'M14 24C-7 10 7 0 14 9c7-9 21 1 0 15z',
  heal:'M11 4h6v7h7v6h-7v7h-6v-7H4v-6h7z',
  defend:'M14 3q5 4 11 4-1 13-11 18Q4 20 3 7q6 0 11-4zM14 7v14',
  forge:'M2 7h10v3h14q-3 6-9 6v4l4 4H6l4-4v-5Q3 14 2 7z',
  check:'M3 13l8 8L25 6',
  arrow:'M3 14h22M16 5l9 9-9 9',
  star:'M14 1l3 10 9 3-9 3-3 10-3-10-9-3 9-3z',
  dawn:'M2 21h24M4 25h20M7 21a7 7 0 1 1 14 0M14 3v6M3 8l4 4M25 8l-4 4',
}
export function icon(name:keyof typeof icons) {
  return `<svg aria-hidden="true" class="icon" viewBox="0 0 28 28"><path d="${icons[name]}"/></svg>`
}
export const emblem = `<svg class="crest" aria-hidden="true" viewBox="0 0 380 140" fill="none" stroke="currentColor">
<g id="feather">
<path d="M185 120C117 51 73 90 10 23Q85 60 132 54L177 94M171 113Q102 96 54 58M152 110Q85 99 62 79L90 86M178 114L135 104"/>
<path fill="currentColor" d="M140 81C101 52 73 80 10 23Q58 59 117 61L145 79 M128 83Q73 75 46 54Q88 77 128 80 M163 106Q103 102 74 79L140 99"/>
<path d="M184 115Q122 77 161 26Q142 64 183 99" fill="currentColor"/>
<circle cx="83" cy="97" r="2"/><path d="M65 98h-26m89-52-21-22m-6 2-1-8-7-2 7-1 1-10 2 10 7 1-7 2z"/>
</g>
<use href="#feather" transform="translate(380 0) scale(-1 1)"/>
<circle cx="190" cy="68" r="46"/><circle cx="190" cy="68" r="51" stroke-dasharray="1 5"/>
<path d="M190 3L210 66 190 134 170 66zM130 68L190 50 250 68 190 88z" />
<path fill="currentColor" d="M190 3L196 59 229 68 196 75 190 134 184 75 151 68 184 59Z"/>
<path fill="#101531" d="M190 51L197 68 190 85 183 68Z"/>
</svg>`
