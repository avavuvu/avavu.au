import { forceLink, forceManyBody, forceSimulation, forceX, forceY } from 'd3-force'

type Point = { x: number; y: number }
type Layout = Map<string, Point>
type Edge = [string, string]
type Size = { width: number; height: number }
type SizeOf = (id: string) => Size

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8]
const MARGIN = 30
const LABEL_GAP = 18
const CHARGE = -550
const CHARGE_RANGE = 700
const LINK_DISTANCE = 155
const LEAF_DISTANCE = 95
const GRAVITY = 0.035

const seededRandom = (seed: number) => () => {
	seed = (seed + 0x6d2b79f5) | 0
	let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
	t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

const segmentsCross = (a: Point, b: Point, c: Point, d: Point) => {
	const ccw = (p: Point, q: Point, r: Point) =>
		(r.y - p.y) * (q.x - p.x) > (q.y - p.y) * (r.x - p.x)
	return ccw(a, c, d) !== ccw(b, c, d) && ccw(a, b, c) !== ccw(a, b, d)
}

const countCrossings = (layout: Layout, edges: Edge[]) => {
	let crossings = 0
	for (let i = 0; i < edges.length; i++) {
		for (let j = i + 1; j < edges.length; j++) {
			const [a, b] = edges[i]
			const [c, d] = edges[j]
			if (a === c || a === d || b === c || b === d) continue
			if (segmentsCross(layout.get(a)!, layout.get(b)!, layout.get(c)!, layout.get(d)!)) {
				crossings++
			}
		}
	}
	return crossings
}

type BoxNode = { id: string; x: number; y: number }

const separateBoxes = (nodes: BoxNode[], sizeOf: SizeOf, gap: number, strength = 1) => {
	let moved = false
	for (let i = 0; i < nodes.length; i++) {
		for (let j = i + 1; j < nodes.length; j++) {
			const a = nodes[i]
			const b = nodes[j]
			const sizeA = sizeOf(a.id)
			const sizeB = sizeOf(b.id)
			const overlapX = (sizeA.width + sizeB.width) / 2 + gap - Math.abs(a.x - b.x)
			const overlapY = (sizeA.height + sizeB.height) / 2 + gap - Math.abs(a.y - b.y)
			if (overlapX <= 0 || overlapY <= 0) continue

			moved = true
			if (overlapY < overlapX) {
				const push = (overlapY / 2) * strength * (a.y < b.y ? -1 : 1)
				a.y += push
				b.y -= push
			} else {
				const push = (overlapX / 2) * strength * (a.x < b.x ? -1 : 1)
				a.x += push
				b.x -= push
			}
		}
	}
	return moved
}

const rectCollide = (sizeOf: SizeOf, gap: number, strength = 0.5) => {
	let nodes: BoxNode[] = []
	const force = () => {
		separateBoxes(nodes, sizeOf, gap, strength)
	}
	force.initialize = (initial: BoxNode[]) => {
		nodes = initial
	}
	return force
}

const resolveOverlaps = (nodes: BoxNode[], sizeOf: SizeOf, gap: number) => {
	for (let round = 0; round < 200; round++) {
		if (!separateBoxes(nodes, sizeOf, gap)) break
	}
	return new Map(nodes.map(({ id, x, y }) => [id, { x, y }]))
}

const layoutOnce = (nodeIds: string[], edges: Edge[], sizeOf: SizeOf, seed: number): Layout => {
	const degree = new Map(nodeIds.map((id) => [id, 0]))
	for (const [a, b] of edges) {
		degree.set(a, (degree.get(a) ?? 0) + 1)
		degree.set(b, (degree.get(b) ?? 0) + 1)
	}

	const random = seededRandom(seed)
	const nodes: BoxNode[] = nodeIds.map((id) => ({
		id,
		x: (random() - 0.5) * 800,
		y: (random() - 0.5) * 800
	}))

	const links = edges.map(([source, target]) => ({
		source,
		target,
		isLeaf: (degree.get(source) ?? 0) <= 1 || (degree.get(target) ?? 0) <= 1
	}))

	type Link = { source: string | BoxNode; target: string | BoxNode; isLeaf: boolean }

	forceSimulation(nodes)
		.randomSource(random)
		.alphaDecay(0.01)
		.force('charge', forceManyBody<BoxNode>().strength(CHARGE).distanceMax(CHARGE_RANGE))
		.force(
			'link',
			forceLink<BoxNode, Link>(links)
				.id((node) => node.id)
				.distance((link) => (link.isLeaf ? LEAF_DISTANCE : LINK_DISTANCE))
				.strength((link) => (link.isLeaf ? 0.6 : 0.35))
		)
		.force('x', forceX<BoxNode>(0).strength(GRAVITY))
		.force('y', forceY<BoxNode>(0).strength(GRAVITY))
		.force('collide', rectCollide(sizeOf, LABEL_GAP))
		.stop()
		.tick(900)

	return resolveOverlaps(nodes, sizeOf, LABEL_GAP)
}

export const layoutGraph = (nodeIds: string[], edgeList: Edge[], sizeOf: SizeOf) => {
	const { layout, crossings } = SEEDS.map((seed) => {
		const layout = layoutOnce(nodeIds, edgeList, sizeOf, seed)
		return { layout, crossings: countCrossings(layout, edgeList) }
	}).sort((a, b) => a.crossings - b.crossings)[0]

	const points = [...layout.values()]
	const minX = Math.min(...points.map(({ x }) => x)) - MARGIN
	const minY = Math.min(...points.map(({ y }) => y)) - MARGIN

	const positions: Record<string, [number, number]> = {}
	for (const [id, { x, y }] of layout) {
		positions[id] = [Math.round((x - minX) * 10) / 10, Math.round((y - minY) * 10) / 10]
	}

	return { nodeIds, edgeList, positions, crossings }
}
