// Miniatures for the hands on the gallery. Public game bundles stay unloaded.
// All paths share a 72-unit stage, the ink and the cream of the walking gloves.
const star = '<path fill="#ffce48" d="m0-9 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z"/>';
const pictures = {
  runner: `
    <path fill="#5cead8" d="m25 40-21-2 10 9-8 5 24 1m6-8-20 14 19-5"/>
    <path fill="#13847c" d="M8 31q-1 8 9 13l34 6q15 1 17-21L50 42Z"/>
    <path fill="#ffc43b" d="M7 27q5-3 17 2l22 3Q58 31 63 22q8 2 4 12-5 13-18 11l-27-5Q7 39 7 27Z"/>
    <path fill="#fff8e8" d="m24 29 2 11 9 2-3-12m17 2 5 12 7-4-5-10"/>
    <path fill="none" stroke="#fff8e8" d="m28 22 12 2m-20-9 21 3"/>
    <g transform="translate(51 20) scale(.83)">${star}</g>`,
  cards: `
    <rect x="13" y="6" width="46" height="60" rx="6" fill="#ef9f35"/>
    <rect x="17" y="10" width="38" height="52" rx="3" fill="#21526a"/>
    <path fill="#955238" d="M21 19q13 9 29-1l-2 10q7 7 2 21H23q-6-12 0-21Z"/>
    <path fill="#fff5da" d="M36 27c-17-13-25 15 0 18 25-3 17-31 0-18Z" stroke-width="1.4"/>
    <path d="M30 32v3m12-3v3" stroke-width="5"/><path fill="#ffb73f" d="m32 37 8-1-4 6Z" stroke-width="1.5"/>
    <path fill="#fff4d1" d="M21 45h30v13H21z"/><path fill="none" d="m22 46 14 8 14-8"/>
    <circle cx="36" cy="53" r="4" fill="#e45237"/>
    <g transform="translate(16 13)">${star}</g>`,
  chess: `
    <path fill="#427b9c" d="m13 56 9-10h28l10 10v8H13Z"/>
    <path fill="#ffd46b" d="M13 56h47v6H13z"/>
    <path fill="#203f60" d="M17 33q18-30 38 0v10Q36 61 17 43Z"/>
    <path fill="#ffe196" d="m24 37 9 3-3 5-5-1Zm24 0-9 3 3 5 5-1Z" stroke-width="1"/>
    <path fill="#76bce3" d="M20 29Q34 6 52 29l11-6q-2 12-13 13l-11-1-3 14-4-14-11 1Q10 34 9 23Z"/>
    <path fill="#ffbf43" d="m36 21 6 8-6 7-6-7Z"/>
    <g transform="translate(16 14) scale(.74)">${star}</g>
    <g transform="translate(36 10) scale(.92)">${star}</g>
    <g transform="translate(56 14) scale(.74)">${star}</g>`,
  guard: `
    <ellipse cx="36" cy="59" rx="29" ry="8" fill="#86cc70"/>
    <path d="M35 31V5" stroke-width="4"/><path fill="#f26a56" d="M36 5q14-4 22 5-12 1-22 7Z"/>
    <path fill="#f5d7a7" d="M22 33h27l5 26H17Z"/>
    <path fill="#ffb34e" d="M16 21h9v6h6v-6h10v6h6v-6h9v13l-6 4H22l-6-4Z"/>
    <path fill="#36aca8" d="m36 35 12 5q-1 13-12 18-11-5-12-18Z"/>
    <path fill="#fff9c6" stroke="none" d="m36 38 2 5 5 1-5 2-2 6-2-6-5-2 5-1Z"/>`,
  chaoshengli: `
    <path fill="none" stroke="#fff8de" stroke-width="3.5" d="M19 19c6-5-7-6 1-12m12 11c7-5-5-7 1-14m11 15c8-4-4-7 2-11"/>
    <path fill="#50a5bf" d="M24 53h24v10H24Z"/>
    <ellipse cx="36" cy="34" rx="31" ry="11" fill="#ffba4d"/>
    <path fill="#f6f0ce" d="M43 35 62 11q7-3 5 5L49 39Z"/>
    <g fill="#fff9e6" stroke-width="2"><circle cx="21" cy="31" r="8"/><circle cx="36" cy="27" r="9"/>
    <circle cx="50" cy="32" r="8"/><circle cx="31" cy="38" r="8"/></g>
    <path d="m20 33 5 3m12-12 5 2m-2 11 6-4" stroke="#279767" stroke-width="4"/>
    <path fill="#fffbef" d="M5 34q31 16 62 0Q62 61 36 60T5 34Z"/>
    <path fill="none" stroke="#2887a1" stroke-width="4" d="M11 42q24 11 50 0"/>`,
  games: `
    <path fill="#7fdfef" d="M14 39 27 23q5-5 22-2l10 16Z"/>
    <path d="m38 22-4 13m23 1 3-14m-6-1h12" stroke-width="4"/>
    <path fill="#fc6046" d="M5 43q4-10 24-9l31-3q8 4 6 19H6Z"/>
    <path d="M9 40h9m14-1 12-1" stroke="#fff5af" stroke-width="4"/>
    <g fill="#26364e"><circle cx="20" cy="50" r="9"/><circle cx="54" cy="50" r="10"/></g>
    <path d="M19 50h2m32 0h2" stroke="#ffd964" stroke-width="6"/>
    <path fill="none" d="m7 26 9-2m-1-6 13-4" stroke="#fff6c8"/>`,
  atlas: `
    <g transform="rotate(-14 32 45)"><rect x="11" y="12" width="41" height="51" rx="4" fill="#8478ce"/></g>
    <rect x="20" y="7" width="41" height="54" rx="5" fill="#ffe7ad"/>
    <path fill="#413778" d="M25 12h31v39H25Z"/>
    <path fill="#bbb1ff" d="m30 45 4-9-3-13 9-7 10 8-3 12 5 9Z"/>
    <path fill="#805fd2" stroke-width="1.7" d="m40 19 9 7-5 10-4 3Z"/>
    <path d="m35 28 10 1" stroke="#83ffec"/><path d="M33 56h15" stroke-width="2"/>
    <g transform="translate(57 13) scale(.85)">${star}</g>`,
  cslab: `
    <path fill="none" stroke-width="8" d="M36 14v11L17 40v13m19-28 19 15v13"/>
    <path fill="none" stroke="#fffbe6" stroke-width="3" d="M36 14v11L17 40v13m19-28 19 15v13"/>
    <circle cx="36" cy="15" r="11" fill="#ffcb4b"/>
    <circle cx="17" cy="52" r="11" fill="#70ddbd"/><circle cx="55" cy="52" r="11" fill="#ff8869"/>
    <path fill="none" stroke="#fff" d="M31 14q0-4 5-4M12 51q0-4 5-4m33 4q0-4 5-4"/>`,
  crossborder: `
    <path fill="#f6bb67" d="M8 22 35 8l29 14v30L36 65 8 52Z"/>
    <path fill="#da8746" d="m36 36 28-14v30L36 65Z"/>
    <path fill="#fff1bf" d="M8 22 35 8l29 14-28 14Z"/>
    <path fill="#249c90" d="M17 17 29 11l27 15v12l-11 5V32Z"/>
    <path fill="#fff9e2" d="m14 35 15 7v11l-15-6Z" stroke-width="1.8"/>
    <path d="m18 41 6 3" stroke-width="2"/>`,
  'model-lab': `
    <rect x="6" y="11" width="60" height="49" rx="6" fill="#fff6d9"/>
    <path fill="#507ada" d="M6 22v-6q0-5 6-5h48q6 0 6 6v5Z"/>
    <path d="M14 17h2m6 0h2" stroke="#fff"/><path fill="none" d="M15 50 27 37l12 8 17-16" stroke="#4167b2" stroke-width="5"/>
    <path fill="none" d="m15 44 10-11 14 5 16-5" stroke="#f07443" stroke-dasharray="2 5"/>
    <circle cx="54" cy="31" r="5" fill="#ffba43"/>`,
  astrolabe: `
    <circle cx="36" cy="36" r="23" fill="#22425a" stroke-width="6"/>
    <g stroke="#ffd776" fill="none"><circle cx="36" cy="36" r="23"/>
    <ellipse cx="36" cy="36" rx="11" ry="23" transform="rotate(34 36 36)"/>
    <path d="M18 23 54 49"/></g>
    <ellipse cx="36" cy="36" rx="34" ry="11" transform="rotate(-26 36 36)" fill="none" stroke="#ffab36"/>
    <circle cx="36" cy="36" r="9" fill="#5ce5cf"/>
    <g transform="translate(54 13) scale(.9)">${star}</g>`,
  'putian-voice': `
    <path fill="#71deb5" d="M14 33h7c0 22 30 22 30 0h7q0 18-18 22v6h9v6H23v-6h9v-6Q14 51 14 33Z"/>
    <rect x="24" y="5" width="24" height="38" rx="12" fill="#ffb747"/>
    <path d="M25 17h7m8 0h7m-22 8h7m8 0h7m-17 8h12"/>
    <path fill="none" d="M14 13Q6 18 12 25m46-12q8 5 2 12" stroke="#fff5cc"/>`,
};

export function propIcon(id) {
  if (!Object.hasOwn(pictures, id)) return '';
  return '<svg viewBox="0 0 72 72" fill="none" stroke="#192d38" stroke-width="3" ' +
    'stroke-linecap="round" stroke-linejoin="round">' + pictures[id] + '</svg>';
}
