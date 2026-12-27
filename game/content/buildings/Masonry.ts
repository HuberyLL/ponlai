// A wall of blocks for any plan: bands of courses one over another, each of its own block, mortar behind the
// joints, and what carries the wall over a door or a window. ( the laying: plan/Courses.ts )
//
// A wall is told where it runs and what it leaves open, and is given a list of what it is made of. The same
// wall comes out as fitted brick over stone, as brick alone or as rubble, and any of them round any plan.
import { type MasonryBlock as Block, type PlasterCoat as Coat, type Point, type Structure, type Timber, type MadeVec as Vec, growBent, growCarved, growCoat } from '../../../packages/render/making.ts';
import { type Hole, type Stretch, type WallFace, alongRun, cornersOf, courseOf, endOf, facesOf, headAt, joined, slabsOf, voussoirsOf } from '../../../packages/render/building.ts';
import { Y, block, cutBlock, from, jog, seenBy, timber } from './Laying.ts';
import { type Rough, roughStone } from './Rubble.ts';

export interface Band {
	/** how high over the wall's foot it ends; the last one goes on to the wall's head */
	upto?: number;
	name: string;
	block: Block;
	/** what shows in the joints, how wide they are, how far behind the blocks' faces it lies */
	bed: Block;
	joint: number;
	back: number;
	/** how far the band's face stands in from the wall's */
	inset?: number;
	/** after so many blocks along the wall one lies across it, if the wall is as thick as a block is long */
	across?: number;
	/** and then over the middle between those of the course under it ( `Course` ) */
	centred?: boolean;
	/** its bricks lie aslant, a corner out: a row of teeth as long as `block` says from one to the next */
	teeth?: boolean;
	loose: readonly [ along: number, out: number, askew: number ];
	variants?: number;
	older?: number;
	/** its blocks are cut as high as the courses that fill the band: stone, not brick */
	fits?: boolean;
	/** stone, not brick: how long its blocks are, shares of the usual, by chance, and how high its courses, metres, by turns. A course then begins wherever an opening begins or its arch springs */
	stones?: { long: readonly number[]; high: readonly number[] };
	/** its stones are not squared: each is this for the place it fills, and `block` says only how long, how high and how deep that is */
	rough?: Rough;
	/** the larger stones that turn its corners and stand at the sides of its openings: how far each goes along the one side ( its length ) and along the other, turn about */
	corners?: { block: Block; short: number };
	/** how much further out its foot stands than its head: it leans in */
	batter?: number;
	/** what is laid over the blocks, its face flush with the wall's */
	coat?: Coat;
}
/** What a wall is made of. `lintel`: the beam over an opening with a straight head, of wood or stone, and how thick one of several side by side is at most; `voussoir`: the block an arch is built of, its length from the inner to the outer edge of the ring; `wedges`: these are cut to the ring, with joints so wide and each so deep into the wall, and are no bricks on edge; `arched`: how far the mortar of an arch lies behind its face; `sill`: what lies under a window, and how far it stands out. */
export interface Masonry { bands: readonly Band[]; arched?: number; lintel: Timber | Block; lintels?: number; voussoir: Block; wedges?: { joint: number; deep: number; variants?: number; /** every other stone of the ring is of this */ other?: Block }; sill?: { block: Block; high: number; out: number } }

const round = ( v: number, by: number ) => Math.round( v / by ) * by, tidy = ( v: number ) => Math.round( v * 1000 ) / 1000;

/** The heights between two at which a wall's plan changes, and as many more as it takes for none to be further from the next than `most`. */
function levelsOf( chain: readonly Stretch[], low: number, high: number, most: number ): number[] {

	const at = [ low, high ];
	for ( const h of chain.flatMap( ( r ) => r.holes ?? [] ) ) {

		const { foot, head, rise = 0, ring = 0 } = h, end = endOf( h ), up = h.arch ? end - head : rise + ring, n = h.arch ? Math.max( 6, Math.ceil( up / 0.05 ) ) : 6, steps = Array.from( { length: rise || h.arch ? n : 0 }, ( _, k ) => up * ( k + 1 ) / ( n + 1 ) );
		at.push( foot, head, end, ...steps.map( ( v ) => head + v ), ...h.round ? [ head - up, ...steps.map( ( v ) => head - v ) ] : [] );

	}
	const all = at.filter( ( v ) => v >= low - 1e-6 && v <= high + 1e-6 ).sort( ( a, b ) => a - b ).filter( ( v, k, a ) => ! k || v - a[ k - 1 ] > 0.012 );
	return all.flatMap( ( v, k ) => { if ( ! k ) return [ v ]; const a = all[ k - 1 ], n = Math.ceil( ( v - a ) / most - 1e-6 ); return Array.from( { length: n }, ( _, j ) => a + ( v - a ) * ( j + 1 ) / n ); } );

}

/** The courses of stones of several heights between two heights: whole ones from each place where an opening begins or ends to the next. */
function bedsOf( chain: readonly Stretch[], low: number, high: number, heights: readonly number[] ): Array<{ y: number; pitch: number }> {

	const usual = heights.reduce( ( a, b ) => a + b, 0 ) / heights.length, stops = [ low ], out: Array<{ y: number; pitch: number }> = [];
	stops.push( high );
	// (where two lie too near one another the springing of an arch goes first, then where an opening begins, then where a beam lies)
	const holes = chain.flatMap( ( r ) => ( r.holes ?? [] ).filter( ( h ) => ! h.round ) ), closes = ( h: Hole ) => h.ring || h.rise || h.arch;
	for ( const v of [ ...holes.filter( ( h ) => h.arch ).map( ( h ) => h.head ), ...holes.filter( closes ).map( ( h ) => h.foot ), ...holes.filter( ( h ) => ! h.arch && closes( h ) ).map( ( h ) => h.head ), ...holes.filter( ( h ) => ! closes( h ) ).flatMap( ( h ) => [ h.foot, h.head ] ) ] ) if ( v > low && v < high && stops.every( ( w ) => Math.abs( v - w ) > 0.55 * usual ) ) stops.push( v );
	stops.sort( ( a, b ) => a - b );
	for ( let i = 1, turn = 0; i < stops.length; i ++ ) {

		const room = stops[ i ] - stops[ i - 1 ], lots: number[] = [];
		let sum = 0;
		do { const h = heights[ turn ++ % heights.length ]; if ( lots.length && sum + 0.5 * h > room ) { turn --; break; } lots.push( h ); sum += h; } while ( sum < room );
		let y = stops[ i - 1 ];
		// (in whole centimetres, so that stones of one height come again, and thin bricks in millimetres, of which there are so many; the last takes what is over)
		lots.forEach( ( h, k ) => { const by = usual < 0.07 ? 1000 : 100, pitch = k === lots.length - 1 ? stops[ i ] - y : Math.round( h * room / sum * by ) / by; out.push( { y, pitch } ); y += pitch; } );

	}
	return out;

}

/** The same walls with every beam over an opening as thick as brings its upper side to the top of a course. */
function fitted( chain: readonly Stretch[], bands: Masonry[ 'bands' ], top: number ): readonly Stretch[] {

	const tops: number[] = [];
	let y = 0;
	for ( const { upto = top, stones } of bands ) { const to = Math.max( y, Math.min( upto, top ) ); if ( stones && to - y > 0.1 ) tops.push( ...bedsOf( chain, y, to, stones.high ).map( ( b ) => b.y + b.pitch ) ); y = to; }
	if ( ! tops.length ) return chain;
	const fit = ( h: Hole ): Hole => { if ( h.arch || h.rise || ! h.ring ) return h; const end = h.head + h.ring, best = tops.filter( ( v ) => v > h.head + 0.6 * h.ring! ).reduce( ( a, v ) => Math.abs( v - end ) < Math.abs( a - end ) ? v : a, Infinity ); return Math.abs( best - end ) < h.ring ? { ...h, ring: tidy( best - h.head ) } : h; };
	return chain.map( ( r ) => ( { ...r, holes: r.holes?.map( fit ) } ) );

}

/** Lays walls. Those whose ends meet are laid as one that turns the corner. */
export function masoned( s: Structure, runs: readonly Stretch[], { bands, lintel, lintels, voussoir, wedges, arched, sill }: Masonry ): void {

	for ( const said of joined( runs.map( ( r ) => ( { ...r, holes: r.holes?.flatMap( ( h ): Hole[] => sill && h.foot > sill.high && ! h.round && h.head < headAt( r.head, h.at ) ? [ h, { at: h.at, wide: h.wide + 0.16, foot: h.foot - sill.high, head: h.foot, ...h.splay ? { splay: h.splay } : {} } ] : [ h ] ) } ) ) ) ) {

		const top = Math.max( ...said.flatMap( ( r ) => r.head.map( ( [ , h ] ) => h ) ) ), chain = fitted( said, bands, top );
		let y = 0, row = 0;
		for ( const { upto = top, name, block: brick, bed, joint, back, inset: behind = 0, across, centred, teeth, loose, variants = 14, older = 0.18, coat, fits, stones, rough, corners, batter = 0 } of bands ) {

			const [ long, usual, deep ] = brick.size, room = Math.min( upto, top ) - y, bonds = Math.min( ...chain.map( ( r ) => r.thick ) ) > 0.9 * long ? across : undefined, flush = behind + ( coat?.thick ?? 0 ), from0 = y;
			if ( room < 0.5 * usual ) continue;
			/** how far the face stands in at a height, and how much a block there leans in */
			const inset = ( v: number ) => batter ? flush - batter * ( 1 - ( v - from0 ) / room ) : flush, lean = batter / room;
			// (whole courses fill a band: the joints under them give way a little)
			let count = Math.max( 1, Math.round( room / ( usual + joint ) ) );
			if ( ! fits && room / count - usual < 0.5 * joint && count > 1 ) count --;
			const each = room / count, beds = stones ? bedsOf( chain, y, y + room, stones.high ) : Array.from( { length: count }, ( _, k ) => ( { y: y + k * each, pitch: each } ) );
			// ---- the corners, in courses of their own
			const turned = corners ? bedsOf( chain, y, y + room, [ corners.block.size[ 1 ] ] ).map( ( { y: v, pitch }, k ) => ( { y: v, pitch, arms: { long: corners.block.size[ 0 ], short: corners.short, odd: k % 2 === 1 } } ) ) : [];
			for ( const { y: v, pitch, arms } of turned ) for ( const { at, along, out, long: l, into, plan } of cornersOf( chain, v + joint / 2, pitch - joint, arms, joint, inset( v + pitch / 2 ) ) ) {

				const high = tidy( pitch - joint ), n = corners!.block, up: Vec = [ - lean * out[ 0 ], 1, - lean * out[ 2 ] ], place = from( from( at, Y, high / 2 ), out, jog( s, loose[ 1 ] ) );
				if ( plan ) { s.place( cutBlock( s, 'angle stone', n, plan, high, 2 ), place, along, out, { older: jog( s, older ) } ); continue; }
				const sign = s.rng() < 0.5 ? 1 : - 1, wide = into;
				s.place( block( s, 'corner stone', { ...n, size: [ tidy( round( l, 0.01 ) ), high, tidy( round( wide, 0.01 ) ) ] }, 4 ), from( place, out, - wide / 2 ), [ sign * along[ 0 ], 0, sign * along[ 2 ] ], up, { older: jog( s, older ) } );

			}
			// (a rough stone fills its place and some of the joint: what is knocked off it is mortar)
			const of = rough && seenBy( s, { fine: rough.stone.fine, deep, rough } ), rude = rough && of && ( ( part: string, line: readonly Point[], count: number ) => s.kind( part, line.flatMap( ( [ x, y ] ) => [ Math.round( 200 * x ) / 200, Math.round( 200 * y ) / 200 ] ), count, ( mesh, own ) => growCarved( mesh, { ...roughStone( rough, line, deep, own ), fine: of.fine }, own ), of ) );
			const lots = stones && ( () => stones.long[ Math.floor( s.rng() * stones.long.length ) ] );
			for ( const { y: v, pitch } of beds ) {

				const high = fits || stones ? tidy( pitch - joint ) : usual, n = fits || stones ? { ...brick, size: [ long, high, deep ] as Vec } : brick, mid = v + pitch / 2, arms = turned.find( ( t ) => mid < t.y + t.pitch )?.arms;
				for ( const { at, along, out, long: l, end, face, plan } of courseOf( chain, v + ( pitch - high ) / 2, row ++, { size: n.size, joint, across: bonds, centred, next: lots, corners: arms, cut: stones !== undefined }, inset( mid ) ) ) {

					const cut = end ? long : Math.abs( l - long ) < 0.006 ? long : tidy( round( l, 0.01 ) ), whole = cut === long;
					if ( face ) {

						const place = from( from( at, Y, high / 2 ), out, - deep / 2 + jog( s, loose[ 1 ] ) );
						if ( rude ) s.place( rude( `${ name } at an arch`, face.map( ( [ x, v ] ): Point => [ - x, v ] ).reverse(), 1 ), place, [ - along[ 0 ], 0, - along[ 2 ] ], [ - lean * out[ 0 ], 1, - lean * out[ 2 ] ], { older: jog( s, older ) } );
						else s.place( cutBlock( s, `${ name } at an arch`, n, face, deep, 1 ), place, along, [ - lean * out[ 0 ], 1, - lean * out[ 2 ] ], { older: jog( s, older ) } );
						continue;

					}
					if ( plan ) { s.place( cutBlock( s, `${ name } at a corner`, n, plan, high, 1 ), from( from( at, Y, high / 2 ), out, jog( s, loose[ 1 ] ) ), along, lean ? [ out[ 0 ], lean, out[ 2 ] ] : out, { older: jog( s, older ) } ); continue; }
					if ( teeth ) {

						// (square ones, so that their corners meet; one that is cut short has no corner to show)
						const a = tidy( long * Math.SQRT1_2 - 0.002 ), w = Math.SQRT1_2, turn = s.rng() < 0.5 ? 1 : - 1;
						if ( l > 0.6 * long ) s.place( block( s, name, { ...brick, size: [ a, high, a ] }, variants ), from( from( at, Y, high / 2 ), out, - long / 2 + jog( s, loose[ 1 ] ) ), [ w * ( along[ 0 ] + turn * out[ 0 ] ), 0, w * ( along[ 2 ] + turn * out[ 2 ] ) ], Y, { older: jog( s, older ) } );
						continue;

					}
					if ( rude && ! end ) {

						// (never upside down: its face is on one side)
						const w = cut / 2, h = high / 2, t = jog( s, loose[ 2 ] );
						s.place( rude( name, [ [ - w, - h ], [ w, - h ], [ w, h ], [ - w, h ] ], Math.max( 3, Math.round( variants / ( stones?.long.length ?? 1 ) ) ) ), from( from( at, Y, h + jog( s, loose[ 0 ] ) ), out, - deep / 2 + jog( s, loose[ 1 ] ), along, jog( s, loose[ 0 ] ) ), [ - along[ 0 ] + t * out[ 0 ], jog( s, loose[ 2 ] ), - along[ 2 ] + t * out[ 2 ] ], [ - lean * out[ 0 ] + jog( s, loose[ 2 ] ) * out[ 0 ], 1, - lean * out[ 2 ] + jog( s, loose[ 2 ] ) * out[ 2 ] ], { older: jog( s, older ) } );
						continue;

					}
					const one = block( s, whole ? name : `${ name } cut`, whole ? n : { ...n, size: [ cut, high, deep ] }, whole ? variants : stones ? Math.max( 3, Math.round( variants / stones.long.length ) ) : 3 ), sign = s.rng() < 0.5 ? 1 : - 1, t = jog( s, loose[ 2 ] );
					const place = from( from( at, Y, high / 2 + jog( s, 0.3 * loose[ 0 ] ) ), along, jog( s, loose[ 0 ] ), out, - ( end ? long : deep ) / 2 + jog( s, loose[ 1 ] ) ), way: Vec = [ along[ 0 ] + t * out[ 0 ], 0.4 * jog( s, loose[ 2 ] ), along[ 2 ] + t * out[ 2 ] ], up: Vec = [ jog( s, loose[ 2 ] ) * out[ 0 ], s.rng() < 0.6 ? 1 : - 1, jog( s, loose[ 2 ] ) * out[ 2 ] ];
					if ( lean ) for ( const q of [ 0, 2 ] ) up[ q ] -= up[ 1 ] * lean * out[ q ];
					s.place( one, place, end ? [ sign * ( out[ 0 ] + t * along[ 0 ] ), 0, sign * ( out[ 2 ] + t * along[ 2 ] ) ] : [ sign * way[ 0 ], sign * way[ 1 ], sign * way[ 2 ] ], up, { older: jog( s, older ) } );

				}

			}
			// (the mortar behind them is cut wherever an opening begins or ends)
			// (and where the head goes up in a step it stays behind the blocks there too)
			const behindSteps = chain.map( ( r ) => ( { ...r, head: r.head.map( ( [ s, h ], i, all ): readonly [ number, number ] => { const [ p, q ] = [ all[ i - 1 ], all[ i + 1 ] ], way = p && s - p[ 0 ] < 1e-4 ? Math.sign( h - p[ 1 ] ) : q && q[ 0 ] - s < 1e-4 ? Math.sign( q[ 1 ] - h ) : 0; return [ s + way * ( back + 0.004 ), h ]; } ) } ) );
			const [ wide, tall, thick ] = bed.size, levels = levelsOf( chain, y, y + room, batter ? Math.min( tall, 0.3 ) : tall );
			for ( let k = 1; k < levels.length; k ++ ) { const low = levels[ k - 1 ], each = levels[ k ] - low; for ( const { at, along, out, long: l, row: turn, face } of slabsOf( behindSteps, low, each, wide, inset( low + each / 2 ) + back, 0.004, thick ) ) { const place = from( from( at, Y, each / 2 ), out, - thick / 2 - 0.0012 * ( turn % 2 ) ), up: Vec = lean ? [ - lean * out[ 0 ], 1, - lean * out[ 2 ] ] : Y; s.place( face ? cutBlock( s, 'joints', bed, face, thick, 1 ) : block( s, 'joints', { ...bed, size: [ tidy( Math.min( wide, Math.floor( l / 0.02 ) * 0.02 ) ), tidy( each ), thick ] }, 2 ), place, along, up ); } }
			if ( coat ) {

				// (a wall that leans in is broader at its foot: there the coat is as long as it is, and cut to it further up)
				const faces = facesOf( chain, y, y + room, inset( y + room / 2 ) ), feet = lean ? facesOf( chain, y, y + room, inset( y ) ) : faces;
				faces.forEach( ( f, k ) => covered( s, coat, lean && feet.length === faces.length ? broadened( f, feet[ k ] ) : f, lean ) );

			}
			y += room;

		}
		const inner = bands[ bands.length - 1 ];
		for ( const r of chain ) for ( const h of r.holes ?? [] ) if ( h.arch ) ringed( s, r, h, voussoir, wedges, inner.bed, arched ); else closed( s, r, h, lintel, lintels, voussoir, inner.bed );
		if ( sill ) for ( const r of chain ) for ( const h of r.holes ?? [] ) if ( h.foot > sill.high && ( h.ring || h.rise ) && ! h.round ) {

			const { at, along: d } = alongRun( r, h.at ), wide = tidy( round( h.wide + 0.15, 0.02 ) ), deep = tidy( r.thick + 2 * sill.out ), place = from( at, Y, h.foot - sill.high / 2 ), left: Vec = [ d[ 2 ], 0, - d[ 0 ] ];
			if ( h.splay ) { const [ a, b ] = h.splay.map( ( more ) => wide / 2 + more ), y = deep / 2; s.place( cutBlock( s, 'sill', sill.block, [ [ - b, - y ], [ b, - y ], [ a, y ], [ - a, y ] ], sill.high - 0.004, 2 ), place, d, left ); }
			else s.place( block( s, 'sill', { ...sill.block, size: [ wide, sill.high - 0.004, deep ] }, 2 ), place, d, Y );

		}

	}

}

/** The ring of an arch of any shape, through the whole thickness of its wall: wedges, or bricks on edge with the wedge left to the mortar. An opening that is wider at one face than at the other has a ring for each. */
function ringed( s: Structure, r: Stretch, h: Hole, voussoir: Block, wedges: Masonry[ 'wedges' ], bed: Block, back = wedges ? 0.007 : 0.006 ): void {

	const { at: middle, head, wide, rise = 0, ring = 0, arch: as = 'arc', round: both, splay } = h;
	if ( ! ring ) return;
	const [ , tall, brick ] = voussoir.size, faces = splay && Math.abs( splay[ 0 ] - splay[ 1 ] ) > 0.02 ? [ { more: splay[ 0 ], from: 0, to: r.thick / 2 }, { more: splay[ 1 ], from: - r.thick / 2, to: 0 } ] : [ { more: splay?.[ 0 ] ?? 0, from: - r.thick / 2, to: r.thick / 2 } ];
	// (0 is the middle of the wall, more than 0 the left of somebody who walks along it)
	for ( const { more, from: low, to: high } of faces ) {

		const arch = { as, wide: wide + 2 * more, rise: rise * ( 1 + 2 * more / wide ) }, room = high - low, n = Math.max( 1, Math.round( room / ( wedges?.deep ?? brick ) ) ), deep = tidy( room / n - ( wedges?.joint ?? 0.003 ) );
		/** a place in the wall's plane, so far along from the arch's middle and so high over its springing, so far to the left */
		const put = ( kind: number, [ x, y ]: Point, way: Point, side: number, older: number ) => { const q = alongRun( r, middle + x ), d = q.along, left: Vec = [ d[ 2 ], 0, - d[ 0 ] ]; s.place( kind, from( from( q.at, Y, head + y ), left, side ), [ d[ 0 ] * way[ 0 ], way[ 1 ], d[ 2 ] * way[ 0 ] ], [ - d[ 0 ] * way[ 1 ], way[ 0 ], - d[ 2 ] * way[ 1 ] ], { older } ); };
		const stones = voussoirsOf( arch, ring, tall, wedges?.joint ?? 0.004 ), all = both ? [ ...stones, ...stones.map( ( v ) => ( { ...v, at: [ v.at[ 0 ], - v.at[ 1 ] ] as Point, way: [ v.way[ 0 ], - v.way[ 1 ] ] as Point, line: v.line.map( ( [ x, y ] ): Point => [ x, - y ] ).reverse() } ) ) ] : stones;
		const inside = ( [ x ]: Point ) => middle + x > - 0.02 && middle + x < ( both ? Infinity : r.about ? Infinity : Math.hypot( r.to[ 0 ] - r.from[ 0 ], r.to[ 2 ] - r.from[ 2 ] ) + 0.02 );
		// (in a wall that runs in a curve all that is further out is longer: each stone is cut as its outer side asks)
		const bend = r.about ? Math.sign( r.about.turn ) / Math.hypot( r.from[ 0 ] - r.about.at[ 0 ], r.from[ 2 ] - r.about.at[ 1 ] ) : 0, wider = ( { way: [ c, q ], line }: { way: Point; line: Point[] }, a: number, b: number ): Point[] => { const f = 1 + Math.max( a * bend, b * bend ); return bend ? line.map( ( [ x, y ] ): Point => { const u = f * ( c * x - q * y ), v = q * x + c * y; return [ c * u + q * v, c * v - q * u ]; } ) : line; };
		all.forEach( ( v, k ) => {

			if ( ! inside( v.at ) ) return;
			// (of two stones side by side no two end at one place in the depth of the wall)
			const parts = wedges && n > 1 && k % 2 ? [ 0.5, ...Array.from( { length: n - 1 }, () => 1 ), 0.5 ] : Array.from( { length: n }, () => 1 );
			let side = low;
			for ( const part of parts ) {

				const thick = part === 1 ? deep : tidy( part * room / n - ( wedges?.joint ?? 0 ) ), kind = wedges || ! v.whole ? cutBlock( s, wedges?.other && k % 2 ? 'arch stone other' : 'arch stone', wedges?.other && k % 2 ? wedges.other : voussoir, wider( v, side, side + part * room / n ), thick, wedges?.variants ?? 3 ) : block( s, 'voussoir', { ...voussoir, size: [ ring, tall, thick ] }, 6 );
				put( kind, [ v.at[ 0 ] + jog( s, 0.001 ), v.at[ 1 ] + jog( s, 0.001 ) ], v.way, side + 0.5 * part * room / n + jog( s, 0.001 ), jog( s, 0.15 ) );
				side += part * room / n;

			}

		} );
		// (what shows between them, and between the ring and the courses cut to it)
		const lime = voussoirsOf( { as, wide: arch.wide + 2 * back, rise: arch.rise && arch.rise + back }, ring + 0.015 - back, r.about ? 0.2 : 0.42, 0 );
		for ( const v of both ? [ ...lime, ...lime.map( ( u ) => ( { ...u, at: [ u.at[ 0 ], - u.at[ 1 ] ] as Point, way: [ u.way[ 0 ], - u.way[ 1 ] ] as Point, line: u.line.map( ( [ x, y ] ): Point => [ x, - y ] ).reverse() } ) ) ] : lime ) if ( inside( v.at ) ) for ( let k = 0, cuts = bend ? n : 1; k < cuts; k ++ ) { const a = low + ( k ? k * room / cuts : back ), b = low + ( k < cuts - 1 ? ( k + 1 ) * room / cuts : room - back ); put( cutBlock( s, 'arch joints', { ...bed, edge: [ 0.002, 0.004 ] }, wider( v, a, b ), tidy( b - a ), 1 ), v.at, v.way, ( a + b ) / 2, 0 ); }

	}

}

/** A face that leans, taken half way up, as long as it is at its `foot`. */
function broadened( f: WallFace, foot: WallFace ): WallFace {

	const by = [ 0, 1, 2 ].reduce( ( t, i ) => t + ( foot.at[ i ] - f.at[ i ] ) * f.along[ i ], 0 ), half = ( f.high - f.low ) / 2, a = ( by - foot.long / 2 + f.long / 2 ) / half, b = ( by + foot.long / 2 - f.long / 2 ) / half;
	return { ...f, at: from( f.at, f.along, by ), long: foot.long, past: ( x, y ) => Math.max( f.past( x + by, y ), - foot.long / 2 - a * ( y - f.low ) - x, x - foot.long / 2 + b * ( y - f.low ) ) };

}

/** Lays a coat on one face of a wall. */
function covered( s: Structure, coat: Coat, { at, along, out, long, low, high, past, round: bent }: WallFace, lean = 0 ): void {

	// (it is seen from as far as the blocks and has nothing on it as fine as their edges)
	const n = { ...coat, fine: coat.fine * 1.4 * ( s.bearing.coarse ?? 1 ) }, wide = tidy( long ), tall = tidy( high - low ), told = Array.from( { length: 96 }, ( _, k ) => { const x = ( k % 12 - 5.5 ) / 12 * long, y = low + ( Math.floor( k / 12 ) + 0.5 ) / 8 * ( high - low ); return Math.round( Math.max( - 0.5, Math.min( 0.5, past( x, y ) ) ) * 200 ); } ).join( ' ' );
	// (its z runs down; near the ground the splashing rain takes it sooner)
	// (the wall's shape stands in the part's name: another shape is another part)
	s.place( s.kind( 'coat', bent ? [ wide, tall, told, bent ] : [ wide, tall, told ], 2, ( mesh, own ) => { const grow = ( flat: typeof mesh ) => growCoat( flat, n, wide, tall, own, ( _x, z ) => 0.4 * Math.max( 0, 1 - ( low + tall / 2 - z ) / 0.7 ), ( x, z ) => past( - x, low + tall / 2 - z ) ); if ( bent ) growBent( mesh, bent, 'y', grow ); else grow( mesh ); }, n ), from( at, Y, tall / 2 ), [ - along[ 0 ], - along[ 1 ], - along[ 2 ] ], lean ? [ out[ 0 ], lean, out[ 2 ] ] : out );

}

/** What carries a wall over an opening: a beam, or a ring of blocks on edge. */
function closed( s: Structure, r: Stretch, { at, wide, head, rise = 0, ring = 0, rests = 0, splay }: Hole, lintel: Timber | Block, lintels: number | undefined, voussoir: Block, bed: Block ): void {

	if ( ! ring ) return;
	const { at: middle, along: d } = alongRun( r, at ), out: Vec = [ d[ 2 ], 0, - d[ 0 ] ];
	if ( ! rise ) {

		// (one over an opening that is wider at one face is longer there)
		const count = Math.max( splay ? 2 : 1, lintels ? Math.round( r.thick / lintels ) : 1 ), far = r.about ? Math.hypot( r.from[ 0 ] - r.about.at[ 0 ], r.from[ 2 ] - r.about.at[ 1 ] ) : Infinity;
		for ( let k = 0; k < count; k ++ ) {

			const long = tidy( round( wide + 2 * ( splay?.[ k + 0.5 > count / 2 ? 0 : 1 ] ?? 0 ) + 2 * rests - 0.01, 0.02 ) ), all = r.thick - 0.012 - long * long / 4 / far, size: Vec = [ long, tidy( ring - 0.006 ), tidy( all / count - ( count > 1 ? 0.006 : 0 ) ) ], place = from( middle, Y, head + ring / 2, out, ( ( k + 0.5 ) / count - 0.5 ) * all );
			s.place( 'wood' in lintel ? timber( s, 'lintel', { ...lintel, size }, 2 ) : block( s, 'lintel', { ...lintel, size }, 2 ), place, d, Y );

		}
		return;

	}
	const R = ( wide * wide / 4 + rise * rise ) / 2 / rise, centre = from( middle, Y, head + rise - R ), half = Math.asin( Math.min( 1, wide / 2 / R ) ), [ , tall ] = voussoir.size, n = Math.max( 3, Math.round( 2 * half * R / ( tall + 0.004 ) ) ), deep = tidy( r.thick / 2 - 0.002 );
	for ( let k = 0; k < n; k ++ ) for ( const e of [ - 1, 1 ] ) {

		const a = - half + 2 * half * ( k + 0.5 ) / n, away: Vec = [ d[ 0 ] * Math.sin( a ), Math.cos( a ), d[ 2 ] * Math.sin( a ) ], beside: Vec = [ d[ 0 ] * Math.cos( a ), - Math.sin( a ), d[ 2 ] * Math.cos( a ) ];
		s.place( block( s, 'voussoir', { ...voussoir, size: [ ring, tall, deep ] }, 6 ), from( from( centre, away, R + ring / 2 + jog( s, 0.001 ) ), out, e * r.thick / 4 ), from( away, beside, jog( s, 0.004 ), out, jog( s, 0.004 ) ), beside, { older: jog( s, 0.15 ) } );

	}
	// (what shows between them, where the ring is wider outside than inside)
	const steps = Math.max( 2, Math.round( 2 * half * R / 0.2 ) );
	for ( let k = 0; k < steps; k ++ ) { const a = - half + 2 * half * ( k + 0.5 ) / steps, away: Vec = [ d[ 0 ] * Math.sin( a ), Math.cos( a ), d[ 2 ] * Math.sin( a ) ], beside: Vec = [ d[ 0 ] * Math.cos( a ), - Math.sin( a ), d[ 2 ] * Math.cos( a ) ]; s.place( block( s, 'joints', { ...bed, size: [ tidy( round( 2 * half * ( R + ring ) / steps + 0.03, 0.02 ) ), tidy( ring - 0.012 ), tidy( r.thick - 0.012 ) ] }, 1 ), from( centre, away, R + ring / 2 ), beside, away ); }

}
