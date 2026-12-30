import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  FESTIVAL_HUB_SWITCH_TAB_ORDER,
  FESTIVAL_HUB_SWITCH_TABS,
} from '../src/shared/navigation/festivalHubSwitchTabs.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

test.describe('festival hub switch — tab SSOT', () => {
  test('four tabs in spec order with expected paths', () => {
    expect(FESTIVAL_HUB_SWITCH_TAB_ORDER).toEqual([
      'festival',
      'worldEvents',
      'scenic',
      'courses',
    ]);
    expect(FESTIVAL_HUB_SWITCH_TABS.map((tab) => tab.to)).toEqual([
      '/korea',
      '/world-events',
      '/korea/theme/scenic',
      '/korea/theme/courses',
    ]);
  });

  test('component sets aria-current on active link', () => {
    const src = readFileSync(
      join(root, 'src/shared/navigation/FestivalHubSwitch.jsx'),
      'utf8',
    );
    expect(src).toMatch(/aria-current=\{isCurrent \? 'page' : undefined\}/);
    expect(src).toContain('data-testid="festival-hub-switch"');
  });

  test('four hub pages mount FestivalHubSwitch and WorldEvents drops korea-only link', () => {
    const korea = readFileSync(join(root, 'src/pages/Korea/index.jsx'), 'utf8');
    const world = readFileSync(join(root, 'src/pages/WorldEvents/index.jsx'), 'utf8');
    const scenic = readFileSync(
      join(root, 'src/pages/KoreaTheme/ScenicPage.jsx'),
      'utf8',
    );
    const courses = readFileSync(
      join(root, 'src/pages/KoreaTheme/CoursesPage.jsx'),
      'utf8',
    );
    expect(korea).toContain('<FestivalHubSwitch current="festival"');
    expect(world).toContain('<FestivalHubSwitch current="worldEvents"');
    expect(scenic).toContain('<FestivalHubSwitch current="scenic"');
    expect(courses).toContain('<FestivalHubSwitch current="courses"');
    expect(world).not.toContain('worldEventsHub.koreaLink');
  });
});