// Feathers: a shaft and to both sides of it its barbs, each a line of its own, as a bird has them. The barbs of a
// closed vane lie side by side like the threads of a cloth; those of its foot are down and lie as they like. So a
// breast is soft where feather passes into feather, and a wing's edge is firm, from the same few numbers.
//
// The small ones stand in rows on the skin ( Rows.ts ), where scales stand on another beast. The long ones of a wing
// and of a tail are a fan: each has a bone of its own, which the motion spreads and shuts, and over its root lie
// rows of shorter ones, above the wing and under it. A train's are longer than the bird and bend: each runs along a
// chain of bones, and every barb of it goes with the two of them that are nearest. A drawing is given in the
// feather's own terms, a band before its tip, a spot, a pale edge; which sort grows where, in the body's.
import { mulberry32, noise3 } from '../util/noise.ts';
import { sizesAt, type Place } from './Fur.ts';
import { painted, type Layer } from './Paint.ts';
import { flowOf, within, type Ground, type Where } from './Regions.ts';
import { rowsOn } from './Rows.ts';
import type { Skin } from './Skin.ts';
import { numbered } from './Stance.ts';
import { add, blend, clamp, cross, dot, mix, size, smooth, squareTo, sub, times, unit, type Vec } from './Vec.ts';

/** A colour a feather is drawn in: how far one feather's differs from the next one's, and how much it shines with the colours of a thin film. */
export interface Ink { colour: Vec; vary?: number; lustre?: number }

/** One layer of a feather's drawing, over the whole of it if nothing else is said. */
export interface FeatherMark {
	ink: string;
	/** from where to where along it, 0 at the root and 1 at the tip */
	along?: [ number, number ];
	/** and across it, -1 at the edge that lies before ( a wing's front ), 1 at the one behind */
	across?: [ number, number ];
	/** a spot: where its middle lies along and across, half its length and half its breadth; and, for a ring, the share of it that is left open */
	spot?: [ number, number, number, number, number? ];
	/** the edge all round, so broad, in shares of the feather's half breadth */
	edge?: number;
	soft?: number;
	share?: number;
}

/** One sort of feather, in shares of its own length. */
export interface Plume {
	/** its breadth before the shaft and behind it, at places along it */
	vane: [ number, number, number ][];
	/** how far the barbs turn off from the shaft's way, degrees: at the root, at the tip */
	barbs: [ number, number ];
	/** up to where along it the barbs are down */
	down: number;
	/** between which places along it its barbs stand apart, as a peacock's do below its eye, and how many times further than in a closed vane */
	open?: [ number, number, number ];
	/** how many splits there are in a vane, and how far a barb strays from its fellows */
	split: number;
	stray: number;
	/** how far it bends towards the body from end to end, and how far its vanes arch across, degrees */
	bend: number;
	arch: number;
	/** the shaft's breadth at its root, and how pale it is against the vane */
	shaft: number;
	pale?: number;
	drawn: FeatherMark[];
}

/** The small feathers of a body, in rows. */
export interface Cloak {
	where?: Where | Where[];
	/** from one row to the next at each place, the body's units; how far apart they stand in a row against that, and how long they are against it */
	long: Partial<Record<Place, number>>;
	broad: number;
	over: number;
	/** which sorts, by their shares, laid over one another as paint is */
	sorts: Layer[];
	/** how far they stand off the skin, degrees; how much their own weight draws their way down; how much chance there is in them */
	lift: number;
	sag?: number;
	wild?: number;
}

/** A row of a wing's smaller feathers. They go with its bones and not with its skin, which crumples when the wing is shut. */
export interface Covert {
	/** where they stand: from the long ones' roots ( 0 ) to the wing's front edge ( 1 ), or as far before them up a tail */
	at: number;
	/** how long they are against the long ones, at the outermost and at the innermost, and how broad against their sort */
	long: [ number, number ];
	broad?: number;
	/** how many there are to one of the long ones */
	many: number;
	sort: string;
	lift: number;
	under?: boolean;
}

/** The long feathers of a wing or of a tail, on bones of their own. */
export interface Fan {
	/** the bones' name; they are numbered from the outermost in */
	quill: string;
	/** which sort each is, up to these shares of the way in */
	sorts: [ number, string ][];
	/** how broad they are against their sort */
	broad?: number;
	/** how far each is rolled about its shaft, so that it lies on the next with its one edge and under the last with the other, degrees */
	tilt: number;
	rows: Covert[];
	/** a wing's bones, the shoulder's, the forearm's and the hand's: its front edge runs along them. A tail has none, its rows climb up its own feathers' way */
	arm?: [ string, string, string ];
	/** half as thick as the flesh is that the rows lie over */
	thick?: number;
}

/** One feather, or one on either side, along a chain of bones. */
export interface Train {
	/** the bones' name; they are numbered from the root out */
	chain: string;
	sort: string;
	broad?: number;
	/** how far it is rolled about its shaft, degrees: 0 its face looks up */
	tilt: number;
}

export interface Plumage {
	inks: Record<string, Ink>;
	sorts: Record<string, Plume>;
	cloak: Cloak[];
	fans?: Fan[];
	trains?: Train[];
	/** how rough the vanes are, how much of the light goes through them, and the film that gives them their lustre, in millionths of a millimetre, on one feather and on another */
	rough?: number;
	through?: number;
	film?: [ number, number ];
}

/** The feathers of a body, barb by barb, on the resting body. */
export interface Plumes {
	/** the barbs, and the shafts among them, each of `steps` points */
	count: number;
	steps: number;
	point: Float32Array;
	tint: Float32Array;
	lustre: Float32Array;
	/** which way the vane looks at each barb, and how broad the barb is */
	face: Float32Array;
	width: Float32Array;
	/** what each goes with, of `holders` many */
	of: Uint32Array;
	holders: number;
	/** Where each of them stands, and what carries it: a place on the skin with the point of the skin under the feather's tip, by which two it lies; or two bones, and how much of the second in its turn and in its place. The other is -1. */
	at: Float32Array;
	triangle: Int32Array;
	corner: Float32Array;
	under: Int32Array;
	bone: Int32Array;
	second: Float32Array;
}

const RAD = Math.PI / 180, STEPS = 6, NECK = 0.05;

const wideAt = ( vane: Plume['vane'], u: number, side: number ) => {

	let i = 0;
	while ( i < vane.length - 2 && vane[ i + 1 ][ 0 ] < u ) i ++;
	const [ a, p, r ] = vane[ i ], [ b, q, t ] = vane[ i + 1 ], k = clamp( ( u - a ) / ( b - a ), 0, 1 ), e = k * k * ( 3 - 2 * k );
	return Math.max( 0, side < 0 ? mix( p, q, e ) : mix( r, t, e ) );

};

/** Numbers in a row that grows. */
class Row {

	private a = new Float32Array( 1 << 16 );
	private n = 0;
	push( ...v: number[] ) { if ( this.n + v.length > this.a.length ) { const b = new Float32Array( this.a.length * 2 ); b.set( this.a ); this.a = b; } for ( const x of v ) this.a[ this.n ++ ] = x; }
	get length() { return this.n; }
	done() { return this.a.slice( 0, this.n ); }

}

/** Where a feather stands and how it lies. */
interface Laid {
	at: Vec;
	/** its way, and what it turns its face to */
	way: Vec;
	up: Vec;
	long: number;
	broad: number;
	/** how far it stands off at its root, and how it follows a body's roundness: turns of the skin over a unit of way, along it and across it */
	lift: number;
	round: number;
	roll: number;
	/** 1 or -1: which of its edges lies before */
	side: number;
	sort: string;
	/** how it is drawn, by the share of its fan's way in; its own chance */
	shade: number;
	seed: number;
}

/** Gathers barbs as they are drawn. */
class Sheaf {

	point = new Row(); tint = new Row(); lustre = new Row(); face = new Row(); width = new Row(); of: number[] = [];

}

/** Draws one feather into the sheaf. `holder`: what the barb goes with that leaves the shaft at a share of its length; `least`: no barb is drawn thinner than this, there are fewer of them instead; `pieces`: into how many its shaft is cut. */
function draw( out: Sheaf, plumage: Plumage, f: Laid, holder: ( u: number ) => number, least: number, pieces = 1 ) {

	const sort = plumage.sorts[ f.sort ];
	if ( ! sort ) throw new Error( `the plumage has no feather '${ f.sort }'; there are ${ Object.keys( plumage.sorts ).join( ', ' ) }` );
	const rng = mulberry32( f.seed ), L = f.long, up = unit( add( f.up, unit( cross( f.up, f.way ) ), Math.tan( f.roll * f.side ) ) ), way = squareTo( f.way, up ), side = times( cross( up, way ), - f.side );
	// the shaft's line: it leaves the skin at its lift, follows the body's roundness and bends by its own
	const N = 24, S: Vec[] = [ [ 0, 0, 0 ] ], T: Vec[] = [], U: Vec[] = [], own = sort.bend * RAD * ( 0.75 + 0.5 * rng() ), lean = 0.05 * ( rng() - 0.5 );
	for ( let i = 0; i <= N; i ++ ) {

		const u = i / N, a = f.lift * RAD * ( 1 - 0.5 * u ) - f.round * u * L - own * u * u, t = add( times( way, Math.cos( a ) ), up, Math.sin( a ) );
		T.push( unit( add( t, side, lean * u ) ) ); U.push( unit( add( times( up, Math.cos( a ) ), way, - Math.sin( a ) ) ) );
		if ( i ) S.push( add( S[ i - 1 ], T[ i ], L / N ) );

	}
	const on = ( u: number ): [ Vec, Vec, Vec ] => { const x = clamp( u, 0, 1 ) * N, i = Math.min( N - 1, Math.floor( x ) ), t = x - i; return [ blend( S[ i ], S[ i + 1 ], t ), blend( T[ i ], T[ i + 1 ], t ), blend( U[ i ], U[ i + 1 ], t ) ]; };
	const inks = sort.drawn.map( ( d ) => { const ink = plumage.inks[ d.ink ]; if ( ! ink ) throw new Error( `the plumage has no ink '${ d.ink }'` ); return ink; } ), shades = inks.map( ( k ) => Math.exp( ( k.vary ?? 0.12 ) * ( f.shade + 0.35 * ( rng() - 0.5 ) ) ) );
	const colour: Vec = [ 0, 0, 0 ];
	let shine = 0;
	const ink = ( u: number, v: number, wobble: number ) => {

		colour[ 0 ] = colour[ 1 ] = colour[ 2 ] = 0; shine = 0;
		for ( let q = 0; q < inks.length; q ++ ) {

			const d = sort.drawn[ q ], soft = d.soft ?? 0.04, x = u + wobble;
			let k = d.share ?? 1;
			if ( d.along ) k *= ( d.along[ 0 ] <= 0 ? 1 : smooth( d.along[ 0 ] - soft, d.along[ 0 ] + soft, x ) ) * ( d.along[ 1 ] >= 1 ? 1 : 1 - smooth( d.along[ 1 ] - soft, d.along[ 1 ] + soft, x ) );
			if ( d.across ) k *= ( d.across[ 0 ] <= - 1 ? 1 : smooth( d.across[ 0 ] - 2 * soft, d.across[ 0 ] + 2 * soft, v ) ) * ( d.across[ 1 ] >= 1 ? 1 : 1 - smooth( d.across[ 1 ] - 2 * soft, d.across[ 1 ] + 2 * soft, v ) );
			if ( d.spot ) { const [ a, b, l, w, open = 0 ] = d.spot, r = Math.hypot( ( x - a ) / l, ( v - b ) / w ); k *= 1 - smooth( 1 - soft / l, 1 + soft / l, r ); if ( open ) k *= smooth( open - soft / l, open + soft / l, r ); }
			// ( the edge: the vane's sides and its tip )
			if ( d.edge ) k *= Math.max( smooth( 1 - d.edge - soft, 1 - d.edge + soft, Math.abs( v ) + 0.6 * wobble ), smooth( 1 - 0.32 * d.edge - 0.5 * soft, 1 - 0.32 * d.edge + 0.5 * soft, x ) );
			if ( ! q ) k = 1;
			if ( k <= 0 ) continue;
			for ( let c = 0; c < 3; c ++ ) colour[ c ] = mix( colour[ c ], inks[ q ].colour[ c ] * shades[ q ], k );
			shine = mix( shine, inks[ q ].lustre ?? 0, k );

		}

	};
	const put = ( p: Vec, dull: number ) => { for ( let c = 0; c < 3; c ++ ) { out.point.push( f.at[ c ] + p[ c ] ); out.tint.push( clamp( colour[ c ] * dull, 0.002, 0.93 ) ); } out.lustre.push( shine ); };
	// the shaft
	const pale = sort.pale ?? 0.4;
	for ( let q = 0; q < pieces; q ++ ) {

		for ( let j = 0; j < STEPS; j ++ ) { const u = ( q + j / ( STEPS - 1 ) ) / pieces * 0.97, [ p, , n ] = on( u ); ink( u, 0, 0 ); for ( let c = 0; c < 3; c ++ ) colour[ c ] = mix( colour[ c ], [ 0.42, 0.36, 0.27 ][ c ], pale * ( 1 - 0.75 * u ) ); shine = 0; put( add( p, n, 0.35 * sort.shaft * L * ( 1 - u ) ), 1 ); }
		const u = ( q + 0.5 ) / pieces;
		out.width.push( Math.max( least, sort.shaft * L * ( 1 - 0.8 * u ) ) ); out.of.push( holder( u ) ); out.face.push( ...on( u )[ 2 ] );

	}
	// the barbs, from the foot up, on both sides
	for ( const s of [ - 1, 1 ] ) {

		// ( as many as stand side by side, no finer than is asked )
		const typical = ( sort.barbs[ 0 ] + sort.barbs[ 1 ] ) / 2 * RAD, apart = Math.max( least / Math.sin( typical ), 0.004 * Math.min( L, 120 ) ), many = Math.max( 6, Math.round( ( 1 - NECK ) * L / apart ) ), splits = Array.from( { length: sort.split > rng() ? Math.round( sort.split * ( 0.5 + rng() ) ) : 0 }, () => ( { at: sort.down + ( 0.97 - sort.down ) * rng(), by: 0.1 + 0.16 * rng() } ) );
		for ( let i = 0; i < many; i ++ ) {

			const u0 = NECK + ( 0.985 - NECK ) * ( i + 0.5 * rng() ) / many, soft = 1 - smooth( sort.down - 0.1, sort.down + 0.06, u0 );
			let angle = mix( sort.barbs[ 0 ], sort.barbs[ 1 ], u0 ** 1.3 ) * RAD;
			// ( where a vane is split, what lies below the split falls back from what lies above it )
			for ( const q of splits ) { const d = q.at - u0; if ( d > 0 && d < 0.16 ) angle += q.by * ( 1 - d / 0.16 ) ** 2; }
			angle += sort.stray * 0.5 * ( rng() - 0.5 ) * ( 1 + 6 * soft );
			const tan = Math.tan( clamp( angle, 0.1, 1.5 ) );
			// ( it ends where it meets the vane's edge )
			let reach = wideAt( sort.vane, u0, s );
			for ( let k = 0; k < 5; k ++ ) reach = mix( reach, wideAt( sort.vane, Math.min( 1, u0 + reach / tan ), s ), 0.7 );
			reach *= f.broad * ( 1 + sort.stray * 0.6 * ( rng() - 0.6 ) );
			if ( reach < 0.004 || sort.open && u0 > sort.open[ 0 ] && u0 < sort.open[ 1 ] && i % sort.open[ 2 ] ) continue;
			const wobble = 0.018 * ( rng() - 0.5 ), dull = 1 + 0.22 * ( rng() - 0.5 ), curl = soft * ( rng() - 0.5 ), rise = soft * ( 0.1 + 0.25 * rng() ), arch = sort.arch * RAD, w = Math.max( 1e-6, wideAt( sort.vane, u0 + 0.6 * reach / tan, s ) * f.broad );
			for ( let j = 0; j < STEPS; j ++ ) {

				// ( out from the shaft, bending toward the tip )
				const t = j / ( STEPS - 1 ), x = reach * t, y = u0 + x / tan * ( 0.82 + 0.18 * t ) + soft * 0.06 * curl * Math.sin( 3 * t ), over = Math.max( 0, y - 1 ), [ p, way1, n ] = on( y ), v = s * Math.min( 1, x / w );
				ink( Math.min( 1, y ), v, wobble );
				const h = - Math.tan( arch / 2 ) * x * ( x / w ) + rise * reach * t + 0.0016 * ( ( i * 7 ) % 5 - 2 ) * t;
				put( add( add( add( p, way1, over * L ), side, - s * x * L ), n, h * L ), dull );

			}
			out.width.push( Math.max( 0.8 * least, 1.25 * apart * Math.sin( angle ) * mix( 1, 0.45, soft ) ) );
			out.of.push( holder( u0 ) ); out.face.push( ...on( u0 )[ 2 ] );

		}

	}

}

/** All feathers of a body. `least`: no barb thinner than this, in the body's units. */
export function plumesOn( ground: Ground, plumage: Plumage, { seed = 1, least }: { seed?: number; least: number } ): Plumes {

	const out = new Sheaf(), { skin, bones } = ground, P = skin.position, at: number[] = [], triangle: number[] = [], corner: number[] = [], under: number[] = [], bone: number[] = [], second: number[] = [];
	const thin = ( L: number, broad: number ) => Math.max( least, 0.0022 * L * broad );
	const stands = ( v: Vec, on: { triangle?: number; corner?: [ number, number ]; under?: number; bones?: [ number, number ]; second?: [ number, number ] } ) => { at.push( ...v ); triangle.push( on.triangle ?? - 1 ); corner.push( ...( on.corner ?? [ 0, 0 ] ) ); under.push( on.under ?? - 1 ); bone.push( ...( on.bones ?? [ - 1, - 1 ] ) ); second.push( ...( on.second ?? [ 0, 0 ] ) ); return under.length - 1; };
	const lay = ( f: Laid, on: Parameters<typeof stands>[ 1 ] ) => { const id = stands( f.at, on ); draw( out, plumage, f, () => id, thin( f.long, f.broad ) ); };

	plumage.cloak.forEach( ( cloak, c ) => {

		const { wild = 1 } = cloak, long = sizesAt( ground, cloak.long ), where = within( ground, cloak.where, seed + c ), wide = long.map( ( l, i ) => where[ i ] > 0.5 && skin.bare[ i ] < 0.5 ? l * cloak.broad : 0 ), rows = rowsOn( skin, flowOf( ground, cloak.sag ?? 0.25 ), Float32Array.from( wide ), long, { seed: seed + 11 * c } );
		const { names, shares } = painted( ground, Object.fromEntries( Object.keys( plumage.sorts ).map( ( s ) => [ s, [ 0, 0, 0 ] as Vec ] ) ), cloak.sorts ), rng = mulberry32( seed + 7 + c ), I = skin.index;
		for ( let q = 0; q < rows.count; q ++ ) {

			const t = rows.triangle[ q ], u = rows.corner[ q * 2 ], v = rows.corner[ q * 2 + 1 ], w = 1 - u - v, [ a, b, d ] = [ I[ t * 3 ], I[ t * 3 + 1 ], I[ t * 3 + 2 ] ], near = u > v && u > w ? a : v > w ? b : d;
			const at = [ 0, 1, 2 ].map( ( k ) => P[ a * 3 + k ] * u + P[ b * 3 + k ] * v + P[ d * 3 + k ] * w ) as Vec, up = unit( [ rows.out[ q * 3 ], rows.out[ q * 3 + 1 ], rows.out[ q * 3 + 2 ] ] ), jog = ( by: number ) => 1 + wild * by * ( rng() + rng() - 1 );
			const straight = squareTo( [ rows.way[ q * 3 ], rows.way[ q * 3 + 1 ], rows.way[ q * 3 + 2 ] ], up ), way = squareTo( add( straight, cross( up, straight ), 0.2 * wild * ( rng() - 0.5 ) ), up ), L = rows.long[ q ] * cloak.over * jog( 0.14 ), tip = walked( skin, near, add( at, way, 0.8 * L ) );
			const n: Vec = [ skin.normal[ tip * 3 ], skin.normal[ tip * 3 + 1 ], skin.normal[ tip * 3 + 2 ] ], round = Math.atan2( dot( n, way ), Math.max( 0.05, dot( n, up ) ) ) / ( 0.8 * L );
			let left = rng(), sort = names[ names.length - 1 ];
			for ( let k = 0; k < names.length; k ++ ) { left -= shares[ near * names.length + k ]; if ( left < 0 ) { sort = names[ k ]; break; } }
			lay( { at: add( at, up, - 0.012 * L ), way, up, long: L, broad: rows.wide[ q ] / rows.long[ q ] / cloak.broad * jog( 0.08 ), lift: cloak.lift * jog( 0.5 ), round: clamp( round, - 0.4 / L, 1.4 / L ), roll: 0.12 * wild * ( rng() - 0.5 ), side: at[ 0 ] < 0 ? - 1 : 1, sort, shade: 0.8 * ( rng() + rng() - 1 ) + noise3( at[ 0 ] / 90 + 3, at[ 1 ] / 90, at[ 2 ] / 90 ), seed: Math.floor( rng() * 2 ** 31 ) }, { triangle: t, corner: [ u, v ], under: tip } );

		}

	} );

	for ( const fan of plumage.fans ?? [] ) for ( const side of [ 1, - 1 ] ) {

		const quills = numbered( bones, fan.quill, side );
		if ( ! quills.length ) throw new Error( `there are no bones '${ fan.quill }1' and on for the long feathers` );
		const rng = mulberry32( seed + 101 + side + quills[ 0 ] ), many = quills.length, sortOf = ( s: number ) => fan.sorts.find( ( [ to ] ) => s <= to + 1e-6 )?.[ 1 ] ?? fan.sorts[ fan.sorts.length - 1 ][ 1 ], roots = quills.map( ( i ) => bones.from[ i ] ), ways = quills.map( ( i ) => unit( sub( bones.to[ i ], bones.from[ i ] ) ) ), longs = quills.map( ( i ) => size( sub( bones.to[ i ], bones.from[ i ] ) ) );
		const arm = fan.arm?.map( ( b ) => bones.find( b, side ) );
		// ( the wing's face: square to its feathers and to the line their roots stand in; upward )
		const face = ( k: number ) => { const a = Math.max( 0, k - 1 ), b = Math.min( many - 1, k + 1 ), n = squareTo( cross( ways[ k ], sub( roots[ b ], roots[ a ] ) ), ways[ k ] ); return n[ 1 ] < 0 ? times( n, - 1 ) : n; };
		quills.forEach( ( i, k ) => lay( { at: roots[ k ], way: ways[ k ], up: face( k ), long: longs[ k ], broad: ( fan.broad ?? 1 ), lift: 0, round: 0, roll: fan.tilt * RAD, side, sort: sortOf( many > 1 ? k / ( many - 1 ) : 0 ), shade: 0.6 * ( rng() + rng() - 1 ), seed: Math.floor( rng() * 2 ** 31 ) }, { bones: [ i, i ] } ) );
		for ( const row of fan.rows ) for ( let g = 0; g < ( many - 1 ) * row.many + 1; g ++ ) {

			const x = clamp( g / row.many + 0.3 * ( rng() - 0.5 ), 0, many - 1 ), k = Math.min( many - 2, Math.floor( x ) ), t = x - k, s = x / ( many - 1 ), root = blend( roots[ k ], roots[ k + 1 ], t ), way = unit( blend( ways[ k ], ways[ k + 1 ], t ) ), n = unit( blend( face( k ), face( k + 1 ), t ) ), full = mix( longs[ k ], longs[ k + 1 ], t ), on = quills[ Math.round( x ) ];
			let at = add( root, way, - row.at * full ), hold = bones.parent[ on ];
			if ( arm ) {

				// ( the front edge: straight from the shoulder to the wrist, and on along the hand )
				const [ a, b ] = [ bones.from[ arm[ 0 ] ], bones.to[ arm[ 1 ] ] ], c = bones.to[ arm[ 2 ] ], foot = ( p: Vec, q: Vec ) => { const d = sub( q, p ); return add( p, d, clamp( dot( sub( root, p ), d ) / dot( d, d ), 0, 1 ) ); }, e1 = foot( a, b ), e2 = foot( b, c ), edge = size( sub( root, e1 ) ) < size( sub( root, e2 ) ) ? e1 : e2;
				at = add( blend( root, edge, row.at ), way, - 0.04 * full * row.long[ 0 ] );
				// ( it goes with the bone it stands on )
				hold = size( sub( at, bones.from[ on ] ) ) < 1e-6 ? on : bones.parent[ on ];

			}
			const up = row.under ? times( n, - 1 ) : n, long = full * mix( row.long[ 0 ], row.long[ 1 ], s ) * ( 1 + 0.08 * ( rng() + rng() - 1 ) );
			// ( those nearer to the edge turn more to the rear than the long ones under them )
			lay( { at: add( at, up, 0.004 * full + ( fan.thick ?? 0 ) * Math.sqrt( Math.min( 1, 3 * row.at ) ) * ( 1 - 0.6 * smooth( 0.6, 1, row.at ) ) ), way: squareTo( way, up ), up, long, broad: row.broad ?? 1, lift: row.lift, round: 0, roll: fan.tilt * RAD * 0.6 * ( row.under ? - 1 : 1 ), side: row.under ? - side : side, sort: row.sort, shade: 0.7 * ( rng() + rng() - 1 ), seed: Math.floor( rng() * 2 ** 31 ) }, { bones: [ on, hold ], second: [ 0.12 * row.at, 1 ] } );

		}

	}
	for ( const { chain, sort, broad = 1, tilt } of plumage.trains ?? [] ) for ( const side of [ 1, - 1 ] ) {

		const links = numbered( bones, chain, side ), n = links.length;
		if ( ! n ) throw new Error( `there are no bones '${ chain }1' and on for a train's feather` );
		const from = bones.from[ links[ 0 ] ], all = sub( bones.to[ links[ n - 1 ] ], from ), long = size( all ), way = unit( all ), rng = mulberry32( seed + 301 + links[ 0 ] ), FINE = 5, held: number[] = [];
		// ( half way along a link it goes with that one alone, at a joint with both that meet there )
		for ( let q = 0; q < n * FINE; q ++ ) { const x = ( q + 0.5 ) / FINE - 0.5, k = clamp( Math.floor( x ), 0, Math.max( 0, n - 2 ) ), t = smooth( 0, 1, clamp( x - k, 0, 1 ) ); held.push( stands( add( from, way, ( q + 0.5 ) / FINE / n * long ), { bones: [ links[ k ], links[ Math.min( n - 1, k + 1 ) ] ], second: [ t, t ] } ) ); }
		draw( out, plumage, { at: from, way, up: squareTo( [ 0, 1, 0 ], way ), long, broad, lift: 0, round: 0, roll: tilt * RAD, side, sort, shade: 0.6 * ( rng() + rng() - 1 ), seed: Math.floor( rng() * 2 ** 31 ) }, ( u ) => held[ Math.min( held.length - 1, Math.floor( u * n * FINE ) ) ], thin( long, broad ), n * FINE );

	}
	return { count: out.width.length, steps: STEPS, point: out.point.done(), tint: out.tint.done(), lustre: out.lustre.done(), face: out.face.done(), width: out.width.done(), of: Uint32Array.from( out.of ), holders: under.length, at: Float32Array.from( at ), triangle: Int32Array.from( triangle ), corner: Float32Array.from( corner ), under: Int32Array.from( under ), bone: Int32Array.from( bone ), second: Float32Array.from( second ) };

}

/** The skin's point that lies nearest to a place, found by walking there from one of its own. */
function walked( skin: Skin, from: number, to: Vec ): number {

	const P = skin.position, far = ( v: number ) => ( P[ v * 3 ] - to[ 0 ] ) ** 2 + ( P[ v * 3 + 1 ] - to[ 1 ] ) ** 2 + ( P[ v * 3 + 2 ] - to[ 2 ] ) ** 2;
	let v = from, d = far( v );
	for ( let turn = 0; turn < 40; turn ++ ) {

		let next = - 1;
		for ( let k = skin.start[ v ]; k < skin.start[ v + 1 ]; k ++ ) { const e = far( skin.round[ k ] ); if ( e < d ) { d = e; next = skin.round[ k ]; } }
		if ( next < 0 ) break;
		v = next;

	}
	return v;

}
