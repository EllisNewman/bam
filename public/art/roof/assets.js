import { ids } from "../catalog.mjs";
const seeds = new Map(Object.values(ids).map((id, i) => [id, i * 37 % 126]));
// Replace either resolver with a local asset URL. No DOM or socket dependency.
export const seatImage = index => '/assets/roof/seat-' + index + '.svg';
const cache = new Map();
export function studentImage(id) {
    if (id == null) return '';
    if (!cache.has(id)) {
        const svg = illustration(seeds.get(id) ?? 0);
        cache.set(id, 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
    }
    return cache.get(id);
}

function illustration(seed) {
 const hue=[197,12,278,155,338,39,227,175,320][seed%9]
 const hair='hsl('+hue+' 55% 67%)',shade='hsl('+hue+' 39% 37%)'
 const ink='#342f50',iris='hsl('+((hue+175)%360)+' 65% 49%)'
 const bangs=[
 'M5 57Q2 6 49 5Q91 4 95 59Q71 53 60 28Q57 43 40 51L42 34Q30 49 5 57',
 'M6 57Q0 5 51 4Q96 5 94 55L79 46L78 50L51 48L46 33L43 49L20 50L18 43Z',
 'M6 60Q1 8 48 4Q97 3 94 57Q71 51 59 32L67 51Q45 44 38 27Q35 51 6 60',
 'M5 55Q2 2 50 4Q94 5 95 57Q76 51 67 34Q55 50 28 51L40 39Q21 50 5 55'
 ][Math.floor(seed/9)%4]
 const eye='<path d="M22 56Q30 51 40 56" stroke="'+ink+'" fill="none" stroke-width="4" stroke-linecap="round"/><ellipse cx="32" cy="63" rx="7" ry="10" fill="'+ink+'"/><ellipse cx="32" cy="67" rx="5.6" ry="5" fill="'+iris+'"/><circle cx="29" cy="59" r="3" fill="white"/>'
 const clip=['M74 25l4 7 8 1-7 5 2 8-7-5-7 5 2-8-7-5 8-1Z','M69 25h17v6H69zm4 10h14v5H73z','M75 22l10 12-10 11-10-11Z','M75 44Q53 28 68 25Q73 25 75 29Q87 19 88 30Q87 37 75 44'][Math.floor(seed/36)]
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 92">
 <rect width="100" height="92" fill="hsl(${hue} 88% 90%)"/>
 <path fill="${shade}" d="M1 100Q-5 -2 48 -2Q103 -5 99 100"/>
 <path d="M10 55Q9 12 50 12T90 55Q87 85 50 87Q13 85 10 55" fill="#ffeadf"/>
 <path fill="${hair}" stroke="${shade}" stroke-width="2" d="M12 30Q0 45 4 93Q16 90 23 82Q14 71 20 39M87 30Q101 48 96 93Q85 90 77 82Q86 71 80 39"/>
 <path fill="${hair}" stroke="${shade}" stroke-width="2" d="${bangs}"/>
 <path d="M18 28Q40 6 65 17" stroke="white" opacity=".55" fill="none" stroke-width="6" stroke-dasharray="14 3 5 3 9 3"/>
 ${eye}<g transform="translate(100) scale(-1 1)">${eye}</g>
 <path d="M20 73h8M72 73h8" stroke="#ffa4a2" stroke-width="5" stroke-linecap="round"/>
 <path d="M45 76Q50 81 55 76" fill="none" stroke="${ink}" stroke-width="2.4"/>
 <path fill="#fff7a4" stroke="${shade}" stroke-width="1.6" d="${clip}"/>
 <path fill="#264367" d="M22 96L34 83L50 90L66 83L80 96"/>
 </svg>`
}
