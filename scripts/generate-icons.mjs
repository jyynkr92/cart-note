// 앱 아이콘/스플래시 PNG를 assets/brand/*.svg에서 다시 만든다. 실행: npm run icons
import { Resvg } from '@resvg/resvg-js';
import { readFileSync, writeFileSync } from 'node:fs';

const OUT = 'assets/images/';
const CART =
  '<g fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"><path d="M20 30h12l10 46h46l9-32H38"/><path d="M53 59l6 6 13-13"/></g><circle cx="48" cy="90" r="6" fill="#fff"/><circle cx="82" cy="90" r="6" fill="#fff"/>';

const render = (svg, width, name) => {
  const png = new Resvg(svg, {
    fitTo: { mode: 'width', value: width },
    font: { loadSystemFonts: true },
  })
    .render()
    .asPng();
  writeFileSync(OUT + name, png);
};

// 카트 중심(57,61)을 size 안 가운데에 두고 scale 배로 그린다. 투명 배경.
const centered = (size, scale) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}"><g transform="translate(${size / 2 - 57 * scale} ${size / 2 - 61 * scale}) scale(${scale})">${CART}</g></svg>`;

const icon = readFileSync('assets/brand/icon.svg', 'utf8');
const splash = readFileSync('assets/brand/splash.svg', 'utf8');

render(icon, 1024, 'icon.png');
render(icon, 48, 'favicon.png');
render(splash, 1024, 'splash-icon.png');
// 안드로이드 적응형 아이콘: 가운데 66% 안전 영역 안에 카트를 넣는다.
render(centered(512, 3.6), 512, 'android-icon-foreground.png');
render(centered(432, 3.0), 432, 'android-icon-monochrome.png');
render(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#DD7C3C"/></svg>',
  512,
  'android-icon-background.png',
);
