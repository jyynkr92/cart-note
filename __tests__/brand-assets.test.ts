type Bytes = { buffer: ArrayBuffer; byteOffset: number };
const fs = jest.requireActual('fs') as {
  readFileSync(p: string): Bytes;
  readFileSync(p: string, enc: 'utf8'): string;
  existsSync(p: string): boolean;
};

const sizes: [string, [number, number]][] = [
  ['assets/images/icon.png', [1024, 1024]],
  ['assets/images/android-icon-foreground.png', [512, 512]],
  ['assets/images/android-icon-background.png', [512, 512]],
  ['assets/images/android-icon-monochrome.png', [432, 432]],
  ['assets/images/splash-icon.png', [1024, 1024]],
  ['assets/images/favicon.png', [48, 48]],
];

it.each(sizes)('%s is %p', (file, [w, h]) => {
  const b = fs.readFileSync(file);
  const view = new DataView(b.buffer, b.byteOffset + 16, 8);
  expect([view.getUint32(0), view.getUint32(4)]).toEqual([w, h]);
});

it.each([
  'assets/images/splash-icon.png',
  'assets/images/android-icon-foreground.png',
  'assets/images/android-icon-monochrome.png',
])('%s keeps its alpha channel (RGBA)', (file) => {
  const b = fs.readFileSync(file);
  expect(new Uint8Array(b.buffer, b.byteOffset)[25]).toBe(6);
});

it('uses the brand orange for the splash and the adaptive icon', () => {
  const app = JSON.parse(fs.readFileSync('app.json', 'utf8')).expo;
  const splash = app.plugins.find((p: unknown) => Array.isArray(p) && p[0] === 'expo-splash-screen');
  expect(splash[1].backgroundColor).toBe('#DD7C3C');
  expect(splash[1].imageWidth).toBe(200);
  expect(app.android.adaptiveIcon.backgroundColor).toBe('#DD7C3C');
});

it('keeps the SVG sources next to the generated PNGs', () => {
  expect(fs.readFileSync('assets/brand/icon.svg', 'utf8')).toContain('#DD7C3C');
  expect(fs.readFileSync('assets/brand/splash.svg', 'utf8')).toContain('Cart Note');
});
