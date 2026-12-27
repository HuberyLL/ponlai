// What a modern city walks and drives on: asphalt with its lines and its mends, small pavers with the yellow
// row the blind follow, a cover of cast iron let into the road.
//
// Sizes: a line 150 broad and 1.5 thick; pavers 200 by 100, a joint of 3; a tile of the yellow row 300 square,
// its bars 35 broad at the foot and 75 apart, its domes 57 apart, both 5 high; a cover 700 across in a frame of
// 800.
import type { MasonryBlock as Block, Carved, Colour, PartMaterial, ThinSheet } from '../../../../packages/render/building.ts';
import { growBlock } from '../../../../packages/render/building.ts';
import { noise3, smoothstep } from '../../../../packages/render/data.ts';
import { type Sample, X, Y, bedded, carved, jog, lying, spot, way } from '../Laying.ts';
import { TONES } from '../Making.ts';
import { BARE, CITY_MINERALS, JOINT_SAND, PAVER, PEBBLE, type Plate, ROAD, type Relief, type Road, type Tint, blend, clamp, colour, mix, plate, plated, roadOf, shade, tinted, waves } from './Concrete.ts';

const MATERIALS: Record<string, PartMaterial> = CITY_MINERALS;

const STREET: Road = { ...ROAD, track: [ - 0.42, 0.3 ], line: { at: 0.02, wide: 0.15, colour: [ 0.66, 0.65, 0.61 ], left: 0.56 }, crack: { from: [ - 0.9, - 0.38 ], to: [ 0.9, - 0.02 ], wide: 0.015 }, patch: { from: [ 0.36, 0.02 ], to: [ 3, 3 ] } };

const TACTILE = {
	sheet: { ...BARE, surface: 'pressed', fine: 0.00105 } as ThinSheet, side: 0.298, yellow: [ 0.58, 0.35, 0.052 ] as Colour, pale: [ 0.62, 0.46, 0.2 ] as Colour, body: [ 0.42, 0.37, 0.27 ] as Colour, dirt: [ 0.115, 0.098, 0.07 ] as Colour,
	bars: { apart: 0.075, count: 4, foot: 0.0172, head: 0.0118, long: 0.138, high: 0.005 }, domes: { apart: 0.057, count: 5, foot: 0.0168, head: 0.0115, high: 0.005 },
};
const RED: Carved[ 'skin' ][ 'beds' ] = [ [ 0.205, 0.098, 0.07 ], [ 0.17, 0.082, 0.061 ], [ 0.24, 0.122, 0.088 ] ];

const COVER = {
	iron: { ...BARE, surface: 'steel', fine: 0.00115 } as ThinSheet, radius: 0.35, gap: 0.0035, frame: 0.402, bright: TONES.steel[ 0 ] as Colour, dark: [ 0.052, 0.043, 0.037 ] as Colour, rust: [ 0.165, 0.075, 0.034 ] as Colour, dirt: [ 0.115, 0.095, 0.068 ] as Colour, high: 0.0048,
	road: { ...ROAD, track: [ - 0.1, 0.4 ], ring: { at: [ 0, 0 ], inner: 0.4, outer: 0.535 } } as Road, wide: 1.36, deep: 1.16,
};

export const CITY_GROUNDS = { materials: MATERIALS, street: STREET, tactile: TACTILE, paver: PAVER, redPaver: { ...PAVER, skin: { ...PAVER.skin, beds: RED, coats: [ { ...PAVER.skin.coats[ 0 ], colour: [ [ 0.165, 0.115, 0.088 ], [ 0.12, 0.085, 0.066 ] ] } ] } } as typeof PAVER, sand: JOINT_SAND, pebble: PEBBLE, cover: COVER };

/** A tile of the yellow row: long bars to walk along, or domes where the way turns or ends. */
function tactileTile( n: typeof TACTILE, kind: 'bars' | 'domes', own: number ): Plate & { up: Relief; tint: Tint } {

	const { side, bars, domes } = n, o = own % 877;
	/** how far a place has come up from the foot of what stands on it, 0 to 1, and how far off that foot it lies, metres */
	const rise = ( x: number, y: number ): [ number, number ] => {

		if ( kind === 'domes' ) {

			const c = ( v: number ) => { const k = clamp( Math.round( v / domes.apart + ( domes.count - 1 ) / 2 ), 0, domes.count - 1 ) - ( domes.count - 1 ) / 2; return v - k * domes.apart; }, d = Math.hypot( c( x ), c( y ) );
			return [ smoothstep( domes.foot, domes.head, d ), d - domes.foot ];

		}
		const k = clamp( Math.round( x / bars.apart + ( bars.count - 1 ) / 2 ), 0, bars.count - 1 ) - ( bars.count - 1 ) / 2, d = Math.hypot( x - k * bars.apart, Math.max( 0, Math.abs( y ) - bars.long + bars.foot ) );
		return [ smoothstep( bars.foot, bars.head, d ), d - bars.foot ];

	};
	const grit = ( x: number, y: number ) => 0.00032 * noise3( x / 0.0032, y / 0.0032, o ) + 0.0002 * noise3( x / 0.011, y / 0.011, o );
	return {
		wide: side, high: side, rim: 0.03, round: 0.0028,
		up: ( x, y ) => { const [ k ] = rise( x, y ), worn = 0.0009 * smoothstep( - 0.1, 0.6, waves( x / 0.07, y / 0.07, o ) ); return k * ( n.bars.high - worn ) + grit( x, y ) * ( 1 - 0.55 * k ); },
		tint: ( x, y, out, t ) => {

			if ( out < - 0.003 ) { colour( t, n.body, 0.8 ); return; }
			const [ k, off ] = rise( x, y ), low = grit( x, y ) / 0.0004, near = Math.min( side / 2 - Math.abs( x ), side / 2 - Math.abs( y ) );
			colour( t, n.yellow, 1 + 0.07 * waves( x / 0.09, y / 0.09, o ) + 0.12 * noise3( x / 0.0026, y / 0.0026, o ) );
			// (feet take the colour off what stands up, and what they bring stays round its foot)
			blend( t, n.pale, 0.3 + 0.45 * k * smoothstep( - 0.3, 0.5, waves( x / 0.04, y / 0.04, o + 3 ) ) );
			const dirty = 0.22 + 0.3 * smoothstep( - 0.4, 0.6, waves( x / 0.11, y / 0.11, o + 5 ) ) - 0.25 * low + 0.45 * smoothstep( 0.007, 0, off ) + 0.3 * smoothstep( 0.014, 0, near );
			blend( t, n.dirt, ( 1 - 0.86 * k ) * clamp( dirty ) * 0.85 );
			t[ 3 ] = mix( 0.92, 0.72, k );

		},
	};

}

/** A paver some years after it was laid: dirt in from its joints, a dark patch here and there where something was spilt. */
function trodden( mesh: Parameters<typeof growBlock>[ 0 ], n: Block, dirt: Colour, own: number ): void {

	growBlock( mesh, n, own );
	const o = own % 877, [ long, , broad ] = n.size, spilt = noise3( o, 1.3, 2.7 ) > 0.3 ? 0.35 : 0;
	tinted( mesh.surface( n.surface ), ( x, y, _out, t ) => blend( t, dirt, clamp( 0.62 * smoothstep( 0.013, 0.001, Math.min( long / 2 - Math.abs( x ), broad / 2 - Math.abs( y ) ) + 0.006 * waves( x / 0.03, y / 0.03, o ) ) + ( 0.2 + spilt ) * smoothstep( - 0.1, 0.6, waves( x / 0.08, y / 0.08, o + 3 ) ) ) ) );

}

/** The pattern of the cover: in the middle a plain disc in a ring, round it blocks by twos, this pair along and the next across, out to a broad rim. */
function coverRules( n: typeof COVER, own: number ): { up: Relief; tint: Tint } {

	const o = own % 877, { radius } = n, cell = 0.052;
	const raised = ( x: number, y: number ): number => {

		const r = Math.hypot( x, y ), edge = ( d: number ) => smoothstep( - 0.0013, 0.0013, d ), ring = ( at: number, half: number ) => edge( half - Math.abs( r - at ) );
		if ( r > radius - 0.024 ) return edge( radius - 0.003 - r ) * edge( r - radius + 0.022 );
		if ( r > radius - 0.034 ) return 0;
		if ( r < 0.072 ) return Math.max( ring( 0.0585, 0.006 ), ring( 0.035, 0.006 ), edge( 0.015 - r ) );
		if ( r < 0.084 ) return 0;
		const a = x + cell / 2, b = y + cell / 2, i = Math.floor( a / cell ), j = Math.floor( b / cell ), u = a - ( i + 0.5 ) * cell, v = b - ( j + 0.5 ) * cell, [ p, q ] = ( i + j ) % 2 === 0 ? [ u, v ] : [ v, u ];
		const bar = Math.min( cell / 2 - 0.0055 - Math.abs( p ), 0.0075 - Math.abs( Math.abs( q ) - 0.0125 ) );
		return edge( Math.min( bar, radius - 0.036 - r, r - 0.086 ) );

	};
	/** the two slots for the hooks that lift it */
	const slot = ( x: number, y: number ): number => Math.min( 0.021 - Math.abs( Math.abs( x ) - 0.262 ), 0.0095 - Math.abs( y ) );
	return {
		up: ( x, y ) => {

			const r = Math.hypot( x, y ), k = raised( x, y ), near = slot( x, y ), rough = 0.0003 * waves( x / 0.012, y / 0.012, o ) + 0.0002 * noise3( x / 0.003, y / 0.003, o );
			const h = k * ( n.high - 0.0012 * smoothstep( - 0.3, 0.6, waves( x / 0.12, y / 0.12, o + 2 ) ) ) + rough * ( 1 - 0.7 * k );
			return mix( near > - 0.007 ? Math.max( h, 0.8 * n.high ) : h, - 0.02, smoothstep( - 0.0008, 0.0014, near ) ) - 0.014 * smoothstep( radius - 0.0025, radius - 0.0002, r );

		},
		tint: ( x, y, out, t ) => {

			const k = Math.max( raised( x, y ), slot( x, y ) > - 0.007 && slot( x, y ) < 0 ? 1 : 0 ), wheel = smoothstep( 1.1, 0.2, Math.abs( x + 0.04 ) / 0.36 ), cloud = waves( x / 0.09, y / 0.09, o + 4 );
			colour( t, n.dark, 1 + 0.25 * cloud );
			blend( t, n.rust, clamp( 0.42 + 0.5 * cloud ) * 0.8 );
			const mud = clamp( 0.1 + 0.75 * waves( x / 0.13, y / 0.13, o + 7 ) + 0.3 * noise3( x / 0.012, y / 0.012, o ) ) * ( 1 - k );
			blend( t, n.dirt, 0.85 * mud );
			if ( out < - 0.004 ) shade( t, 0.4 );
			// (rolled bright on its high places, brown again where no wheel comes)
			const bare = k * clamp( 0.32 + 0.6 * wheel + 0.4 * waves( x / 0.05, y / 0.05, o + 1 ) + 0.2 * noise3( x / 0.004, y / 0.004, o ) - 0.25 );
			blend( t, n.bright, 0.72 * bare );
			t[ 3 ] = mix( 0.86, 0.36, bare );
			return 1 - bare;

		},
	};

}

export const CITY_GROUND_SAMPLES: Readonly<Record<string, Sample<typeof CITY_GROUNDS>>> = {
	asphalt: ( build, { street }, seed ) => {

		const s = build.structure( { age: 0.35, damp: 0.02 }, seed );
		s.place( plated( s, 'road', [], 1, ( mesh, own ) => { const { up, tint } = roadOf( street, own ); plate( mesh, street.sheet, { wide: 1.7, high: 1.36, rim: 0.04, round: 0.004 }, up, tint, own ); } ), [ 0, 0, 0 ], X, Y );

	},
	paving: ( build, { tactile, paver, redPaver, sand, pebble }, seed ) => {

		const s = build.structure( { age: 0.45, damp: 0.34 }, seed ), deep = 1.42, p = lying( [ 0, 0, deep / 2 ] ), pitch = tactile.side + 0.003, left = - 0.12, half = pitch / 2 + 0.0015, [ l, , w ] = paver.size;
		bedded( s, p, { ...sand, size: [ 1, 1, 0.05 ], face: { grain: { length: 0.03, high: 0.0013, fall: 0.6, least: 0.002 } } }, 1.9, deep, 0.0068 );
		for ( let k = 0; k < 5; k ++ ) {

			const kind = k < 3 ? 'bars' : 'domes', at = spot( p, left + jog( s, 0.001 ), - 0.03 + ( k + 0.5 ) * pitch, jog( s, 0.0012 ) );
			s.place( plated( s, 'tactile', [ kind ], 4, ( mesh, own ) => { const { up, tint, ...form } = tactileTile( tactile, kind, own ); plate( mesh, tactile.sheet, form, up, tint, own ); } ), at, way( p, 1, jog( s, 0.003 ), jog( s, 0.003 ) ), way( p, jog( s, 0.003 ), jog( s, 0.003 ), 1 ), { older: jog( s, 0.12 ) } );

		}
		// (on one side brown ones, on the other grey ones with a brown row; one of them has sunk)
		const field = ( from: number, to: number, side: number ) => {

			for ( let row = 0; ( row + 0.5 ) * ( w + 0.0028 ) < deep; row ++ ) for ( let i = - 1; i < 6; i ++ ) {

				const a = side > 0 ? from + ( i + ( row % 2 ? 0 : 0.5 ) ) * ( l + 0.0028 ) + l / 2 : to - ( i + ( row % 2 ? 0 : 0.5 ) ) * ( l + 0.0028 ) - l / 2, b = ( row + 0.5 ) * ( w + 0.0028 );
				const x0 = Math.max( from, a - l / 2 ), x1 = Math.min( to, a + l / 2 ), long = x1 - x0;
				if ( long < 0.03 || Math.abs( ( x0 + x1 ) / 2 ) > 0.95 ) continue;
				const red = side < 0 || row % 6 === 4, sunk = side > 0 && row === 5 && i === 1, form = { ...red ? redPaver : paver, size: [ Math.round( long * 400 ) / 400, 0.06, w ] as const };
				s.place( s.kind( red ? 'red paver' : 'paver', [ ...form.size ], long > 0.19 ? 14 : 5, ( mesh, own ) => trodden( mesh, { ...form, size: [ ...form.size ] }, tactile.dirt, own ) ), spot( p, ( x0 + x1 ) / 2 + jog( s, 0.0006 ), b + jog( s, 0.0006 ), - 0.03 + jog( s, 0.0011 ) - ( sunk ? 0.0042 : 0 ) ), way( p, s.rng() < 0.5 ? 1 : - 1, jog( s, 0.004 ), jog( s, 0.004 ) + ( sunk ? 0.018 : 0 ) ), way( p, 0, jog( s, 0.006 ) + ( sunk ? 0.018 : 0 ), 1 ), { older: jog( s, 0.25 ) } );

			}

		};
		field( - 1.0, left - half, - 1 );
		field( left + half, 1.0, 1 );
		for ( let k = 0; k < 26; k ++ ) s.place( carved( s, 'pebble', pebble, 7 ), spot( p, jog( s, 0.85 ), s.rng() * deep, 0.001 ), [ jog( s, 1 ), jog( s, 0.2 ), jog( s, 1 ) ], [ jog( s, 0.3 ), 1, jog( s, 0.3 ) ], { size: 0.25 + 0.3 * s.rng() ** 2 } );

	},
	manhole: ( build, { cover: n }, seed ) => {

		const s = build.structure( { age: 0.4, damp: 0.03 }, seed ), { radius, gap, frame } = n, turn = 0.31, inner = radius + gap;
		s.place( plated( s, 'cover', [], 1, ( mesh, own ) => { const { up, tint } = coverRules( n, own ); plate( mesh, n.iron, { wide: 2 * radius + 0.01, high: 2 * radius + 0.01, rim: 0, round: 0 }, up, tint, own, ( x, y ) => Math.hypot( x, y ) - radius ); } ), [ 0, - 0.0015, 0 ], [ Math.cos( turn ), 0.002, Math.sin( turn ) ], [ 0.001, 1, - 0.002 ] );
		s.place( plated( s, 'frame', [], 1, ( mesh, own ) => {

			const o = own % 877;
			plate( mesh, n.iron, { wide: 2 * frame + 0.02, high: 2 * frame + 0.02, rim: 0, round: 0 }, ( x, y ) => { const r = Math.hypot( x, y ); return 0.0035 + 0.0005 * waves( x / 0.03, y / 0.03, o ) - 0.011 * smoothstep( inner + 0.003, inner + 0.0004, r ) - 0.011 * smoothstep( frame - 0.003, frame - 0.0004, r ); }, ( x, y, out, t ) => {

				const cloud = waves( x / 0.07, y / 0.07, o ), r = Math.hypot( x, y ), bare = clamp( 0.22 + 0.22 * cloud + 0.45 * smoothstep( 0.4, 0.05, Math.abs( x + 0.05 ) ) ) * ( out > 0.001 ? 1 : 0 );
				colour( t, n.dark, 1 + 0.2 * cloud );
				blend( t, n.rust, clamp( 0.4 - 0.4 * cloud ) * 0.7 );
				blend( t, n.dirt, 0.6 * smoothstep( frame - 0.02, frame, r + 0.008 * cloud ) );
				blend( t, n.bright, 0.55 * bare );
				if ( out < - 0.003 ) shade( t, 0.35 );
				t[ 3 ] = mix( 0.85, 0.42, bare );
				return 1 - bare;

			}, own, ( x, y ) => { const r = Math.hypot( x, y ); return Math.max( inner - r, r - frame ); } );

		} ), [ 0, 0, 0 ], X, Y );
		// (what has packed into the gap, and between the iron and the road)
		const mud = ( name: string, a: number, b: number, y: number ) => s.place( plated( s, name, [], 1, ( mesh, own ) => plate( mesh, { ...n.iron, surface: 'earth', fine: 0.002 }, { wide: 2 * b + 0.02, high: 2 * b + 0.02, rim: 0, round: 0 }, ( x, z ) => 0.0022 * waves( x / 0.03, z / 0.03, own % 97 ), ( x, z, _out, t ) => { colour( t, n.dirt, 0.55 + 0.2 * noise3( x / 0.004, z / 0.004, 1.1 ) ); t[ 3 ] = 0.95; return 1; }, own, ( x, z ) => { const r = Math.hypot( x, z ); return Math.max( a - r, r - b ); } ) ), [ 0, y, 0 ], X, Y );
		mud( 'mud', radius - 0.012, radius + 0.014, - 0.0085 );
		mud( 'seam', frame - 0.014, frame + 0.014, - 0.004 );
		s.place( plated( s, 'road', [], 1, ( mesh, own ) => { const { up, tint } = roadOf( n.road, own ); plate( mesh, n.road.sheet, { wide: n.wide, high: n.deep, rim: 0.03, round: 0.003 }, ( x, y ) => up( x, y ) + 0.005 * smoothstep( 0.44, 0.58, Math.hypot( x, y ) ), tint, own, ( x, y ) => frame + 0.002 + 0.0012 * noise3( x / 0.02, y / 0.02, 3.3 ) - Math.hypot( x, y ) ); } ), [ 0, 0, 0 ], X, Y );

	},
};
