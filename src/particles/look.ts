// Links to share a look by: look.zzstoatzz.io (worker/) pages that unfurl
// as that look, then send people here with it applied.
import { parseCanonicalResourceUri } from "@atcute/lexicons/syntax";

const LOOK = "https://look.zzstoatzz.io";

// a link to these settings (a query string, as the share link carries them)
export const settingsLook = (query: string) => `${LOOK}/?${query}`;

// a link to a saved preset, by its AT URI
export function presetLook(uri: string) {
	const { repo, rkey } = parseCanonicalResourceUri(uri);
	return `${LOOK}/${repo}/${rkey}`;
}

// Version the image URL independently of the settings. Old immutable cards
// may still be in an unfurler's cache.
export function cardUrl(link: string) {
	const url = new URL(link);
	url.pathname = `${url.pathname.replace(/\/$/, "")}/card.png`;
	url.searchParams.set("v", "3");
	return url.href;
}

export function warm(link: string) {
	void fetch(cardUrl(link), { mode: "no-cors", keepalive: true }).catch(() => {});
}
