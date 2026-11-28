// Illustrated "POV" scenes for the preview only (the real app uses your camera photos).
const wrap = (inner, defs = "") =>
  "data:image/svg+xml," +
  encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 360 640' preserveAspectRatio='xMidYMid slice'><defs>${defs}<filter id='g'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .07 0'/><feComposite in2='SourceGraphic' operator='in'/></filter></defs>${inner}<rect width='360' height='640' filter='url(#g)'/></svg>`);

// 1. Morning coffee on a wooden desk, top-down POV
const coffee = wrap(`
<rect width='360' height='640' fill='url(#wood)'/>
${Array.from({ length: 9 }, (_, i) => `<path d='M0 ${i * 75 + 20} Q180 ${i * 75 + 40} 360 ${i * 75 + 10}' stroke='#9A6A44' stroke-opacity='.18' stroke-width='3' fill='none'/>`).join("")}
<rect x='30' y='70' width='170' height='230' rx='8' fill='#FBF7EF' transform='rotate(-8 115 185)'/>
${[0, 1, 2, 3, 4, 5, 6].map((i) => `<rect x='52' y='${110 + i * 24}' width='${110 - (i % 3) * 18}' height='6' rx='3' fill='#C9BBAA' transform='rotate(-8 115 185)'/>`).join("")}
<ellipse cx='230' cy='400' rx='96' ry='96' fill='#000' opacity='.15'/>
<circle cx='222' cy='388' r='92' fill='#F4EEE6'/><circle cx='222' cy='388' r='74' fill='#6B3E22'/>
<circle cx='222' cy='388' r='64' fill='#8A5530'/>
<path d='M222 352c-14 10-14 26 0 40 14-14 14-30 0-40z M222 392c-22 2-30 18-26 30 10-6 18-14 26-30z M222 392c22 2 30 18 26 30-10-6-18-14-26-30z' fill='#F1DCC2' opacity='.9'/>
<path d='M300 360c40 0 40 56 0 56' stroke='#F4EEE6' stroke-width='16' fill='none'/>
<rect x='40' y='470' width='120' height='120' rx='20' fill='#2B2B2E' transform='rotate(12 100 530)'/><rect x='48' y='478' width='104' height='104' rx='14' fill='#3A3A40' transform='rotate(12 100 530)'/>
<circle cx='300' cy='120' r='22' fill='#7FB069'/><circle cx='318' cy='100' r='16' fill='#9BC77F'/><circle cx='286' cy='96' r='14' fill='#6A9F55'/>`,
  `<linearGradient id='wood' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#C89A6C'/><stop offset='1' stop-color='#A8774D'/></linearGradient>`);

// 2. City from an office window at golden hour
const city = wrap(`
<rect width='360' height='640' fill='url(#sky)'/>
<circle cx='250' cy='250' r='46' fill='#FFE3A8' opacity='.9'/>
${[[0, 300, 60], [50, 250, 50], [95, 330, 44], [135, 210, 58], [190, 290, 40], [225, 180, 62], [282, 270, 46], [322, 230, 50]].map(([x, y, w]) => `<rect x='${x}' y='${y}' width='${w}' height='${640 - y}' fill='#3B2F4A' opacity='.92'/>${Array.from({ length: 14 }, (_, r) => Array.from({ length: Math.floor(w / 14) }, (_, c) => (r * 7 + c * 3 + x) % 5 === 0 ? `<rect x='${x + 5 + c * 13}' y='${y + 12 + r * 22}' width='6' height='9' fill='#FFD27A' opacity='.85'/>` : "").join("")).join("")}`).join("")}
<rect x='0' y='0' width='360' height='640' fill='none' stroke='#1E1A22' stroke-width='26'/>
<rect x='172' y='0' width='16' height='640' fill='#1E1A22'/>
<rect x='0' y='540' width='360' height='100' fill='#2A2430'/>
<rect x='30' y='560' width='90' height='8' rx='4' fill='#4A4152'/>`,
  `<linearGradient id='sky' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#6E7FD1'/><stop offset='.5' stop-color='#F1A5A0'/><stop offset='1' stop-color='#FFD5A0'/></linearGradient>`);

// 3. Sunset over the sea
const sunset = wrap(`
<rect width='360' height='640' fill='url(#s2)'/>
<circle cx='180' cy='330' r='70' fill='#FFE1A1'/>
<rect y='340' width='360' height='300' fill='url(#sea)'/>
${Array.from({ length: 12 }, (_, i) => `<rect x='${130 + (i % 3) * 14 - i * 2}' y='${352 + i * 16}' width='${100 - i * 5}' height='3' rx='1.5' fill='#FFE7B5' opacity='${0.8 - i * 0.05}'/>`).join("")}
<path d='M0 560 Q90 520 200 560 T360 550 V640 H0z' fill='#E9C9A0'/>
<path d='M30 600c20-6 40-6 60 0' stroke='#D2AE84' stroke-width='3' fill='none'/>
<path d='M60 160 q10 -8 20 0 q10 -8 20 0' stroke='#3A2A3E' stroke-width='3' fill='none'/>
<path d='M260 120 q8 -6 16 0 q8 -6 16 0' stroke='#3A2A3E' stroke-width='3' fill='none'/>`,
  `<linearGradient id='s2' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#3F3D8F'/><stop offset='.45' stop-color='#E2708A'/><stop offset='.75' stop-color='#FFB677'/></linearGradient><linearGradient id='sea' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#C2607E'/><stop offset='1' stop-color='#4A3A7A'/></linearGradient>`);

// 4. Lunch bowl (her own post)
const lunch = wrap(`
<rect width='360' height='640' fill='#E9E2D6'/>
<rect y='0' width='360' height='640' fill='url(#cloth)'/>
<ellipse cx='180' cy='340' rx='150' ry='150' fill='#000' opacity='.12'/>
<circle cx='176' cy='330' r='146' fill='#FFFFFF'/><circle cx='176' cy='330' r='118' fill='#F3EFE8'/>
<path d='M100 300c30-50 120-60 160-10 10 60-30 120-90 120s-90-50-70-110z' fill='#E4572E'/>
${Array.from({ length: 22 }, (_, i) => `<circle cx='${120 + (i * 37) % 120}' cy='${280 + (i * 23) % 110}' r='4' fill='#F7C548' opacity='.85'/>`).join("")}
<path d='M200 230c30 0 60 20 70 50-30 10-60 0-70-50z' fill='#7FB069'/>
<path d='M90 330c20-30 50-40 70-30-10 30-40 40-70 30z' fill='#9BC77F'/>
<ellipse cx='240' cy='380' rx='34' ry='22' fill='#C7884F'/><ellipse cx='240' cy='380' rx='24' ry='14' fill='#DDA36A'/>
<rect x='300' y='120' width='14' height='280' rx='7' fill='#B9B2A8' transform='rotate(18 307 260)'/>
<rect x='40' y='520' width='120' height='70' rx='18' fill='#F0506E' opacity='.85'/>`,
  `<pattern id='cloth' width='40' height='40' patternUnits='userSpaceOnUse'><rect width='40' height='40' fill='#EDE6DA'/><rect width='20' height='40' fill='#E3D9C9' opacity='.6'/><rect width='40' height='20' fill='#E3D9C9' opacity='.6'/></pattern>`);

// 5. Sneakers on the pavement
const shoes = wrap(`
<rect width='360' height='640' fill='#8E8A86'/>
${Array.from({ length: 8 }, (_, r) => Array.from({ length: 5 }, (_, c) => `<rect x='${c * 80 - (r % 2) * 40}' y='${r * 84}' width='78' height='82' fill='#9C9893' stroke='#7D7975' stroke-width='3'/>`).join("")).join("")}
<g transform='translate(70 300) rotate(-12)'><path d='M0 60c0-40 30-70 70-60 20 6 30 30 60 40 20 8 30 30 20 50H10C4 90 0 76 0 60z' fill='#F7F3EE'/><path d='M10 90h140' stroke='#F0506E' stroke-width='10'/><path d='M50 30l30 10M44 44l30 10M38 58l30 10' stroke='#2B2B2E' stroke-width='4' stroke-linecap='round'/></g>
<g transform='translate(170 380) rotate(10)'><path d='M0 60c0-40 30-70 70-60 20 6 30 30 60 40 20 8 30 30 20 50H10C4 90 0 76 0 60z' fill='#F7F3EE'/><path d='M10 90h140' stroke='#F0506E' stroke-width='10'/><path d='M50 30l30 10M44 44l30 10M38 58l30 10' stroke='#2B2B2E' stroke-width='4' stroke-linecap='round'/></g>
<circle cx='300' cy='120' r='18' fill='#E9A13B' opacity='.9'/><path d='M300 102c6 6 6 30 0 36' stroke='#B26F1A' stroke-width='2' fill='none'/>`);

export const DEMO_PHOTOS = [coffee, city, sunset, lunch, shoes];
