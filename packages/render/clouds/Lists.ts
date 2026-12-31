// Which clouds may stand where: in the blocks of the nets of cells (nets.wgsl), and in the tiles and
// stretches of a look (look.wgsl). A shader then asks only those few of the thousands that are up.
//
// Heights are over the sea, over a round earth; the look goes straight.

/** Where a cloud or a curtain of rain is: within `reach` of a place, from one height to another; `entry`: how the lists name it. */
export interface Span { entry: number; x: number; y: number; reach: number; low: number; high: number }
/** From here on an entry of a list is a shower (shape.wgsl). */
export const RAINS = 2 ** 31;
/** Heights between which a sheet lies, all over the sky. */
export interface Layer { floor: number; roof: number }
/** All that hides light: the clouds and curtains of rain, the sheets, and how many showers fall everywhere, from how high ( - 1 without any ). */
export interface Above { spans: readonly Span[]; layers: readonly Layer[]; rain: number; showers: number }

export const NETS = 7, ACROSS = 256, HIGH = 64, BLOCK = 8;
/** How unevenly a layer ends round its middle, as a power of e: a weather goes out over the sea in one place three times as far as in another. */
export const STRAYS = 1.7;
/** 1 / ( 2 earth radii ), 1/m, as in nets.wgsl. */
export const BEND = 6.7270e-8;
const BLOCKS = ACROSS / BLOCK, FLOORS = HIGH / BLOCK;

/** A box of cells: its corner, and the sides of a cell. `i` and `j`: which block of the air it has its middle over. */
export interface Net { x: number; y: number; cell: number; tall: number; i: number; j: number }

/** Boxes round a place, each twice as wide as the one inside it. They ride on the air, which has `moved` so far, m, and are set anew by whole blocks: so what is known of a cell stays true while its cloud is carried along. */
export function netsRound( x: number, y: number, finest = 25, [ dx, dy ]: readonly [ number, number ] = [ 0, 0 ] ): Net[] {

	return Array.from( { length: NETS }, ( _, k ) => {

		const cell = finest * 2 ** k, block = cell * BLOCK, half = cell * ACROSS / 2, i = Math.round( ( x - dx ) / block ), j = Math.round( ( y - dy ) / block );
		return { x: i * block + dx - half, y: j * block + dy - half, cell, tall: Math.min( finest * 2 ** k, 200 ), i, j };

	} );

}

/** Sorts pairs ( a place, a cloud ) by place: where each place's clouds begin, how many, and the clouds one after the other. */
function sorted( places: number, pairs: readonly number[] ): Record<'first' | 'many' | 'list', Uint32Array<ArrayBuffer>> {

	const many = new Uint32Array( places ), first = new Uint32Array( places ), list = new Uint32Array( pairs.length / 2 );
	for ( let i = 0; i < pairs.length; i += 2 ) many[ pairs[ i ] ] ++;
	for ( let k = 1; k < places; k ++ ) first[ k ] = first[ k - 1 ] + many[ k - 1 ];
	const at = first.slice();
	for ( let i = 0; i < pairs.length; i += 2 ) list[ at[ pairs[ i ] ] ++ ] = pairs[ i + 1 ];
	return { first, many, list };

}

/** The blocks that may hold cloud, four numbers each as fill.wgsl reads them, and the list they point into; and all blocks lower than `air`, m, the light in which is wanted without any cloud. */
export function blocksOf( nets: readonly Net[], { spans, layers, rain, showers }: Above, air = - 1 ): { todo: Uint32Array<ArrayBuffer>; list: Uint32Array<ArrayBuffer>; blocks: number } {

	const pairs: number[] = [], places = NETS * FLOORS * BLOCKS * BLOCKS;
	nets.forEach( ( net, k ) => {

		const wide = net.cell * BLOCK, tall = net.tall * BLOCK, to = ( v: number ) => Math.min( Math.max( v, 0 ), BLOCKS - 1 );
		spans.forEach( ( { entry, x, y, reach, low, high } ) => {

			if ( x + reach < net.x || x - reach > net.x + wide * BLOCKS || y + reach < net.y || y - reach > net.y + wide * BLOCKS || low > tall * FLOORS || high < 0 ) return;
			const i1 = to( Math.floor( ( x + reach - net.x ) / wide ) ), j1 = to( Math.floor( ( y + reach - net.y ) / wide ) ), h1 = Math.min( Math.floor( high / tall ), FLOORS - 1 );
			for ( let j = to( Math.floor( ( y - reach - net.y ) / wide ) ); j <= j1; j ++ ) for ( let i = to( Math.floor( ( x - reach - net.x ) / wide ) ); i <= i1; i ++ ) {

				const dx = Math.max( net.x + i * wide - x, x - net.x - ( i + 1 ) * wide, 0 ), dy = Math.max( net.y + j * wide - y, y - net.y - ( j + 1 ) * wide, 0 );
				if ( dx * dx + dy * dy > reach * reach ) continue;
				for ( let h = Math.max( Math.floor( low / tall ), 0 ); h <= h1; h ++ ) pairs.push( ( ( k * FLOORS + h ) * BLOCKS + j ) * BLOCKS + i, entry );

			}

		} );

	} );
	const { first, many, list } = sorted( places, pairs ), todo: number[] = [];
	for ( let k = 0, at = 0; k < NETS; k ++ ) for ( let h = 0; h < FLOORS; h ++ ) {

		const tall = nets[ k ].tall * BLOCK, sheets = layers.some( ( l ) => l.floor < ( h + 1 ) * tall && l.roof > h * tall ) ? layers.length : 0, wet = rain > h * tall ? showers : 0, airy = air > h * tall;
		for ( let j = 0; j < BLOCKS; j ++ ) for ( let i = 0; i < BLOCKS; i ++, at ++ ) if ( many[ at ] > 0 || sheets > 0 || wet > 0 || airy ) todo.push( i | j << 8 | h << 16 | k << 24 | ( airy ? 1 << 31 : 0 ), first[ at ], many[ at ], sheets | wet << 16 );

	}
	return { todo: Uint32Array.from( todo ), list, blocks: todo.length / 4 };

}

/** What a look asks for by the block it is in (swift.wgsl): for every block of every net where its clouds begin and how many, sheets and showers; then the clouds. */
export function placesOf( { todo, list }: { todo: Uint32Array; list: Uint32Array } ): Uint32Array<ArrayBuffer> {

	const heads = 2 * NETS * FLOORS * BLOCKS * BLOCKS, out = new Uint32Array( heads + list.length );
	for ( let i = 0; i < todo.length; i += 4 ) {

		const which = todo[ i ], at = 2 * ( ( ( ( which >>> 24 & 7 ) * FLOORS + ( which >>> 16 & 255 ) ) * BLOCKS + ( which >>> 8 & 255 ) ) * BLOCKS + ( which & 255 ) ), over = todo[ i + 3 ];
		out[ at ] = heads + todo[ i + 1 ];
		out[ at + 1 ] = todo[ i + 2 ] | ( over & 0xffff ) << 16 | ( over >>> 16 ) << 24;

	}
	out.set( list, heads );
	return out;

}

type V3 = readonly [ number, number, number ];
type Size = readonly [ number, number ];
/** A picture: from where, the way it looks, half its breadth and height at distance 1. */
export interface View { eye: V3; ahead: V3; right: V3; up: V3; size: Size }
/** The whole sky round a place: across, the way from east by north; down, the height from the horizon to straight up, finest at the horizon. */
export interface Round { eye: V3; round: true; size: Size; /** which way the camera looks, east by north: there a live one is as fine as the camera's own */ toward?: readonly [ number, number ] }
export const TILE = 32, STRETCHES = 32, FIRST = 250, MORE = 1.23;
/** How far beside a place its shade is looked for in the clouds' own shapes (look.wgsl), m: a cell or two of the finest net that holds it. */
const beside = ( far: number ) => 40 + 0.025 * far;
/** Where a stretch of distance begins, m. */
export const beginning = ( k: number ) => k === 0 ? 0 : FIRST * MORE ** ( k - 1 );
const stretchAt = ( far: number ) => far < FIRST ? 0 : Math.min( Math.floor( Math.log( far / FIRST ) / Math.log( MORE ) ) + 1, STRETCHES - 1 );
const dot = ( a: V3, b: V3 ) => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ];

/** A picture from a place, looking `way` ( degrees from east by north ) and `up`, so many degrees wide. */
export function viewOf( eye: V3, way: number, up: number, wide: number, size: Size ): View {

	const rad = Math.PI / 180, a = way * rad, e = up * rad, t = Math.tan( wide * rad / 2 ), h = t * size[ 1 ] / size[ 0 ];
	return {
		eye, size, ahead: [ Math.cos( e ) * Math.cos( a ), Math.cos( e ) * Math.sin( a ), Math.sin( e ) ], right: [ Math.sin( a ) * t, - Math.cos( a ) * t, 0 ],
		up: [ - Math.sin( e ) * Math.cos( a ) * h, - Math.sin( e ) * Math.sin( a ) * h, Math.cos( e ) * h ],
	};

}

/** A cloud as seen from the eye: which way it lies and how far off along the ground, how wide it is, and the heights of its foot and top over the eye's own level. */
interface Seen { px: number; py: number; reach: number; near: number; far: number; foot: number; top: number }
/** How a picture lays out the ways: the part of it that a cloud may take, from 0 to 1 across and down ( across it may go past 1 and begin again ), and how steep its ways are there. */
interface Frame { part( seen: Seen ): [ x0: number, x1: number, y0: number, y1: number ] | null; steep( u: number, v: number ): number; turns: boolean }

function frameOf( view: View | Round ): Frame {

	if ( 'round' in view ) return {
		turns: true, steep: ( _, v ) => Math.sin( 0.5 * Math.PI * v * v ),
		part: ( { px, py, reach, near, far, foot, top } ) => {

			if ( top <= 0 ) return null;
			const mid = ( Math.atan2( py, px ) / ( 2 * Math.PI ) + 1 ) % 1, half = near > 0 ? Math.asin( reach / ( near + reach ) ) / ( 2 * Math.PI ) : 0.5, down = ( e: number ) => Math.sqrt( Math.min( Math.max( e, 0 ) / ( 0.5 * Math.PI ), 1 ) );
			return [ mid - half, mid + half, down( Math.min( Math.atan2( foot, near ), Math.atan2( foot, far ) ) ), down( Math.atan2( top, near ) ) ];

		},
	};
	const { ahead, right, up } = view, rr = dot( right, right ), uu = dot( up, up );
	return {
		turns: false,
		steep: ( u, v ) => {

			const d = [ 0, 1, 2 ].map( ( q ) => ahead[ q ] + ( 2 * u - 1 ) * right[ q ] - ( 2 * v - 1 ) * up[ q ] );
			return d[ 2 ] / Math.hypot( ...d );

		},
		part: ( { px, py, reach, foot, top } ) => {

			let x0 = 1e9, x1 = - 1e9, y0 = 1e9, y1 = - 1e9, behind = 0;
			for ( let c = 0; c < 8; c ++ ) {

				const v: V3 = [ px + ( c & 1 ? reach : - reach ), py + ( c & 2 ? reach : - reach ), c & 4 ? top : foot ], deep = dot( v, ahead );
				if ( deep < 1 ) {

					behind ++;
					continue;

				}
				const u = 0.5 + 0.5 * dot( v, right ) / rr / deep, w = 0.5 - 0.5 * dot( v, up ) / uu / deep;
				x0 = Math.min( x0, u );
				x1 = Math.max( x1, u );
				y0 = Math.min( y0, w );
				y1 = Math.max( y1, w );

			}
			if ( behind === 8 ) return null;
			if ( behind > 0 ) return [ 0, 1, 0, 1 ];
			return x1 < 0 || x0 > 1 || y1 < 0 || y0 > 1 ? null : [ x0, x1, y0, y1 ];

		},
	};

}

/** For every tile of a picture and every stretch of distance in it: where its clouds begin in the list that follows and how many, sheets and showers. */
export function looksOf( view: View | Round, { spans, layers, rain, showers }: Above ): { list: Uint32Array<ArrayBuffer>; across: number; down: number } {

	const { eye, size } = view, across = Math.ceil( size[ 0 ] / TILE ), down = Math.ceil( size[ 1 ] / TILE ), tiles = across * down, pairs: number[] = [], frame = frameOf( view );
	spans.forEach( ( { entry, x, y, ...span } ) => {

		const px = x - eye[ 0 ], py = y - eye[ 1 ], r = Math.hypot( px, py ), more = beside( r + span.reach ), reach = span.reach + more, low = span.low - more, high = span.high + more, near = Math.max( r - reach, 0 ), far = r + reach, off = Math.hypot( x, y );
		const top = high - Math.max( off - reach, 0 ) ** 2 * BEND - eye[ 2 ], foot = low - ( off + reach ) ** 2 * BEND - eye[ 2 ], part = frame.part( { px, py, reach, near, far, foot, top } );
		if ( ! part ) return;
		const from = stretchAt( Math.hypot( near, Math.max( foot, - top, 0 ) ) ), to = stretchAt( Math.hypot( far, Math.max( Math.abs( top ), Math.abs( foot ) ) ) );
		const tile = ( u: number, long: number ) => Math.floor( u * long / TILE ), inside = ( k: number, many: number ) => Math.min( Math.max( k, 0 ), many - 1 );
		const [ x0, x1, y0, y1 ] = part, i0 = frame.turns ? tile( x0, size[ 0 ] ) : inside( tile( x0, size[ 0 ] ), across ), i1 = frame.turns ? Math.min( tile( x1, size[ 0 ] ), i0 + across - 1 ) : inside( tile( x1, size[ 0 ] ), across );
		for ( let j = inside( tile( y0, size[ 1 ] ), down ), j1 = inside( tile( y1, size[ 1 ] ), down ); j <= j1; j ++ ) for ( let i = i0; i <= i1; i ++ ) for ( let k = from; k <= to; k ++ ) pairs.push( ( j * across + ( i + across ) % across ) * STRETCHES + k, entry );

	} );
	const places = tiles * STRETCHES, { first, many, list } = sorted( places, pairs ), out = new Uint32Array( places * 2 + list.length );
	for ( let j = 0; j < down; j ++ ) for ( let i = 0; i < across; i ++ ) {

		// how steeply the ways of a tile go up, from its corners and its middle, and a little more
		let low = 9, high = - 9;
		for ( let c = 0; c < 9; c ++ ) {

			const e = frame.steep( Math.min( ( i + ( c % 3 ) / 2 ) * TILE / size[ 0 ], 1 ), Math.min( ( j + Math.floor( c / 3 ) / 2 ) * TILE / size[ 1 ], 1 ) );
			low = Math.min( low, e - 0.004 );
			high = Math.max( high, e + 0.004 );

		}
		for ( let k = 0; k < STRETCHES; k ++ ) {

			const at = ( j * across + i ) * STRETCHES + k, a = beginning( k ), b = beginning( k + 1 ), rises = [ [ a, low ], [ a, high ], [ b, low ], [ b, high ] ].map( ( [ t, e ] ) => eye[ 2 ] + t * e + t * t * Math.max( 1 - e * e, 0 ) * BEND ), more = beside( b ), floor = Math.min( ...rises ) - more, roof = Math.max( ...rises ) + more;
			const sheets = layers.some( ( l ) => l.floor < roof && l.roof > floor ) ? layers.length : 0, wet = rain > floor ? showers : 0;
			out[ 2 * at ] = first[ at ] + places * 2;
			out[ 2 * at + 1 ] = many[ at ] | sheets << 16 | wet << 24;

		}

	}
	out.set( list, places * 2 );
	return { list: out, across, down };

}
