// the /work page: libraries and services i've built, each with the one number
// or fact that shows it's real. numbers are as of early dec 2026:
// - fastmcp downloads: the repo's own pypi feed (PrefectHQ/fastmcp, status branch,
//   downloads.json), summed over the last 30 days
// - merged PRs: github search, repo:PrefectHQ/fastmcp author:zzstoatzz is:merged
// - zat / zds: their READMEs on tangled
// update them by hand when they drift.

interface Item {
    name: string;
    href: string;
    blurb: string;
    // short facts, shown as small tags under the blurb
    facts?: string[];
    // a few notable pieces of the project, one line each
    parts?: { text: string; href?: string }[];
}

interface Group {
    label: string;
    note?: string;
    items: Item[];
}

const GROUPS: Group[] = [
    {
        label: 'python',
        note: 'libraries for people building with LLMs and agents',
        items: [
            {
                name: 'fastmcp',
                href: 'https://github.com/PrefectHQ/fastmcp',
                blurb: 'the python framework for MCP servers and clients. co-author and current maintainer.',
                facts: ['~90M downloads / month', '548 merged PRs', '150+ releases'],
                parts: [
                    {
                        text: 'own the release line: versioning, changelogs, deprecation windows, backports to 3.x, and the automation that drafts releases from changelog entries',
                        href: 'https://gofastmcp.com/changelog',
                    },
                    {
                        text: 'MCP events (SEP-3415): poll, push and webhook delivery, split into its own fastmcp-events package',
                        href: '/talks/mcp-events/',
                    },
                    { text: 'skills: serve agent skills from a directory as MCP resources' },
                    { text: 'usage middleware: per-user, per-tool metrics' },
                    { text: 'oauth proxy hardening: one-time code and refresh token redemption under concurrency' },
                ],
            },
            {
                name: 'mdxify',
                href: 'https://github.com/zzstoatzz/mdxify',
                blurb: 'generates MDX API reference docs from python modules. fastmcp and prefect build their python SDK docs with it.',
            },
            {
                name: 'pretty-mod',
                href: 'https://github.com/zzstoatzz/pretty-mod',
                blurb: 'a module tree explorer for LLMs (and humans). rust core, shipped as maturin wheels.',
            },
            {
                name: 'raggy',
                href: 'https://github.com/zzstoatzz/raggy',
                blurb: 'scrape the web and load documents into vector stores (chroma, turbopuffer).',
            },
        ],
    },
    {
        label: 'zig · atproto',
        note: 'protocol building blocks, and the servers i run on them',
        items: [
            {
                name: 'zat',
                href: 'https://tangled.org/zat.dev/zat',
                blurb: 'atproto building blocks for zig: identity, DAG-CBOR and CAR, MST, crypto, OAuth helpers, firehose and jetstream clients.',
                facts: ['passes the atproto interop tests', 'MIT'],
            },
            {
                name: 'zds',
                href: 'https://tangled.org/zat.dev/zds',
                blurb: 'a personal data server in zig, built on zat. passkeys, litestream backups, experimental spaces.',
                facts: ['live at pds.zat.dev'],
            },
            {
                name: 'zlay',
                href: 'https://tangled.org/zat.dev/zlay',
                blurb: 'a relay in zig: crawls every PDS directly, verifies commit signatures, serves the merged event stream.',
                facts: ['live at zlay.waow.tech'],
            },
            {
                name: 'stream',
                href: 'https://tangled.org/zat.dev/stream',
                blurb: 'a zig port of jetstream v2: the whole network archived in sealed segments, plus live subscriptions.',
                facts: ['live at stream.waow.tech'],
            },
            {
                name: 'pdsx',
                href: 'https://github.com/zzstoatzz/pdsx',
                blurb: 'a general-purpose CLI for atproto record operations (python).',
            },
        ],
    },
    {
        label: 'things people use',
        items: [
            {
                name: 'plyr.fm',
                href: 'https://plyr.fm',
                blurb: 'music streaming on atproto. python SDK, CLI and MCP server alongside.',
            },
            {
                name: 'typeahead',
                href: 'https://typeahead.waow.tech',
                blurb: 'find people across atproto by handle or name. a public API other apps build account search on.',
                parts: [{ text: "who's using it", href: 'https://typeahead.waow.tech/stats' }],
            },
            {
                name: 'pub search',
                href: 'https://pub-search.waow.tech',
                blurb: 'keyword and semantic search over writing on atproto (leaflet, standard.site and friends), with a hosted MCP server.',
            },
        ],
    },
];

const TALKS = [{ name: 'MCP events', where: 'FastMCP SF, dec 2026', href: '/talks/mcp-events/' }];

const external = (href: string) =>
    href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {};

export default function Work() {
    return (
        <main className="about">
            <header className="about-head">
                <h1 className="about-name">work</h1>
                <p className="about-tagline">
                    <span className="about-tagline-line">libraries, protocol tooling, and the services on top</span>
                </p>
            </header>

            <div className="about-prose">
                <p>
                    mostly python for people building with LLMs, and zig for the AT Protocol. i like the unglamorous
                    parts of a library too: typed public APIs, releases, changelogs and deprecations.
                </p>
            </div>

            {GROUPS.map((group) => (
                <section key={group.label} className="work-group" aria-label={group.label}>
                    <div className="work-group-head">
                        <span className="about-find-label">{group.label}</span>
                        {group.note && <span className="work-group-note">{group.note}</span>}
                    </div>
                    <ul className="work-list">
                        {group.items.map((item) => (
                            <li key={item.name} className="work-item">
                                <a href={item.href} className="work-name" {...external(item.href)}>
                                    {item.name}
                                </a>
                                <p className="work-blurb">{item.blurb}</p>
                                {item.facts && (
                                    <ul className="work-facts">
                                        {item.facts.map((fact) => (
                                            <li key={fact}>{fact}</li>
                                        ))}
                                    </ul>
                                )}
                                {item.parts && (
                                    <ul className="work-parts">
                                        {item.parts.map((part) => (
                                            <li key={part.text}>
                                                {part.href ? (
                                                    <a href={part.href} {...external(part.href)}>
                                                        {part.text}
                                                    </a>
                                                ) : (
                                                    part.text
                                                )}
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </li>
                        ))}
                    </ul>
                </section>
            ))}

            <section className="work-group" aria-label="talks">
                <div className="work-group-head">
                    <span className="about-find-label">talks</span>
                </div>
                <ul className="work-list">
                    {TALKS.map((talk) => (
                        <li key={talk.name} className="work-item">
                            <a href={talk.href} className="work-name">
                                {talk.name}
                            </a>
                            <p className="work-blurb">{talk.where}</p>
                        </li>
                    ))}
                </ul>
            </section>

            <p className="work-more">
                everything else lives on{' '}
                <a href="https://github.com/zzstoatzz" target="_blank" rel="noopener noreferrer">
                    github
                </a>{' '}
                and{' '}
                <a href="https://tangled.org/@zzstoatzz.io" target="_blank" rel="noopener noreferrer">
                    tangled
                </a>
                .
            </p>
        </main>
    );
}
