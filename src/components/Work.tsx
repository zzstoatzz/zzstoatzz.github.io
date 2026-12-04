import { useEffect, useState } from 'react';
import {
    compact,
    DOWNLOADS_URL,
    MERGED_PRS_URL,
    mergedPrCount,
    recentDownloads,
    releaseCount,
} from '../utils/fastmcpStats';

// the /work page. fastmcp's numbers load live in the browser (utils/fastmcpStats);
// a number whose fetch fails is dropped, and none are written into this file.

interface Tile {
    name: string;
    href: string;
    what: string;
    // a short tail: where it runs, or what it's written in
    meta?: string;
}

interface Group {
    label: string;
    tiles: Tile[];
}

const GROUPS: Group[] = [
    {
        label: 'python',
        tiles: [
            { name: 'mdxify', href: 'https://github.com/zzstoatzz/mdxify', what: 'API reference docs from python modules', meta: 'fastmcp + prefect docs' },
            { name: 'pretty-mod', href: 'https://github.com/zzstoatzz/pretty-mod', what: 'module tree explorer for LLMs and humans', meta: 'rust core' },
            { name: 'raggy', href: 'https://github.com/zzstoatzz/raggy', what: 'scrape the web into vector stores' },
            { name: 'pdsx', href: 'https://github.com/zzstoatzz/pdsx', what: 'CLI for atproto record operations' },
        ],
    },
    {
        label: 'zig · atproto',
        tiles: [
            { name: 'zat', href: 'https://tangled.org/zat.dev/zat', what: 'atproto building blocks for zig', meta: 'passes the interop tests' },
            { name: 'zds', href: 'https://tangled.org/zat.dev/zds', what: 'a personal data server', meta: 'pds.zat.dev' },
            { name: 'zlay', href: 'https://tangled.org/zat.dev/zlay', what: 'a relay that crawls every PDS', meta: 'zlay.waow.tech' },
            { name: 'stream', href: 'https://tangled.org/zat.dev/stream', what: 'jetstream v2, the whole network archived', meta: 'stream.waow.tech' },
        ],
    },
    {
        label: 'zig · tooling',
        tiles: [
            { name: 'hegel-zig', href: 'https://tangled.org/zzstoatzz.io/hegel-zig', what: 'property testing and deterministic simulation', meta: 'fuzzes zat, zds, plyr.fm' },
            { name: 'mcp', href: 'https://tangled.org/zzstoatzz.io/mcp', what: 'MCP server and client for zig' },
            { name: 'fastmzp', href: 'https://tangled.org/zzstoatzz.io/fastmzp', what: 'the fastmcp-style layer on top' },
            { name: 'publex', href: 'https://tangled.org/zzstoatzz.io/publex', what: 'lexicon compatibility checks in CI' },
            { name: 'pmdeflate', href: 'https://tangled.org/zzstoatzz.io/pmdeflate', what: 'websocket compression, pure zig' },
        ],
    },
    {
        label: 'things people use',
        tiles: [
            { name: 'plyr.fm', href: 'https://plyr.fm', what: 'music streaming on atproto' },
            { name: 'typeahead', href: 'https://typeahead.waow.tech', what: 'account search API for atproto' },
            { name: 'pub search', href: 'https://pub-search.waow.tech', what: 'search writing across atproto' },
        ],
    },
];

const SHIPPED = [
    { text: 'events', href: '/talks/mcp-events/' },
    { text: 'skills' },
    { text: 'usage middleware' },
    { text: 'oauth proxy hardening' },
    { text: 'the release line', href: 'https://gofastmcp.com/changelog' },
];

const external = (href: string) =>
    href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {};

// undefined while loading, null when the fetch failed
type Stat = { value: string; label: string } | null | undefined;

function useFastmcpStats(): Stat[] {
    const [downloads, setDownloads] = useState<Stat>();
    const [prs, setPrs] = useState<Stat>();
    const [releases, setReleases] = useState<Stat>();

    useEffect(() => {
        fetch(DOWNLOADS_URL)
            .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
            .then((feed) => {
                const month = recentDownloads(feed);
                const count = releaseCount(feed);
                setDownloads(month ? { value: compact(month), label: 'downloads, last 30 days' } : null);
                setReleases(count ? { value: String(count), label: 'releases' } : null);
            })
            .catch(() => {
                setDownloads(null);
                setReleases(null);
            });
        fetch(MERGED_PRS_URL)
            .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
            .then((search) => {
                const count = mergedPrCount(search);
                setPrs(count ? { value: String(count), label: 'of my PRs merged' } : null);
            })
            .catch(() => setPrs(null));
    }, []);

    return [downloads, prs, releases];
}

export default function Work() {
    const stats = useFastmcpStats().filter((s) => s !== null);

    return (
        <main className="about">
            <header className="about-head">
                <h1 className="about-name">work</h1>
                <p className="about-tagline">
                    <span className="about-tagline-line">python for people building with LLMs</span>
                    <span className="about-tagline-line">zig for the AT Protocol</span>
                </p>
            </header>

            <section className="work-hero glass-thin" aria-label="fastmcp">
                <div className="work-hero-top">
                    <a href="https://github.com/PrefectHQ/fastmcp" className="work-hero-name" target="_blank" rel="noopener noreferrer">
                        fastmcp
                    </a>
                    <span className="work-hero-role">co-author · maintainer</span>
                </div>
                <p className="work-hero-what">the python framework for MCP servers and clients</p>

                {stats.length > 0 && (
                    <dl className="work-stats">
                        {stats.map((stat, i) => (
                            <div key={i} className="work-stat">
                                <dt className="work-stat-label">{stat ? stat.label : 'loading'}</dt>
                                <dd className="work-stat-value">{stat ? stat.value : '·'}</dd>
                            </div>
                        ))}
                    </dl>
                )}

                <div className="work-shipped">
                    <span className="about-now-label">shipped</span>
                    <ul>
                        {SHIPPED.map((s) => (
                            <li key={s.text}>
                                {s.href ? (
                                    <a href={s.href} {...external(s.href)}>
                                        {s.text}
                                    </a>
                                ) : (
                                    s.text
                                )}
                            </li>
                        ))}
                    </ul>
                </div>
            </section>

            {GROUPS.map((group) => (
                <section key={group.label} className="work-group" aria-label={group.label}>
                    <span className="about-find-label">{group.label}</span>
                    <ul className="work-tiles">
                        {group.tiles.map((tile) => (
                            <li key={tile.name}>
                                <a href={tile.href} className="work-tile" {...external(tile.href)}>
                                    <b>{tile.name}</b>
                                    <small>{tile.what}</small>
                                    {tile.meta && <span className="work-tile-meta">{tile.meta}</span>}
                                </a>
                            </li>
                        ))}
                    </ul>
                </section>
            ))}

            <section className="work-group" aria-label="talks">
                <span className="about-find-label">talks</span>
                <ul className="work-tiles">
                    <li>
                        <a href="/talks/mcp-events/" className="work-tile">
                            <b>MCP events</b>
                            <small>poll, push and webhooks for MCP servers</small>
                            <span className="work-tile-meta">FastMCP SF · dec 2026</span>
                        </a>
                    </li>
                </ul>
            </section>

            <p className="work-more">
                the rest:{' '}
                <a href="https://github.com/zzstoatzz" target="_blank" rel="noopener noreferrer">
                    github
                </a>{' '}
                ·{' '}
                <a href="https://tangled.org/@zzstoatzz.io" target="_blank" rel="noopener noreferrer">
                    tangled
                </a>{' '}
                ·{' '}
                <a href="https://nate.tngl.io/timeline/" target="_blank" rel="noopener noreferrer">
                    everything over time ↗
                </a>
            </p>
        </main>
    );
}
