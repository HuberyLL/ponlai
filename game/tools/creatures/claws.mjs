// The end of a beast's leg: its toes found on its own skin, a claw set at the end of each, or its hooves and nails told from the skin over them. All of it is read off the finished
// skin and the bones of its feet, so whatever animal lends the legs, and however they were pulled, the claws stand where the toes are.
//
// A toe ends where the foot reaches furthest out from under its knuckle: every place that lies further out than all of the skin round it, and stands out from the next one by more than an
// unevenness does ( the lifetime of a peak: Edelsbrunner, Letscher & Zomorodian 2002 ). A foot that was sculpted as one lump, under a felt of hair, has its toes parted here.
// A claw is a horn ( horn.mjs ) swept along an arc from within the toe, no lower than the ground; it goes with the bone that the toe's end follows. Where an animal was sculpted with its claws, those are
// thin spikes of its own skin: they are found by that, and only told to be claw.
import { roundEach } from '../../../packages/render/creature/Skin.ts';
import { add, dot, mix, size, smooth, sub, times, unit } from '../../../packages/render/creature/Vec.ts';
import { treeOf } from './near.mjs';

/**
 * What stands at the end of a leg, by what kind of foot it is. `toes`: how many bear a claw. Told in a toe's breadth: how `long` a claw shows, how thick it is at its root ( `r` ), how much higher than broad ( `flat` ).
 * `rise`: how high on the toe's end it stands, in the toe's height; `down`: how steeply it leaves the toe, `bent`: how far it turns down from there to its tip, degrees; `out`: how much of it shows, as a cat draws its own in; `blunt`: it is walked on, and worn. Of what `stuff`: Coats.ts.
 */
const FEET = {
	cat: { toes: 4, long: 0.62, r: 0.125, flat: 1.7, rise: 0.56, down: 22, bent: 62, out: 0.6, stuff: 'ivory' },
	dog: { toes: 4, long: 0.72, r: 0.16, flat: 1.25, rise: 0.5, down: 16, bent: 34, out: 1, blunt: true },
	bear: { toes: 5, long: 1.6, r: 0.19, flat: 1.4, rise: 0.64, down: 4, bent: 58, out: 1, blunt: true, stuff: 'ivory' },
	climber: { toes: 5, long: 0.85, r: 0.13, flat: 1.4, rise: 0.55, down: 14, bent: 48, out: 1, stuff: 'ivory' },
};
/** What the feet of the library's animals are. `lump`: they were sculpted without toes, so many are parted there. `fine`: how little one of theirs stands out ( peaksOf ). `own`: they have their claws. `hoof`: how high its wall is at the toe and at the heel. `nails`: how high theirs are, on so many toes. */
const OF = {
	lioness: { is: 'cat' }, tiger: { is: 'cat' }, cat: { is: 'cat' }, lion: { is: 'cat' }, roarer: { is: 'cat' }, leo: { is: 'cat' }, cheetah: { own: true },
	dog: { is: 'dog' }, wolf: { is: 'dog' }, fennec: { is: 'dog' }, bear: { is: 'bear', lump: 5 }, grizzly: { is: 'bear', lump: 5 }, panda: { is: 'bear', fine: 0.01 }, redpanda: { is: 'climber', lump: 5 }, otter: { own: true }, mouse: { own: true },
	horse: { hoof: [ 23.5, 12 ] }, goat: { hoof: [ 23, 19 ] }, stag: { hoof: [ 23, 19 ] }, okapi: { hoof: [ 29, 22.5 ] }, bull: { hoof: [ 18, 11 ] }, rhino: { nails: 22, toes: 3 }, hippo: { nails: 15, toes: 4 },
};
/** Whose legs a card's body has, the fore ones and the hind ones: of more than one animal, whichever they are most of. */
export const legsOf = ( { host, parts = {} } ) => [ 'fore', 'hind' ].map( ( leg ) => { const of = host ?? parts[ leg ] ?? parts.legs ?? parts.body; return typeof of === 'object' ? Object.entries( of ).sort( ( a, b ) => b[ 1 ] - a[ 1 ] )[ 0 ][ 0 ] : of; } );
/** The bones of the feet: the last, and the one before it. */
const ENDS = [ [ 'fingers', 'hand' ], [ 'toes', 'foot' ] ];
/** Where a skin has to be made fine before its toes can be parted on it, for refine.mjs; none on a foot that has them. */
export const lumps = ( who, bones ) => ENDS.flatMap( ( [ last ], leg ) => { const b = OF[ who[ leg ] ]?.lump && bones.find( ( q ) => q.name === last ); return b ? [ { at: times( add( b.from, b.to ), 0.5 ), reach: 1.6 * size( sub( b.to, b.from ) ), cell: 1.6 } ] : []; } );
const RAD = Math.PI / 180, clamp = ( x, a, b ) => Math.min( b, Math.max( a, x ) ), level = ( v ) => unit( [ v[ 0 ], 0, v[ 2 ] ] ), aside = ( d ) => [ d[ 2 ], 0, - d[ 0 ] ];

/** A foot: its points, the place under its knuckle that all is told from, which way it points, and how broad it is. */
function footOf( { P, I, n }, weights, names, bones, [ last, before ] ) {

	const bone = bones.find( ( b ) => b.name === last ), wide = names.length, [ a, b ] = [ last, before ].map( ( name ) => names.indexOf( `${ name }.L` ) ), at = ( i ) => [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ];
	if ( ! bone || a < 0 ) return null;
	const way = level( sub( bone.to, bone.from ) ), long = size( sub( bone.to, bone.from ) ), on = new Uint8Array( n ), ids = [];
	for ( let i = 0; i < n; i ++ ) if ( weights[ i * wide + a ] + ( b < 0 ? 0 : weights[ i * wide + b ] ) > 0.5 ) { on[ i ] = 1; ids.push( i ); }
	if ( ids.length < 60 ) return null;
	const use = []; for ( let t = 0; t < I.length; t += 3 ) if ( on[ I[ t ] ] && on[ I[ t + 1 ] ] && on[ I[ t + 2 ] ] ) use.push( t / 3 );
	// ( the middle of what stands before the knuckle and near the ground, which is where its sole is: the feet of a body that was joined need not all rest equally high )
	const floor = ids.reduce( ( l, i ) => Math.min( l, P[ i * 3 + 1 ] ), Infinity ), top = Math.max( bone.from[ 1 ] - floor, 0.6 * long ), low = ids.filter( ( i ) => P[ i * 3 + 1 ] - floor < 0.7 * top && dot( sub( at( i ), bone.from ), way ) > - 0.2 * long ), span = ( d ) => { let l = Infinity, h = - Infinity; for ( const i of low ) { const v = dot( at( i ), d ); l = Math.min( l, v ); h = Math.max( h, v ); } return [ l, h ]; };
	if ( low.length < 30 ) return null;
	const [ l, h ] = span( aside( way ) ), [ back, front ] = span( way ), broad = h - l, start = Math.max( back, front - 1.15 * broad ), c = add( times( aside( way ), ( l + h ) / 2 ), way, start );
	return { last, leg: before, at, on, ids, low, tree: treeOf( P, I, use ), way, long, broad, front: front - start, c: [ c[ 0 ], floor, c[ 2 ] ], floor, top };

}

/** The ends of its toes: the peaks of how far out the skin lies. `fine`: how far one has to stand out, in the foot's breadth. */
function peaksOf( { at, low, way, c, broad }, { start, round }, most, fine = 0.022 ) {

	const far = new Map( low.map( ( i ) => { const d = sub( at( i ), c ); return [ i, Math.hypot( d[ 0 ], d[ 2 ] ) ]; } ) ), order = low.slice().sort( ( p, q ) => far.get( q ) - far.get( p ) || p - q ), up = new Map(), peak = new Map(), all = [], root = ( i ) => { while ( up.get( i ) !== i ) { up.set( i, up.get( up.get( i ) ) ); i = up.get( i ); } return i; };
	for ( const i of order ) {

		const near = new Set(); for ( let k = start[ i ]; k < start[ i + 1 ]; k ++ ) if ( up.has( round[ k ] ) ) near.add( root( round[ k ] ) );
		if ( ! near.size ) { const p = { tip: i, ids: [ i ], life: Infinity }; up.set( i, i ); peak.set( i, p ); all.push( p ); continue; }
		const [ first, ...rest ] = [ ...near ].sort( ( p, q ) => far.get( q ) - far.get( p ) );
		up.set( i, first ); peak.get( first ).ids.push( i );
		for ( const r of rest ) { const p = peak.get( r ); p.life = far.get( r ) - far.get( i ); up.set( r, first ); if ( p.life < fine * broad ) peak.get( first ).ids.push( ...p.ids ); }

	}
	return all.filter( ( p ) => p.life > fine * broad && dot( level( sub( at( p.tip ), c ) ), way ) > 0.3 ).sort( ( p, q ) => q.life - p.life ).slice( 0, most );

}

/** What a claw has to know of a toe: its end, which way it points, how broad and how high it is there. */
function toeOf( { at, way, c, broad, floor, low: ids }, tip, many, most = 1.15 ) {

	const guess = broad / many, out = level( add( times( level( sub( tip, c ) ), 0.5 ), way, 0.5 ) ), side = aside( out ), some = ids.map( ( i ) => at( i ) ).filter( ( v ) => { const d = dot( sub( tip, v ), out ); return d < 0.7 * guess && Math.abs( dot( sub( v, tip ), side ) ) < 0.65 * most * guess; } );
	const s = some.map( ( v ) => dot( sub( v, tip ), side ) ).sort( ( a, b ) => a - b ), of = ( q ) => s[ Math.floor( q * ( s.length - 1 ) ) ], wide = clamp( of( 0.98 ) - of( 0.02 ), 0.5 * guess, most * guess );
	return { tip: add( tip, side, 0.5 * ( of( 0.98 ) + of( 0.02 ) ) ), out, wide, high: Math.max( ...some.map( ( v ) => v[ 1 ] ) ) - floor };

}

/** A foot without toes: `many` of them parted on it, evenly across its front, each rounded to its sides. Gives where their ends came to lie. */
function parted( { P, N }, { at, ids, way, c, broad, front, top, floor }, many ) {

	const side = aside( way ), half = broad / 2 / many, seam = 1.7 * half, ends = Array.from( { length: many }, () => null );
	for ( const i of ids ) {

		const v = at( i ), d = sub( v, c ), x = clamp( dot( d, side ) / ( broad / 2 ), - 1, 1 ), z = dot( d, way ), u = ( x + 1 ) / 2 * many, k = Math.min( many - 1, Math.floor( u ) ), t = 2 * ( u - k ) - 1;
		// ( the foot's outline is an arc: how far before its own edge a place lies )
		const edge = front - 0.38 * front * x * x * Math.abs( x ), back = clamp( ( edge - z ) / seam, 0, 9 ), deep = ( 1 - smooth( 0.4, 2.1, back ) ) * ( 1 - smooth( 0.75 * top, 1.15 * top, v[ 1 ] - floor ) ), outer = ( k === 0 && t < 0 ) || ( k === many - 1 && t > 0 );
		if ( ! outer && deep > 0 ) { const by = - 1.15 * half * ( 1 - Math.sqrt( 1 - 0.93 * Math.abs( t ) ** 2.6 ) ) * deep; for ( let e = 0; e < 3; e ++ ) P[ i * 3 + e ] += by * N[ i * 3 + e ]; }
		if ( Math.abs( t ) < 0.3 && v[ 1 ] - floor < 0.6 * top && ( ! ends[ k ] || z > ends[ k ].z ) ) ends[ k ] = { z, i };

	}
	return ends.filter( Boolean ).map( ( { i } ) => ( { tip: i } ) );

}

/** A claw on a toe: an arc that leaves it on the front of its end, drawn no lower than the ground, and the ring of bare skin that it grows from. */
function clawOn( foot, toe, { long, r, flat, rise, down, bent, out, blunt, stuff = 'claw' } ) {

	const { tip, out: way, wide, high } = toe, from = add( [ tip[ 0 ], foot.floor + rise * high, tip[ 2 ] ], way, - 0.7 * wide ), hit = foot.tree.met( from, way, 0, 2 * wide ), root = add( from, way, hit ? hit.far : 0.7 * wide );
	const shown = long * wide * out, all = shown + 0.55 * wide, turn = ( pitch, l ) => add( times( way, Math.cos( pitch ) * l ), [ 0, - Math.sin( pitch ) * l, 0 ] );
	// ( within the toe it lies straight; from the skin on it bends )
	const arc = ( first ) => { const path = [ add( root, turn( first * RAD, - 0.55 * wide ) ), root ]; for ( let k = 1; k <= 5; k ++ ) path.push( add( path.at( - 1 ), turn( ( first + bent * ( k - 0.5 ) / 5 ) * RAD, shown / 5 ) ) ); return path; };
	let first = down; while ( first > - 40 && arc( first ).at( - 1 )[ 1 ] < foot.floor + 0.05 * wide ) first -= 2;
	const path = arc( first ), thick = r * wide, bare = { kind: 'ball', name: 'root', at: root, r: [ 1.5 * thick, 1.5 * thick * flat, 1.5 * thick ] };
	return { horn: { stuff, bone: foot.last, beams: [ { path, r: ( blunt ? [ 1, 1, 1, 0.94, 0.84, 0.68, 0.34 ] : [ 1, 1, 0.97, 0.86, 0.68, 0.42, 0.1 ] ).map( ( v ) => v * thick ), flat } ], cell: Math.max( 0.35, 0.3 * thick ), furrow: 0.05 }, bare, all };

}

/** The claws that its own skin has: what of a foot is a spike, thinner than a third of a toe, and hangs together. Each as a cord along it. */
function ownClaws( { P, N }, { at, ids, on, tree, broad, way }, { start, round } ) {

	const thin = new Set( ids.filter( ( i ) => { const n = [ N[ i * 3 ], N[ i * 3 + 1 ], N[ i * 3 + 2 ] ], h = tree.met( add( at( i ), n, - 1e-3 ), times( n, - 1 ), 1e-3, Infinity ); return h && h.far < 0.085 * broad; } ) ), out = [];
	while ( thin.size ) {

		const [ first ] = thin, piece = [ first ]; thin.delete( first );
		for ( const i of piece ) for ( let k = start[ i ]; k < start[ i + 1 ]; k ++ ) if ( on[ round[ k ] ] && thin.delete( round[ k ] ) ) piece.push( round[ k ] );
		if ( piece.length < 8 ) continue;
		const v = piece.map( at ), tip = v.reduce( ( a, b ) => dot( b, way ) - 0.3 * b[ 1 ] > dot( a, way ) - 0.3 * a[ 1 ] ? b : a ), root = v.reduce( ( a, b ) => size( sub( b, tip ) ) > size( sub( a, tip ) ) ? b : a ), long = size( sub( root, tip ) );
		if ( long < 0.12 * broad || dot( sub( tip, root ), way ) - 0.6 * ( tip[ 1 ] - root[ 1 ] ) < 0.25 * long ) continue;
		const d = unit( sub( tip, root ) ), bins = [ 0, 1, 2, 3, 4 ].map( ( k ) => v.filter( ( p ) => Math.min( 4, Math.floor( 5 * dot( sub( p, root ), d ) / long ) ) === k ) ).filter( ( b ) => b.length ), points = bins.map( ( b ) => times( b.reduce( ( s, p ) => add( s, p ), [ 0, 0, 0 ] ), 1 / b.length ) );
		if ( points.length > 2 ) out.push( { kind: 'cord', name: `own${ out.length }`, points: [ ...points, tip ], r: [ ...bins.map( ( b, k ) => Math.max( ...b.map( ( p ) => size( sub( p, points[ k ] ) ) ) ) + 0.02 * broad ), 0.04 * broad ] } );

	}
	return out;

}

/** A hoof: all of the foot under a plane that falls from the coronet at the toe to the heel. */
function hoofOn( foot, [ toe, heel ] ) {

	const { at, ids, way, floor } = foot, low = ids.map( at ).filter( ( v ) => v[ 1 ] - floor < 0.8 * toe ), z = low.map( ( v ) => dot( v, way ) ), back = Math.min( ...z ), front = Math.max( ...z ), long = front - back, middle = times( low.reduce( ( s, v ) => add( s, v ), [ 0, 0, 0 ] ), 1 / low.length ), reach = 1.4 * Math.max( long, foot.broad );
	// ( the wall leans back: over the toe the coronet lies as far behind its edge as it is high )
	const top = ( v ) => mix( heel, toe, smooth( 0, 1, clamp( ( dot( v, way ) - back ) / Math.max( 1, long - 0.6 * toe ), 0, 1 ) ) );
	return { solid: { middle, reach, at: ( x, y, z ) => Math.max( y - floor - top( [ x, y, z ] ), Math.hypot( x - middle[ 0 ], z - middle[ 2 ] ) - reach ) }, down: ( v ) => clamp( 1 - ( v[ 1 ] - floor ) / top( v ), 0, 1 ) };

}

/** The nails of a foot that stands on its sole: on the front of each toe, rounded at their tops. */
function nailOn( { floor }, { tip, out, wide }, high ) {

	const side = aside( out ), half = 0.54 * wide, middle = [ tip[ 0 ], floor + high / 2, tip[ 2 ] ];
	return { solid: { middle, reach: 1.2 * Math.max( wide, high ), at: ( x, y, z ) => { const d = sub( [ x, y, z ], tip ), s = dot( d, side ) / half; return Math.max( y - floor - high * Math.sqrt( Math.max( 0, 1 - 0.55 * s * s ) ), ( Math.abs( s ) - 0.94 ) * half, - dot( d, out ) - 0.8 * half * ( 1 + 0.6 * s * s ) ); } }, down: ( v ) => clamp( 1 - ( v[ 1 ] - floor ) / high, 0, 1 ) };

}

/**
 * The feet of a body. `who`: whose legs it has, `[ fore, hind ]`; `word`: what its card says of its claws, against what is usual on such feet: `long` and `thick` by factors, `bent` and `down` in degrees, how much of them is `out`, their `stuff`; none at all where that is `false`.
 * Gives its places, the `horns` that stand in it, what is `bare`, and how far down its hoof a place is. `N`: which way its skin looks.
 */
export function feetOf( { P: given, I, N }, weights, names, bones, who, word = {} ) {

	const P = given.slice(), n = P.length / 3, round = roundEach( I, n ), horns = [], claw = [], hoof = [], downs = [], fine = [], say = [];
	ENDS.forEach( ( ends, leg ) => {

		const own = OF[ who[ leg ] ]; if ( ! own ) return;
		const foot = footOf( { P, I, n }, weights, names, bones, ends ); if ( ! foot ) return;
		if ( own.hoof ) { const h = hoofOn( foot, own.hoof ); hoof.push( { kind: 'made', name: ends[ 0 ], solid: h.solid } ); downs.push( h ); return; }
		if ( own.own ) { const c = ownClaws( { P, N }, foot, round ); claw.push( ...c ); fine.push( ...c.map( ( q ) => ( { at: q.points[ 1 ], reach: size( sub( q.points.at( - 1 ), q.points[ 0 ] ) ), cell: 0.8 } ) ) ); say.push( `${ c.length } of its own` ); return; }
		const kind = FEET[ own.is ] ?? { toes: own.toes }, many = own.toes ?? kind.toes, ends1 = own.lump ? parted( { P, N }, foot, own.lump ) : peaksOf( foot, round, many, own.fine ), toes = ends1.map( ( { tip } ) => toeOf( foot, foot.at( tip ), Math.max( many, ends1.length ), own.nails && 1.7 ) );
		say.push( `${ toes.length } toes, ${ toes.map( ( t ) => t.wide.toFixed( 0 ) ) } broad` );
		if ( own.nails ) { for ( const t of toes ) { const h = nailOn( foot, t, own.nails ); hoof.push( { kind: 'made', name: ends[ 0 ], solid: h.solid } ); downs.push( h ); } return; }
		if ( word === false ) return;
		const { long = 1, thick = 1, ...but } = word;
		for ( const t of toes ) { const c = clawOn( foot, t, { ...kind, ...but, long: kind.long * long, r: kind.r * thick } ); horns.push( c.horn ); claw.push( c.bare ); fine.push( { at: c.bare.at, reach: 0.4 * t.wide, cell: 1.1 } ); }

	} );
	const down = ( v ) => { let best = 0, least = Infinity; for ( const { solid, down: f } of downs ) { const d = solid.at( ...v ); if ( d < least ) { least = d; best = f( v ); } } return best; };
	return { places: P, horns, bare: { ...claw.length && { claw }, ...hoof.length && { hoof } }, fine, down, say: say.join( '; ' ) };

}
