import { error } from '@sveltejs/kit'
import { externalNewsletterListSchema, projectTypes } from '$lib/schema'
import { getEntries } from '$lib/server/content'
import { fetchJsonCached } from '$lib/server/externalCache'
import { getCanonicalPath } from '$lib/wikiCategory'

const sorts = ['year', 'type', 'rating'] as const
type Sort = (typeof sorts)[number]

export const entries = () => [{ sort: 'type' }, { sort: 'rating' }]

type Work = {
	href: string
	title: string
	date: string
	type: (typeof projectTypes)[number]
	rating?: 5
}

const fiveStars = '★\uFE0E'.repeat(5)

const groupers: Record<Sort, { key: (work: Work) => string; order: string[] | null }> = {
	year: { key: (work) => work.date.slice(0, 4), order: null },
	type: { key: (work) => work.type, order: [...projectTypes] },
	rating: {
		key: (work) => (work.rating ? fiveStars : 'the rest'),
		order: [fiveStars, 'the rest']
	}
}

export const load = async ({ params }) => {
	const sort = (params.sort ?? 'year') as Sort
	if (!sorts.includes(sort) || params.sort === 'year') error(404)

	const local: Work[] = getEntries().flatMap(
		({ id, metadata: { title, date, type, rating, section } }) =>
			type && date && !section
				? [{ href: getCanonicalPath(id), title, date, type, rating }]
				: []
	)

	const external: Work[] = (
		await fetchJsonCached(
			'https://ava.room.lc/api/newsletters',
			'newsletters-list',
			externalNewsletterListSchema,
			[]
		)
	).map(({ slug, title, date }) => ({
		href: `/newsletter/${slug}`,
		title,
		date,
		type: 'newsletter'
	}))

	const works = [...local, ...external].sort((a, b) => b.date.localeCompare(a.date))

	const { key, order } = groupers[sort]
	const grouped = Object.groupBy(works, key)
	const labels = order ?? Object.keys(grouped).sort((a, b) => b.localeCompare(a))

	return {
		sort,
		groups: labels.flatMap((label) => {
			const items = grouped[label]
			return items ? [{ label, works: items }] : []
		})
	}
}
