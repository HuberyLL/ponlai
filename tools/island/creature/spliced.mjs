// A body put together from any animals of the library, whatever each of them is: a head of one on the trunk of another on the legs of a third, or
// any stretch of it between two of them.
//
// Every animal is told in the same way and by nothing but its bones: they are a few lines, one from its nose to the tip of its tail, one down each
// leg, one out along each ear. A place on it, on its skin or beside it, is told by the line it is nearest to: how far along that, and how far off and to which
// side, against how thick the animal is there. So a place on one animal has its place on every other, and none of them has to be laid on another by hand.
// What each brings is its form ( how far a place is outside it, whole.mjs ), so an open mouth, a fold and a toe come along as they are.
//
// The sum, line by line: the forms of the animals that share a stretch, each by its share ( distance fields drawn over one another by corresponding
// places and then added: Cohen-Or, Solomovici & Levin 1998 ); where one stretch passes into the next so do the shares. The lines are then melted into one body.
// They are all brought to one size by how thick they are where they meet, so nothing has to be fitted.
import { skeletonOf } from '../../../packages/render/creature/Bones.ts';
import { add, blend, clamp, dot, mix, size, smooth, sub, times, unit } from '../../../packages/render/creature/Vec.ts';
import { animalOf, FINE, gridOf, LEGS, lineOf, number, on, onFour, told, wholeRecipe } from './animal.mjs';
import { clawsAt, dressOf, endOf, followed, groundOf, jointsOf, lineAlong, mapOf, skinsOf } from './dress.mjs';
import { piecesMoved } from './horn.mjs';
import { planted } from './mixed.mjs';
import { melted } from './moulded.mjs';
import { SORTS } from './sleeve.ts';
import { bodyOf } from './whole.mjs';

/** The spine's stretches, from the nose back; where each ends the next begins. */
const STRETCH = [ 'head', 'neck', 'trunk', 'tail' ], F = FINE;
/** What hangs on it, and which way is up on the line of each. */
const LIMBS = { fore: [ 0, 0, 1 ], hind: [ 0, 0, 1 ], ear: [ 0, 0, 1 ], barbel: [ 0, 1, 0 ], shell: [ 0, 1, 0 ] };
const sumOf = ( list ) => list.reduce( ( a, b ) => a + b, 0 );

/** The name that all of a body has that is of beasts on four legs which share one skin: they are mixed on that first ( animal.mjs ), and are one animal here. */
const FOUR = 'four';
/** What of a card is told of that skin alone, and not here. */
const ON_SKIN = [ 'front', 'belly', 'rump', 'nose', 'muzzle', 'chin', 'eye', 'brow', 'cheek', 'skull' ];

/** Whose each part of a body is, by shares, and those animals. `body` speaks for the trunk and what hangs on it, `legs` for both pairs. */
async function sourcesOf( folder, { parts: { body, legs = body, ...own }, grow = {}, feet, paws, teeth } ) {

	const asked = { trunk: body, fore: legs, hind: legs, ...own }, shared = { body: null }, all = {};
	for ( const [ part, of ] of Object.entries( asked ) ) {

		if ( ! of ) continue;
		const list = Object.entries( typeof of === 'string' ? { [ of ]: 1 } : of ), sum = sumOf( list.map( ( [ , w ] ) => w ) ), four = list.filter( ( [ n ] ) => onFour( folder, n ) );
		if ( four.length ) shared[ part ] = Object.fromEntries( four );
		if ( ON_SKIN.includes( part ) ) { if ( four.length < list.length ) throw new Error( `the ${ part } alone can only be of a beast on four legs: name another under 'head' or 'trunk'` ); continue; }
		all[ part ] = Object.fromEntries( list.filter( ( [ n ] ) => ! onFour( folder, n ) ).map( ( [ n, w ] ) => [ n, w / sum ] ) );
		if ( four.length ) all[ part ][ FOUR ] = sumOf( four.map( ( [ , w ] ) => w ) ) / sum;

	}
	const names = [ ...new Set( Object.values( all ).flatMap( ( s ) => Object.keys( s ) ) ) ], A = Object.fromEntries( await Promise.all( names.filter( ( n ) => n !== FOUR ).map( async ( n ) => [ n, await animalOf( folder, n ) ] ) ) );
	if ( names.includes( FOUR ) ) {

		const main = await wholeRecipe( Object.keys( shared.trunk ?? shared.fore ?? shared.hind ?? shared.head ?? shared.tail ?? shared.ear )[ 0 ] );
		A[ FOUR ] = await animalOf( folder, { mix: { ...main, ...shared, body: shared.trunk ?? main.body }, grow: Object.fromEntries( Object.entries( grow ).filter( ( [ k ] ) => ON_SKIN.includes( k ) ) ), feet, paws, teeth } );

	}
	for ( const k of STRETCH ) all[ k ] ??= all.trunk;
	// ( what has no such part gives none )
	for ( const k of Object.keys( LIMBS ) ) if ( all[ k ] ) { const has = Object.entries( all[ k ] ).filter( ( [ n ] ) => A[ n ].lines[ k ] ), sum = sumOf( has.map( ( [ , w ] ) => w ) ); if ( has.length ) all[ k ] = Object.fromEntries( has.map( ( [ n, w ] ) => [ n, w / sum ] ) ); else delete all[ k ]; }
	return { shares: all, A, by: A[ FOUR ] };

}

/**
 * `parts`: whose each stretch of the spine is ( `head`, `neck`, `trunk`, `tail` ), and whose the `fore` and the `hind` legs, the `ear` and the `shell`: an animal's name, or shares of several;
 * `body` and `legs` for several of them at once. Of beasts on four legs also a part of the face, the feet and how large they are, as mixed.mjs has it.
 * `grow`, `long`: how much larger or longer than theirs; of a leg `grow` may be a list, joint by joint. `at`: how far along the trunk the legs stand ( 0 at its front ), if not where they do on the
 * animal they are of; `move` and `ends`: a leg moved from there, and its foot from under it. `section`: how much wider and higher a part is; `girth`: the same about a place of the body, from
 * another to a third. `size`: how thick its trunk is. `naked`: lines that wear a skin of their own, by the name of that skin.
 * `line`: how steeply each stretch rises towards the front, degrees, if not as theirs do; one number for all of them. `lies`: its belly is on the ground all along.
 * `links`: how many bones its trunk has; of a body that bends along its spine alone, its neck and its tail as well. `claws`: round the ends of its legs.
 * What it wears besides, fins, a beak, wings: dress.mjs.
 */
export async function splicedOf( folder, card ) {

	const { grow = {}, long = {}, at: stand = {}, move = {}, ends = {}, section = {}, girth = [], line = {}, lies, eyes = {}, cell = 3, melt = 0.35, links, size: large = 100, naked = {}, claws = {} } = card, bent = typeof line === 'number' ? Object.fromEntries( STRETCH.map( ( k ) => [ k, line ] ) ) : line, { shares, A, by: four } = await sourcesOf( folder, card );
	const total = ( of, get ) => Object.entries( of ).reduce( ( s, [ n, w ] ) => s + w * get( A[ n ], n ), 0 );
	// --- one size for all: each animal's trunk is 100 thick; a head or a neck of another is as thick as that is where it meets it
	const wide = Object.fromEntries( Object.entries( A ).map( ( [ n, a ] ) => { const r = a.lines.spine.r.slice( 8 * F, 12 * F ).sort( ( x, y ) => x - y ); return [ n, large / ( a.across ?? r[ Math.floor( 0.8 * r.length ) ] ) ]; } ) ), scale = Object.fromEntries( STRETCH.map( ( k ) => [ k, Object.fromEntries( Object.keys( shares[ k ] ).map( ( n ) => [ n, wide[ n ] * ( grow[ k ] ?? 1 ) ] ) ) ] ) );
	const rAt = ( k, x ) => total( shares[ k ], ( a, n ) => scale[ k ][ n ] * number( a.lines.spine.r, x * F ) );
	for ( const [ k, next, x ] of [ [ 'neck', 'trunk', 8 ], [ 'head', 'neck', 4 ], [ 'tail', 'trunk', 12 ] ] ) for ( const n of Object.keys( shares[ k ] ) ) if ( ! ( n in shares[ next ] ) ) scale[ k ][ n ] = rAt( next, x ) / number( A[ n ].lines.spine.r, x * F ) * ( grow[ k ] ?? 1 );
	/** Whose the spine is at a place, by which share, and by how much each is brought to size there: one stretch passes into the next. */
	const shareAt = ( x ) => {

		const s = x / F, k = clamp( Math.floor( s / 4 ), 0, 3 ), f = s / 4 - k, out = new Map(), before = f < 0.3 && k > 0 ? 0.5 - 0.5 * smooth( 0, 0.3, f ) : 0, after = f > 0.7 && k < 3 ? 0.5 * smooth( 0.7, 1, f ) : 0;
		for ( const [ q, w ] of [ [ k - 1, before ], [ k + 1, after ], [ k, 1 - before - after ] ] ) if ( w > 0 ) for ( const [ n, v ] of Object.entries( shares[ STRETCH[ q ] ] ) ) { const e = out.get( n ) ?? [ 0, 0 ]; e[ 0 ] += w * v; e[ 1 ] += w * v * scale[ STRETCH[ q ] ][ n ]; out.set( n, e ); }
		return [ ...out ].map( ( [ n, [ w, z ] ] ) => [ A[ n ], w, z / w ] );

	};
	// --- where the places lie that every animal has: on the head by those its head is of, on the trunk by those of the trunk
	const knots = Object.fromEntries( SORTS.body.knots.map( ( k ) => [ k, total( shares[ k === 'waist' ? 'trunk' : 'head' ], ( a ) => a.knots[ k ] ) ] ) ), xOf = ( w ) => { if ( typeof w === 'string' ) return knots[ w ]; const [ k, t ] = w, all = SORTS.body.knots; return mix( knots[ k ], knots[ all[ all.indexOf( k ) + 1 ] ], t ); };
	const swells = girth.map( ( { on: k, reach, wide: w = 1, high: h = 1 } ) => ( { m: xOf( k ), a: xOf( reach[ 0 ] ), b: xOf( reach[ 1 ] ), w, h } ) ), sectionAt = ( x ) => swells.reduce( ( [ w, h ], k ) => { const t = x < k.m ? smooth( k.a, k.m, x ) : k.b > k.m ? 1 - smooth( k.m, k.b, x ) : 1; return [ w * ( 1 + ( k.w - 1 ) * t ), h * ( 1 + ( k.h - 1 ) * t ) ]; }, [ 1, 1 ] );
	// --- the line of the new spine: each step as long as theirs, and as steep, or as the card says
	const spots = [ [ 0, 0, 0 ] ];
	for ( let i = 0; i < 16; i ++ ) {

		const k = STRETCH[ i >> 2 ], v = Object.entries( shares[ k ] ).reduce( ( s, [ n, w ] ) => { const P = A[ n ].lines.spine.places; return add( s, sub( P[ i + 1 ], P[ i ] ), w * scale[ k ][ n ] * ( long[ k ] ?? 1 ) ); }, [ 0, 0, 0 ] ), b = bent[ k ], deg = Array.isArray( b ) ? mix( b[ 0 ], b[ 1 ], ( i % 4 + 0.5 ) / 4 ) : b;
		spots.push( add( spots[ i ], b === undefined ? v : [ 0, - Math.sin( deg * Math.PI / 180 ), - Math.cos( deg * Math.PI / 180 ) ], b === undefined ? 1 : size( v ) ) );

	}
	const along = Array.from( { length: 16 * F + 1 }, ( _, i ) => shareAt( i ) );
	if ( lies ) {

		// ( its line is as high everywhere as its belly is deep there, but for the head, which is held level )
		const deep = along.map( ( of, i ) => sectionAt( i )[ 1 ] * sumOf( of.map( ( [ a, w, z ] ) => w * z * a.lines.spine.round[ 1 ][ i ] ) ) ), y = deep.slice();
		for ( let i = 8 * F - 1; i >= 0; i -- ) y[ i ] = y[ i + 1 ] + smooth( 4 * F, 8 * F, i ) * ( deep[ i ] - deep[ i + 1 ] );
		spots.forEach( ( p, i ) => { p[ 1 ] = y[ i * F ]; } );

	}
	const spine = lineOf( spots, [ 0, 1, 0 ] ), lines = [ { name: 'spine', line: spine, of: shareAt } ];
	spine.r = along.map( ( of, i ) => sumOf( of.map( ( [ a, w, z ] ) => w * z * a.lines.spine.r[ i ] ) ) );
	// ( a fin round its end stands on a tail that runs out flat )
	const flat = Object.values( card.fins ?? {} ).some( ( f ) => ! f.on ) ? 1 / ( 0.6 * sectionAt( 16 * F )[ 0 ] * Math.min( 1, total( shares.tail, ( { lines: { spine: L } } ) => L.round[ 2 ].at( - 1 ) / L.round[ 0 ].at( - 1 ) ) ) ) : 1;
	// --- what hangs on it: where it stands on the animals it is of, told by the spine there
	const headed = Object.keys( shares.head );
	if ( headed.length === 1 && A[ headed[ 0 ] ].lines.barbel ) shares.barbel ??= { [ headed[ 0 ] ]: 1 };
	// ( a head brings its own ears, if no others are asked for: they may stand so far back that they lie by the neck )
	if ( ! shares.ear && headed.some( ( n ) => A[ n ].lines.ear ) ) shares.ear = Object.fromEntries( Object.entries( shares.head ).filter( ( [ n ] ) => A[ n ].lines.ear ) );
	const isLeg = ( k ) => k in LEGS, onHead = ( k ) => k === 'ear' || k === 'barbel', shelled = Object.keys( shares.trunk ).some( ( n ) => A[ n ].shelled );
	for ( const [ k, up0 ] of Object.entries( LIMBS ) ) {

		if ( ! shares[ k ] ) continue;
		const own = grow[ k ] ?? ( isLeg( k ) ? grow.legs : 1 ) ?? 1, by = Array.isArray( own ) ? 1 : own, list = Object.entries( shares[ k ] ).map( ( [ n, w ] ) => [ A[ n ], w, ( onHead( k ) ? scale.head[ n ] ?? wide[ n ] : wide[ n ] ) * by ] );
		// ( its root, by the spine of its own animal, set on this one; a body in its shell is thin, there the shell tells how far out it stands )
		let x = 0, up = 0, side = 0;
		for ( const [ a, w ] of list ) { const t = told( a.lines.spine, a.lines[ k ].at[ 0 ] ), r = a.shelled ? 100 : number( a.lines.spine.r, t.x ); x += w * t.x; up += w * t.up / r; side += w * t.side / r; }
		if ( stand[ k ] !== undefined ) x = ( 8 + 4 * stand[ k ] ) * F;
		const f = on( spine, x ), r = shelled ? large : number( spine.r, x ), P = [ add( add( f.at, f.up, up * r ), f.side, side * r ) ], many = list[ 0 ][ 0 ].lines[ k ].places.length;
		for ( let i = 1; i < many; i ++ ) P.push( list.reduce( ( v, [ a, w, z ] ) => { const q = a.lines[ k ].places; return add( v, sub( q[ i ], q[ i - 1 ] ), w * z * ( long[ k ] ?? 1 ) ); }, P[ i - 1 ] ) );
		if ( move[ k ] || ends[ k ] ) { const root = P[ 0 ], whole = size( sub( P.at( - 1 ), root ) ), far = P.map( ( p ) => size( sub( p, root ) ) / whole ); P.forEach( ( p, i ) => { P[ i ] = add( add( p, ends[ k ] ?? [ 0, 0, 0 ], far[ i ] ), move[ k ] ?? [ 0, 0, 0 ] ); } ); }
		const l = lineOf( P, up0, k !== 'ear' );
		l.r = l.at.map( ( _, i ) => ( Array.isArray( own ) ? number( own, i / F ) : 1 ) * sumOf( list.map( ( [ a, w, z ] ) => w * z * a.lines[ k ].r[ i ] ) ) );
		lines.push( { name: k, line: l, of: () => list } );

	}
	for ( const { line: l } of lines ) l.most = l.r.map( ( _, i ) => Math.max( ...l.r.slice( Math.max( 0, i - F ), i + F + 1 ) ) );
	const loose = {};
	/** A place's distance by one line: that of every animal's flesh that hangs on it, each by its share. */
	const by = ( { name, line: l, of }, p ) => {

		const t = told( l, p ), r = number( l.r, t.x ), x = t.x / F;
		const most = number( l.most, t.x );
		if ( t.far > 5 * most + 60 ) return t.far - 3 * most;
		const [ w0, h0 ] = name === 'spine' ? sectionAt( t.x ) : section[ name ] ?? [ 1, 1 ];
		if ( name === 'spine' && t.on > 0 && x > 15 ) t.on *= flat;
		let d = 0;
		for ( const [ a, w, z ] of of( t.x ) ) { const L = a.lines[ name ], k = number( L.r, t.x ) / r, f = on( L, t.x ); d += w * a.part[ name ]( add( add( add( f.at, f.up, t.up * k / h0 ), f.side, t.side * k / w0 ), f.way, t.on / z ) ) / k; }
		d *= Math.min( 1, w0, h0 );
		// ( the flesh about the root of a leg that stands on another animal is no broader than the leg: what lay over that one's ribs stays there )
		if ( loose[ name ] && x < 1.4 ) d = Math.max( d, t.far - r * mix( 1.2, 2.2, smooth( 0.5, 1.4, x ) ) );
		// ( where a leg was, the trunk is as round as it is elsewhere )
		return name === 'spine' && ! shelled && x > 8 && x < 12.4 ? Math.min( d, Math.hypot( t.up / h0, t.side / w0, t.on ) * Math.min( 1, w0, h0 ) - 0.7 * r ) : d;

	};
	// ( what comes off the same animals as the flesh it grows out of fits to a hair: only what does not is melted into it )
	const told1 = ( k ) => JSON.stringify( Object.entries( shares[ k ] ?? {} ).sort() ), kept = ( k, on1 ) => told1( k ) === told1( on1 ) && [ stand[ k ], long[ k ], move[ k ], ends[ k ] ].every( ( v ) => v === undefined ) && ( grow[ k ] ?? ( isLeg( k ) ? grow.legs : 1 ) ?? 1 ) === 1;
	for ( const l of lines ) if ( isLeg( l.name ) && ! shelled && told1( l.name ) !== told1( 'trunk' ) ) loose[ l.name ] = true;
	for ( const l of lines ) l.melt = l.name === 'shell' || ( kept( l.name, onHead( l.name ) ? 'head' : 'trunk' ) && ! shelled ) ? 0.5 : l.name === 'ear' ? 4 : shelled ? 6 : melt * l.line.r[ l.name === 'barbel' ? 0 : F ];
	const at = ( x, y, z ) => { const p = [ Math.abs( x ), y, z ]; let d = by( lines[ 0 ], p ); for ( let i = 1; i < lines.length; i ++ ) { const e = by( lines[ i ], p ), k = lines[ i ].melt, h = Math.max( 0, k - Math.abs( d - e ) ) / k; d = Math.min( d, e ) - h * h * h * k / 6; } return d; };
	const all = lines.flatMap( ( { name, line: l } ) => { const [ w0, h0 ] = section[ name ] ?? [ 1, 1 ]; return l.at.map( ( p, i ) => [ p, 1.8 * l.r[ i ] * Math.max( 1, w0, h0, ...name === 'spine' ? sectionAt( i ) : [] ) ] ); } ), lo = [ 0, 1, 2 ].map( ( c ) => Math.min( ...all.map( ( [ p, r ] ) => p[ c ] - r ) ) ), hi = [ 0, 1, 2 ].map( ( c ) => Math.max( ...all.map( ( [ p, r ] ) => p[ c ] + r ) ) );
	// ( asked once at every place of a grid, and read from there )
	const grid = gridOf( at, [ - 3 * cell, lo[ 1 ] - 4 * cell, lo[ 2 ] - 4 * cell ], hi, cell ), face = spine.at.slice( 0, 4 * F ), long1 = size( sub( face[ 0 ], face.at( - 1 ) ) ), fine = clamp( long1 / 110, 0.7, cell );
	// ( a head that is small against its body is asked more closely )
	if ( fine < 0.8 * cell ) grid.within( gridOf( at, [ - 3 * fine, ...[ 1, 2 ].map( ( c ) => Math.min( ...face.map( ( p, i ) => p[ c ] - 1.9 * spine.r[ i ] ) ) - 0.12 * long1 ) ], [ 0, 1, 2 ].map( ( c ) => Math.max( ...face.map( ( p, i ) => p[ c ] + 1.9 * spine.r[ i ] ) ) + 0.12 * long1 ), fine ) );
	const dress = mapOf( grid, spine, knots, Math.min( 2, fine ) );
	const nails = lines.filter( ( l ) => claws[ l.name ] ).flatMap( ( l ) => clawsAt( grid, l.line, claws[ l.name ], LEGS[ l.name ].at( - 1 ) ) );
	// --- it stands on its feet, or lies on the ground, or hangs in the air by the end of its trunk; that is over the middle
	const low = groundOf( card, dress ) ?? ( lies ? 0 : lines.some( ( l ) => isLeg( l.name ) ) ? Math.min( grid.lowest(), ...nails.map( ( n ) => n.path.at( - 1 )[ 1 ] ) ) : spine.places[ 12 ][ 1 ] ), by0 = [ 0, - low, - spine.places[ 12 ][ 2 ] ];
	grid.move( by0 );
	for ( const list of [ ...lines.flatMap( ( { line: l } ) => [ l.at, l.places ] ), ...nails.map( ( n ) => n.path ) ] ) list.forEach( ( p, i ) => { list[ i ] = add( p, by0 ); } );
	dress.line = lineAlong( spine, dress.X );
	/** A place of an animal of the library, on this one: told by the line that it is nearest to there, if that is of it here. */
	const carry = ( a, v, name = 'spine' ) => { const L = a.lines[ name ], l = lines.find( ( q ) => q.name === name ), t = told( L, v ), k = number( l.line.r, t.x ) / number( L.r, t.x ), f = on( l.line, t.x ), z = l.of( t.x ).find( ( [ q ] ) => q === a )?.[ 2 ] ?? k; return { at: add( add( add( f.at, f.up, t.up * k ), f.side, t.side * k ), f.way, t.on * z ), k }; };
	const lead = A[ Object.entries( shares.head ).sort( ( a, b ) => b[ 1 ] - a[ 1 ] )[ 0 ][ 0 ] ];
	// --- its bones, on the same lines
	const alone = typeof links === 'object', many = alone ? links : { trunk: links ?? Math.max( 4, Math.round( sumOf( spine.at.slice( 8 * F, 12 * F ).map( ( p, i, l ) => i ? size( sub( p, l[ i - 1 ] ) ) : 0 ) ) / 130 ) ), neck: 4, tail: 8 }, joints = jointsOf( dress, { ...many, names: many.trunk === 4 && ! alone ? [ 'pelvis', 'loin', 'back', 'chest' ] : undefined }, endOf( card.fins ?? {} ) ), { bones } = joints;
	const chain = ( parent, names, pts ) => names.forEach( ( n, i ) => bones.push( { name: n, parent: i ? names[ i - 1 ] : parent, from: pts[ i ], to: pts[ i + 1 ] } ) ), trunk = bones.filter( ( b ) => /^(pelvis|loin|back|chest|spine)/.test( b.name ) ), near = ( p ) => trunk.reduce( ( a, b ) => size( sub( blend( b.from, b.to, 0.5 ), p ) ) < size( sub( blend( a.from, a.to, 0.5 ), p ) ) ? b : a ).name, jaw = lead.bones.find( ( b ) => b.name === 'jaw' );
	if ( jaw && ! card.beak ) chain( 'head', [ 'jaw' ], [ carry( lead, jaw.from ).at, carry( lead, jaw.to ).at ] );
	for ( const { name, line: l } of lines ) {

		if ( isLeg( name ) ) { const blade = Object.keys( shares[ name ] ).map( ( n ) => A[ n ].lines[ name ] ).find( ( q ) => q.blade ); chain( near( l.places[ 0 ] ), LEGS[ name ].slice( blade ? 0 : - 4 ), [ ...blade ? [ add( l.places[ 0 ], sub( blade.blade.from, blade.places[ 0 ] ), l.r[ 0 ] / blade.r[ 0 ] ) ] : [], ...l.places ] ); }
		if ( name === 'ear' ) chain( 'head', [ 'ear' ], [ l.at[ 0 ], l.at.at( - 1 ) ] );
		if ( name === 'barbel' ) chain( 'head', l.places.slice( 1 ).map( ( _, i ) => `barbel${ i + 1 }` ), l.places );
		if ( name === 'shell' ) chain( 'pelvis', [ 'shell' ], [ l.places[ 0 ], l.places.at( - 1 ) ] );

	}
	// --- what stands in its skin or grows out of it is told on the skin that beasts on four legs share, and stands at the same place here, whatever head that is: turned as the line is there, as deep in the skin, and as large as this animal is there against that one
	// ( or on the scan it is `of`, in that one's own numbers with its middle at nought )
	const own = ( list ) => list?.filter( ( h ) => h.of ).map( ( h ) => { const { place, by: k } = A[ h.of ]; return { ...h, ...h.beams && { cell: h.cell * k, beams: h.beams.map( ( b ) => ( { ...b, path: b.path.map( place ), r: b.r.map( ( v ) => v * k ) } ) ) }, ...h.from && { from: place( h.from ), long: h.long * k, r: h.r.map( ( v ) => v * k ), hole: h.hole * k, step: h.step * k } }; } ) ?? [], others = ( list ) => { const l = list?.filter( ( h ) => ! h.of ); return l?.length ? l : undefined; };
	const told0 = { horns: others( card.horns ), limbs: others( card.limbs ) }, ruler = ( told0.horns || told0.limbs ) && ( four ?? await animalOf( folder, 'lioness' ) ), theirs = ruler ? planted( told0, ruler.mixed ) : {}, planned = { horns: [ ...theirs.horns ?? [], ...own( card.horns ) ], limbs: [ ...theirs.limbs ?? [], ...own( card.limbs ) ] };
	const seat = ( root, of ) => {

		const by = of ? A[ of ] : ruler, L = by.lines.spine, t = told( L, root ), k = number( spine.r, t.x ) / number( L.r, t.x ), f = on( L, t.x ), g = on( spine, t.x ), out = unit( add( times( g.up, t.up ), g.side, t.side ) ), turn = ( v ) => add( add( times( g.up, dot( v, f.up ) ), g.side, dot( v, f.side ) ), g.way, dot( v, f.way ) ), deep = k * by.form.at( ...root );
		let p = add( g.at, turn( sub( root, f.at ) ), k );
		for ( let i = 0; i < 12; i ++ ) p = add( p, out, deep - grid.at( ...p ) );
		return { k, turn, go: ( v ) => { const q = add( p, turn( sub( v, root ) ), k ); return root[ 0 ] || v[ 0 ] ? q : [ 0, q[ 1 ], q[ 2 ] ]; } };

	};
	const stands = {
		horns: planned.horns.map( ( h ) => { const { k, go } = seat( h.beams[ 0 ].path[ 0 ], h.of ); return { ...h, cell: h.cell * k, beams: h.beams.map( ( b ) => ( { ...b, path: b.path.map( go ), r: b.r.map( ( v ) => v * k ) } ) ) }; } ),
		limbs: planned.limbs.map( ( l ) => { const { k, go, turn } = seat( l.from, l.of ); return { ...l, from: go( l.from ), way: turn( l.way ), rest: turn( l.rest ), long: l.long * k, r: l.r.map( ( v ) => v * k ), hole: l.hole * k, step: l.step * k }; } ),
	};
	// ( its feet bring their claws, or are hooves )
	const footed = lines.filter( ( l ) => isLeg( l.name ) && shares[ l.name ][ FOUR ] > 0.5 ).map( ( l ) => l.name ), hoofs = footed.filter( ( k ) => four.mixed.plan.bare.hoof?.some( ( v ) => v.name === k ) ), pieces = ( names ) => { if ( ! footed.length || Object.keys( claws ).length ) return []; const theirs = skeletonOf( four.mixed.bones ).names, legOf = ( b ) => LEGS.fore.includes( b.replace( /\.[LR]$/, '' ) ) ? 'fore' : 'hind'; return four.mixed.claws( theirs ).map( ( h ) => piecesMoved( h, ( v, b ) => footed.includes( legOf( theirs[ b ] ) ) ? carry( four, v, legOf( theirs[ b ] ) ).at : null, ( b ) => names.indexOf( theirs[ b ] ) ) ); };
	// ( the teeth of a head that was scanned with its mouth open )
	const bitten = headed.length === 1 ? ( lead.teeth ?? [] ).map( ( t ) => ( { ...t, path: t.path.map( ( v ) => carry( lead, v ).at ), r: t.r.map( ( v ) => v * carry( lead, t.path[ 0 ] ).k ) } ) ) : [];
	// ( and the claws of legs that were scanned with theirs )
	const own1 = lines.filter( ( l ) => isLeg( l.name ) && ! claws[ l.name ] ).flatMap( ( { name } ) => { const [ [ n, w ] ] = Object.entries( shares[ name ] ).sort( ( a, b ) => b[ 1 ] - a[ 1 ] ), last = LEGS[ name ].at( - 1 ); return w < 0.6 ? [] : ( A[ n ].claws ?? [] ).filter( ( c ) => LEGS[ name ].includes( c.bone ) ).map( ( c ) => ( { ...c, bone: last, path: c.path.map( ( v ) => carry( A[ n ], v, name ).at ), r: c.r.map( ( v ) => v * carry( A[ n ], c.path[ 0 ], name ).k ) } ) ); } );
	// --- what it wears, and the flesh of its thighs
	const worn = dressOf( card, dress, joints ), { thigh } = worn, form = thigh ? { ...grid, at: melted( [ { ...grid }, thigh.solid ], [ 0, 0.6 * thigh.thick ] ), low: grid.low.map( ( v, c ) => Math.min( v, thigh.solid.middle[ c ] - thigh.solid.reach ) ), high: grid.high.map( ( v, c ) => Math.max( v, thigh.solid.middle[ c ] + thigh.solid.reach ) ) } : grid;
	/** How the skin at a place follows the bones of a body that bends along its spine alone: by the line it lies on; where a leg leaves the body or the shell it is held fast by that. */
	const follow = alone && ( ( p ) => {

		const d = lines.map( ( l ) => by( l, p ) ), shell = lines.findIndex( ( l ) => l.name === 'shell' ), body = () => joints.shares( dress.rowOf( told( spine, p ).x ) );
		if ( thigh && thigh.solid.at( ...p ) < Math.min( ...d ) ) { const held = 1 - smooth( 0, 0.9 * thigh.thick, d[ 0 ] ); return [ [ 'tibia.L', 1 - held ], ...body().map( ( [ n, w ] ) => [ n, w * held ] ) ]; }
		const k = d.indexOf( Math.min( ...d ) ), { name, line: l } = lines[ k ];
		if ( name === 'shell' ) return [ [ 'shell', 1 ] ];
		if ( ! isLeg( name ) ) return body();
		const x = told( l, p ).x, inShell = shell > 0 && d[ shell ] < d[ 0 ], held = 1 - smooth( 0, 0.7 * number( l.r, x ), inShell ? d[ shell ] : d[ 0 ] );
		return [ ...followed( x / F, [ 0, 1, 2, 3 ], LEGS[ name ].slice( - 4 ).map( ( n ) => `${ n }.L` ) ).map( ( [ n, w ] ) => [ n, w * ( 1 - held ) ] ), ...( inShell ? [ [ 'shell', 1 ] ] : body() ).map( ( [ n, w ] ) => [ n, w * held ] ) ];

	} );
	// --- what was told of a place on the head it has goes there with it
	const mean = ( get ) => { let v = [ 0, 0, 0 ], sum = 0, r = 0; for ( const [ n, w ] of Object.entries( shares.head ) ) { const g = get( A[ n ] ); if ( ! g ) continue; const c = carry( A[ n ], Array.isArray( g ) ? g : g.at ); v = add( v, c.at, w ); r += w * ( g.r ?? 0 ) * c.k; sum += w; } return { at: times( v, 1 / sum ), r: r / sum }; }, eye = lead.eye && { ...lead.eye, out: undefined, ...mean( ( a ) => a.eye ) };
	// ( eyes that look ahead stand on the front of the face: so many of the head's radii to the side and up, as deep as the skin is there )
	if ( eye && eyes.front ) {

		const x = told( spine, eye.at ).x, r = number( spine.r, x ), o = on( spine, x ), p = add( add( o.at, o.up, eyes.front[ 1 ] * r ), [ 1, 0, 0 ], eyes.front[ 0 ] * r );
		let d = 3 * r; while ( d > - r && form.at( ...add( p, o.way, - d ) ) > 0 ) d -= 0.5;
		eye.at = add( p, o.way, - d );

	}
	const headAt = on( spine, 1.6 * F ).at, headR = 2.4 * number( spine.r, 2 * F ), balls = ( name ) => { if ( name === 'head' ) { const chin = bones.find( ( b ) => b.name === 'jaw' ); return [ ...Array.from( { length: 12 }, ( _, i ) => ( { at: spine.at[ i * 5 ], r: Array( 3 ).fill( 1.5 * spine.r[ i * 5 ] ) } ) ), ...chin ? Array.from( { length: 6 }, ( _, i ) => ( { at: blend( chin.from, chin.to, i / 5 ), r: Array( 3 ).fill( 1.2 * number( spine.r, F * ( 1.6 - 0.3 * i ) ) ) } ) ) : [] ]; } const l = lines.find( ( q ) => q.name === name )?.line; return l ? l.at.filter( ( _, i ) => i % 4 === 0 ).map( ( o, i ) => ( { at: o, r: Array( 3 ).fill( ( name === 'ear' ? 1.1 : 1.9 ) * l.r[ i * 4 ] ) } ) ) : []; };
	const body = bodyOf( {
		form, bones, follow, cell, high: 400, sharp: 4, thick: 0.05, eye, credit: [ ...new Set( Object.values( A ).flatMap( ( a ) => a.credit ) ) ], many: sumOf( Object.values( A ).map( ( a ) => a.many ) ),
		others: worn.bones, skins: ( names ) => skinsOf( worn.skins, names ), horns: worn.horns, claws: [ ...nails, ...bitten, ...own1 ], pieces, near: fine, ...headed.some( ( n ) => A[ n ].gapes ) && { boxes: Math.min( 1.2, 0.025 * long1 / cell ), jaws: [ spine.at[ 0 ], spine.at[ 4 * F ] ] }, // ( lips are thin )
		fine: [
			{ at: headAt, reach: headR, cell: Math.min( 2.8, long1 / 90 ) }, ...thigh ? [ { at: thigh.solid.middle, reach: thigh.solid.reach, cell: 3.6 } ] : [],
			...lines.filter( ( l ) => isLeg( l.name ) || l.name === 'shell' ).map( ( { name, line: l } ) => { const whole = name === 'shell' || alone, end = l.places.at( - 1 ); return { at: whole ? blend( l.places[ 0 ], end, 0.5 ) : l.places.at( - 2 ), reach: whole ? 0.5 * size( sub( end, l.places[ 0 ] ) ) + Math.max( ...l.r ) : 2.2 * l.r.at( - 1 ) + 20, cell: name === 'shell' ? 3.2 : 3.4 }; } ),
		],
		bare: { ...Object.fromEntries( Object.entries( naked ).map( ( [ part, names ] ) => [ part, names.flatMap( balls ) ] ) ), ...Object.fromEntries( Object.entries( lead.bare ).map( ( [ part, list ] ) => [ part, list.filter( ( b ) => told( lead.lines.spine, b.at ).x < 5 * F ).map( ( b ) => { const c = carry( lead, b.at ); return { at: c.at, r: b.r.map( ( v ) => v * c.k ) }; } ) ] ) ), ...hoofs.length && { hoof: hoofs.map( ( k ) => { const { places: p } = lines.find( ( l ) => l.name === k ).line; return { at: p.at( - 1 ), r: Array( 3 ).fill( 1.05 * size( sub( p.at( - 1 ), p.at( - 2 ) ) ) ) }; } ) } },
		marks: { ...Object.fromEntries( [ 'nose', 'chin', 'corner', 'head' ].map( ( m ) => [ m, mean( ( a ) => a.marks[ m ] ).at ] ) ), tail: spine.at.at( - 1 ), ...worn.marks },
	}, eyes );
	// ( where each of its animals lies on it, if it were that one alone )
	return { ...body, stands, told: Object.fromEntries( Object.entries( A ).map( ( [ n, a ] ) => { const k = scale.trunk[ n ] ?? wide[ n ]; return [ n, { scale: k, shift: sub( spine.at[ 0 ], times( a.lines.spine.at[ 0 ], k ) ) } ]; } ) ) };

}
