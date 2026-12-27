// What medieval Europe built and finished with earth and lime: daub on woven hazel, lime on rubble washed in
// earth colours, plaster combed and modelled in patterns, walls of cob, and the painted plaster of churches.
//
// Rods in a wall are 15 to 25 mm thick, the staves they are woven round 300 mm apart, and the daub covers them
// by an inch; a lift of cob is no higher than 0.6 m, on a foot of stone; the stones that a painter draws on a
// plastered wall are about 0.36 by 0.18 m, their joints in two lines of red.
import type { MasonryBlock as Block, Cane, Carved, PlasterCoat as Coat, Colour, Paint, PartMaterial, Point, DrawnStroke as Stroke, Structure, Timber, BuildingVec as Vec } from '../../../../packages/render/building.ts';
import { arc, disc, growCane, growCoat, laid, ringed } from '../../../../packages/render/building.ts';
import { noise3 } from '../../../../packages/render/data.ts';
import { COMMON } from '../Common.ts';
import { type Plane, type Sample, X, Y, Z, bedded, block, carved, jog, spot, standing, timber } from '../Laying.ts';
import { type Mineral, OAK, WASH, washed } from '../Making.ts';
import { DAUB, EUROPE_WOODS, rinceau, trail } from './Woods.ts';

const { rubble, mortar, lime, mudBrick } = COMMON, plain = COMMON.materials.lime as Mineral, bark = COMMON.materials.cane as Extract<PartMaterial, { kind: 'rind' }>;

const MATERIALS: Record<string, PartMaterial> = {
	oak: OAK[ 0 ], oakEnd: OAK[ 1 ], stone: COMMON.materials.stone, lime: plain, wash: WASH,
	earth: { ...COMMON.materials.earth as Mineral, weathering: { ...( COMMON.materials.earth as Mineral ).weathering, moss: 0.4 } },
	// hazel with its bark on, cut in winter
	hazel: { ...bark, gloss: 0.7, shine: 0.3, ages: [ [ 0.46, 0.33, 0.2 ], [ 0.34, 0.235, 0.14 ], [ 0.235, 0.16, 0.105 ], [ 0.165, 0.118, 0.082 ], [ 0.105, 0.078, 0.057 ], [ 0.035, 0.026, 0.02 ] ] },
	// colours laid on wet lime: they are in it, not on it
	fresco: { ...plain, shine: 0.14, grain: { ...plain.grain, shade: 0.12 }, weathering: { ...plain.weathering, grime: { colour: [ 0.3, 0.25, 0.18 ], open: 0.05, low: 0.4 }, lichen: { ...plain.weathering.lichen, share: 0 }, moss: 0.3 } },
};

const chance = ( k: number, own = 0 ): number => { const v = Math.sin( ( k + 1 ) * 127.1 + own * 311.7 ) * 43758.5453; return v - Math.floor( v ); };
/** Stones as they came from the field, the flattest side of each outward, in rows that are only half level. `name`: the wall's own, for every stone is a part by itself. */
function fieldWall( s: Structure, p: Plane, name: string, stone: Omit<Carved, 'form'>, wide: number, rows: readonly number[] ): void {

	let b = 0, count = 0;
	for ( const high of rows ) {

		for ( let a = - wide / 2; a < wide / 2 - 0.03; ) {

			const left = wide / 2 - a, long = left < 0.2 ? left : Math.min( left - 0.07, high * ( 0.9 + 1.5 * s.rng() ) ), w = long / 2 - 0.007, h = high / 2 - 0.007, thick = 0.13;
			// (eight points about it, none where a square would have it)
			const line = ( [ [ - 1, - 0.55 ], [ - 0.6, - 1 ], [ 0.6, - 1 ], [ 1, - 0.55 ], [ 1, 0.55 ], [ 0.6, 1 ], [ - 0.6, 1 ], [ - 1, 0.55 ] ] as const ).map( ( [ x, y ] ): Point => [ x * w * ( 1 - 0.16 * s.rng() ), y * h * ( 1 - 0.18 * s.rng() ) ] );
			s.place( carved( s, `${ name } ${ count ++ }`, { ...stone, form: { kind: 'sawn', thick, line } }, 1 ), spot( p, a + long / 2, b + high / 2 + jog( s, 0.004 ), - thick / 2 + jog( s, 0.007 ) ), [ p.along[ 0 ] + jog( s, 0.05 ) * p.out[ 0 ], jog( s, 0.05 ), p.along[ 2 ] + jog( s, 0.05 ) * p.out[ 2 ] ], p.up, { older: jog( s, 0.25 ) } );
			a += long;

		}
		b += high;

	}

}
const post = ( wide: number, deep: number ): Timber => ( { ...EUROPE_WOODS.frame.beam, size: [ 1, deep, wide ] } );

// ---- daub on hazel

const WATTLE = {
	// (trodden with more straw than the last coat has, and thick enough to hide the rods)
	daub: { ...DAUB, thick: 0.042, waves: { length: 0.2, high: 0.009 }, off: { piece: 0.085, share: 0.1, length: 0.4, ragged: 0.008 }, edge: 0.007, cracks: { size: 0.13, wide: 0.003, deep: 0.01, share: 0.5, even: 0.05 }, straw: { ...DAUB.straw!, per: 8000 }, torn: { ...mudBrick.torn, dishes: [ { size: 0.024, deep: 0.004, worn: 1 }, { size: 0.009, deep: 0.0016, worn: 1 } ] }, layers: [ { ...DAUB.layers![ 0 ], off: { share: 0.2, flake: 0.026, length: 0.34, ragged: 0.85, rubbed: 0.3 } } ], fine: 0.0016 } as Coat,
	// what was pressed through from within shows between the rods
	within: { ...mortar, surface: 'earth', size: [ 1, 1, 0.05 ], face: { dishes: [ { size: 0.03, deep: 0.007, worn: 1 }, { size: 0.012, deep: 0.002, worn: 1 } ], grain: { length: 0.03, high: 0.003, fall: 0.6, least: 0.002 } }, skin: { ...mudBrick.skin, beds: [ [ 0.3, 0.215, 0.14 ], [ 0.26, 0.185, 0.12 ], [ 0.34, 0.25, 0.165 ] ] }, straw: { ...DAUB.straw!, per: 5000 } } as Block,
	rod: { ...COMMON.cane, surface: 'hazel', oval: 0.05, joints: { every: [ 0.08, 0.22 ], high: 0.0007 }, skin: { share: 0.8, long: 0.16, wide: 0.012, thick: 0.0005 }, wood: [ 0.05, 0.25 ], bark: [ 0.35, 0.85 ], fine: 0.003 } as Cane,
	stave: { ...EUROPE_WOODS.joint.block, size: [ 1, 0.018, 0.052 ], stem: { ...EUROPE_WOODS.frame.beam.stem, radius: 0.3 }, heart: { up: [ - 0.015, 0.015 ], across: [ 0.09, 0.16 ] }, broad: { kind: 'split', long: 0.2, wide: 0.013, high: 0.0014 }, narrow: { kind: 'split', long: 0.2, wide: 0.01, high: 0.001 }, bowed: 0.004, wound: 0.05, edge: [ 0.0012, 0.004 ] } as Timber,
	post: post( 0.18, 0.15 ), rail: post( 0.2, 0.155 ),
};
/** Rods woven round split staves, each going before one and behind the next, their ends sprung against the posts. */
function wattle( s: Structure, p: Plane, { rod, stave }: Pick<typeof WATTLE, 'rod' | 'stave'>, wide: number, high: number, staves: number ): void {

	const step = wide / staves;
	for ( let i = 0; i < staves; i ++ ) s.place( timber( s, 'stave', stave, 6, high + 0.03 ), spot( p, ( i + 0.5 ) * step - wide / 2 + jog( s, 0.012 ), high / 2 ), [ jog( s, 0.012 ), 1, 0 ], Z, { older: jog( s, 0.1 ) } );
	for ( let k = 0, b = 0.012; b < high - 0.008; k ++ ) {

		const r = 0.0072 + 0.004 * Math.round( 3 * s.rng() ) / 3, out = 0.009 + r, own = Math.floor( 6 * s.rng() ), m = Math.round( wide / step * 6 ), line = Array.from( { length: m + 1 }, ( _, i ): Vec => { const x = ( i / m - 0.5 ) * ( wide + 0.012 ), t = x / step + staves / 2 - 0.5; return [ x, 0.005 * Math.sin( 5.3 * x + 2 * own ) + 0.0025 * Math.sin( 17 * x + own ), out * Math.tanh( 1.9 * Math.cos( Math.PI * ( t + k ) ) ) / 0.95 ]; } );
		s.place( s.kind( 'rod', [ k % 2, own, r ], 1000, ( mesh, seed ) => growCane( mesh, { ...rod, radius: [ 0.8 * r, 1.05 * r ] }, line, r, seed ) ), spot( p, 0, b ), [ 1, jog( s, 0.005 ), 0 ], Y, { older: jog( s, 0.18 ) } );
		b += 1.95 * r + 0.004 * s.rng();

	}

}

// ---- lime on rubble

/** Lime laid on by hand over a wall of rubble, so that the wall swells under it, and washed with an earth. */
const rendered = ( colours: readonly Colour[], under: readonly Colour[], tones: Parameters<typeof washed>[ 2 ] ): Coat => {

	const w = washed( colours, under, tones );
	return { ...w, layers: w.layers!.map( ( l ) => ( { ...l, off: { ...l.off, flake: 0.016, length: 0.75, ragged: 0.6, rubbed: 0.12 } } ) ), thick: 0.014, waves: { length: 0.3, high: 0.0085 }, off: { piece: 0.03, share: 0.03, length: 0.4, ragged: 0.006 }, skim: { thick: 0.0008, back: 0.008, share: 0.16 }, edge: 0.006, marks: [ { kind: 'swept', on: [ 'top' ], wide: 0.13, long: 0.42, high: 0.0003, lines: { apart: 0.0036, deep: 0.00025 } } ], cracks: { size: 0.36, wide: 0.0011, deep: 0.003, share: 0.28, even: 0.08 }, face: { ...w.face, grain: { length: 0.08, high: 0.0011, fall: 0.75, least: 0.002 } }, fine: 0.0014 };

};
const RENDERS = [
	rendered( [ [ 0.52, 0.355, 0.175 ], [ 0.48, 0.32, 0.15 ], [ 0.56, 0.4, 0.215 ] ], [ [ 0.62, 0.5, 0.35 ], [ 0.56, 0.44, 0.3 ] ], { pale: [ [ 0.6, 0.46, 0.28 ], [ 0.64, 0.525, 0.36 ] ], dark: [ [ 0.36, 0.245, 0.125 ], [ 0.24, 0.175, 0.105 ] ], gone: 0.03 } ),
	rendered( [ [ 0.53, 0.335, 0.25 ], [ 0.49, 0.3, 0.22 ], [ 0.57, 0.38, 0.295 ] ], [ [ 0.62, 0.5, 0.38 ], [ 0.56, 0.44, 0.32 ] ], { pale: [ [ 0.6, 0.435, 0.345 ], [ 0.64, 0.505, 0.42 ] ], dark: [ [ 0.37, 0.225, 0.165 ], [ 0.24, 0.165, 0.13 ] ], gone: 0.03 } ),
	rendered( [ [ 0.74, 0.7, 0.61 ], [ 0.7, 0.655, 0.56 ], [ 0.77, 0.735, 0.655 ] ], [ [ 0.6, 0.51, 0.39 ], [ 0.54, 0.45, 0.34 ] ], { pale: [ [ 0.78, 0.755, 0.69 ], [ 0.8, 0.78, 0.73 ] ], dark: [ [ 0.5, 0.45, 0.36 ], [ 0.33, 0.3, 0.24 ] ], gone: 0.03 } ),
] as const;
const RENDER = {
	coats: RENDERS,
	// a hole made good with lime and never washed; it lies a little lower than what is round it ( in small pieces, or its rim would show each of them )
	mend: { ...lime, thick: 0.0125, waves: { length: 0.27, high: 0.003 }, off: { piece: 0.006, share: 0, length: 0.3, ragged: 0.004 }, skim: { thick: 0.0004, back: 0.0015, share: 0 }, edge: 0.006, cracks: { size: 0.2, wide: 0.0009, deep: 0.002, share: 0.3, even: 0.07 }, marks: [ { kind: 'swept', on: [ 'top' ], wide: 0.09, long: 0.22, high: 0.0005, lines: { apart: 0.003, deep: 0.0003 } } ], skin: { ...lime.skin, beds: [ [ 0.5, 0.435, 0.335 ], [ 0.47, 0.405, 0.31 ], [ 0.53, 0.465, 0.365 ] ], drift: [ 0.12, 0.12 ] }, fine: 0.0014 } as Coat,
	stone: { ...rubble, edge: 0.013, chips: { per: 6, deep: [ 0.003, 0.014 ], long: [ 3, 7 ] }, skin: { ...rubble.skin, beds: [ [ 0.4, 0.365, 0.295 ], [ 0.33, 0.3, 0.245 ], [ 0.44, 0.39, 0.3 ], [ 0.36, 0.285, 0.195 ] ], differ: 0.2 }, fine: 0.003 } as Omit<Carved, 'form'>, mortar: { ...mortar, size: [ 1, 1, 0.09 ] } as Block,
};

// ---- patterns in plaster

/** Lines of a comb across a field `a` to either side of 0, along x. */
const combed = ( a: number, b: number, apart: number, own: number ): Stroke[] => Array.from( { length: Math.floor( 2 * b / apart ) }, ( _, k ): Stroke => { const y = ( k + 0.5 ) * apart - Math.floor( 2 * b / apart ) * apart / 2, lift = 0.0035 * Math.sin( 2.1 * own ); return { line: [ - 1, - 0.5, 0, 0.5, 1 ].map( ( t, i ): Point => [ t * a * ( 0.96 + 0.05 * chance( k, own + i ) ), y + lift * ( 1 - t * t ) + 0.0008 * Math.sin( 3 * t + own ) ] ), wide: [ 0.0014, 0.0024, 0.0026, 0.0024, 0.0012 ], high: 0.0026, cut: true, swell: 'round' }; } );
const PARGET = ( () => {

	const wide = 1.44, high = 1.1, frieze = 0.27, gap = 0.055, w = ( wide - 3 * gap ) / 2, h = high - frieze - 2 * gap - 0.02, y0 = - high / 2 + gap + h / 2, fields = [ - ( w + gap ) / 2, ( w + gap ) / 2 ] as const, band = high / 2 - frieze / 2 - 0.004;
	const rect = ( x: number, y: number, a: number, b: number ): Point[] => [ [ x - a, y - b ], [ x + a, y - b ], [ x + a, y + b ], [ x - a, y + b ] ], line = ( x: number, y: number, a: number, b: number ): Point[] => { const r = rect( x, y, a, b ); return [ ...r, r[ 0 ] ]; };
	const strokes: Stroke[] = fields.map( ( x ): Stroke => ( { line: rect( x, y0, w / 2, h / 2 ), straight: true, filled: true, high: 0.0065, over: 0.005, cut: true, swell: 'flat' } ) );
	// on the left the comb went by squares, along and across; on the right in fans, one row over the next
	const nx = 4, ny = 5, a = w / nx / 2, b = h / ny / 2;
	for ( let j = 0; j < ny; j ++ ) for ( let i = 0; i < nx; i ++ ) { const turned = ( i + j ) % 2 === 1; strokes.push( ...laid( turned ? combed( b * 0.95, a * 0.95, 0.0095, 3 * i + j ) : combed( a * 0.95, b * 0.95, 0.0095, 3 * i + j ), { at: [ fields[ 0 ] + ( 2 * i + 1 - nx ) * a, y0 + ( 2 * j + 1 - ny ) * b ], turn: turned ? Math.PI / 2 : 0 } ) ); }
	const R = w / 6, up = 0.52 * R, inside = ( [ x, y ]: Point ) => Math.abs( x - fields[ 1 ] ) < w / 2 - 0.008 && Math.abs( y - y0 ) < h / 2 - 0.008;
	for ( let j = - 2; j * up < h; j ++ ) for ( let i = - 1; i <= 3; i ++ ) {

		const cx = fields[ 1 ] - w / 2 + ( 2 * i + 1 + ( j % 2 ? 1 : 0 ) ) * R, cy = y0 - h / 2 + j * up;
		// (what the fans of the rows below cover was never drawn)
		const covered = ( [ x, y ]: Point ) => Math.hypot( x - cx, y - cy + 2 * up ) < 1.02 * R || [ - 1, 1 ].some( ( e ) => Math.hypot( x - cx - e * R, y - cy + up ) < 1.02 * R );
		for ( let k = 0; k < 6; k ++ ) {

			const r = R * ( 0.96 - 0.105 * k );
			let run: Point[] = [];
			const close = () => {

				if ( run.length > 2 ) strokes.push( { line: run, wide: 0.0025, high: 0.0027, cut: true, swell: 'round' } );
				run = [];

			};
			for ( const p of arc( cx, cy, r, 0.02, Math.PI - 0.02, 34 ) ) if ( covered( p ) || ! inside( p ) ) close(); else run.push( p );
			close();

		}

	}
	// a cord round each field, two mouldings along the frieze, a vine modelled between them
	for ( const x of fields ) strokes.push( { line: line( x, y0, w / 2 + 0.008, h / 2 + 0.008 ), straight: true, wide: 0.0052, high: 0.004 } );
	for ( const e of [ 1, - 1 ] ) strokes.push( { line: [ [ - 1, band + e * 0.113 ], [ 1, band + e * 0.113 ] ], straight: true, wide: 0.0088, high: 0.0095 }, { line: [ [ - 1, band + e * 0.0985 ], [ 1, band + e * 0.0985 ] ], straight: true, wide: 0.0042, high: 0.0045 } );
	const wave = 0.36;
	for ( let k = - 2; k <= 2; k ++ ) strokes.push( ...laid( trail( wave, 0.083, { high: 0.0125, wide: 0.0058 } ), { at: [ k * wave, band ] } ) );
	return {
		wide, high, plaster: {
			surface: 'lime', form: { kind: 'box', size: [ wide, high, 0.034 ] }, carved: [ { on: 'front', of: strokes } ], edge: 0.003, wears: 0.25, warped: { length: 0.3, high: 0.003 },
			face: { grain: { length: 0.07, high: 0.0012, fall: 0.8, least: 0.002 }, pits: [ { every: 0.022, radius: [ 0.0006, 0.002 ], deep: 0.5, share: 0.2, crowd: 0.09 } ] }, torn: lime.torn, marks: [ { kind: 'swept', on: [ 'sides' ], wide: 0.08, long: 0.24, high: 0.0004, lines: { apart: 0.003, deep: 0.0003 } } ], cracks: { size: 0.24, wide: 0.0008, deep: 0.002, share: 0.24, even: 0.08 },
			skin: { ...lime.skin, beds: [ [ 0.56, 0.48, 0.36 ], [ 0.52, 0.44, 0.32 ] ], coats: [] }, fresh: { colour: [ 0.5, 0.42, 0.31 ], share: 0.7 },
			// (limed so often that its edges have gone round and its hollows shallow)
			layers: [ { thick: 0.0012, levels: 0.35, off: { share: 0.07, flake: 0.014, length: 0.24, ragged: 0.85, rubbed: 0.5 }, skin: { ...lime.skin, beds: [ [ 0.72, 0.665, 0.55 ], [ 0.68, 0.62, 0.5 ], [ 0.755, 0.71, 0.605 ] ], drift: [ 0.2, 0.07 ], grime: { colour: [ 0.33, 0.27, 0.19 ], most: 0.6, from: 0.12 }, coats: [ { colour: [ [ 0.55, 0.47, 0.35 ], [ 0.47, 0.39, 0.28 ] ], share: 0.28, cover: 0.42, length: 0.16, roughness: 0.94 }, { colour: [ [ 0.38, 0.33, 0.25 ], [ 0.3, 0.26, 0.195 ] ], share: 0.2, cover: 0.45, length: 0.05, streak: 6, gather: [ 0.3, 0.7 ], roughness: 0.94 } ] } } ], fine: 0.0013,
		} as Carved,
		post: post( 0.17, 0.14 ), rail: post( 0.18, 0.15 ),
	};

} )();

// ---- a wall of cob

const COB = ( () => {

	const long = 2.0, deep = 0.52, high = 1.02, R = 0.245, x0 = - long / 2, x1 = long / 2;
	// (seen from above: its section stands along z and y of the part, that grows upward)
	const near = arc( - R, - x1 + R, R, 0, - Math.PI / 2, 7 ), far = arc( - deep + R, - x1 + R, R, - Math.PI / 2, - Math.PI, 7 );
	// (a point given twice where the round begins and ends, or the long straight would swing out over it)
	const plan: Point[] = [ [ - deep, - x0 ], [ - deep, - x0 ], [ 0, - x0 ], [ 0, - x0 ], near[ 0 ], ...near, near[ near.length - 1 ], far[ 0 ], ...far, far[ far.length - 1 ] ];
	const wander = ( up: number, own: number ): Point[] => Array.from( { length: 21 }, ( _, k ): Point => { const y = ( k / 20 - 0.5 ) * 2.4; return [ up + 0.018 * Math.sin( 2.3 * y + own ) + 0.009 * Math.sin( 6.1 * y + 2 * own ), y ]; } );
	const joints = [ - 0.13, 0.27 ].map( ( up, k ): Stroke => ( { line: wander( up, 1 + 2.6 * k ), wide: Array.from( { length: 21 }, ( _, i ) => 0.014 + 0.022 * chance( i, k ) ), high: 0.02, over: 0.02, cut: true, swell: 'crest' } ) );
	const foot = { ...rubble, edge: 0.013, chips: { per: 6, deep: [ 0.003, 0.014 ], long: [ 3, 7 ] }, skin: { ...rubble.skin, beds: [ [ 0.4, 0.365, 0.295 ], [ 0.33, 0.3, 0.245 ], [ 0.44, 0.39, 0.3 ], [ 0.36, 0.285, 0.195 ] ], differ: 0.2 }, fine: 0.0022 } as Omit<Carved, 'form'>;
	return {
		long, deep, high, foot, mortar: { ...mortar, skin: { ...mortar.skin, beds: [ [ 0.5, 0.42, 0.31 ], [ 0.45, 0.37, 0.265 ], [ 0.55, 0.475, 0.36 ] ] } } as Block, plate: { ...post( 0.3, 0.11 ), size: [ long + 0.1, 0.11, 0.3 ] } as Timber,
		wall: {
			...mudBrick, form: { kind: 'run', long: high, line: plan }, carved: [ { on: 'front', of: joints }, { on: 'under', of: joints.map( ( s ): Stroke => ( { ...s, line: s.line.map( ( [ up, y ] ): Point => [ up + 0.01, y + 0.4 ] ) } ) ) } ], edge: 0.05, wears: 0.3, warped: { length: 0.4, high: 0.024 }, chips: { per: 0, deep: [ 0, 0 ], long: [ 0, 0 ] },
			face: { grain: { length: 0.16, high: 0.0058, fall: 0.72, least: 0.003 }, dishes: [ { size: 0.07, deep: 0.004, worn: 1, patch: 0.4 } ], pits: [ { every: 0.03, radius: [ 0.0012, 0.006 ], deep: 0.6, share: 0.24, crowd: 0.12 } ] }, marks: [ { kind: 'strokes', on: [ 'sides' ], way: 1.3, apart: 0.06, long: 0.16, deep: 0.003, sure: 0.2, share: 0.15 } ],
			cracks: { size: 0.34, wide: 0.0034, deep: 0.01, share: 0.3, even: 0.08 }, grit: { every: 0.024, size: 0.014, colour: [ 0.34, 0.29, 0.23 ], share: 0.24 }, straw: { per: 5200, long: [ 0.02, 0.09 ], wide: [ 0.0012, 0.004 ], colours: mudBrick.straw!.colours },
			skin: { ...mudBrick.skin, beds: [ [ 0.33, 0.205, 0.13 ], [ 0.285, 0.17, 0.105 ], [ 0.375, 0.24, 0.158 ] ], drift: [ 0.2, 0.14 ] }, fresh: { colour: [ 0.29, 0.17, 0.103 ], share: 0.4 }, foot: { more: 0.34, high: 0.32 }, fine: 0.0026,
			layers: [ { thick: 0.0022, levels: 0.5, cracks: { size: 0.17, wide: 0.0009, share: 0.24, even: 0.08 }, off: { share: 0.15, flake: 0.034, length: 0.42, ragged: 0.9, rubbed: 0.4 }, skin: { ...lime.skin, beds: [ [ 0.74, 0.69, 0.59 ], [ 0.7, 0.645, 0.545 ], [ 0.77, 0.73, 0.64 ] ], drift: [ 0.2, 0.08 ], coats: [ { colour: [ [ 0.6, 0.48, 0.36 ], [ 0.52, 0.375, 0.26 ] ], share: 0.32, cover: 0.45, length: 0.2, roughness: 0.94 } ] } } ],
		} as Carved,
	};

} )();

// ---- painted plaster

/** Its colours by number: red and yellow earth, a red so thin that it is pink, black of charcoal, a little green, the lime. */
const DYES = { red: 0, ochre: 1, pink: 2, black: 3, green: 4, lime: 5 } as const;
const PAINTS: Paint[] = ( [ [ 0.34, 0.125, 0.078 ], [ 0.5, 0.33, 0.145 ], [ 0.56, 0.375, 0.275 ], [ 0.12, 0.1, 0.085 ], [ 0.25, 0.32, 0.2 ], [ 0.71, 0.645, 0.525 ] ] as Colour[] ).map( ( colour ) => ( { colour } ) );
const PAINTING = ( () => {

	const wide = 1.5, high = 1.14, W = 0.365, H = 0.183, border = { from: 0.2, to: 0.43 }, out: Stroke[] = [], { red, ochre, pink, black, green } = DYES;
	const brush = ( line: Point[], half: number, dye: number, own: number ): Stroke => ( { line: line.map( ( [ x, y ], k ): Point => [ x + 0.0016 * ( chance( k, own ) - 0.5 ), y + 0.0016 * ( chance( k + 9, own ) - 0.5 ) ] ), wide: line.map( ( _, k ) => half * ( 0.75 + 0.5 * chance( k + 5, own ) ) ), high: 0, paint: [ [ dye, 1 ] ] } );
	const straight = ( a: Point, b: Point, half: number, dye: number, own: number ): Stroke => { const n = Math.max( 3, Math.round( Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ) / 0.06 ) ); return brush( Array.from( { length: n + 1 }, ( _, k ): Point => [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * k / n, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * k / n ] ), half, dye, own ); };
	const flower = ( own: number ): Stroke[] => [
		// a stalk with two leaves out of the joint below, a rose of five petals on it
		brush( [ [ 0.004, - 0.083 ], [ - 0.004, - 0.055 ], [ 0.003, - 0.028 ], [ 0, 0 ] ], 0.0017, red, own ), ...[ 1, - 1 ].map( ( e ): Stroke => ( { line: [ [ 0, - 0.06 ], [ 0, - 0.06 ], [ e * 0.014, - 0.052 ], [ e * 0.03, - 0.035 ], [ e * 0.03, - 0.035 ], [ e * 0.012, - 0.04 ] ], filled: true, high: 0, paint: [ [ green, 1 ] ] } ) ),
		...laid( [ ...ringed( [ { line: [ [ 0.2, 0 ], [ 0.42, 0.3 ], [ 0.82, 0.32 ], [ 1, 0.08 ], [ 0.92, 0 ], [ 1, - 0.08 ], [ 0.82, - 0.32 ], [ 0.42, - 0.3 ] ], filled: true, high: 0, paint: [ [ red, 0.085 ], [ pink, 1 ] ] } ], 5, Math.PI / 2 + 0.2 * ( chance( own, 4 ) - 0.5 ) ), disc( 0, 0, 0.2, { high: 0, paint: [ [ red, 0.07 ], [ ochre, 1 ] ] } ) ], { at: [ 0.008 * ( chance( own, 6 ) - 0.5 ), 0.018 ], size: 0.032 + 0.007 * chance( own, 5 ) } ),
	];
	const masonry = ( y0: number, y1: number, first: number ) => {

		for ( let row = 0; y0 + row * H < y1 - 0.02; row ++ ) {

			const y = y0 + row * H, top = Math.min( y1, y + H ), own = 40 * ( row + first );
			for ( const d of [ - 0.0055, 0.0055 ] ) out.push( straight( [ - wide / 2, y + d ], [ wide / 2, y + d ], 0.0019, red, own + d * 100 ) );
			for ( let i = - 3; i <= 3; i ++ ) {

				const x = ( i + ( ( row + first ) % 2 ? 0.5 : 0 ) ) * W + 0.03;
				for ( const d of [ - 0.0055, 0.0055 ] ) out.push( straight( [ x + d, y + 0.0055 ], [ x + d, top - 0.0055 ], 0.0019, red, own + i + d * 70 ) );
				if ( top - y > 0.9 * H ) out.push( ...laid( flower( own + 7 * i + 3 ), { at: [ x + W / 2, y + H / 2 ] } ) );

			}

		}

	};
	masonry( - high / 2 - 0.5 * H, border.from, 0 );
	masonry( border.to, high / 2 + 0.1, 1 );
	const mid = ( border.from + border.to ) / 2, half = ( border.to - border.from ) / 2, rect = ( y0: number, y1: number, dye: number ): Stroke => ( { line: [ [ - wide, y0 ], [ wide, y0 ], [ wide, y1 ], [ - wide, y1 ] ], straight: true, filled: true, high: 0, paint: [ [ dye, 1 ] ] } );
	out.push( rect( border.from, border.to, DYES.lime ), ...[ - 2, - 1, 0, 1, 2 ].flatMap( ( k ) => laid( rinceau( 0.38, 0.074, { stem: red, leaf: ochre, other: pink, line: red } ), { at: [ k * 0.38 + 0.06, mid ] } ) ) );
	for ( const e of [ 1, - 1 ] ) out.push( rect( mid + e * half - 0.012, mid + e * half + 0.012, red ), straight( [ - wide / 2, mid + e * ( half - 0.021 ) ], [ wide / 2, mid + e * ( half - 0.021 ) ], 0.0035, ochre, 5 + e ), straight( [ - wide / 2, mid + e * ( half - 0.029 ) ], [ wide / 2, mid + e * ( half - 0.029 ) ], 0.0014, black, 8 + e ) );
	// where a later coat was to hold, the wall was pecked with a hammer
	const pecks = Array.from( { length: 44 }, ( _, k ): Stroke | null => { const x = 0.12 + 0.62 * chance( k, 71 ), y = - 0.54 + 0.62 * chance( k, 72 ), r = 0.0028 + 0.0036 * chance( k, 73 ); return ( x - 0.45 ) ** 2 + ( y + 0.26 ) ** 2 > 0.075 * ( 0.6 + 0.6 * chance( k, 74 ) ) ? null : { line: arc( x, y, r, 0, 5.5, 7 ).map( ( [ a, b ], i ): Point => [ x + ( a - x ) * ( 0.8 + 0.6 * chance( i, k ) ), y + 1.3 * ( b - y ) ] ), filled: true, high: 0.0032 + 0.002 * chance( k, 75 ), over: r, cut: true, swell: 'round', paint: [ [ DYES.lime, 1 ] ] }; } ).filter( ( p ) => p !== null );
	return {
		surface: 'fresco', form: { kind: 'box', size: [ wide, high, 0.05 ] }, carved: [ { on: 'front', of: [ ...out, ...pecks ], paints: PAINTS, ground: DYES.lime } ], edge: 0.006, wears: 0.25, warped: { length: 0.42, high: 0.006 },
		face: { grain: { length: 0.09, high: 0.0017, fall: 0.8, least: 0.002 }, pits: [ { every: 0.026, radius: [ 0.0006, 0.0024 ], deep: 0.5, share: 0.22, crowd: 0.09 } ] }, torn: lime.torn, marks: [ { kind: 'swept', on: [ 'sides' ], wide: 0.12, long: 0.36, high: 0.0003, lines: { apart: 0.0034, deep: 0.0002 } } ], cracks: { size: 0.32, wide: 0.0012, deep: 0.0028, share: 0.4, even: 0.09 },
		skin: { ...lime.skin, beds: [ [ 0.56, 0.475, 0.345 ], [ 0.51, 0.425, 0.3 ], [ 0.6, 0.52, 0.39 ] ], drift: [ 0.14, 0.12 ], coats: [ { colour: [ [ 0.46, 0.38, 0.27 ], [ 0.4, 0.33, 0.235 ] ], share: 0.3, cover: 0.45, length: 0.12, roughness: 0.94 } ] }, fresh: { colour: [ 0.56, 0.48, 0.36 ], share: 0.8 },
		// the lime that was painted while wet, and what has gone of it; old washes over it, not all scraped off
		layers: [ { thick: 0.0011, levels: 0.2, off: { share: 0.25, flake: 0.02, length: 0.42, ragged: 0.6, rubbed: 0.15 }, skin: { ...lime.skin, beds: [ [ 0.7, 0.635, 0.52 ], [ 0.66, 0.595, 0.48 ] ], drift: [ 0.12, 0.08 ], coats: [] } }, { thick: 0.00012, off: { share: 0.34, flake: 0.0045, length: 0.18, ragged: 0.95, rubbed: 0.4 }, skin: {
			beds: [ [ 0.71, 0.645, 0.525 ] ], band: 40, differ: 0, drift: [ 0.2, 0.1 ], mottle: [ [ 0.05, 0.05 ], [ 0.009, 0.05 ] ], grime: { colour: [ 0.36, 0.29, 0.2 ], most: 0.4, from: 0.16 }, edge: 0.05, top: 0, roughness: [ 0.93, 0.3 ],
			coats: [ { colour: [ [ 0.68, 0.61, 0.49 ], [ 0.74, 0.69, 0.59 ] ], share: 0.42, cover: 0.78, length: 0.05, sharp: 1.4, gather: [ 0.24, 0.9 ], roughness: 0.94 }, { colour: [ [ 0.52, 0.44, 0.32 ], [ 0.44, 0.37, 0.265 ] ], share: 0.32, cover: 0.4, length: 0.16, roughness: 0.94 }, { colour: [ [ 0.5, 0.45, 0.32 ], [ 0.4, 0.37, 0.26 ] ], share: 0.18, cover: 0.4, length: 0.06, streak: 5, gather: [ 0.3, 0.7 ], roughness: 0.94 } ],
		} } ], fine: 0.0012,
	} as Carved;

} )();

export const EUROPE_WALLS = { materials: MATERIALS, wattle: WATTLE, render: RENDER, parget: PARGET, cob: COB, painting: PAINTING };

type Numbers = typeof EUROPE_WALLS;

/** Something put up along x or upright, the broader of its sides toward who looks. */
const stood = ( s: Structure, name: string, n: Timber, long: number, at: Vec, upright: boolean ): void => s.place( timber( s, name, n, 1000, long ), at, upright ? [ jog( s, 0.005 ), 1, 0 ] : [ 1, jog( s, 0.003 ), 0 ], Z, { older: jog( s, 0.08 ) } );

export const EUROPE_WALL_SAMPLES: Readonly<Record<string, Sample<Numbers>>> = {
	wattledaub: ( build, { wattle: n }, seed ) => {

		const s = build.structure( { age: 0.6, damp: 0.08 }, seed ), wide = 1.16, foot = 0.2, high = 0.98, z = - 0.075;
		stood( s, 'rail', n.rail, 1.62, [ 0, foot - 0.1, - 0.0775 ], false );
		stood( s, 'rail', n.rail, 1.62, [ 0, foot + high + 0.1, - 0.0775 ], false );
		for ( const e of [ - 1, 1 ] ) stood( s, 'post', n.post, high, [ e * ( wide / 2 + 0.09 ), foot + high / 2, - 0.079 ], true );
		s.place( block( s, 'within', { ...n.within, size: [ wide, high, 0.05 ] }, 1 ), [ 0, foot + high / 2, z - 0.046 ], X, Y );
		wattle( s, { ...standing(), at: [ 0, foot, z ] }, n, wide, high, 4 );
		s.place( s.kind( 'daub', [], 1000, ( mesh, own ) => growCoat( mesh, n.daub, wide - 0.006, high - 0.006, own, ( a, b ) => 1.7 * ( 0.6 * a / wide + b / high ) - 0.03 + 0.24 * Math.sin( 7 * a ) ) ), [ 0, foot + high / 2, z + 0.013 ], X, [ 0, 0, 1 ] );

	},
	// seed 1 ochre, 2 pink, 3 white
	limerender: ( build, { render: n }, seed ) => {

		const s = build.structure( { age: 0.4, damp: 0.1 }, seed ), wide = 1.6, high = 1.2, p = standing(), mend: Vec = [ 0.3, 0.66, 0.001 ], [ a, b ] = [ 0.52, 0.42 ];
		bedded( s, p, n.mortar, wide, high, 0.012 );
		fieldWall( s, p, 'stone', n.stone, wide - 0.04, [ 0.15, 0.11, 0.17, 0.12, 0.14, 0.1, 0.16, 0.13, 0.11 ] );
		const coat = n.coats[ ( seed - 1 ) % 3 ], round = ( x: number, z: number ) => {

			const u = ( x - mend[ 0 ] ) / a, v = ( z - high / 2 + mend[ 1 ] ) / b, turn = Math.atan2( v, u );
			return Math.hypot( u, v ) - 0.075 * Math.sin( 2 * turn + 0.6 ) - 0.055 * Math.sin( 3 * turn + 2 ) - 0.03 * Math.sin( 7 * turn );

		};
		s.place( s.kind( 'render', [ seed ], 1000, ( mesh, own ) => growCoat( mesh, coat, wide, high, own, ( x, z ) => Math.max( 1.1 * Math.max( 0, z / high - 0.34 ) - 0.13 + 0.25 * Math.max( 0, - x / wide ), round( x, z ) < 0.36 ? 9 : 0 ) ) ), [ 0, high / 2, 0 ], X, [ 0, 0, 1 ] );
		// (smeared a finger wide over the rim of the hole, and no further)
		s.place( s.kind( 'mend', [], 1000, ( mesh, own ) => growCoat( mesh, n.mend, 1.45 * a, 1.45 * b, own, ( x, z ) => round( x + mend[ 0 ], z + high / 2 - mend[ 1 ] ) + 0.03 * noise3( x / 0.05, z / 0.05, 6.1 ) > 0.4 ? 9 : - 9 ) ), mend, X, [ 0, 0, 1 ] );

	},
	pargeting: ( build, { parget: n }, seed ) => {

		const s = build.structure( { age: 0.5, damp: 0.06 }, seed ), foot = 0.18;
		stood( s, 'rail', n.rail, n.wide + 0.36, [ 0, foot - 0.09, - 0.068 ], false );
		stood( s, 'rail', n.rail, n.wide + 0.36, [ 0, foot + n.high + 0.09, - 0.068 ], false );
		for ( const e of [ - 1, 1 ] ) stood( s, 'post', n.post, n.high, [ e * ( n.wide / 2 + 0.085 ), foot + n.high / 2, - 0.07 ], true );
		s.place( carved( s, 'plaster', n.plaster, 1 ), [ 0, foot + n.high / 2, - 0.02 ], X, Y );

	},
	// the end of a wall, the plate that carries its roof on it
	cobwall: ( build, { cob: n }, seed ) => {

		const s = build.structure( { age: 0.5, damp: 0.12 }, seed ), foot = 0.36, x1 = n.long / 2 - 0.3, out = 0.022, mid = x1 - n.long / 2;
		const front = standing( [ mid, 0, out ] ), end: Plane = { at: [ x1 + out, 0, - n.deep / 2 - 0.1 + out ], along: [ 0, 0, - 1 ], up: Y, out: X };
		s.place( block( s, 'bed', { ...n.mortar, size: [ n.long, foot, n.deep ] }, 1 ), [ mid + 0.008, foot / 2, - n.deep / 2 + 0.008 ], X, Y );
		fieldWall( s, front, 'front stone', n.foot, n.long + 2 * out, [ 0.13, 0.1, 0.12 ] );
		fieldWall( s, end, 'end stone', n.foot, n.deep - 0.24, [ 0.11, 0.13, 0.11 ] );
		s.place( carved( s, 'cob', n.wall, 1 ), [ mid, foot + n.high / 2 - 0.012, 0 ], Y, [ - 1, 0, 0 ] );
		s.place( timber( s, 'plate', n.plate, 1 ), [ mid + 0.02, foot + n.high + 0.03, - n.deep / 2 ], X, Y );

	},
	wallpainting: ( build, { painting }, seed ) => { const s = build.structure( { age: 0.4, damp: 0.06 }, seed ); s.place( carved( s, 'painting', painting, 1 ), [ 0, 0.62, 0 ], X, Y ); },
};
