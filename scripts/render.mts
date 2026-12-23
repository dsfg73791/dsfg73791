// Self-contained SVG artwork for the profile README. Run with Node.js 24.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Stats } from './stats-data.mts';

const assets = join(import.meta.dirname, '..', 'assets');
type Weight = 'body' | 'strong';
type Glyph = [advance: number, path: string];
const font: Record<Weight, Record<string, Glyph>> = JSON.parse(
  readFileSync(join(assets, 'fonts', 'outlines.json'), 'utf8')
);
const themes = {
  light: {
    ink: '#292837', dim: '#625f73', accent: '#714fc9', pink: '#ed3d68',
    edge: '#dee0e7', empty: '#eeeaf8', link: '#0969da', ring: '#d6cbfa',
  },
  dark: {
    ink: '#f0eef7', dim: '#b7b4c6', accent: '#b99cfa', pink: '#ff678b',
    edge: '#333645', empty: '#2b293f', link: '#68afff', ring: '#625285',
  },
};
type Theme = typeof themes.light;
const sizes = [['', false], ['-small', true]] as const;

function escapeXml(text: string) {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#x27;');
}

function advance(char: string, weight: Weight) {
  const table = font[weight];
  // Use tabular digit widths to keep counts aligned.
  return (table[/[0-9]/.test(char) ? '0' : char] ?? table['?'])[0];
}

function measure(text: string, size: number, weight: Weight, gap = 0) {
  const chars = [...text];
  const total = chars.reduce((width, c) => width + advance(c, weight), 0);
  return (total + Math.max(0, chars.length - 1) * gap) * size / 1000;
}

type Style = {
  color?: keyof Theme;
  weight?: Weight;
  anchor?: 'start' | 'middle' | 'end';
  gap?: number;
  limit?: number;
};

class Canvas {
  width: number;
  height: number;
  title: string;
  theme: Theme;
  defs = new Map<string, string>();
  paths: string[] = [];

  constructor(width: number, height: number, title: string, theme: Theme) {
    this.width = width;
    this.height = height;
    this.title = title;
    this.theme = theme;
  }

  add(markup: string) {
    this.paths.push(markup);
  }

  text(text: string, x: number, y: number, size: number, style: Style = {}) {
    const {color = 'ink', weight = 'body', anchor = 'start', gap = 0, limit = 0} = style;
    let width = measure(text, size, weight, gap);
    if (limit && width > limit) {
      size *= limit / width;
      width = limit;
    }
    x -= width * {start: 0, middle: 0.5, end: 1}[anchor];
    const uses: string[] = [];
    let pos = 0;
    const table = font[weight];
    for (const char of text) {
      const id = weight[0] + char.codePointAt(0);
      const [advanceWidth, path] = table[char] ?? table['?'];
      const cell = advance(char, weight);
      if (path) {
        this.defs.set(id, `<path id="${id}" d="${path}"/>`);
        const point = pos + Math.floor((cell - advanceWidth) / 2);
        uses.push(`<use xlink:href="#${id}" x="${point}"/>`);
      }
      pos += cell + gap;
    }
    const transform = `translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${(size / 1000).toFixed(6)})`;
    this.add(`<g fill="${this.theme[color]}" transform="${transform}">${uses.join('')}</g>`);
    return x + width;
  }

  finish() {
    const {width, height, title} = this;
    return '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" '
      + `width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img">`
      + `<title>${escapeXml(title)}</title>\n<defs>${[...this.defs.values()].join('\n')}</defs>\n`
      + this.paths.join('\n') + '</svg>\n';
  }
}

function header(theme: Theme, small: boolean) {
  const width = small ? 520 : 760;
  const greeting = 'Hello, I’m DS FG.';
  const subtitle = 'I make things for VR :)';
  const canvas = new Canvas(width, small ? 162 : 164, greeting + ' ' + subtitle, theme);
  canvas.text(greeting, width / 2, 78, small ? 57 : 55,
    {color: 'pink', weight: 'strong', anchor: 'middle', gap: -28, limit: width - 8});
  canvas.text(subtitle, width / 2, 127, small ? 32 : 28,
    {color: 'accent', anchor: 'middle', gap: -10});
  return canvas.finish();
}

type Label = [height: number, baseline: number, parts: [string, number, keyof Theme, Weight][]];
const labels: Record<string, Label> = {
  intro: [30, 22, [
    ['我喜欢用代码搭建', 17, 'ink', 'body'], ['能走进去的世界', 17, 'ink', 'strong'],
    ['。', 17, 'ink', 'body'],
  ]],
  about: [30, 23, [['About me', 22, 'ink', 'strong']]],
  workflow: [24, 18, [['用 Blender 建模，用 Unity 做交互。', 15.5, 'ink', 'body']]],
  ask: [24, 18, [
    ['想聊 VR 开发？欢迎', 15.5, 'ink', 'body'], ['给我留言', 15.5, 'link', 'strong'],
    ['。', 15.5, 'ink', 'body'],
  ]],
  vrc: [24, 18, [
    ['VRChat 见 → ', 15.5, 'ink', 'body'], ['不知道干什么的群组', 15.5, 'link', 'strong'],
  ]],
};

function label(theme: Theme, [height, baseline, parts]: Label) {
  const title = parts.map(([value]) => value).join('');
  const canvas = new Canvas(0, height, title, theme);
  let x = 1;
  for (const [value, size, color, weight] of parts) {
    x = canvas.text(value, x, baseline, size, {color, weight, gap: -8});
  }
  canvas.width = Math.floor(x + 1);
  return canvas.finish();
}

function stack(theme: Theme) {
  const items = [['code', 'TypeScript'], ['cube', 'Unity'], ['mesh', 'Blender']];
  const canvas = new Canvas(0, 26, items.map(([, name]) => name).join(' · '), theme);
  let x = 0;
  for (const [icon, name] of items) {
    const svg = readFileSync(join(assets, 'icons', icon + '.svg'), 'utf8');
    const path = svg.match(/<path\b[^>]*\sd="([^"]+)"/)?.[1];
    if (!path || !/^[a-zA-Z0-9.,+\s-]+$/.test(path)) throw new Error(`Invalid icon: ${icon}`);
    canvas.add(`<path transform="translate(${x.toFixed(2)} 5)" stroke="${theme.dim}" fill="none" `
      + `stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" d="${path}"/>`);
    x = canvas.text(name, x + 21, 19, 16.5, {weight: 'strong', gap: -9}) + 18;
  }
  canvas.width = Math.round(x - 16);
  return canvas.finish();
}


const icons = {
    'stars':'M9 1.4l2.42 4.98 5.51.76-4.02 3.85.99 5.47L9 13.82l-4.9 2.64.99-5.47-4.02-3.85 5.51-.76Z',
    'commits':'M1.3 9h3.6m8.2 0h3.6M13 9a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z',
    'prs':'M4 6.2v5.6M6 4a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM6 14a2 2 0 1 1-4 0 2 2 0 1 1 4 0Zm10 0a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM14 12V7a3 3 0 0 0-3-3H9M11 1.5 8.5 4l2.5 2.5',
    'issues':'M16.5 9A7.5 7.5 0 1 1 1.5 9a7.5 7.5 0 1 1 15 0ZM9 5v4.5m0 3.1v.4',
    'contributed':'M3 2.2H14a1 1 0 0 1 1 1v12.4H4a2 2 0 0 1-2-2V3.2a1 1 0 0 1 1-1ZM2 13.8q0-2 2-2h11M6 5v3.5'
};
const rows = [
  ['stars', 'Total Stars Earned'], ['commits', 'Total Commits'], ['prs', 'Total PRs'],
  ['issues', 'Total Issues'], ['contributed', 'Contributed to'],
] as const;

function totals(canvas: Canvas, data: Stats) {
  const {pink, ring} = canvas.theme;
  canvas.text('GitHub Stats', 24, 37, 23, {color: 'accent', weight: 'strong', gap: -16});
  rows.forEach(([key, caption], i) => {
    const y = 71 + 30 * i;
    canvas.add(`<path d="${icons[key]}" fill="none" stroke="${pink}" transform="translate(24 ${y - 14})" `
      + 'stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round"/>');
    canvas.text(caption, 53, y, 15.5, {gap: -8});
    canvas.text(data[key].toLocaleString('en-US'), 246, y + 0.2, 17,
      {weight: 'strong', anchor: 'end', limit: 51});
  });
  canvas.add(`<circle cx="331" cy="124" r="46" fill="none" stroke="${ring}" stroke-width="6"/>`);
  canvas.text(data.repos.toLocaleString('en-US'), 331, 128, 32,
    {color: 'accent', weight: 'strong', anchor: 'middle', limit: 74});
  canvas.text('Repos', 331, 148, 13, {color: 'dim', anchor: 'middle'});
}

const palette = ['#805ad5', '#ff6382', '#2ca8b6', '#b096ee', '#ec9359', '#9298a2'];
const colors = new Map(Object.entries({
  TypeScript: '#3178c6', 'C#': '#259345', JavaScript: '#e1be2f',
  ShaderLab: '#7563ad', HTML: '#df6140', CSS: '#7957d5', 'C++': '#ed6398',
}));

function sizeLabel(bytes: number) {
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  while (bytes >= 1024 && i < units.length - 1) {
    bytes /= 1024;
    i++;
  }
  return `${Number(bytes.toFixed(1))} ${units[i]}`;
}

function languages(canvas: Canvas, data: Stats, small: boolean) {
  const bar = small ? 360 : 328;
  const step = (bar + 12) / 2;
  canvas.text('Most Used Languages', 24, 37, 23, {color: 'accent', weight: 'strong', gap: -16});
  const items = Object.entries(data.languages)
    .filter(([, bytes]) => bytes > 0)
    .sort(([a, n], [b, m]) => m - n || (a < b ? -1 : a > b ? 1 : 0));
  const total = items.reduce((sum, [, n]) => sum + n, 0);
  const count = items.length;
  if (count > 6) {
    const rest = items.splice(5);
    items.push(['Other', rest.reduce((sum, [, n]) => sum + n, 0)]);
  }
  const track = `<rect x="24" y="61" width="${bar}" height="12" rx="6"`;
  canvas.add(`${track} fill="${canvas.theme.empty}"/>`);
  if (!total) {
    canvas.text('0', 24, 125, 31, {weight: 'strong'});
    canvas.text('Languages', 24, 147, 14, {color: 'dim'});
    canvas.text('0 B', 24 + step, 125, 31, {weight: 'strong'});
    canvas.text('Code size', 24 + step, 147, 14, {color: 'dim'});
    canvas.add(`<circle cx="30" cy="186" r="5" fill="${colors.get('TypeScript')}"/>`);
    canvas.text('TypeScript', 44, 191, 15);
    canvas.text('0%', 24 + bar, 191, 16, {color: 'dim', weight: 'strong', anchor: 'end'});
    return;
  }
  canvas.add(`<clipPath id="track">${track}/></clipPath>`);
  let start = 24;
  items.forEach(([lang, bytes], i) => {
    const width = bar * bytes / total;
    const color = colors.get(lang) ?? palette[i];
    canvas.add(`<rect clip-path="url(#track)" x="${start.toFixed(3)}" y="61" width="${width.toFixed(3)}" height="12" fill="${color}"/>`);
    start += width;
    const x = 24 + step * (i % 2);
    const y = 104 + 29 * Math.floor(i / 2);
    canvas.add(`<circle cx="${x + 5}" cy="${y - 5}" r="5" fill="${color}"/>`);
    let title = lang;
    while (measure(title, 14, 'body') > step - 83) title = [...title].slice(0, -2).join('') + '…';
    canvas.text(title, x + 16, y, 14);
    const value = bytes / total * 100;
    const percent = value < 0.05 ? '<0.1%' : Number(value.toFixed(1)) + '%';
    canvas.text(percent, x + step - 12, y, 14, {color: 'dim', weight: 'strong', anchor: 'end', limit: 50});
  });
  const caption = (count === 1 ? '1 language' : count + ' languages') + '  ·  ' + sizeLabel(total);
  canvas.text(caption, 24, 194, 13.5, {color: 'dim'});
}

function graph(data: Stats, theme: Theme, small: boolean) {
  const summary = rows.map(([key, caption]) => caption + ' ' + data[key]).join(', ');
  const names = Object.keys(data.languages).join(', ') || '0 (0 B)';
  const title = `${summary}, ${data.repos} public repositories. Languages: ${names}`;
  const [width, height] = small ? [408, 432] : [784, 216];
  const canvas = new Canvas(width, height, title, theme);
  canvas.add(`<rect x=".75" y=".75" width="${width - 1.5}" height="${height - 1.5}" rx="10" fill="none" stroke="${theme.edge}" stroke-width="1.5"/>`);
  const rule = small ? 'M1 216h406' : 'M408 1v214';
  canvas.add(`<path d="${rule}" fill="none" stroke="${theme.edge}" stroke-width="1.4"/>`);
  totals(canvas, data);
  canvas.add(`<g transform="${small ? 'translate(0 216)' : 'translate(408 0)'}">`);
  languages(canvas, data, small);
  canvas.add('</g>');
  return canvas.finish();
}

function writeAssets(folder: 'profile' | 'stats', files: Record<string, string>) {
  const target = join(assets, folder);
  mkdirSync(target, {recursive: true});
  for (const [name, svg] of Object.entries(files)) writeFileSync(join(target, name), svg);
}

// The profile and statistics are generated independently. Neither edits README.md.
export function renderProfile() {
  const output: Record<string, string> = {};
  for (const [tag, theme] of Object.entries(themes)) {
    for (const [suffix, small] of sizes) output[`hello${suffix}-${tag}.svg`] = header(theme, small);
    for (const [name, spec] of Object.entries(labels)) output[`${name}-${tag}.svg`] = label(theme, spec);
    output[`stack-${tag}.svg`] = stack(theme);
  }
  writeAssets('profile', output);
}

export function render(data: Stats) {
  const counts = [data.repos, ...rows.map(([key]) => data[key]), ...Object.values(data.languages)];
  if (!counts.every(n => Number.isSafeInteger(n) && n >= 0)) throw new Error('Invalid GitHub statistics');
  const output: Record<string, string> = {};
  for (const [tag, theme] of Object.entries(themes)) {
    for (const [suffix, small] of sizes) {
      output[`stats${suffix}-${tag}.svg`] = graph(data, theme, small);
    }
  }
  writeAssets('stats', output);
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  if (args.length === 0) {
    const {fetchStats} = await import('./stats-data.mts');
    render(await fetchStats());
  } else if (args.length === 1 && args[0] === '--profile') {
    renderProfile();
  } else {
    throw new Error('Usage: node scripts/render.mts [--profile]');
  }
}
