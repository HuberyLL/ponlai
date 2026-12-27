// The skeleton of a beast on four legs, or of a bird, from the places of its joints, and which of its bones each
// place of a bare skin follows. Every such base names the same joints ( bases/ ), so all that is known by a bone's name
// fits every one of them: a gait, a build, a coat's places. Nothing else has to be told of a new base.
import { add, cross, dot, size, squareTo, sub, times } from '../../../packages/render/creature/Vec.ts';
import { between, lineOf, linksOf } from './cuts.mjs';

/** What every beast on four legs is moved by ( packages/render/creature/Stance.ts ). */
export const NECK = [ 'neck1', 'neck2', 'neck3', 'neck4' ];
/** So many links has the tail of every beast of the library. */
export const TAIL = 8;

/**
 * The bones of the middle and the left side. In the middle: `tail` ( its line from the root to the tip ), `croup`,
 * where the pelvis meets the spine, `loin`, `back`, `nape` ( the line of the neck, from the chest to the skull ),
 * `nose`, `jaw`, the hinge, `chin`. On the left: `ear`, `earTip`, `eye`, `look`, a place it looks at; `blade`, the top
 * of the shoulder blade, `shoulder`, `elbow`, `wrist`, `knuckle`, `finger`, its tip; `hip`, `knee`, `hock`, `ball`, `toe`.
 */
export function fourLegged( j, links = 6, many = null ) {

	// ( `many`: into how many links a long body's spine and its neck are cut, that it may wind )
	const spine = many ? linksOf( 'spine', many.spine, [ j.croup, j.loin, j.back, between( [ [ 0, ...j.back ], [ 1, ...j.nape[ 0 ] ] ], 0.7 ) ], 'pelvis' ) : [ { name: 'loin', parent: 'pelvis', from: j.croup, to: j.loin }, { name: 'back', parent: 'loin', from: j.loin, to: j.back } ], last = spine.at( - 1 ), neck = linksOf( 'neck', many?.neck ?? NECK.length, j.nape, 'chest' );

	return [
		{ name: 'pelvis', from: j.croup, to: j.tail[ 0 ] },
		...spine,
		{ name: 'chest', parent: last.name, from: last.to, to: j.nape[ 0 ] },
		...neck,
		{ name: 'head', parent: neck.at( - 1 ).name, from: j.nape.at( - 1 ), to: j.nose },
		{ name: 'jaw', parent: 'head', from: j.jaw, to: j.chin },
		{ name: 'ear', parent: 'head', from: j.ear, to: j.earTip },
		{ name: 'eye', parent: 'head', from: j.eye, to: j.look },
		...linksOf( 'tail', links, j.tail, 'pelvis' ),
		{ name: 'scapula', parent: 'chest', from: j.blade, to: j.shoulder },
		{ name: 'humerus', parent: 'scapula', from: j.shoulder, to: j.elbow },
		{ name: 'radius', parent: 'humerus', from: j.elbow, to: j.wrist },
		{ name: 'hand', parent: 'radius', from: j.wrist, to: j.knuckle },
		{ name: 'fingers', parent: 'hand', from: j.knuckle, to: j.finger },
		{ name: 'femur', parent: 'pelvis', from: j.hip, to: j.knee },
		{ name: 'tibia', parent: 'femur', from: j.knee, to: j.hock },
		{ name: 'foot', parent: 'tibia', from: j.hock, to: j.ball },
		{ name: 'toes', parent: 'foot', from: j.ball, to: j.toe },
	];

}

/**
 * The bones that a wing's and a tail's long feathers stand on, of the left side, as they lie in the spread wing. `quill`:
 * their name, `on` which bone, how `many`; from the outermost in, by the share of the way: `root`, the line their roots stand
 * in; `turn`: which way each points in the wing's plane, degrees from straight aside to straight back; `long`; and how far
 * they `droop` below that plane.
 */
export const quillsOf = ( { quill, on, many, root, turn, long, droop } ) => {

	const line = lineOf( root );
	return Array.from( { length: many }, ( _, k ) => { const s = many > 1 ? k / ( many - 1 ) : 0, a = between( turn, s )[ 0 ] * Math.PI / 180, d = between( droop, s )[ 0 ] * Math.PI / 180, from = line.at( line.of( s ) ); return { name: `${ quill }${ k + 1 }`, parent: on, from, to: add( from, [ Math.cos( a ) * Math.cos( d ), - Math.sin( d ), - Math.sin( a ) * Math.cos( d ) ], between( long, s )[ 0 ] ) }; } );

};

/** So many has a bird's neck. */
const BENDS = 6;

/**
 * The same of a bird, its wings held out to its sides. In the middle: `tail`, the stump that its tail's feathers stand
 * in, `croup`, `loin`, `back`, `nape`, `nose`, the beak's tip, `jaw`, `chin`; on the left: `eye`, `look`; `wing`, the
 * shoulder, the elbow, the wrist and the hand's tip; `hip`, `knee`, `heel`, `ball`, `toe` and `spur`, the hind toe's tip.
 * `fans`: its long feathers ( quillsOf ); `trains`: plumes that bend, each a `chain` of so many `links` from its `root` in the tail, straight along `way`, so `long`.
 */
export function winged( j, fans, trains = [] ) {

	const [ shoulder, elbow, wrist, tip ] = j.wing;
	return [
		{ name: 'pelvis', from: j.croup, to: j.tail[ 0 ] },
		{ name: 'loin', parent: 'pelvis', from: j.croup, to: j.loin },
		{ name: 'back', parent: 'loin', from: j.loin, to: j.back },
		{ name: 'chest', parent: 'back', from: j.back, to: j.nape[ 0 ] },
		...linksOf( 'neck', BENDS, j.nape, 'chest' ),
		{ name: 'head', parent: `neck${ BENDS }`, from: j.nape.at( - 1 ), to: j.nose },
		{ name: 'jaw', parent: 'head', from: j.jaw, to: j.chin },
		{ name: 'eye', parent: 'head', from: j.eye, to: j.look },
		{ name: 'tail1', parent: 'pelvis', from: j.tail[ 0 ], to: j.tail.at( - 1 ) },
		{ name: 'wing1', parent: 'chest', from: shoulder, to: elbow },
		{ name: 'wing2', parent: 'wing1', from: elbow, to: wrist },
		{ name: 'wing3', parent: 'wing2', from: wrist, to: tip },
		{ name: 'femur', parent: 'pelvis', from: j.hip, to: j.knee },
		{ name: 'tibia', parent: 'femur', from: j.knee, to: j.heel },
		{ name: 'foot', parent: 'tibia', from: j.heel, to: j.ball },
		{ name: 'toes', parent: 'foot', from: j.ball, to: j.toe },
		{ name: 'spur', parent: 'toes', from: j.ball, to: j.spur },
		...fans.flatMap( quillsOf ),
		...trains.flatMap( ( { chain, root, way, long, links } ) => linksOf( chain, links, [ root, add( root, times( way, 1 / size( way ) ), long ) ], 'tail1' ) ),
	];

}

/** What an animal's table holds that stands on a base as it is: its own shape and eyes, on the bones that its joints give. `links`: so many has its tail; `fans`: a bird's own long feathers, for the base's; `trains`: its plumes; `many`: a long body's links ( fourLegged ). The table adds its `build`, and whatever else is its own. */
export const standing = ( base, { links = 6, many, fans = base.fans, trains, bare, ...own } ) => ( {
	base: 'base', scans: { base }, frames: { head: { at: [ 0, 0, 0 ], pitch: 0 } }, bones: base.joints.wing ? winged( base.joints, fans, trains ) : fourLegged( base.joints, links, many ), neck: base.neck, marks: base.marks,
	eye: base.eye, look: sub( base.joints.look, base.joints.eye ), cell: base.cell, fine: base.fine, soft: base.soft, bare: { ...base.bare, ...bare }, ...own,
} );

/** How thick the flesh lies round each bone, in shares of the height of the shoulder blade, or of a bird's shoulder: near enough the same in all of them; as far as they spread, for a bird's toes. What is not named here has none. */
const FLESH = { pelvis: 0.15, spine: 0.165, loin: 0.16, back: 0.165, chest: 0.155, neck: 0.085, head: 0.085, jaw: 0.042, ear: 0.05, scapula: 0.06, humerus: 0.068, radius: 0.042, hand: 0.028, fingers: 0.032, femur: 0.085, tibia: 0.05, foot: 0.028, toes: 0.032, tail: 0.025 };
const PLUCKED = { pelvis: 0.21, loin: 0.24, back: 0.25, chest: 0.24, neck: 0.15, head: 0.13, jaw: 0.045, wing: 0.11, femur: 0.13, tibia: 0.06, foot: 0.03, toes: 0.12, spur: 0.06, tail: 0.12 };
/** The bones of a leg from the body down, and how many times stouter than FLESH says one of them is before the leg is taken as what it is. */
const LEGS = [ [ 'humerus', 'radius', 'hand', 'fingers' ], [ 'femur', 'tibia', 'foot', 'toes' ] ], STOUT = 1.6;
/** What bends in a curve and not at a hinge, from its one end to the other; a wing's three bones are hinged. */
const TRUNK = [ 'pelvis', 'spine', 'loin', 'back', 'chest' ], chainOf = ( name ) => TRUNK.includes( name.replace( /\d+$/, '' ) ) ? 'trunk' : name.startsWith( 'wing' ) ? name : name.replace( /\d+$/, '' );

/**
 * The places of a base's skin that are sure of their bone, as weightsOn wants them: those that lie far nearer to it
 * than to any other, each distance counted by how thick the flesh is there, and that look away from it. The spine
 * runs along the top of a trunk, so for its flesh the trunk's own middle stands in for it. The bones of a chain that
 * bends in a curve ( the trunk, the neck, the tail ) count as one here, their first one; what follows it is shared out
 * among them by `chains`: each a list of bones and the line through their joints, for evenAlong. `tall`: how high the shoulder
 * would stand, where there is a head alone.
 */
export function pinsOn( { P, I, N, n, middle, tree }, bones, tall = null ) {

	const blade = bones.find( ( b ) => b.name === 'scapula' ), high = tall ?? ( blade ?? bones.find( ( b ) => b.name === 'wing1' ) ).from[ 1 ], thick = blade || tall ? FLESH : PLUCKED, stem = ( name ) => name.replace( /\d+$/, '' ), least = ( b ) => high * ( thick[ b.name ] ?? thick[ stem( b.name ) ] ), more = new Map(), flesh = ( b ) => least( b ) * ( more.get( b.name ) ?? 1 );
	// ( a leg stouter than most, a foot that is stood on to the heel: how far the skin lies from its bones, felt from three places on each across; a bone beside a stout one is no thin one, or nothing would be left to it )
	const stout = ( { from, to } ) => { const d = sub( to, from ), z = times( d, 1 / ( size( d ) || 1 ) ), x = squareTo( [ 1, 0, 0 ], z ), y = cross( z, x ), far = [ 0.3, 0.5, 0.7 ].flatMap( ( f ) => [ x, times( x, - 1 ), y, times( y, - 1 ) ].map( ( w ) => tree.met( add( from, times( d, f ) ), w, 0, Infinity )?.far ?? Infinity ) ).sort( ( a, b ) => a - b ); return far[ 6 ]; };
	if ( blade ) for ( const leg of LEGS ) { const own = leg.map( ( name, k ) => { const b = bones.find( ( q ) => q.name === name ); return k ? Math.max( 1, Math.min( 3, stout( b ) / least( b ) ) ) : 1; } ); if ( Math.max( ...own ) > STOUT ) leg.forEach( ( name, k ) => more.set( name, Math.max( own[ k ], 0.75 * ( own[ k - 1 ] ?? 1 ), 0.75 * ( own[ k + 1 ] ?? 1 ) ) ) ); }
	const inside = ( v ) => { const at = [ Math.max( v[ 0 ], 0.01 * high ), v[ 1 ], v[ 2 ] ], [ up, down ] = [ 1, - 1 ].map( ( s ) => tree.met( at, [ 0, s, 0 ], 0, Infinity )?.far ?? 0 ); return [ v[ 0 ], v[ 1 ] + ( up - down ) / 2, v[ 2 ] ]; };
	const known = bones.filter( ( b ) => thick[ b.name ] ?? thick[ stem( b.name ) ] ).map( ( b ) => { const chain = chainOf( b.name ), [ from, to ] = chain === 'trunk' ? [ b.from, b.to ].map( inside ) : [ b.from, b.to ], d = sub( to, from ); return { name: b.name, chain, from, d, long: dot( d, d ) || 1, flesh: flesh( b ) }; } ), first = new Map();
	for ( const b of known ) if ( ! first.has( b.chain ) ) first.set( b.chain, b.name );
	const area = new Float64Array( n ), at = ( i ) => [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ];
	for ( let t = 0; t < I.length; t += 3 ) { const [ a, b, c ] = [ at( I[ t ] ), at( I[ t + 1 ] ), at( I[ t + 2 ] ) ], u = sub( b, a ), v = sub( c, a ), s = Math.sqrt( Math.max( 0, dot( u, u ) * dot( v, v ) - dot( u, v ) ** 2 ) ) / 6; for ( let k = 0; k < 3; k ++ ) area[ I[ t + k ] ] += s; }
	const pins = [], near = [];
	for ( let i = 0; i < n; i ++ ) {

		const v = at( i ), normal = [ N[ i * 3 ], N[ i * 3 + 1 ], N[ i * 3 + 2 ] ];
		let best = null, least = Infinity, next = Infinity;
		for ( const b of known ) {

			const q = Math.max( 0, Math.min( 1, dot( sub( v, b.from ), b.d ) / b.long ) ), out = sub( v, add( b.from, times( b.d, q ) ) ), far = size( out ), away = far > 1e-6 ? dot( out, normal ) / far : 1, d = far / b.flesh * ( 1 + 1.6 * Math.max( 0, 0.45 - away ) );
			if ( d < least ) { if ( best?.chain !== b.chain ) next = least; least = d; best = b; } else if ( d < next && b.chain !== best.chain ) next = d;

		}
		// ( where an ear grows out of the head the skin is the head's )
		if ( best.name === 'ear' && dot( sub( v, best.from ), best.d ) < 0.3 * best.long ) continue;
		const pin = { corners: [ i, i, i ], of: [ 1, 0, 0 ], area: area[ i ], bone: first.get( best.chain ), soft: 0.24 * best.flesh, middle: middle[ i ] };
		if ( least < 0.7 * next ) pins.push( pin ); else if ( blade && LEGS.some( ( l ) => l.includes( best.name ) ) ) near.push( { pin, by: least / next } );

	}
	// ( a bone too short between its neighbours for any place to be sure of it has those that are surest )
	for ( const name of new Set( near.map( ( q ) => q.pin.bone ) ) ) if ( ! pins.some( ( q ) => q.bone === name ) ) { const all = near.filter( ( q ) => q.pin.bone === name ).sort( ( p, q ) => p.by - q.by ); pins.push( ...all.slice( 0, Math.ceil( all.length / 3 ) ).map( ( q ) => q.pin ) ); }
	const [ trunk, tail ] = [ 'trunk', 'tail' ].map( ( of ) => bones.filter( ( b ) => chainOf( b.name ) === of ) );
	return { pins, chains: [ ...trunk.length ? [ { bones: trunk.map( ( b ) => b.name ), path: [ trunk[ 0 ].to, ...trunk.slice( 1 ).map( ( b ) => b.from ), trunk.at( - 1 ).to ] } ] : [], ...tail.length > 1 ? [ { bones: tail.map( ( b ) => b.name ), path: [ tail[ 0 ].from, ...tail.map( ( b ) => b.to ) ] } ] : [] ] };

}
