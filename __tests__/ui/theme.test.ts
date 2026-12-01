import { THEME } from '@/lib/theme';

it('uses the orange primary in light and dark', () => {
  expect(THEME.light.primary).toBe('hsl(22 68% 43%)');
  expect(THEME.light.primaryForeground).toBe('hsl(0 0% 100%)');
  expect(THEME.dark.primary).toBe('hsl(24 70% 55%)');
  expect(THEME.dark.primaryForeground).toBe('hsl(0 0% 9%)');
  expect(THEME.light.ring).toBe('hsl(24 70% 55%)');
  expect(THEME.dark.ring).toBe('hsl(24 70% 55%)');
});

it('keeps global.css in step with THEME', () => {
  const fs = jest.requireActual('fs') as { readFileSync(p: string, enc: string): string };
  const css = fs.readFileSync('global.css', 'utf8');
  expect(css).toMatch(/:root\s*{[^}]*--primary:\s*22 68% 43%;[^}]*--primary-foreground:\s*0 0% 100%;/);
  expect(css).toMatch(/\.dark:root\s*{[^}]*--primary:\s*24 70% 55%;[^}]*--primary-foreground:\s*0 0% 9%;/);
  expect(css.match(/--ring:\s*24 70% 55%;/g)).toHaveLength(2);
});
