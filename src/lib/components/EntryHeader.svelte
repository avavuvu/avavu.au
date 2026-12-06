<script lang="ts">
	import type { Member } from '$lib'
	import FormattedDate from '$lib/components/FormattedDate.svelte'
	import { yearsSince } from '$lib/utils'

	const {
		title,
		date,
		categories = [],
		isProject = false,
		rating
	}: {
		title: string
		date?: string
		categories?: Member[]
		isProject?: boolean
		rating?: number
	} = $props()

	const age = $derived(isProject && date ? yearsSince(date) : 0)
	const showRating = $derived(isProject && rating === 5)
	const showAge = $derived(age >= 3)
</script>

<header>
	{#if showRating || showAge}
		<div class="notes">
			{#if showRating}
				<p class="note" role="note">
					<span class="stars" aria-hidden="true">{'★\uFE0E'.repeat(5)}</span> This project was
					<a class="link" href="/archive/rating">rated 5 stars</a>
				</p>
			{/if}

			{#if showAge}
				<p class="note" role="note">
					This project is {age} years old. It will not reflect my current taste, values, or
					skills.
				</p>
			{/if}
		</div>
	{/if}

	<hgroup>
		<h1>{title}</h1>
		{#if date}
			<p><FormattedDate {date} /></p>
		{/if}
	</hgroup>

	{#if categories.length > 0}
		<ul class="categories">
			{#each categories as { href, title }}
				<li><a {href}>{title}</a></li>
			{/each}
		</ul>
	{/if}
</header>

<style>
	hgroup {
		display: flex;
		justify-content: space-between;
		align-items: baseline;

		h1,
		p {
			margin: 0;
		}
	}

	.categories {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5em;
		margin: 0;
		padding: 0;
		font-style: italic;

		li {
			margin: 0;
			list-style: none;
		}
	}

	.notes {
		display: flex;
		flex-direction: column;
		gap: 0.5em;
		margin: 0 0 1em;
	}

	.note {
		margin: 0;
		padding: 0.5em 0.75em;
		border: 1px solid black;
	}

	.stars {
		font-variant-emoji: text;
		font-family:
			'Apple Symbols', 'Segoe UI Symbol', 'Noto Sans Symbols 2', 'Noto Sans Symbols',
			'Times New Roman', Times, serif;
	}
</style>
