// live numbers for fastmcp on the /work page. nothing here is hardcoded: if a
// fetch fails or the shape is off, the number is left out.

// fastmcp's own daily pypi feed, refreshed by its pypi-downloads workflow
export const DOWNLOADS_URL = 'https://raw.githubusercontent.com/PrefectHQ/fastmcp/status/downloads.json';
export const MERGED_PRS_URL =
    'https://api.github.com/search/issues?q=repo:PrefectHQ/fastmcp+author:zzstoatzz+is:pr+is:merged&per_page=1';

interface DownloadsFeed {
    daily?: { day?: string; total?: number }[];
    releases?: unknown[];
}

// downloads over the last `days` days in the feed, or undefined if the feed
// doesn't have that many days
export function recentDownloads(feed: DownloadsFeed, days = 30): number | undefined {
    const daily = Array.isArray(feed.daily) ? feed.daily : [];
    if (daily.length < days) return undefined;
    const recent = [...daily].sort((a, b) => String(a.day).localeCompare(String(b.day))).slice(-days);
    if (!recent.every((d) => typeof d.total === 'number')) return undefined;
    return recent.reduce((sum, d) => sum + (d.total as number), 0);
}

export function releaseCount(feed: DownloadsFeed): number | undefined {
    return Array.isArray(feed.releases) && feed.releases.length > 0 ? feed.releases.length : undefined;
}

export function mergedPrCount(search: { total_count?: unknown }): number | undefined {
    return typeof search.total_count === 'number' && search.total_count > 0 ? search.total_count : undefined;
}

// 92175200 -> "92M"
export function compact(n: number): string {
    if (n >= 1e6) return `${Math.round(n / 1e6)}M`;
    if (n >= 1e3) return `${Math.round(n / 1e3)}K`;
    return String(n);
}
