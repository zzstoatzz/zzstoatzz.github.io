import { expect, test } from 'bun:test';
import { compact, recentDownloads } from './fastmcpStats';

const days = (n: number, total = 1) =>
    Array.from({ length: n }, (_, i) => ({ day: `2026-11-${String(i + 1).padStart(2, '0')}`, total }));

test('sums the last 30 days, oldest days dropped', () => {
    const daily = [...days(30, 10), { day: '2026-10-01', total: 999 }];
    expect(recentDownloads({ daily })).toBe(300);
});

test('too few days or a bad row means no number', () => {
    expect(recentDownloads({ daily: days(29) })).toBeUndefined();
    expect(recentDownloads({})).toBeUndefined();
    expect(recentDownloads({ daily: [...days(29), { day: '2026-11-30' }] })).toBeUndefined();
});

test('compact formats', () => {
    expect(compact(92_175_200)).toBe('92M');
    expect(compact(12_400)).toBe('12K');
    expect(compact(548)).toBe('548');
});
