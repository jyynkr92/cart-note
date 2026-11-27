// 앱 아이콘/스플래시를 만든다. 카트 그림의 유일한 원본은 assets/brand/cart.svg (120x120 좌표).
// icon.svg, splash.svg와 모든 PNG는 여기서 파생된다. 실행: npm run icons
import { Resvg } from '@resvg/resvg-js';
import { readFileSync, writeFileSync } from 'node:fs';

const OUT = 'assets/images/';
const BRAND = 'assets/brand/';
const NS = 'xmlns="http://www.w3.org/2000/svg"';

const CART = readFileSync(BRAND + 'cart.svg', 'utf8').match(/<svg[^>]*>([\s\S]*)<\/svg>/)[1].trim();
// 카트의 그림 중심(120 좌표계)
const CX = 57;
const CY = 61;

// 카트를 중심이 (cx, cy)에 오도록 scale 배로 놓는다.
const cartAt = (cx, cy, scale) =>
  `<g transform="translate(${cx - CX * scale} ${cy - CY * scale}) scale(${scale})">${CART}</g>`;
const svgOf = (size, body) => `<svg ${NS} viewBox="0 0 ${size} ${size}">${body}</svg>`;

const iconSvg = svgOf(
  1024,
  `<rect width="1024" height="1024" fill="#DD7C3C"/><g transform="scale(${1024 / 120})">${CART}</g>`,
);
const splashSvg = svgOf(
  1024,
  `${cartAt(512, 400, 4.5)}<text x="512" y="800" text-anchor="middle" font-family="Helvetica Neue" font-weight="bold" font-size="150" fill="#fff">Cart Note</text>`,
);
writeFileSync(BRAND + 'icon.svg', iconSvg + '\n');
writeFileSync(BRAND + 'splash.svg', splashSvg + '\n');

const render = (svg, width, name) =>
  writeFileSync(
    OUT + name,
    new Resvg(svg, { fitTo: { mode: 'width', value: width }, font: { loadSystemFonts: true } })
      .render()
      .asPng(),
  );

render(iconSvg, 1024, 'icon.png');
render(iconSvg, 48, 'favicon.png');
render(splashSvg, 1024, 'splash-icon.png');
// 안드로이드 적응형 아이콘: 가운데 66% 안전 영역 안에 카트를 넣는다.
render(svgOf(512, cartAt(256, 256, 3.6)), 512, 'android-icon-foreground.png');
render(svgOf(432, cartAt(216, 216, 3.0)), 432, 'android-icon-monochrome.png');
render(svgOf(512, '<rect width="512" height="512" fill="#DD7C3C"/>'), 512, 'android-icon-background.png');
