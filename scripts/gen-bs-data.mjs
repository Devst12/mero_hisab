import fs from 'fs';
const t = JSON.parse(fs.readFileSync(new URL('./bs_table.json', import.meta.url), 'utf8'));
const years = Object.keys(t).map(Number).sort((a,b)=>a-b);
let out = `// Bikram Sambat month-length table, BS ${years[0]}–${years[years.length-1]}.
// Each row lists the number of days in the 12 BS months (Baishakh … Chaitra) for that year.
// Verified against the widely used Nepali calendar dataset; future years (BS 2084+) are
// projections because those months are not officially published yet.
//
// Anchor: BS 2000-01-01 = AD 1943-04-14.

export const BS_START_YEAR = ${years[0]};
export const BS_END_YEAR = ${years[years.length-1]};

export const BS_MONTH_DAYS: readonly (readonly number[])[] = [
`;
for (const y of years) out += `  [${t[y].join(', ')}], // ${y}\n`;
out += `];\n`;
fs.writeFileSync(new URL('../src/lib/bs-data.ts', import.meta.url), out);
console.log('written, years', years.length);
