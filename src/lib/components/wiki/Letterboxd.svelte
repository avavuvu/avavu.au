<script lang="ts">
	import movies from '$lib/movies.json'
</script>

<ul>
	{#each movies as { title, year, rating, comment, image, url }}
		<li>
			<img src={image} alt="Poster for {title}" />
			<hgroup>
				<h3>
					<a href={url}>{title} – {year}</a>
				</h3>
				{#if rating}
					<p class="stars">{'★\uFE0E'.repeat(rating)}</p>
				{/if}

				{@html comment}
			</hgroup>
		</li>
	{/each}
</ul>

<style>
	li {
		display: grid;
		grid-template-columns: 1fr 3fr;
		gap: 1em;
	}

	.stars {
		font-variant-emoji: text;
		font-family:
			'Apple Symbols', 'Segoe UI Symbol', 'Noto Sans Symbols 2', 'Noto Sans Symbols',
			'Times New Roman', Times, serif;
	}
</style>
