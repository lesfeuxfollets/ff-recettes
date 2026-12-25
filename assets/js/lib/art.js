// Illustrations vectorielles (style « aplat ») affichées à la place d'une photo, et choix automatique de l'illustration
// la plus adaptée à une recette (d'après son titre, ses étiquettes, son type de plat).
// Aucun accès au DOM ici : testable dans Node. Les couleurs sont définies par des classes CSS (.art .a-…) dans app.css.
import { normalize } from './text.js';
import { describeComposed, COMPOSED_PREFIX } from './compose.js';

const SH = (rx = 66) => `<ellipse class="a-sh" cx="100" cy="132" rx="${rx}" ry="7"/>`;
const STEAM = (x = 0) => `<path class="a-steam" d="M${84 + x} 46c-6-8 6-12 0-22M${104 + x} 44c-6-8 6-12 0-22M${124 + x} 46c-6-8 6-12 0-22"/>`;
const STAR = (cx, cy, s = 1) => `<path class="a-gd" transform="translate(${cx} ${cy}) scale(${s})" d="M0-12l4 7 8-3-3 8 7 4-8 3-1 8-7-6-7 6-1-8-8-3 7-4-3-8 8 3z"/>`;
const GRAIN = (x, y, r = -20) => `<ellipse class="a-cr" cx="${x}" cy="${y}" rx="5" ry="2.4" transform="rotate(${r} ${x} ${y})"/>`;

export const ART = {
  soupe: `${SH(68)}<path class="a-ac" d="M28 72h144c0 34-28 54-72 54S28 106 28 72z"/><path class="a-hl" d="M42 84c6 16 18 26 34 32"/><rect class="a-acd" x="76" y="120" width="48" height="9" rx="4.5"/><ellipse class="a-acl" cx="100" cy="72" rx="72" ry="13"/><ellipse class="a-o" cx="100" cy="72" rx="63" ry="9.5"/><ellipse class="a-y" cx="84" cy="70.5" rx="14" ry="3" opacity=".7"/><circle class="a-g" cx="116" cy="73" r="3"/><circle class="a-g" cx="127" cy="71" r="2.4"/><circle class="a-g" cx="106" cy="75" r="2.2"/>${STEAM()}`,

  salade: `${SH(68)}<path class="a-gd" d="M38 78c-8-26 14-40 32-30 8-18 36-18 42 0 18-10 42 2 34 28z"/><path class="a-g" d="M50 78c-4-16 10-28 24-20 6-10 26-10 32 0 14-8 30 2 24 20z"/><circle class="a-r" cx="78" cy="58" r="9"/><path class="a-hl" d="M73 55c1-2 3-3 5-3"/><circle class="a-r" cx="126" cy="57" r="8"/><circle class="a-gl" cx="102" cy="50" r="9"/><circle class="a-g" cx="102" cy="50" r="5"/><circle class="a-o" cx="64" cy="68" r="5"/><path class="a-ac" d="M32 78h136c0 30-28 50-68 50S32 108 32 78z"/><rect class="a-acl" x="28" y="73" width="144" height="9" rx="4.5"/><path class="a-hl" d="M44 92c6 14 18 22 32 26"/>`,

  gratin: `${SH(72)}<rect class="a-acd" x="12" y="80" width="20" height="9" rx="4.5"/><rect class="a-acd" x="168" y="80" width="20" height="9" rx="4.5"/><path class="a-ac" d="M26 78h148l-10 36c-3 10-9 14-20 14H56c-11 0-17-4-20-14z"/><path class="a-hl" d="M40 96l6 14"/><ellipse class="a-acl" cx="100" cy="78" rx="76" ry="9"/><path class="a-y" d="M30 78c4-12 24-16 36-20s28-6 44-2 34 6 44 22z"/><ellipse class="a-o" cx="62" cy="70" rx="11" ry="4"/><ellipse class="a-o" cx="108" cy="64" rx="12" ry="4"/><ellipse class="a-o" cx="146" cy="72" rx="10" ry="3.5"/><ellipse class="a-bl" cx="88" cy="72" rx="7" ry="2.5"/>${STEAM()}`,

  quiche: `${SH(76)}<ellipse class="a-b" cx="100" cy="102" rx="76" ry="34"/><ellipse class="a-bl" cx="100" cy="92" rx="76" ry="34"/><ellipse class="a-y" cx="100" cy="91" rx="62" ry="26"/><ellipse class="a-cr" cx="88" cy="84" rx="24" ry="5" opacity=".7"/><circle class="a-r" cx="78" cy="95" r="5.5"/><circle class="a-r" cx="124" cy="88" r="5.5"/><circle class="a-r" cx="104" cy="103" r="5"/><circle class="a-g" cx="98" cy="84" r="3.5"/><circle class="a-g" cx="136" cy="99" r="3.5"/><circle class="a-g" cx="64" cy="86" r="3.5"/><circle class="a-g" cx="118" cy="101" r="3"/>`,

  tarte: `${SH(76)}<ellipse class="a-b" cx="100" cy="102" rx="76" ry="34"/><ellipse class="a-bl" cx="100" cy="92" rx="76" ry="34"/><ellipse class="a-o" cx="100" cy="91" rx="62" ry="26"/><g transform="translate(100 91) scale(1 .42)"><ellipse class="a-y" cx="0" cy="-36" rx="10" ry="18"/><ellipse class="a-y" cx="25" cy="-25" rx="10" ry="18" transform="rotate(45 25 -25)"/><ellipse class="a-y" cx="36" cy="0" rx="10" ry="18" transform="rotate(90 36 0)"/><ellipse class="a-y" cx="25" cy="25" rx="10" ry="18" transform="rotate(135 25 25)"/><ellipse class="a-y" cx="0" cy="36" rx="10" ry="18" transform="rotate(180 0 36)"/><ellipse class="a-y" cx="-25" cy="25" rx="10" ry="18" transform="rotate(225 -25 25)"/><ellipse class="a-y" cx="-36" cy="0" rx="10" ry="18" transform="rotate(270 -36 0)"/><ellipse class="a-y" cx="-25" cy="-25" rx="10" ry="18" transform="rotate(315 -25 -25)"/><circle class="a-r" cx="0" cy="0" r="9"/></g>`,

  gateau: `<ellipse class="a-sh" cx="100" cy="134" rx="74" ry="7"/><ellipse class="a-ac" cx="100" cy="126" rx="78" ry="13"/><ellipse class="a-w" cx="100" cy="124" rx="70" ry="10"/><rect class="a-bd" x="56" y="94" width="88" height="26" rx="6"/><rect class="a-cr" x="56" y="84" width="88" height="11"/><rect class="a-b" x="56" y="68" width="88" height="17"/><rect class="a-pk" x="52" y="56" width="96" height="14" rx="7"/><path class="a-pk" d="M62 68v10c0 4 6 4 6 0V68zM90 68v14c0 4 6 4 6 0V68zM124 68v8c0 4 6 4 6 0V68z"/><circle class="a-r" cx="100" cy="46" r="8"/><path class="a-st" d="M100 38c2-8 8-10 12-10"/><circle class="a-w" cx="72" cy="63" r="1.8"/><circle class="a-w" cx="108" cy="62" r="1.8"/><circle class="a-w" cx="130" cy="64" r="1.8"/>`,

  biscuit: `${SH(72)}<circle class="a-b" cx="64" cy="86" r="31"/><circle class="a-bl" cx="64" cy="86" r="28"/><circle class="a-bd" cx="52" cy="76" r="4.5"/><circle class="a-bd" cx="74" cy="72" r="4"/><circle class="a-bd" cx="66" cy="94" r="5"/><circle class="a-bd" cx="82" cy="90" r="3.5"/><circle class="a-bd" cx="50" cy="96" r="3.5"/><circle class="a-b" cx="132" cy="78" r="29"/><circle class="a-bl" cx="132" cy="78" r="26"/><circle class="a-bd" cx="120" cy="70" r="4"/><circle class="a-bd" cx="140" cy="66" r="4.5"/><circle class="a-bd" cx="134" cy="88" r="4"/><circle class="a-bd" cx="148" cy="82" r="3.5"/><circle class="a-b" cx="102" cy="108" r="23"/><circle class="a-bl" cx="102" cy="108" r="20"/><circle class="a-bd" cx="94" cy="102" r="3.5"/><circle class="a-bd" cx="110" cy="104" r="3.5"/><circle class="a-bd" cx="102" cy="116" r="4"/>`,

  creme: `${SH(52)}<path class="a-glass" d="M62 50h76l-8 66c-1 9-6 12-14 12H84c-8 0-13-3-14-12z"/><path class="a-b" d="M66 62h68l-2 16H68z"/><path class="a-cr" d="M68 78h64l-2 18H70z"/><path class="a-bd" d="M70 96h60l-1.5 14c-1 8-5 10-12 10H84c-7 0-11-2-12-10z"/><path class="a-w" d="M64 50c0-14 12-20 20-14 6-9 22-9 27 2 9-4 22 2 20 12z"/><circle class="a-r" cx="102" cy="30" r="7"/><path class="a-st" d="M102 23c1-6 6-8 10-8"/><path class="a-hl" d="M72 66l4 44"/><rect class="a-gr" x="146" y="36" width="5" height="78" rx="2.5" transform="rotate(14 148 75)"/><ellipse class="a-gr" cx="136" cy="30" rx="8" ry="12" transform="rotate(14 136 30)"/>`,

  glace: `${SH(40)}<path class="a-bl" d="M74 80l26 52 26-52z"/><path class="a-st" d="M82 92l30 22M118 92L92 114M89 106l15 12"/><circle class="a-pk" cx="100" cy="66" r="28"/><path class="a-pk" d="M74 72c-5 10 0 16 4 16s7-7 4-16zM118 74c-4 8-1 14 3 14s6-6 3-14z"/><circle class="a-bd" cx="100" cy="44" r="21"/><circle class="a-w" cx="92" cy="38" r="3" opacity=".5"/><circle class="a-r" cx="100" cy="22" r="7"/><path class="a-st" d="M100 15c1-5 5-7 9-7"/><path class="a-hl" d="M82 62c3-6 8-9 13-10"/>`,

  crepe: `<ellipse class="a-sh" cx="100" cy="134" rx="76" ry="7"/><ellipse class="a-ac" cx="100" cy="116" rx="80" ry="15"/><ellipse class="a-w" cx="100" cy="114" rx="72" ry="12"/><rect class="a-b" x="48" y="92" width="104" height="18" rx="9"/><rect class="a-bl" x="48" y="82" width="104" height="14" rx="7"/><rect class="a-b" x="48" y="72" width="104" height="14" rx="7"/><rect class="a-bl" x="48" y="62" width="104" height="14" rx="7"/><ellipse class="a-y" cx="100" cy="62" rx="52" ry="10"/><path class="a-o" d="M56 62c14-5 62-7 88 0-1 7-4 8-6 14-2 6-6 6-6 0 0-6-10-6-10 2 0 8-6 10-10 4-4-6-12-4-12 4 0 6-8 6-10 0-2-6-10-6-12 2-2 6-8 4-8-2 0-6-6-12-14-20z"/><circle class="a-r" cx="100" cy="50" r="10"/><path class="a-gd" d="M94 44l6-6 6 6z"/><circle class="a-yl" cx="96" cy="49" r="1.6"/><circle class="a-yl" cx="104" cy="52" r="1.6"/>`,

  pain: `${SH(76)}<path class="a-b" d="M26 98c4 10 12 16 24 16h100c12 0 20-6 24-16z"/><path class="a-bl" d="M24 98c-6-34 22-54 76-54s82 20 76 54z"/><path class="a-stc" d="M62 64l14 18M92 56l14 20M122 60l14 18"/><path class="a-hl" d="M40 84c4-12 12-20 24-26"/><path class="a-stg" d="M162 124c0-18 4-30 12-40"/><path class="a-y" d="M174 84c-6-2-8-8-6-12 6 0 10 6 6 12zM170 98c-6-2-8-8-6-12 6 0 10 6 6 12zM178 98c6-2 8-8 6-12-6 0-10 6-6 12z"/>`,

  pizza: `${SH(78)}<ellipse class="a-b" cx="100" cy="96" rx="76" ry="38"/><ellipse class="a-bl" cx="100" cy="88" rx="76" ry="38"/><ellipse class="a-r" cx="100" cy="88" rx="64" ry="31"/><ellipse class="a-y" cx="100" cy="88" rx="58" ry="28"/><path class="a-st" d="M100 88L44 76M100 88l56-12M100 88l-14 28M100 88l30 25M100 88V60" opacity=".5"/><ellipse class="a-rd" cx="76" cy="82" rx="9" ry="5"/><ellipse class="a-rd" cx="122" cy="76" rx="9" ry="5"/><ellipse class="a-rd" cx="104" cy="102" rx="9" ry="5"/><ellipse class="a-rd" cx="136" cy="96" rx="8" ry="4.5"/><circle class="a-gd" cx="92" cy="94" r="3.5"/><circle class="a-gd" cx="60" cy="90" r="3.2"/><circle class="a-gd" cx="116" cy="90" r="3.5"/><path class="a-g" d="M96 70c3-7 10-7 13-2-3 6-9 7-13 2zM70 98c3-7 10-7 13-2-3 6-9 7-13 2z"/>`,

  pates: `<ellipse class="a-sh" cx="100" cy="132" rx="82" ry="7"/><ellipse class="a-ac" cx="100" cy="98" rx="84" ry="32"/><ellipse class="a-w" cx="100" cy="96" rx="74" ry="26"/><path class="a-pa" d="M52 92c6-28 40-34 60-26s36 10 38 22c2 14-24 22-48 20s-48-4-50-16z"/><path class="a-pa" d="M66 84c10-18 34-20 52-10 14 8 22 16 8 24"/><path class="a-pa" d="M78 94c14 8 32 8 44-2M72 76c12-8 30-10 44-4"/><ellipse class="a-r" cx="102" cy="76" rx="22" ry="9"/><ellipse class="a-rd" cx="96" cy="76" rx="8" ry="3" opacity=".6"/><path class="a-g" d="M104 68c3-9 14-9 18-3-4 8-13 10-18 3z"/>`,

  riz: `${SH(66)}<path class="a-ac" d="M38 84h124c0 28-24 46-62 46s-62-18-62-46z"/><path class="a-hl" d="M50 94c6 12 14 20 26 24"/><path class="a-w" d="M46 82c0-30 24-46 54-46s54 16 54 46z"/>${GRAIN(78, 58)}${GRAIN(98, 50, 10)}${GRAIN(122, 60, 30)}${GRAIN(88, 72, -10)}${GRAIN(112, 74, 20)}${GRAIN(66, 74, 25)}${GRAIN(134, 76, -15)}<rect class="a-acl" x="34" y="79" width="132" height="9" rx="4.5"/><path class="a-g" d="M92 40c6-12 22-12 26-2-8 8-20 9-26 2z"/><rect class="a-bl" x="146" y="20" width="4" height="74" rx="2" transform="rotate(22 148 57)"/><rect class="a-b" x="156" y="22" width="4" height="74" rx="2" transform="rotate(22 158 59)"/>`,

  plat: `<ellipse class="a-sh" cx="100" cy="134" rx="80" ry="7"/><ellipse class="a-ac" cx="100" cy="98" rx="84" ry="32"/><ellipse class="a-w" cx="100" cy="96" rx="74" ry="26"/><ellipse class="a-b" cx="70" cy="94" rx="30" ry="15"/><path class="a-st" d="M52 90l22 8M60 86l22 8M70 84l20 8" opacity=".6"/><path class="a-cr" d="M96 98c0-16 22-20 32-9 9 10 3 22-12 22-10 0-20-3-20-13z"/><path class="a-yl" d="M112 84c4-4 10-4 12 0-4 3-9 3-12 0z"/><path class="a-stg" d="M138 82c8-4 16-4 22 0M136 90c8-3 18-3 24 2M138 98c8-2 16-1 22 4"/><circle class="a-o" cx="132" cy="108" r="5"/><circle class="a-o" cx="144" cy="110" r="5"/>`,

  sauce: `${SH(62)}<path class="a-hd" d="M48 82c-22-2-26 24-6 30"/><path class="a-ac" d="M44 76h96c0 32-22 50-48 50S44 108 44 76z"/><path class="a-ac" d="M136 78l32-16c5-2 8 2 6 6l-18 20z"/><path class="a-hl" d="M54 90c4 12 12 20 22 24"/><rect class="a-acd" x="72" y="122" width="40" height="8" rx="4"/><ellipse class="a-acl" cx="92" cy="76" rx="50" ry="9"/><ellipse class="a-r" cx="92" cy="76" rx="44" ry="6.5"/><ellipse class="a-rd" cx="82" cy="75" rx="14" ry="2.4" opacity=".55"/><path class="a-g" d="M98 66c3-9 14-9 18-3-4 8-13 10-18 3z"/>`,

  fromage: `${SH(66)}<path class="a-y" d="M32 84l40 20v24L32 108z"/><path class="a-o" d="M72 104l102-32v24L72 128z"/><path class="a-yl" d="M32 84l102-30 40 18-102 32z"/><ellipse class="a-oh" cx="104" cy="106" rx="6" ry="5" transform="rotate(-18 104 106)"/><ellipse class="a-oh" cx="136" cy="96" rx="5" ry="4" transform="rotate(-18 136 96)"/><ellipse class="a-oh" cx="92" cy="118" rx="4" ry="3"/><ellipse class="a-oh" cx="96" cy="80" rx="5" ry="3" transform="rotate(-18 96 80)"/><ellipse class="a-oh" cx="134" cy="70" rx="4" ry="2.5" transform="rotate(-18 134 70)"/><ellipse class="a-oh" cx="50" cy="104" rx="3" ry="3.5"/>`,

  aperitif: `${SH(78)}<rect class="a-b" x="22" y="74" width="156" height="58" rx="12"/><rect class="a-bl" x="22" y="68" width="156" height="58" rx="12"/><rect class="a-cr" x="36" y="82" width="38" height="32" rx="7"/><circle class="a-r" cx="55" cy="98" r="10"/><circle class="a-g" cx="50" cy="94" r="3.5"/><rect class="a-cr" x="81" y="82" width="38" height="32" rx="7"/><path class="a-g" d="M86 100c4-12 22-14 28-2 2 6-6 12-14 12s-14-4-14-10z"/><circle class="a-r" cx="100" cy="98" r="4"/><rect class="a-cr" x="126" y="82" width="38" height="32" rx="7"/><circle class="a-o" cx="145" cy="98" r="10"/><circle class="a-yl" cx="145" cy="98" r="5"/><rect class="a-gr" x="54" y="62" width="2.6" height="28" rx="1.3" transform="rotate(8 55 76)"/><circle class="a-gd" cx="52" cy="60" r="5"/><circle class="a-r" cx="52" cy="60" r="1.8"/><rect class="a-gr" x="144" y="62" width="2.6" height="28" rx="1.3" transform="rotate(-8 145 76)"/><circle class="a-gd" cx="147" cy="60" r="5"/><circle class="a-r" cx="147" cy="60" r="1.8"/>`,

  boisson: `${SH(48)}<path class="a-glass" d="M62 38h76l-8 82c-1 8-6 10-12 10H82c-6 0-11-2-12-10z"/><path class="a-o" d="M67 60h66l-5 58c-1 6-4 8-10 8H82c-6 0-9-2-10-8z"/><rect class="a-yl" x="80" y="64" width="18" height="18" rx="3" transform="rotate(-12 89 73)" opacity=".7"/><rect class="a-yl" x="106" y="78" width="18" height="18" rx="3" transform="rotate(10 115 87)" opacity=".7"/><rect class="a-r" x="108" y="8" width="6" height="76" rx="3" transform="rotate(14 111 46)"/><circle class="a-y" cx="140" cy="40" r="15"/><circle class="a-yl" cx="140" cy="40" r="11"/><path class="a-st" d="M140 29v22M129 40h22M132 32l16 16M148 32l-16 16" opacity=".4"/><path class="a-hl" d="M72 48l4 62"/>`,

  oeuf: `${SH(70)}<ellipse class="a-gk" cx="92" cy="92" rx="66" ry="34"/><rect class="a-gk" x="148" y="86" width="46" height="10" rx="5"/><ellipse class="a-gk2" cx="92" cy="88" rx="58" ry="28"/><path class="a-w" d="M52 88c-4-18 16-28 36-24 20-6 40 6 36 22-2 14-20 22-40 20-18 2-30-6-32-18z"/><circle class="a-y" cx="90" cy="82" r="15"/><circle class="a-o" cx="90" cy="82" r="11"/><ellipse class="a-yl" cx="85" cy="77" rx="4" ry="2.4" opacity=".8"/><circle class="a-g" cx="128" cy="96" r="3"/><circle class="a-g" cx="60" cy="98" r="2.6"/>`,

  'petit-dejeuner': `${SH(74)}<ellipse class="a-gr" cx="62" cy="108" rx="14" ry="11" transform="rotate(-40 62 108)"/><ellipse class="a-o" cx="56" cy="100" rx="16" ry="12" transform="rotate(-50 56 100)"/><ellipse class="a-bl" cx="68" cy="82" rx="19" ry="14" transform="rotate(-25 68 82)"/><ellipse class="a-o" cx="92" cy="72" rx="22" ry="17"/><ellipse class="a-bl" cx="116" cy="82" rx="19" ry="14" transform="rotate(25 116 82)"/><ellipse class="a-o" cx="128" cy="100" rx="16" ry="12" transform="rotate(50 128 100)"/><ellipse class="a-hl" cx="88" cy="66" rx="9" ry="3" opacity=".6"/><path class="a-st" d="M72 94c8-4 12-10 14-18M110 90c-8-4-12-10-14-14" opacity=".35"/><path class="a-hd" d="M184 96c14 0 14 24-2 24"/><rect class="a-ac" x="148" y="86" width="40" height="38" rx="9"/><ellipse class="a-bd" cx="168" cy="88" rx="17" ry="4"/><path class="a-steam" d="M160 74c-4-6 4-8 0-14M174 74c-4-6 4-8 0-14"/>`,

  chocolat: `${SH(70)}<g transform="rotate(-12 100 84)"><rect class="a-gr" x="44" y="54" width="112" height="76" rx="6"/><rect class="a-bd" x="50" y="40" width="100" height="64" rx="5"/><path class="a-stl" d="M75 40v64M100 40v64M125 40v64M50 61h100M50 82h100"/><rect class="a-r" x="44" y="96" width="112" height="26" rx="4"/><path class="a-stl" d="M60 109h80"/></g><rect class="a-bd" x="150" y="100" width="22" height="18" rx="3" transform="rotate(14 161 109)"/><rect class="a-b" x="30" y="108" width="18" height="14" rx="3" transform="rotate(-18 39 115)"/>`,

  sandwich: `${SH(66)}<path class="a-bl" d="M32 70c0-26 30-38 68-38s68 12 68 38z"/><circle class="a-cr" cx="70" cy="52" r="2.4"/><circle class="a-cr" cx="96" cy="44" r="2.4"/><circle class="a-cr" cx="124" cy="52" r="2.4"/><circle class="a-cr" cx="108" cy="60" r="2.4"/><path class="a-g" d="M26 70c6 8 12-2 20 4s14-4 22 2 14-4 22 2 14-4 22 2 14-4 22 2 12 0 18-8v6c-6 10-12 4-18 8s-14-4-22 2-14-4-22 2-14-4-22 2-14-4-22 2-12-2-16-8z"/><rect class="a-r" x="34" y="82" width="132" height="9" rx="4.5"/><path class="a-y" d="M30 90h140l-14 12-16-9-16 9-16-9-16 9-16-9-16 9-16-9z"/><rect class="a-bd" x="32" y="98" width="136" height="14" rx="7"/><path class="a-bl" d="M32 112h136c0 10-8 16-18 16H50c-10 0-18-6-18-16z"/>`,

  'pomme-de-terre': `${SH(72)}<ellipse class="a-pot" cx="72" cy="96" rx="42" ry="28" transform="rotate(-14 72 96)"/><ellipse class="a-bl" cx="62" cy="86" rx="24" ry="7" opacity=".55" transform="rotate(-14 62 86)"/><circle class="a-bd" cx="52" cy="100" r="2.6"/><circle class="a-bd" cx="90" cy="108" r="2.4"/><circle class="a-bd" cx="74" cy="82" r="2.2"/><ellipse class="a-pot" cx="138" cy="86" rx="34" ry="24" transform="rotate(18 138 86)"/><circle class="a-bd" cx="126" cy="90" r="2.4"/><circle class="a-bd" cx="150" cy="80" r="2.2"/><ellipse class="a-pot" cx="108" cy="116" rx="32" ry="15"/><ellipse class="a-yl" cx="108" cy="114" rx="26" ry="11"/><circle class="a-y" cx="100" cy="113" r="1.8"/><circle class="a-y" cx="116" cy="115" r="1.8"/><path class="a-g" d="M100 56c10-14 28-12 32-4-10 10-24 10-32 4z"/><path class="a-stg" d="M100 56c-2 8-2 14 0 20"/>`,

  legumes: `${SH(70)}<g transform="translate(50 84) rotate(-35)"><path class="a-o" d="M-10 -32h20l-7 62c-1 8-5 8-6 0z"/><path class="a-g" d="M-8 -32c-6-10-2-18 2-20 3 7 4 13 4 20zM0 -32c0-13 3-22 8-24 3 9 1 18-3 24zM6 -32c4-8 10-11 14-9-2 8-8 13-14 13z"/><path class="a-st" d="M-5 -16h7M-3 -2h7M-2 12h6" opacity=".4"/></g><circle class="a-gd" cx="100" cy="62" r="20"/><circle class="a-g" cx="82" cy="74" r="16"/><circle class="a-g" cx="118" cy="74" r="16"/><circle class="a-gd" cx="100" cy="76" r="16"/><rect class="a-gl" x="93" y="86" width="14" height="36" rx="6"/><circle class="a-gl" cx="92" cy="58" r="2.4" opacity=".7"/><circle class="a-gl" cx="112" cy="70" r="2.4" opacity=".7"/><circle class="a-r" cx="152" cy="102" r="22"/>${STAR(152, 84, 0.9)}<path class="a-hl" d="M140 100c1-6 5-10 10-11"/>`,

  tomate: `${SH(72)}<circle class="a-r" cx="64" cy="96" r="26"/>${STAR(64, 76, 0.9)}<path class="a-hl" d="M50 94c1-7 6-12 12-13"/><circle class="a-r" cx="124" cy="86" r="30"/>${STAR(124, 62, 1.05)}<path class="a-hl" d="M108 84c2-9 8-14 15-15"/><circle class="a-rd" cx="94" cy="116" r="14"/><circle class="a-r" cx="94" cy="116" r="11"/><circle class="a-yl" cx="94" cy="116" r="6"/><circle class="a-y" cx="92" cy="114" r="1.4"/><circle class="a-y" cx="97" cy="117" r="1.4"/><circle class="a-y" cx="93" cy="119" r="1.4"/>`,

  champignon: `${SH(72)}<path class="a-cr" d="M76 88h30l-4 38c0 6-22 6-22 0z"/><path class="a-bl" d="M44 84c0-30 22-46 48-46s48 16 48 46c0 6-14 10-48 10S44 90 44 84z"/><path class="a-cr" d="M50 88c10 6 24 9 42 9s32-3 42-9c-2 9-16 13-42 13S52 97 50 88z"/><circle class="a-b" cx="76" cy="62" r="4"/><circle class="a-b" cx="104" cy="52" r="3.4"/><circle class="a-b" cx="116" cy="72" r="3.8"/><path class="a-hl" d="M60 72c3-12 10-20 22-24"/><g transform="translate(142 70) scale(.5)"><path class="a-cr" d="M-14 36h28l-4 38c0 6-20 6-20 0z"/><path class="a-bl" d="M-48 32c0-30 22-46 48-46s48 16 48 46c0 6-14 10-48 10s-48-4-48-10z"/><path class="a-cr" d="M-42 36c10 6 24 9 42 9s32-3 42-9c-2 9-16 13-42 13s-40-4-42-13z"/></g>`,

  courgette: `${SH(74)}<g transform="rotate(-22 100 70)"><rect class="a-gd" x="34" y="52" width="116" height="30" rx="15"/><path class="a-stl" d="M48 60h92M48 68h92M48 76h92"/><rect class="a-g" x="142" y="56" width="24" height="12" rx="5"/></g><g transform="translate(138 104) rotate(48)"><path class="a-pu" d="M-15 -30c9-7 21-7 30 0 7 22 5 44-15 56-20-12-22-34-15-56z"/><path class="a-gd" d="M-17 -30c10-10 24-10 34 0-6 4-12 6-17 6s-11-2-17-6z"/><path class="a-hl" d="M-8 -16c-2 12-1 24 4 34"/></g><circle class="a-gd" cx="56" cy="108" r="14"/><circle class="a-gl" cx="56" cy="108" r="11"/><circle class="a-yl" cx="56" cy="108" r="6"/><circle class="a-g" cx="53" cy="106" r="1.3"/><circle class="a-g" cx="59" cy="109" r="1.3"/><circle class="a-g" cx="55" cy="112" r="1.3"/>`,

  chou: `${SH(66)}<circle class="a-gd" cx="100" cy="82" r="48"/><path class="a-g" d="M54 82c0-28 20-46 46-46s46 18 46 46c-14 16-30 22-46 22s-32-6-46-22z"/><path class="a-stl" d="M100 38v62M78 52c-9 15-9 32 2 46M122 52c9 15 9 32-2 46"/><path class="a-gl" d="M66 104c8-26 24-40 34-40s26 14 34 40c-10 16-22 22-34 22s-24-6-34-22z" opacity=".55"/><path class="a-stl" d="M100 66v50M86 80c-5 10-4 22 3 30M114 80c5 10 4 22-3 30"/>`,

  fruits: `${SH(72)}<path class="a-r" d="M68 62c-14-8-38 0-38 26 0 20 14 38 28 38 6 0 8-3 10-3s4 3 10 3c14 0 28-18 28-38 0-26-24-34-38-26z"/><path class="a-hl" d="M42 82c1-9 6-15 14-17"/><path class="a-stg" d="M68 62c0-8 2-14 6-18"/><path class="a-g" d="M72 52c6-10 18-10 22-4-6 8-16 9-22 4z"/><path class="a-y" d="M98 122c26 8 62-2 76-38-8 4-14 6-22 6-12 26-34 30-54 32z"/><path class="a-bd" d="M174 84l4-6M98 122l-4 2"/><path class="a-hl" d="M110 118c18 0 36-8 44-24" opacity=".6"/><path class="a-r" d="M144 52c-8-4-20 2-18 14 2 10 10 16 16 22 6-6 14-12 16-22 2-12-10-18-14-14z" transform="translate(-2 4)"/><path class="a-g" d="M138 50c2-6 8-8 14-6-2 6-8 8-14 6z"/><circle class="a-yl" cx="140" cy="70" r="1.3"/><circle class="a-yl" cx="148" cy="66" r="1.3"/><circle class="a-yl" cx="146" cy="76" r="1.3"/>`,

  agrumes: `${SH(72)}<circle class="a-o" cx="60" cy="88" r="30"/><circle class="a-oh" cx="60" cy="88" r="3"/><path class="a-hl" d="M42 82c2-9 8-15 16-17"/><path class="a-g" d="M64 58c6-10 18-10 22-4-6 8-16 9-22 4z"/><path class="a-stg" d="M62 58c0-4 2-8 4-10"/><path class="a-y" d="M96 90c0-18 18-30 36-26 14 4 18 12 36 12-2 14-12 24-28 28-16 4-44-2-44-14z"/><path class="a-hl" d="M110 82c8-8 18-10 26-8"/><path class="a-y" d="M168 76l6-4"/><circle class="a-o" cx="116" cy="114" r="20"/><circle class="a-yl" cx="116" cy="114" r="16"/><path class="a-stw2" d="M116 98v32M100 114h32M104 103l24 22M128 103l-24 22"/>`,

  baies: `${SH(70)}<path class="a-stg" d="M66 90C68 68 78 54 88 44M106 94C102 70 96 56 88 44"/><path class="a-g" d="M88 44c8-14 26-12 30-2-10 10-24 10-30 2z"/><circle class="a-r" cx="66" cy="102" r="17"/><circle class="a-rd" cx="66" cy="102" r="17" opacity=".25"/><path class="a-hl" d="M56 98c1-5 4-8 8-9"/><circle class="a-r" cx="108" cy="106" r="17"/><path class="a-hl" d="M98 102c1-5 4-8 8-9"/><path class="a-r" d="M150 66c-10-6-26 2-24 16 2 12 12 20 24 36 12-16 22-24 24-36 2-14-14-22-24-16z" transform="translate(0 0)"/><path class="a-g" d="M140 64c4-8 14-8 20 0-6 4-14 4-20 0z"/><circle class="a-yl" cx="140" cy="84" r="1.4"/><circle class="a-yl" cx="152" cy="80" r="1.4"/><circle class="a-yl" cx="148" cy="96" r="1.4"/><circle class="a-yl" cx="158" cy="90" r="1.4"/><circle class="a-pk" cx="136" cy="118" r="7"/><circle class="a-pk" cx="148" cy="120" r="7"/><circle class="a-pk" cx="142" cy="110" r="7"/><circle class="a-r" cx="142" cy="116" r="2" opacity=".5"/>`,

  compote: `${SH(60)}<path class="a-glass" d="M38 68h124c0 32-22 56-62 56S38 100 38 68z"/><path class="a-yl" d="M44 74h112c-2 24-20 42-56 42S46 98 44 74z"/><path class="a-hl" d="M50 84c4 10 10 18 20 24"/><ellipse class="a-y" cx="100" cy="74" rx="56" ry="8"/><path class="a-r" d="M78 62c10-10 30-10 44 0-6 10-16 14-24 14s-14-4-20-14z"/><path class="a-cr" d="M86 66c8-4 20-4 28 0" opacity=".8"/><rect class="a-bd" x="136" y="30" width="7" height="50" rx="3.5" transform="rotate(30 140 55)"/><rect class="a-b" x="150" y="40" width="7" height="46" rx="3.5" transform="rotate(48 153 63)"/><rect class="a-acd" x="74" y="122" width="52" height="8" rx="4"/>`,
};

// Libellés (menu « Illustration » de l'éditeur de recette)
export const ART_LABELS = {
  soupe: 'Soupe, potage', salade: 'Salade', gratin: 'Gratin, plat au four', quiche: 'Quiche, tourte salée', tarte: 'Tarte, crumble', gateau: 'Gâteau', biscuit: 'Biscuits',
  creme: 'Crème, flan, mousse', glace: 'Glace, sorbet', crepe: 'Crêpes, gaufres, beignets', pain: 'Pain, pâte', pizza: 'Pizza', pates: 'Pâtes', riz: 'Riz, semoule, céréales',
  plat: 'Plat principal', sauce: 'Sauce, confiture', fromage: 'Fromage', aperitif: 'Apéritif', boisson: 'Boisson', oeuf: 'Œuf, omelette', 'petit-dejeuner': 'Petit déjeuner',
  chocolat: 'Chocolat', sandwich: 'Sandwich, burger', 'pomme-de-terre': 'Pommes de terre', legumes: 'Légumes', tomate: 'Tomates', champignon: 'Champignons',
  courgette: 'Courgettes, aubergines', chou: 'Chou, verdure', fruits: 'Fruits', agrumes: 'Agrumes', baies: 'Cerises, fraises, framboises', compote: 'Compote',
};
export const ART_KEYS = Object.keys(ART);

// Règles « le titre contient… », de la plus spécifique à la plus générale. Le texte est normalisé (sans accents, minuscules).
const W = (words) => new RegExp('\\b(?:' + words + ')\\b');
const TITLE_RULES = [
  ['soupe', W('soupes?|potages?|veloutes?|consommes?|bouillons?|gaspachos?|minestrone')],
  ['sandwich', W('sandwichs?|sandwiches|burgers?|hamburgers?|hot dogs?|croque|croques|wraps?|panini|kebabs?')],
  ['pizza', W('pizzas?|pissaladieres?|tartes? flambees?|calzones?')],
  ['quiche', W('quiches?|tourtes?|flamiches?|feuilletes?|friands?|tartes? (?:aux?|a la|a l) (?:legumes?|courgettes?|tomates?|poireaux?|oignons?|fromages?|champignons?|epinards?)|tartes? sales?')],
  ['aperitif', W('aperitifs?|accras?|canapes?|tapas|verrines? sales?|bouchees? sales?|amuse bouches?')],
  ['salade', W('salades?|crudites?|carpaccios?|coleslaw|taboules?')],
  ['gratin', W('gratins?|lasagnes?|moussakas?|hachis|parmentier|terrines?|cakes? sales?|flans? de legumes|tians?|timbales?|croziflette')],
  ['pates', W('pates|spa[gu]+ett?is?|spaguettis?|pennes?|nouilles?|macaronis?|tagliatelles?|penne|ravioli|raviolis|vermicelles?|gnocchis?|cannelloni|coquillettes?|spatzle')],
  ['riz', W('riz|risottos?|paellas?|semoules?|couscous|polentas?|boulgours?|tapiocas?|quinoa|pilafs?|sarrasin|ble')],
  ['pomme-de-terre', W('pommes? de terre|puree|purees|frites?|rostis?|dauphines?|boulangeres?|chips|pdt|aligot')],
  ['glace', W('glaces?|sorbets?|granites?|esquimaux?|cornets?|bombes? glacees?|parfaits? glaces?|milk ?shakes?')],
  ['crepe', W('crepes?|gaufres?|pancakes?|beignets?|blinis?|galettes?|churros|oublies?|donuts?|roules?')],
  ['gateau', W('gateaux?|cakes?|muffins?|madeleines?|financiers?|genoises?|moelleux|brownies?|fondants?|pains? d epices|foret noire|charlottes?|buches?|savarins?|brioches?|cupcakes?|quatre quarts|cannele|kouglof|tatin|pound cake|forets? noires?')],
  ['tarte', W('tartes?|tartelettes?|crumbles?|clafoutis|galettes? des rois|pies?')],
  ['biscuit', W('biscuits?|cookies?|sables?|bouchees?|petits? fours?|macarons?|tuiles?|bredele|speculoos|croquants?|bretzels?|palets?|spritz|craquelins?|meringues?|navettes?')],
  ['chocolat', W('chocolats?|ganaches?|truffes?|mendiants?|cacao|nutella|pates? a tartiner|tablettes?')],
  ['creme', W('cremes?|flans?|mousses?|panna cotta|tiramisu|iles? flottantes?|gelees?|yaourts?|entremets|bavarois|verrines?|liegeois|riz au lait|puddings?|chantilly|dessert|semoule au lait|cremeux')],
  ['compote', W('compotes?|marmelades?|puree de fruits')],
  ['sauce', W('sauces?|vinaigrettes?|mayonnaises?|bechamel|coulis|pestos?|ketchup|moutardes?|chutneys?|confitures?|sirops?|tartiner|fond de|jus de viande')],
  ['pain', W('pains?|baguettes?|focaccias?|fougasses?|pate brisee|pate sablee|pate feuilletee|pate levee|pate a pizza|pate a tarte|pate a pain|chapelure|croutons?|toasts?|petits? pains?|ciabattas?|bagels?|pita')],
  ['petit-dejeuner', W('petits? dejeuners?|croissants?|muesli|cereales?|porridge|granola|viennoiseries?|pains? au chocolat')],
  ['oeuf', W('omelettes?|oeufs?|brouillades?|oeufs? brouilles?|oeufs? durs?|mimosa')],
  ['boisson', W('boissons?|limonades?|smoothies?|cocktails?|thes?|tisanes?|citronnades?|punch|infusions?|chocolat chaud|sangria|laits? (?:de|aux?|parfumes?)')],
  ['fromage', W('fromages?|raclettes?|fondues?|substituts? de fromage|rape|parmesan|mozzarella|chevre|boursin|tartinables?')],
  ['champignon', W('champignons?|cepes?|girolles?|pleurotes?|morilles?|chanterelles?')],
  ['tomate', W('tomates?|tomates cerises?')],
  ['courgette', W('courgettes?|aubergines?|concombres?|cornichons?|ratatouilles?|zucchinis?')],
  ['chou', W('chou|choux|laitues?|endives?|epinards?|brocolis?|roquette|mache|cresson|blettes?|fenouils?|salade verte|feuilles?')],
  ['baies', W('fraises?|cerises?|framboises?|myrtilles?|groseilles?|mures?|cassis|fruits rouges|baies')],
  ['agrumes', W('citrons?|oranges?|pamplemousses?|clementines?|mandarines?|agrumes|pomelos|kumquats?|citronnade')],
  ['legumes', W('legumes?|carottes?|haricots?|petits pois|pois|poireaux?|oignons?|poivrons?|navets?|betteraves?|celeri|potirons?|citrouilles?|courges?|panais|mais|asperges?|artichauts?|radis|salsifis|topinambours?|potimarrons?|butternut|rutabagas?|chataignes?|lentilles?')],
  ['fruits', W('fruits?|pommes?|poires?|bananes?|ananas|abricots?|peches?|pruneaux|raisins?|kiwis?|melons?|pasteques?|mangues?|litchis?|figues?|prunes?|mirabelles?|noix de coco|coco|nectarines?|rhubarbe|dattes?|papayes?|goyaves?|grenades?')],
  ['plat', W('boulettes?|steaks?|nuggets?|croquettes?|brochettes?|escalopes?|paupiettes?|saucisses?|jambon|poulet|dinde|poissons?|saumon|quenelles?|curry|chili|ragouts?|daubes?|blanquettes?|galettes? de|tajine|dahl|boudin|cordon bleu|rotis?|steack')],
];

// Illustration « par défaut » d'un type de plat (si le titre n'est pas parlant).
const COURSE_RULES = [
  [/gateau|anniversaire/, 'gateau'], [/biscuit|bouchee/, 'biscuit'], [/tarte|crumble/, 'tarte'], [/crepe|gaufre|beignet/, 'crepe'], [/creme|flan|mousse|gelee|dessert/, 'creme'],
  [/glace/, 'glace'], [/salade de fruit|pur.* fruit/, 'fruits'], [/friandise/, 'chocolat'], [/petit dej/, 'petit-dejeuner'], [/casse.?croute|sandwich/, 'sandwich'], [/aperitif/, 'aperitif'],
  [/soupe|potage/, 'soupe'], [/salade|entree/, 'salade'], [/legume|garniture/, 'legumes'], [/pate|pain/, 'pain'], [/sauce/, 'sauce'], [/fromage/, 'fromage'], [/boisson/, 'boisson'], [/plat/, 'plat'],
];
export function artKeyForCourse(courseName, lists) {
  const hit = (lists?.courses || []).find((c) => c.name === courseName && c.icon && ART[c.icon]);
  if (hit) return hit.icon;
  const n = normalize(courseName);
  for (const [re, key] of COURSE_RULES) if (re.test(n)) return key;
  return 'plat';
}

const SAVORY = /plat|legume|garniture|entree|soupe|salade|aperitif|sauce|casse/;      // types de plat salés
const SWEET_ONLY = new Set(['glace', 'creme', 'compote', 'chocolat', 'biscuit']);           // illustrations qui n'ont pas de sens pour un plat salé
const STRONG = new Set(['boisson', 'pain', 'glace', 'biscuit', 'petit-dejeuner', 'aperitif', 'fromage']); // types de plat qui imposent leur illustration…
const KEEP_TITLE = new Set(['soupe', 'sandwich', 'pizza', 'pates', 'gratin', 'quiche', 'salade']);       // …sauf si le titre est très explicite
const INGREDIENT_KEYS = new Set(['champignon', 'tomate', 'courgette', 'chou', 'baies', 'agrumes', 'legumes', 'fruits']);
const TAG_KEYS = ['pates', 'riz', 'pomme-de-terre', 'tomate', 'champignon', 'courgette', 'chou'];

// Illustration d'une recette : choix manuel de la recette → choix manuel du type de plat → sinon illustration COMPOSÉE pour cette recette
// (contenant d'après le plat + ingrédients principaux, voir compose.js). Retourne une clé : « soupe »… (générique) ou « c:… » (composée).
export function artKey(r, lists) {
  if (r.art && ART[r.art]) return r.art;
  const cfg = (lists?.courses || []).find((c) => c.name === r.course);
  if (cfg?.icon && ART[cfg.icon]) return cfg.icon;
  return COMPOSED_PREFIX + describeComposed(r);
}

// Ancien choix d'une illustration générique parmi les 33 de la bibliothèque (conservé pour les tests et comme repli) :
// mots du titre → étiquettes → type de plat.
export function legacyArtKey(r, lists) {
  if (r.art && ART[r.art]) return r.art;
  const cfg = (lists?.courses || []).find((c) => c.name === r.course);
  if (cfg?.icon && ART[cfg.icon]) return cfg.icon;
  const cn = normalize(r.course);
  const courseKey = artKeyForCourse(r.course, lists);
  const title = normalize(r.title);
  // 1) un type de préparation (soupe, gratin, tarte…) l'emporte ; 2) sinon l'ingrédient cité en premier dans le titre
  let titleKey = null, ingKey = null, ingPos = Infinity;
  for (const [key, re] of TITLE_RULES) {
    if (SAVORY.test(cn) && SWEET_ONLY.has(key)) continue;
    const m = re.exec(title);
    if (!m) continue;
    if (INGREDIENT_KEYS.has(key)) { if (m.index < ingPos) { ingKey = key; ingPos = m.index; } continue; }
    titleKey = key;
    break;
  }
  if (!titleKey) titleKey = ingKey;
  if (titleKey && STRONG.has(courseKey) && !KEEP_TITLE.has(titleKey)) return courseKey;
  if (titleKey === 'riz' && /creme|gateau|dessert|fruit/.test(cn)) return 'creme';
  if (titleKey) return titleKey;
  if (/plat|legume|garniture|entree/.test(cn)) {
    const tags = (r.tags || []).map(normalize).join(' | ');
    for (const [key, re] of TITLE_RULES) if (TAG_KEYS.includes(key) && re.test(tags)) return key;
  }
  return courseKey;
}
