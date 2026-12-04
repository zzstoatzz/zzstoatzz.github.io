import { useEffect, useState } from 'react';
import Doodle from './Doodle';
import { DOODLES } from '../utils/doodles';
import { compact, DOWNLOADS_URL, recentDownloads } from '../utils/fastmcpStats';

// the /work page. each section gets its language's logo or, failing that, a
// little doodl-style drawing (utils/doodles); projects that have their own
// favicon show it (public/work-icons). the one number on the page, fastmcp's
// downloads, loads live in the browser and is left out if the fetch fails;
// nothing is written into this file.

interface Project {
    name: string;
    href: string;
    what: string;
    // a short tail: where it runs, or what it's written in
    meta?: string;
    // the project's own favicon, under public/work-icons
    icon?: string;
}

interface Group {
    label: string;
    // a section has a real logo (public/work-icons) or one of the doodles
    mark: { logo: string } | { doodle: keyof typeof DOODLES };
    projects: Project[];
}

const GROUPS: Group[] = [
    {
        label: 'python',
        mark: { logo: '/work-icons/python.svg' },
        projects: [
            { name: 'mdxify', href: 'https://github.com/zzstoatzz/mdxify', what: 'API reference docs from python modules', meta: 'fastmcp + prefect docs' },
            { name: 'raggy', href: 'https://github.com/zzstoatzz/raggy', what: 'scrape the web into vector stores' },
            { name: 'pdsx', href: 'https://github.com/zzstoatzz/pdsx', what: 'CLI for atproto record operations' },
        ],
    },
    {
        label: 'zig · atproto',
        mark: { logo: '/work-icons/zig.svg' },
        projects: [
            { name: 'zat', href: 'https://tangled.org/zat.dev/zat', what: 'atproto building blocks for zig', meta: 'passes the interop tests' },
            { name: 'zds', href: 'https://tangled.org/zat.dev/zds', what: 'a personal data server', meta: 'pds.zat.dev' },
            { name: 'zlay', href: 'https://tangled.org/zat.dev/zlay', what: 'a relay that crawls every PDS', meta: 'zlay.waow.tech' },
            { name: 'stream', href: 'https://tangled.org/zat.dev/stream', what: 'jetstream v2, the whole network archived', meta: 'stream.waow.tech' },
        ],
    },
    {
        label: 'zig · tooling',
        mark: { logo: '/work-icons/zig.svg' },
        projects: [
            { name: 'hegel-zig', href: 'https://tangled.org/zzstoatzz.io/hegel-zig', what: 'property testing and deterministic simulation', meta: 'fuzzes zat, zds, plyr.fm' },
            { name: 'mcp', href: 'https://tangled.org/zzstoatzz.io/mcp', what: 'MCP server and client for zig' },
            { name: 'fastmzp', href: 'https://tangled.org/zzstoatzz.io/fastmzp', what: 'the fastmcp-style layer on top' },
            { name: 'prefect server', href: 'https://prefect-server.waow.tech', what: 'the prefect workflow server, rewritten in zig', meta: 'runs the jobs behind all of this' },
            { name: 'pmdeflate', href: 'https://tangled.org/zzstoatzz.io/pmdeflate', what: 'websocket compression, pure zig' },
        ],
    },
    {
        label: 'things people use',
        mark: { doodle: 'apps' },
        projects: [
            { name: 'plyr.fm', href: 'https://plyr.fm', what: 'music streaming on atproto', icon: '/work-icons/plyr.png' },
            { name: 'typeahead', href: 'https://typeahead.waow.tech', what: 'account search API for atproto', icon: '/work-icons/typeahead.svg' },
            { name: 'pub search', href: 'https://pub-search.waow.tech', what: 'search writing across atproto', icon: '/work-icons/pub-search.svg' },
            { name: 'doodl', href: 'https://doodl.waow.tech', what: 'draw, save to your account, draw together live' },
            { name: 'find-bufo', href: 'https://find-bufo.com', what: 'search the bufo emoji by meaning' },
            { name: 'mcp-atlas', href: 'https://mcp.waow.tech', what: 'a directory of MCP servers, published by their maintainers' },
        ],
    },
];

const external = (href: string) =>
    href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {};

// fastmcp downloads over the last 30 days: undefined while loading, null if the fetch failed
function useFastmcpDownloads(): string | null | undefined {
    const [downloads, setDownloads] = useState<string | null>();
    useEffect(() => {
        fetch(DOWNLOADS_URL)
            .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
            .then((feed) => {
                const month = recentDownloads(feed);
                setDownloads(month ? compact(month) : null);
            })
            .catch(() => setDownloads(null));
    }, []);
    return downloads;
}

function SectionHead({ label, mark }: { label: string; mark: Group['mark'] }) {
    return (
        <div className="work-section-head">
            {'logo' in mark ? (
                <img src={mark.logo} alt="" className="work-doodle work-logo" width={68} height={68} />
            ) : (
                <Doodle doodle={DOODLES[mark.doodle]} className="work-doodle" />
            )}
            <h2>{label}</h2>
        </div>
    );
}

function Row({ project }: { project: Project }) {
    return (
        <li>
            <a href={project.href} className="work-row" {...external(project.href)}>
                <span className="work-row-text">
                    <b>
                        {project.icon && <img src={project.icon} alt="" className="work-icon" width={16} height={16} />}
                        {project.name}
                    </b>
                    <span>{project.what}</span>
                    {project.meta && <small>{project.meta}</small>}
                </span>
            </a>
        </li>
    );
}

export default function Work() {
    const downloads = useFastmcpDownloads();

    return (
        <main className="about work">
            <header className="about-head">
                <h1 className="about-name">work</h1>
                <p className="about-tagline">
                    <span className="about-tagline-line">python for people building with LLMs</span>
                    <span className="about-tagline-line">zig for the AT Protocol</span>
                </p>
            </header>

            <section className="work-big" aria-label="fastmcp and prefect">
                <article className="work-feature">
                    <img src="/work-icons/fastmcp.svg" alt="" className="work-feature-icon" width={56} height={56} />
                    <div className="work-feature-text">
                        <a href="https://github.com/PrefectHQ/fastmcp" className="work-feature-name" {...external('https://')}>
                            fastmcp
                        </a>
                        <span className="work-feature-role">co-author · maintainer</span>
                        <p>the python framework for MCP servers and clients</p>
                        {downloads && (
                            <p className="work-downloads">
                                <b>{downloads}</b> downloads in the last 30 days
                            </p>
                        )}
                        <p className="work-lately">
                            lately: <a href="/talks/mcp-events/">events</a>, skills, usage middleware, oauth proxy
                            hardening ·{' '}
                            <a href="https://gofastmcp.com/changelog" {...external('https://')}>
                                changelog ↗
                            </a>
                        </p>
                    </div>
                </article>

                <article className="work-feature">
                    <img src="/work-icons/prefect.svg" alt="" className="work-feature-icon" width={56} height={56} />
                    <div className="work-feature-text">
                        <a href="https://github.com/PrefectHQ/prefect" className="work-feature-name" {...external('https://')}>
                            prefect
                        </a>
                        <span className="work-feature-role">the one i've worked on most</span>
                        <p>workflow orchestration for python</p>
                    </div>
                </article>
            </section>

            {GROUPS.map((group) => (
                <section key={group.label} className="work-group" aria-label={group.label}>
                    <SectionHead label={group.label} mark={group.mark} />
                    <ul className="work-rows">
                        {group.projects.map((project) => (
                            <Row key={project.name} project={project} />
                        ))}
                    </ul>
                </section>
            ))}

            <section className="work-group" aria-label="talks">
                <SectionHead label="talks" mark={{ doodle: 'talks' }} />
                <ul className="work-rows">
                    <Row
                        project={{
                            name: 'MCP events',
                            href: '/talks/mcp-events/',
                            what: 'poll, push and webhooks for MCP servers',
                            meta: 'FastMCP SF · dec 2026',
                        }}
                    />
                </ul>
            </section>

            <p className="work-more">
                the rest:{' '}
                <a href="https://github.com/zzstoatzz" {...external('https://')}>
                    github
                </a>{' '}
                ·{' '}
                <a href="https://tangled.org/@zzstoatzz.io" {...external('https://')}>
                    tangled
                </a>{' '}
                ·{' '}
                <a href="https://nate.tngl.io/" {...external('https://')}>
                    every project, live ↗
                </a>
            </p>
        </main>
    );
}
