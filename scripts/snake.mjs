import { writeFile, mkdir } from 'node:fs/promises';

const response = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: { Authorization: `bearer ${process.env.GITHUB_TOKEN}`, 'User-Agent': 'profile-snake', 'Content-Type': 'application/json' },
  body: JSON.stringify({ query: '{ user(login: "wuilkindelgado-cell") { contributionsCollection { contributionCalendar { weeks { contributionDays { date contributionCount } } } } } }' }),
});
if (!response.ok) throw new Error(`GitHub API: ${response.status}`);
const data = await response.json();
if (data.errors || !data.data?.user) throw new Error(JSON.stringify(data.errors ?? 'No calendar'));
const weeks = data.data.user.contributionsCollection.contributionCalendar.weeks;
const cells = weeks.flatMap((week, x) => week.contributionDays.map((day) => ({ x, y: new Date(`${day.date}T00:00:00Z`).getUTCDay(), count: day.contributionCount })));
const byPosition = new Map(cells.map((cell) => [`${cell.x},${cell.y}`, cell]));
const path = [];
for (let x = 0; x < weeks.length; x++) {
  for (let i = 0; i < 7; i++) {
    const y = x % 2 ? 6 - i : i;
    if (byPosition.has(`${x},${y}`)) path.push({ x, y });
  }
}
const eaten = new Map();
let length = 3;
const frames = path.map((point, i) => {
  const cell = byPosition.get(`${point.x},${point.y}`);
  if (cell.count) { eaten.set(`${point.x},${point.y}`, i); length = Math.min(length + 1, 24); }
  return path.slice(Math.max(0, i - length + 1), i + 1);
});
const lastPoint = path.at(-1);
frames.push([...frames.at(-1).slice(1), { x: weeks.length, y: lastPoint.y }]);
const frameCount = frames.length + 12;
const duration = Math.max(35, frames.length * 0.12);
const pct = (n) => (n / frameCount * 100).toFixed(5);
const size = 15, step = 18, offset = 12, width = weeks.length * step + 50, height = 188;
const colors = ['#161b22', '#0e4429', '#006d32', '#26a641', '#39d353'];
const level = (n) => n >= 12 ? 4 : n >= 6 ? 3 : n >= 3 ? 2 : n ? 1 : 0;
const coord = (v) => offset + v * step;

function makeSvg(dark) {
  const background = dark ? '#0d1117' : '#ffffff';
  const empty = dark ? colors[0] : '#ebedf0';
  const text = dark ? '#c9d1d9' : '#24292f';
  const grid = cells.map(({x, y, count}) => {
    const index = eaten.get(`${x},${y}`);
    const style = index === undefined ? '' : ` style="animation: eat${index} ${duration}s steps(1,end) infinite"`;
    return `<rect x="${coord(x)}" y="${coord(y)}" width="${size}" height="${size}" rx="3" fill="${count ? colors[level(count)] : empty}"${style}/>`;
  }).join('');
  // Each cell retains its own contribution color until eaten.
  const rules = [...eaten.entries()].map(([key, i]) => {
    const cell = byPosition.get(key);
    return `@keyframes eat${i}{0%{fill:${colors[level(cell.count)]}}${pct(i + 1)}%,100%{fill:${empty}}}`;
  }).join('');
  const snake = frames.map((body, i) => {
    const parts = body.map((p, j) => `<rect x="${coord(p.x)}" y="${coord(p.y)}" width="${size}" height="${size}" rx="5" fill="${j === body.length - 1 ? '#e5c5ff' : '#a855f7'}"/>`).join('');
    return `<g style="animation: frame${i} ${duration}s steps(1,end) infinite;visibility:hidden">${parts}</g>`;
  }).join('');
  const frameRules = frames.map((_, i) => `@keyframes frame${i}{0%{visibility:hidden}${pct(i)}%{visibility:visible}${pct(i + 1)}%,100%{visibility:hidden}}`).join('');
  const wallX = coord(weeks.length) + 3;
  const walls = Array.from({ length: 7 }, (_, y) => `<rect x="${wallX}" y="${coord(y)}" width="15" height="15" rx="2" fill="#f97316"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Serpiente que crece al comer contribuciones, choca y se reinicia"><style>${rules}${frameRules}@keyframes gameover{0%,${pct(frames.length - 1)}%{opacity:0}${pct(frames.length)}%,99%{opacity:1}100%{opacity:0}}</style><rect width="100%" height="100%" rx="10" fill="${background}"/>${grid}${snake}${walls}<text x="12" y="166" fill="${text}" font-family="sans-serif" font-size="12">🐍 Come · crece · evita el obstáculo</text><text x="${width - 160}" y="166" fill="#f97316" font-family="sans-serif" font-size="12" style="animation:gameover ${duration}s steps(1,end) infinite;opacity:0">GAME OVER · REINICIO</text></svg>`;
}
await mkdir('dist', { recursive: true });
await Promise.all([writeFile('dist/github-contribution-grid-snake-dark.svg', makeSvg(true)), writeFile('dist/github-contribution-grid-snake.svg', makeSvg(false))]);
