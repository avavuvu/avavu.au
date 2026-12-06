import { Marked, Renderer } from 'marked'

export type LinkTarget = {
	id: string
	href: string
	url?: string
	aliases?: string[]
	matchOn?: string[]
}

const defaultRenderer = new Renderer()

const normalizeUrl = (url: string) =>
	url
		.replace(/^https?:\/\/(www\.)?/i, '')
		.replace(/\/$/, '')
		.toLowerCase()

const domainOf = (normalizedUrl: string) => normalizedUrl.split(/[/?#]/)[0]

const isRootDomain = (normalizedUrl: string) => !/[/?#]/.test(normalizedUrl)

const buildLookup = (targets: LinkTarget[]) => {
	const urls = new Map<string, LinkTarget>()
	const domains = new Map<string, LinkTarget>()
	const slugs = new Map<string, LinkTarget>()
	const keywords = new Map<string, LinkTarget>()

	for (const target of targets) {
		slugs.set(target.id, target)
		for (const alias of target.aliases ?? []) slugs.set(alias, target)
		for (const term of target.matchOn ?? []) keywords.set(term.toLowerCase(), target)

		if (target.url?.startsWith('http')) {
			const normalized = normalizeUrl(target.url)
			urls.set(normalized, target)
			if (isRootDomain(normalized)) domains.set(normalized, target)
		}
	}

	const terms = [...keywords.keys()].sort((a, b) => b.length - a.length)
	const keywordPattern = terms.length > 0 ? new RegExp(`\\b(${terms.join('|')})\\b`, 'gi') : null

	const matchLink = (href: string) => {
		if (!href.startsWith('http')) return null

		const normalized = normalizeUrl(href)

		if (normalized.startsWith('avavu.au/')) {
			const slug = normalized.split('/').at(-1)
			const target = slug ? slugs.get(slug) : undefined
			return target ? { target, rewrite: true } : null
		}

		const exact = urls.get(normalized)
		if (exact) return { target: exact, rewrite: true }

		const domain = domains.get(domainOf(normalized))
		if (domain) return { target: domain, rewrite: false }

		return null
	}

	return { matchLink, keywords, keywordPattern }
}

export const linkNewsletter = (markdown: string, targets: LinkTarget[]) => {
	const { matchLink, keywords, keywordPattern } = buildLookup(targets)
	const ids = new Set<string>()
	const linkedKeywords = new Set<string>()
	let insideLinkOrHeading = 0

	const withoutKeywords = <T>(render: () => T): T => {
		insideLinkOrHeading++
		const html = render()
		insideLinkOrHeading--
		return html
	}

	const linkFirstKeyword = (text: string) => {
		if (insideLinkOrHeading > 0 || !keywordPattern) return text

		return text.replace(keywordPattern, (match) => {
			const target = keywords.get(match.toLowerCase())
			if (!target || linkedKeywords.has(target.id)) return match

			linkedKeywords.add(target.id)
			ids.add(target.id)
			return `<a href="${target.href}">${match}</a>`
		})
	}

	const marked = new Marked({
		renderer: {
			heading(token) {
				return withoutKeywords(() => defaultRenderer.heading.call(this, token))
			},
			link(token) {
				const match = matchLink(token.href)
				if (match) {
					ids.add(match.target.id)
					if (match.rewrite) token = { ...token, href: match.target.href }
				}

				return withoutKeywords(() => defaultRenderer.link.call(this, token))
			},
			text(token) {
				const hasChildren = 'tokens' in token && Boolean(token.tokens)
				const rendered = defaultRenderer.text.call(this, token)
				return hasChildren ? rendered : linkFirstKeyword(rendered)
			}
		}
	})

	return { html: marked.parse(markdown, { async: false }), ids }
}
