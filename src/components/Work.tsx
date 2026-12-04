import { useEffect, useState } from 'react';
import Doodle from './Doodle';
import { DOODLES } from '../utils/doodles';
import { compact, DOWNLOADS_URL, recentDownloads } from '../utils/fastmcpStats';

// the /work page. each project gets a little doodl-style drawing (utils/doodles).
// the one number on the page, fastmcp's downloads, loads live in the browser and
// is left out if the fetch fails; nothing is written into this file.

interface Project {
    name: string;
    href: string;
    what: string;
    // a short tail: where it runs, or what it's written in
    meta?: string;
}

interface Group {
    label: string;
    projects: Project[];
}

const GROUPS: Group[] = [
    {
        label: 'python',
        projects: [
            { name: 'mdxify', href: 'https://github.com/zzstoatzz/mdxify', what: 'API reference docs from python modules', meta: 'fastmcp + prefect docs' },
            { name: 'pretty-mod', href: 'https://github.com/zzstoatzz/pretty-mod', what: 'module tree explorer for LLMs and humans', meta: 'rust core' },
            { name: 'raggy', href: 'https://github.com/zzstoatzz/raggy', what: 'scrape the web into vector stores' },
            { name: 'pdsx', href: 'https://github.com/zzstoatzz/pdsx', what: 'CLI for atproto record operations' },
        ],
    },
    {
        label: 'zig · atproto',
        projects: [
            { name: 'zat', href: 'https://tangled.org/zat.dev/zat', what: 'atproto building blocks for zig', meta: 'passes the interop tests' },
            { name: 'zds', href: 'https://tangled.org/zat.dev/zds', what: 'a personal data server', meta: 'pds.zat.dev' },
            { name: 'zlay', href: 'https://tangled.org/zat.dev/zlay', what: 'a relay that crawls every PDS', meta: 'zlay.waow.tech' },
            { name: 'stream', href: 'https://tangled.org/zat.dev/stream', what: 'jetstream v2, the whole network archived', meta: 'stream.waow.tech' },
        ],
    },
    {
        label: 'zig · tooling',
        projects: [
            { name: 'hegel-zig', href: 'https://tangled.org/zzstoatzz.io/hegel-zig', what: 'property testing and deterministic simulation', meta: 'fuzzes zat, zds, plyr.fm' },
            { name: 'mcp', href: 'https://tangled.org/zzstoatzz.io/mcp', what: 'MCP server and client for zig' },
            { name: 'fastmzp', href: 'https://tangled.org/zzstoatzz.io/fastmzp', what: 'the fastmcp-style layer on top' },
            { name: 'publex', href: 'https://tangled.org/zzstoatzz.io/publex', what: 'lexicon compatibility checks in CI' },
            { name: 'pmdeflate', href: 'https://tangled.org/zzstoatzz.io/pmdeflate', what: 'websocket compression, pure zig' },
        ],
    },
    {
        label: 'things people use',
        projects: [
            { name: 'plyr.fm', href: 'https://plyr.fm', what: 'music streaming on atproto' },
            { name: 'typeahead', href: 'https://typeahead.waow.tech', what: 'account search API for atproto' },
            { name: 'pub search', href: 'https://pub-search.waow.tech', what: 'search writing across atproto' },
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

function Row({ project }: { project: Project }) {
    return (
        <li>
            <a href={project.href} className="work-row" {...external(project.href)}>
                <Doodle doodle={DOODLES[project.name]} className="work-doodle" />
                <span className="work-row-text">
                    <b>{project.name}</b>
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
                    <Doodle doodle={DOODLES.fastmcp} className="work-feature-doodle" />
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
                    <Doodle doodle={DOODLES.prefect} className="work-feature-doodle" />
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
                    <span className="about-find-label">{group.label}</span>
                    <ul className="work-rows">
                        {group.projects.map((project) => (
                            <Row key={project.name} project={project} />
                        ))}
                    </ul>
                </section>
            ))}

            <section className="work-group" aria-label="talks">
                <span className="about-find-label">talks</span>
                <ul className="work-rows">
                    <Row
                        project={{
                            name: 'talks',
                            href: '/talks/mcp-events/',
                            what: 'MCP events: poll, push and webhooks for MCP servers',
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
                <a href="https://nate.tngl.io/timeline/" {...external('https://')}>
                    everything over time ↗
                </a>
            </p>
        </main>
    );
}
