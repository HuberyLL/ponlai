// A map: a made-up land and its places, some of them known, and the way to the one that is chosen.
import type { Interface } from '../../packages/ui/index.ts';
import { choice, not, page, rim, say, thing, when, words, type Land, type Option } from '../../packages/ui/sentences.ts';
import type { Show } from './Show.ts';

type At = readonly [ number, number ];
interface Spot { name: string; picture: string; at: At; kind: string; about: string; /** what can be had there */ has: readonly string[] }
const P = ( name: string, picture: string, at: At, kind: string, about: string, ...has: string[] ): Spot => ( { name, picture, at, kind, about, has } );
// (the ones that matter most come first: they keep their names when there is not room for all)
const SPOTS = {
	camp: P( '营地', 'build', [ 1190, 1190 ], '住处', '火塘还热着，床铺在东边的棚子里。', 'log', 'satiety' ), dock: P( '码头', 'boat', [ 520, 1020 ], '港口', '退潮时船靠不了岸，等水涨上来再走。', 'fish', 'boat' ), village: P( '鱼村', 'fish', [ 1960, 1420 ], '村子', '七八户人家，屋顶上都晒着鱼。', 'fish', 'rope', 'robe' ),
	peak: P( '观海石', 'scan', [ 1490, 480 ], '高处', '全岛最高的地方。晴天能看见对面的鸟岛。', 'feather' ), quarry: P( '石场', 'stone', [ 1650, 1130 ], '采石', '石头一层一层的，好开。', 'stone', 'fuel' ), shop: P( '老邢的铺子', 'gourd', [ 800, 1330 ], '买卖', '什么都收，什么都卖，就是不赊账。', 'gourd', 'robe', 'sword' ),
	grove: P( '竹林', 'bamboo', [ 850, 850 ], '林子', '竹子长得密，风一来满山都响。', 'bamboo', 'sprout' ), spring: P( '热泉', 'hot', [ 1210, 640 ], '泉水', '冬天鸟都到这里来。泡一会儿，伤好得快。', 'drop', 'hot' ), fall: P( '白水瀑', 'drop', [ 1300, 930 ], '瀑布', '水后面有条窄路，过得去一个人。', 'drop', 'stone' ),
	cave: P( '萤洞', 'mushroom', [ 2040, 860 ], '洞穴', '白天进去也得点灯。洞壁上的蘑菇自己会亮。', 'mushroom', 'pearl' ), light: P( '旧灯塔', 'sun', [ 2380, 1090 ], '高处', '灯早就灭了，守灯的人也不在了。', 'record' ), wreck: P( '沉船', 'boat', [ 2640, 1600 ], '残骸', '听阿沅说的，她没敢下去看。', 'log', 'pearl' ), birds: P( '鸟岛', 'feather', [ 2720, 520 ], '小岛', '只有鸟，和鸟蛋。得坐船去。', 'feather' ),
} satisfies Record<string, Spot>;
type Id = keyof typeof SPOTS;
const ROADS: readonly ( readonly [ Id, Id ] )[] = [ [ 'camp', 'shop' ], [ 'shop', 'dock' ], [ 'camp', 'fall' ], [ 'fall', 'grove' ], [ 'grove', 'dock' ], [ 'fall', 'spring' ], [ 'spring', 'peak' ], [ 'camp', 'quarry' ], [ 'quarry', 'village' ], [ 'quarry', 'cave' ], [ 'village', 'light' ] ], LANES: typeof ROADS = [ [ 'light', 'birds' ], [ 'village', 'wreck' ] ];

const hash = ( i: number, j: number ) => { let h = Math.imul( i, 0x27d4eb2d ) ^ Math.imul( j, 0x165667b1 ) ^ 0x3c6ef372; h = Math.imul( h ^ ( h >>> 15 ), 0x85ebca6b ); return ( ( h ^ ( h >>> 13 ) ) >>> 0 ) / 4294967296; };
const noise = ( x: number, y: number ) => { const i = Math.floor( x ), j = Math.floor( y ), s = ( t: number ) => t * t * ( 3 - 2 * t ), u = s( x - i ), v = s( y - j ); return ( hash( i, j ) * ( 1 - u ) + hash( i + 1, j ) * u ) * ( 1 - v ) + ( hash( i, j + 1 ) * ( 1 - u ) + hash( i + 1, j + 1 ) * u ) * v; };
const rough = ( x: number, y: number ) => noise( x, y ) * 0.48 + noise( x * 2.1 + 7, y * 2.1 ) * 0.28 + noise( x * 4.3, y * 4.3 + 3 ) * 0.16 + noise( x * 9.1, y * 9.1 ) * 0.08 - 0.5;
/** mountains: sharp along their tops, and rougher the higher they stand */
const crags = ( x: number, y: number, turns: number ) => { let t = 0, a = 1, last = 1, n = 0; for ( let i = 0; i < turns; i ++ ) { let v = 1 - Math.abs( 2 * noise( x + 11 * i, y + 5 * i ) - 1 ); v = v * v * Math.min( 1, last * 1.7 ); t += v * a; n += a; last = v; a *= 0.5; [ x, y ] = [ x * 1.62 + y * 1.28, y * 1.62 - x * 1.28 ]; } return t / n; };
const over = ( a: number, b: number, x: number ) => { const t = Math.min( 1, Math.max( 0, ( x - a ) / ( b - a ) ) ); return t * t * ( 3 - 2 * t ); };

/** a road from one place to another, bending as the ground makes it, a point about every 34 metres */
function road( a: At, b: At ): number[] {

	const dx = b[ 0 ] - a[ 0 ], dy = b[ 1 ] - a[ 1 ], long = Math.hypot( dx, dy ), n = Math.max( 3, Math.round( long / 34 ) ), out: number[] = [], bend = ( hash( a[ 0 ], b[ 1 ] ) - 0.5 ) * long * 0.34, turn = ( hash( a[ 1 ], b[ 0 ] ) - 0.5 ) * long * 0.2;
	for ( let i = 0; i <= n; i ++ ) { const t = i / n, off = Math.sin( Math.PI * t ) * bend + Math.sin( 2 * Math.PI * t ) * turn; out.push( a[ 0 ] + dx * t - dy / long * off, a[ 1 ] + dy * t + dx / long * off ); }
	return out;

}

export function atlas(): Show {

	const isles = [ [ 1330, 1030, 1050, 620 ], [ 2060, 1130, 470, 400 ], [ 2730, 510, 250, 170 ], [ 2640, 1620, 240, 130 ], [ 420, 1640, 170, 100 ], [ 330, 420, 120, 70 ] ], bay = [ 1420, 1760, 300, 330 ], ridge = [ [ 980, 600 ], [ 1240, 500 ], [ 1500, 520 ], [ 1720, 700 ], [ 1960, 740 ], [ 2140, 940 ] ];
	const off = ( x: number, y: number, [ cx, cy, rx, ry ]: readonly number[] ) => 1 - Math.hypot( ( x - cx ) / rx, ( y - cy ) / ry );
	const ground = ( x: number, y: number ) => {

		const shore = Math.min( Math.max( ...isles.map( ( i ) => off( x, y, i ) ) ), - off( x, y, bay ) ) + rough( x / 230, y / 230 ) * 0.95;
		if ( shore <= 0 ) return shore * 60;
		let near = 1e9;
		for ( let i = 0; i + 1 < ridge.length; i ++ ) { const [ ax, ay ] = ridge[ i ], [ bx, by ] = ridge[ i + 1 ], t = Math.min( 1, Math.max( 0, ( ( x - ax ) * ( bx - ax ) + ( y - ay ) * ( by - ay ) ) / ( ( bx - ax ) ** 2 + ( by - ay ) ** 2 ) ) ); near = Math.min( near, Math.hypot( x - ax - ( bx - ax ) * t, y - ay - ( by - ay ) * t ) ); }
		const up = Math.exp( - ( ( near / 235 ) ** 2 ) ), wx = x + rough( x / 140, y / 140 ) * 90, wy = y + rough( x / 140 + 9, y / 140 ) * 90;
		return shore * 46 + over( 0, 0.3, shore ) * ( up * ( 90 + 520 * crags( wx / 330, wy / 330, 6 ) ) + ( 1 - up ) * 46 * crags( wx / 260 + 4, wy / 260, 5 ) );

	};
	const roads = ROADS.map( ( [ a, b ] ) => road( SPOTS[ a ].at, SPOTS[ b ].at ) ), been: readonly ( readonly [ number, number, number ] )[] = [ [ 1190, 1190, 560 ], [ 640, 1120, 520 ], [ 1040, 800, 480 ], [ 1380, 700, 420 ], [ 1650, 1150, 380 ], [ 1960, 1420, 260 ], [ 2640, 1600, 230 ] ];
	const land: Land = {
		wide: 3000, high: 1900, ground, paths: roads,
		wood: ( x, y ) => over( - 0.02, 0.16, rough( x / 330 + 3, y / 330 + 8 ) ) * ( 1 - over( 130, 240, ground( x, y ) ) ) * ( Object.values( SPOTS ).every( ( s ) => Math.hypot( s.at[ 0 ] - x, s.at[ 1 ] - y ) > 60 ) ? 1 : 0 ),
		streams: [ [ 1290, 700, 1330, 800, 1300, 930, 1370, 1060, 1330, 1240, 1400, 1370, 1410, 1500 ], [ 1040, 640, 930, 740, 760, 760, 600, 850, 420, 860 ] ],
		known: ( x, y ) => Math.max( ...been.map( ( [ bx, by, r ] ) => 1 - Math.hypot( x - bx, y - by ) / r + 0.35 + rough( x / 120, y / 120 ) * 0.3 ) ),
		here: () => [ me.x, me.y, me.turn ], way: () => way,
	};
	const me = { x: 1120, y: 1236, turn: 2.8 };
	let open = false, goal: Id | null = null, at: Id = 'camp', way: number[] | null = null, ui: Interface | null = null;
	/** along the roads, by as few of them as can be */
	const lead = ( to: Id ): number[] => {

		const from = new Map<Id, Id | null>( [ [ 'camp', null ] ] ), next: Id[] = [ 'camp' ], links = [ ...ROADS, ...LANES ];
		for ( let k = next.shift(); k; k = next.shift() ) for ( const [ a, b ] of links ) { const o = a === k ? b : b === k ? a : null; if ( o && ! from.has( o ) ) { from.set( o, k ); next.push( o ); } }
		const out: number[] = [];
		for ( let k: Id = to, p = from.get( k ); p; k = p, p = from.get( k ) ) { const ahead = links.some( ( [ a, b ] ) => a === p && b === k ), r = road( SPOTS[ ahead ? p : k ].at, SPOTS[ ahead ? k : p ].at ), q: number[] = []; for ( let i = 0; i < r.length; i += 2 ) q.push( ...r.slice( ahead ? i : r.length - 2 - i, ( ahead ? i : r.length - 2 - i ) + 2 ) ); out.unshift( ...q ); }
		return [ me.x, me.y, ...out ];

	};
	const places = choice( Object.entries( SPOTS ).map( ( [ id, s ] ): Option => ( { id, name: s.name, picture: s.picture, at: s.at } ) ), () => goal, ( id ) => { goal = goal === id ? null : id as Id; way = goal && lead( goal ); }, { land } );
	const spot = ( id: string ) => () => ui?.stands( id ) ?? [ 700, 450 ] as const, there = when( () => open ), far = () => { const w = lead( at ); let d = 0; for ( let i = 2; i < w.length; i += 2 ) d += Math.hypot( w[ i ] - w[ i - 2 ], w[ i + 1 ] - w[ i - 1 ] ); return Math.round( d / 10 ) * 10; };
	const had = ( i: number ) => thing( '', () => ( SPOTS[ at ].has as readonly string[] )[ i ] ?? '' ), turn = ( from: number, many: number, d: number ): Show[ 'script' ] => Array.from( { length: many }, ( _, i ) => [ from + i * 0.05, ( u ) => { u.wheel( d ); } ] );

	return {
		back: 'night', frames: 264, eye: 0,
		sayings: [
			say( places, there, page( 'whole' ) ),
			say( words( '舆图', 'title' ), there, page( 'head' ) ),
			say( [ words( () => SPOTS[ at ].name, 'name' ), words( () => `${ SPOTS[ at ].kind }　${ far() } 米`, 'aside' ), words( () => SPOTS[ at ].about ) ], there, page( 'right' ) ),
			say( [ had( 0 ), had( 1 ), had( 2 ) ], there, page( 'right' ) ),
			say( words( () => goal === at ? '正往这里走' : '', 'aside' ), there, page( 'right' ) ),
			say( thing( '舆图', 'scroll', { key: 'M' } ), not( there ), rim( 'bottom-right' ) ),
		],
		script: [
			[ 0.6, () => { open = true; } ], [ 4.2, ( u ) => { u.press(); u.release(); } ], ...turn( 6, 12, - 60 ), [ 7.6, ( u ) => { u.press(); } ], [ 8.9, ( u ) => { u.release(); } ], ...turn( 9.8, 14, 70 ), [ 12, () => { open = false; } ],
		],
		path: [ [ 0, () => [ 900, 640 ] ], [ 2.2, () => [ 900, 640 ] ], [ 2.9, spot( 'spring' ) ], [ 3.3, spot( 'spring' ) ], [ 4, spot( 'village' ) ], [ 5, spot( 'village' ) ], [ 5.8, () => [ 520, 470 ] ], [ 7.5, () => [ 520, 470 ] ], [ 8.7, () => [ 860, 330 ] ], [ 9.6, () => [ 640, 450 ] ], [ 13, () => [ 640, 450 ] ] ],
		step( _t, _dt, u ) {

			ui = u;
			const id = u.over( places );
			if ( id ) at = id as Id;

		},
		press( key ) { if ( key === 'm' || key === 'Escape' || key === 'Tab' ) open = key === 'Escape' ? false : ! open; },
	};

}
