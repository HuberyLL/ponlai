// Plastic, bitumen felt and cloth on a modern building: drain pipes, hollow sheets that let light through, a flat
// roof of felt, an awning on folding arms, cables and what holds them.
//
// All of it left the works as even as a drawing. The sun turns white plastic yellow and chalky where it reaches,
// so the back of a pipe is still white; dust lies on every collar, and a cable hangs by its own weight from clip
// to clip. Tubes are sheets rolled round a line ( `growPipe` ), whose radius may change on the way: a socket, a
// taped joint and a ribbed hose are the same maker with another radius.
import type { Carved, Colour, PartMaterial, TouchedPlace as Place, Placed, Point, Run, ThinSheet, BuildingVec as Vec } from '../../../../packages/render/building.ts';
import { arc, bentAt, drawnIn, growCarved, growPipe, growSheet, limp, runsAt, touched, wayOf } from '../../../../packages/render/building.ts';
import { noise3, smoothstep } from '../../../../packages/render/data.ts';
import { COMMON } from '../Common.ts';
import { type Sample, X, Y } from '../Laying.ts';
import { type Mineral, TONES, box, bright, enamelled, outward, plainSkin, sharp } from '../Making.ts';
import { type Light, type Mesh, type Sides, EVEN, ORIGIN, RUBBER, SHARED, alone, bell, DUST, clamped, dusted, growBar, growLight, growWall, milled, oblong, plastic, rendered, rusted, shaded, sheeted, threads, tinted, uneven } from './Glass.ts';

const lime = COMMON.materials.lime as Mineral, NONE = { ...lime.weathering.lichen, share: 0 };
const MATERIALS: Record<string, PartMaterial> = {
	...SHARED,
	// polycarbonate: it bends light more than glass does; what lies in its channels is dust that algae have got into
	cellular: { kind: 'glass', clear: [ 0.5, 0.6, 0.55 ], bends: 1.585, stained: [ 0.93, 0.95, 0.92 ], weathering: { dust: { colour: [ 0.33, 0.34, 0.23 ], open: 0.2, rim: 0.95 } } },
	// crushed slate pressed into bitumen
	felt: { ...lime, shine: 0.3, grain: { side: 0.12, texels: 1024, rough: { length: 0.004, high: 0.0002, fall: 0.7 }, grains: [ { size: 0.0012, high: 0.00042, differ: 0.6, share: 0.92 }, { size: 0.0007, high: 0.00018, differ: 0.4, share: 0.7 } ], pits: [], shade: 0.45, stain: 0.06 }, weathering: { grime: { colour: [ 0.13, 0.115, 0.085 ], open: 0.25, low: 0.5 }, lichen: NONE, soaked: [ 0.6, 0.58, 0.55 ], slick: 0.3, moss: 0.4 } },
	bitumen: { ...lime, shine: 0.55, grain: { ...lime.grain, rough: { length: 0.006, high: 0.00008, fall: 0.8 }, grains: [ { size: 0.001, high: 0.00004, differ: 0.12, share: 0.2 } ], pits: [], cracks: undefined, shade: 0.1, stain: 0.05 }, weathering: { grime: { colour: [ 0.13, 0.115, 0.09 ], open: 0.2, low: 0.6 }, lichen: NONE, soaked: [ 0.8, 0.8, 0.8 ], slick: 0.2, moss: 0 } },
	// acrylic canvas: light comes through its colour
	canvas: { ...lime, shine: 0.18, grain: { side: 0.05, texels: 1024, rough: { length: 0.003, high: 0.00003, fall: 0.8 }, grains: [ { size: 0.0006, high: 0.00005, differ: 0.16, share: 0.8 } ], pits: [], shade: 0.14, stain: 0.03 }, through: { colour: [ 0.96, 0.93, 0.8 ], share: 0.4 }, weathering: { grime: { colour: [ 0.2, 0.18, 0.135 ], open: 0.12, low: 0.4 }, lichen: NONE, soaked: [ 0.6, 0.58, 0.55 ], slick: 0.1, moss: 0 } },
};

// ---- what is long and round

const minus = ( a: Vec, b: Vec ): Vec => [ a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ], crossed = ( a: Vec, b: Vec ): Vec => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];
const unit = ( a: Vec ): Vec => { const l = Math.hypot( ...a ) || 1; return [ a[ 0 ] / l, a[ 1 ] / l, a[ 2 ] / l ]; }, blend = ( a: Vec, b: Vec, t: number ): Vec => [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t, a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * t ];

/** Plastic in the sun: yellow and dull where it looks out, still white behind; dust on what looks up. */
function sunned( p: Place, own: number, much = 1 ): void {

	const k = much * smoothstep( - 0.35, 0.75, 0.75 * p.nz + 0.35 * p.ny ) * clamped( 0.75 + 0.4 * uneven( p.x / 0.2 + own, p.y / 0.35, p.z / 0.1 ) );
	p.r *= 1 - 0.05 * k;
	p.g *= 1 - 0.14 * k;
	p.b *= 1 - 0.36 * k;
	p.rough += 0.12 * k;

}
/** The marks of years on something that stands by a wall: threads of rain, smears, spots. */
function soiled( p: Place, own: number, much = 1 ): void {

	const t = threads( p.x + 0.7 * p.z, p.y, own, 0.009 ), smear = smoothstep( 0.35, 0.9, uneven( p.x / 0.05 + own, p.y / 0.14, p.z / 0.05 ) ), spot = smoothstep( 0.66, 0.78, noise3( p.x / 0.005 + own, p.y / 0.005, p.z / 0.005 ) + 0.35 * noise3( p.x / 0.08, p.y / 0.08 + own, p.z / 0.08 ) );
	tinted( p, [ 0.17, 0.15, 0.115 ], much * ( 0.2 * t + 0.16 * smear + 0.35 * spot ), 0.8 );

}

/** What the works print along a pipe, five dots by seven a letter. */
const LETTERS: Readonly<Record<string, readonly string[]>> = {
	P: [ '1111.', '1...1', '1...1', '1111.', '1....', '1....', '1....' ], V: [ '1...1', '1...1', '1...1', '1...1', '1...1', '.1.1.', '..1..' ], C: [ '.111.', '1...1', '1....', '1....', '1....', '1...1', '.111.' ], U: [ '1...1', '1...1', '1...1', '1...1', '1...1', '1...1', '.111.' ], '-': [ '.....', '.....', '.....', '.111.', '.....', '.....', '.....' ],
	0: [ '.111.', '1...1', '1..11', '1.1.1', '11..1', '1...1', '.111.' ], 1: [ '..1..', '.11..', '..1..', '..1..', '..1..', '..1..', '.111.' ], 2: [ '.111.', '1...1', '....1', '..11.', '.1...', '1....', '11111' ], 3: [ '.111.', '1...1', '....1', '..11.', '....1', '1...1', '.111.' ], X: [ '.....', '.....', '1...1', '.1.1.', '..1..', '.1.1.', '1...1' ], '.': [ '.....', '.....', '.....', '.....', '.....', '.11..', '.11..' ],
};
/** Whether a dot of a line of print lies at a place of it: so far along, so far up from its foot, metres. */
const printed = ( text: string, dot: number ) => ( along: number, up: number ): number => { const c = Math.floor( along / dot ), row = 6 - Math.floor( up / dot ), glyph = LETTERS[ text[ Math.floor( c / 6 ) ] ]; return c >= 0 && row >= 0 && row < 7 && glyph?.[ row ][ c % 6 ] === '1' ? 1 : 0; };

// ---- the numbers

const ZINC = bright( [ [ 0.36, 0.37, 0.375 ], [ 0.32, 0.33, 0.335 ] ], { gone: 0.05, flake: 0.004, length: 0.05, rubbed: 0.4, rough: 0.48 } );
const WHITE = plastic( [ [ 0.68, 0.675, 0.635 ], [ 0.665, 0.655, 0.615 ] ], 0.34 ), GREY = plastic( [ [ 0.24, 0.245, 0.245 ], [ 0.225, 0.23, 0.23 ] ], 0.42 ), PALE = plastic( [ [ 0.37, 0.375, 0.37 ], [ 0.35, 0.355, 0.35 ] ], 0.42 );
const cross = ( r: number ): Placed[] => [ 0, Math.PI / 2 ].map( ( a ) => ( { ...box( [ 1.3 * r, 0.24 * r, 0.7 * r ], [ 0, 0, 0 ], true ), turn: [ 0, 0, a + 0.4 ] } ) );
/** A screw's head standing on a face toward z. */
const screwHead = ( r: number, at: Vec = [ 0, 0, 0 ] ): Placed => ( { at, form: { kind: 'joined', of: [ outward( [ [ - 0.001, 0 ], ...sharp( [ - 0.001, r ] ), [ 0.18 * r, 0.98 * r ], [ 0.5 * r, 0.6 * r ], ...sharp( [ 0.62 * r, 0 ] ) ] ), ...cross( r ).map( ( c ) => ( { ...c, at: [ 0, 0, 0.62 * r ] as Vec } ) ) ] } } );
/** Two half rings round a pipe that lies along x, screwed together at either side, on a rod that stands in the wall behind ( toward z ). */
const clip = ( r: number, off: number, wide: number ): Carved => milled( { kind: 'joined', soft: 0.0012, of: [
	{ form: { kind: 'turned', hollow: true, straight: true, line: [ [ - wide / 2, r + 0.0002 ], [ wide / 2, r + 0.0002 ], [ wide / 2, r + 0.0026 ], [ - wide / 2, r + 0.0026 ] ] } },
	...[ - 1, 1 ].flatMap( ( e ): Placed[] => [ box( [ wide, 0.019, 0.0026 ], [ 0, e * ( r + 0.0098 ), 0.0024 ] ), box( [ wide, 0.019, 0.0026 ], [ 0, e * ( r + 0.0098 ), - 0.0024 ] ), { ...screwHead( 0.0055 ), at: [ 0, e * ( r + 0.0112 ), - 0.0038 ], turn: [ 0, Math.PI, 0 ] }, { form: { kind: 'limb', line: [ [ 0, e * ( r + 0.0112 ), 0, 0.0028 ], [ 0, e * ( r + 0.0112 ), 0.0125, 0.0028 ] ] } }, box( [ 0.0095, 0.0095, 0.0042 ], [ 0, e * ( r + 0.0112 ), 0.0058 ] ) ] ),
	{ form: { kind: 'limb', line: [ [ 0, 0, r, 0.004 ], [ 0, 0, off + 0.01, 0.004 ] ] } }, box( [ 0.013, 0.013, 0.006 ], [ 0, 0, r + 0.006 ] ), { form: { kind: 'turned', line: sharp( [ 0, 0 ], [ 0, 0.015 ], [ 0.0018, 0.0145 ], [ 0.0018, 0 ] ) }, at: [ 0, 0, off ], turn: [ 0, Math.PI / 2, 0 ] },
] }, ZINC, { fine: 0.0009, edge: 0.0006 } );

const PIPES = {
	main: { r: 0.055, x: - 0.2, off: 0.105 }, branch: { r: 0.0375 }, thin: { r: 0.025, x: 0.46, off: 0.046 }, high: 1.5, tee: 0.72,
	wall: rendered( [ [ 0.56, 0.5, 0.38 ], [ 0.54, 0.48, 0.36 ], [ 0.58, 0.52, 0.4 ] ] ),
	white: sheeted( WHITE, { fine: 0.0013, along: 0.0013, waves: [ { long: 0.4, wide: 0.1, high: 0.0002 } ] } ), hollow: sheeted( WHITE, { thick: 0.0032, fine: 0.0013, along: 0.0013 } ), grey: sheeted( GREY, { fine: 0.0011, along: 0.0014, waves: [ { long: 0.3, wide: 0.1, high: 0.0003 } ] } ),
	// a branch at 45°: along x the stack, its arm toward y
	wye: milled( { kind: 'joined', soft: 0.005, of: [
		{ form: { kind: 'turned', line: sharp( [ - 0.115, 0 ], [ - 0.115, 0.0585 ], [ 0.155, 0.0585 ], [ 0.155, 0 ] ) } }, { form: { kind: 'turned', line: sharp( [ 0, 0 ], [ 0, 0.041 ], [ 0.16, 0.041 ], [ 0.16, 0 ] ) }, turn: [ 0, 0, Math.PI / 4 ] },
		...[ [ - 0.113, - 0.062 ], [ 0.102, 0.153 ] ].map( ( [ a, b ] ): Placed => ( { form: { kind: 'turned', line: [ [ a, 0 ], ...sharp( [ a, 0.0598 ] ), [ a + 0.01, 0.0605 ], [ ( a + b ) / 2, 0.0625 ], [ b - 0.01, 0.0605 ], ...sharp( [ b, 0.0598 ] ), [ b, 0 ] ] }, soft: 0.0012 } ) ),
		{ form: { kind: 'turned', line: [ [ 0.112, 0 ], ...sharp( [ 0.112, 0.0422 ] ), [ 0.122, 0.0428 ], [ 0.137, 0.0446 ], [ 0.152, 0.0428 ], ...sharp( [ 0.162, 0.0422 ] ), [ 0.162, 0 ] ] }, turn: [ 0, 0, Math.PI / 4 ], soft: 0.0012 },
	] }, WHITE, { fine: 0.0013, edge: 0.0012 } ),
	clips: [ clip( 0.055, 0.105, 0.026 ), clip( 0.0375, 0.105, 0.022 ), clip( 0.025, 0.046, 0.02 ) ],
	rose: milled( { kind: 'turned', line: [ [ 0, 0.03 ], ...sharp( [ 0, 0.075 ] ), [ 0.004, 0.074 ], [ 0.008, 0.062 ], [ 0.0095, 0.046 ], ...sharp( [ 0.0095, 0.0378 ] ), [ 0, 0.0378 ] ], hollow: true }, WHITE, { fine: 0.0011 } ),
	text: 'PVC-U 110X3.2   PVC-U 110X3.2',
};

const TUBE = enamelled( [ [ 0.09, 0.12, 0.115 ], [ 0.083, 0.113, 0.108 ] ], { gone: 0.03, flake: 0.006, length: 0.15, rubbed: 0.6, rough: 0.42 } );
const SHEETS = {
	thick: 0.01, skin: 0.0006, rib: 0.0105, wide: 0.74, long: 1.12, pitch: 0.3, high: 1.9, join: 0.03,
	tube: sheeted( TUBE, { fine: 0.0016, along: 0.004 } ), aluminium: sheeted( bright( TONES.aluminium, { gone: 0, rough: 0.4 } ), { fine: 0.0011, along: 0.004 } ), rubber: sheeted( RUBBER, { fine: 0.0012, along: 0.005 } ),
	cap: milled( { kind: 'box', size: [ 0.0505, 0.0505, 0.004 ] }, plastic( [ [ 0.025, 0.025, 0.025 ] ], 0.5 ), { fine: 0.0016 } ),
	screw: milled( { kind: 'joined', of: [ outward( [ [ 0, 0 ], ...sharp( [ 0, 0.0095 ] ), [ 0.0014, 0.0092 ], [ 0.002, 0.007 ], ...sharp( [ 0.002, 0 ] ) ] ), { form: { kind: 'sawn', straight: true, line: Array.from( { length: 6 }, ( _, k ): Point => [ 0.0046 * Math.cos( k * 1.0472 ), 0.0046 * Math.sin( k * 1.0472 ) ] ), thick: 0.0045 }, at: [ 0, 0, 0.004 ] } ] }, ZINC, { fine: 0.0006 } ),
};

const SLATE = plainSkin( [ [ 0.112, 0.115, 0.112 ], [ 0.103, 0.106, 0.103 ], [ 0.121, 0.124, 0.12 ] ], { drift: [ 0.3, 0.08 ], mottle: [ [ 0.05, 0.05 ], [ 0.012, 0.06 ], [ 0.004, 0.08 ] ], grime: { colour: [ 0.1, 0.09, 0.07 ], most: 0.4, from: 0.2 }, coats: [ { colour: [ [ 0.17, 0.162, 0.14 ], [ 0.2, 0.19, 0.16 ] ], share: 0.35, cover: 0.32, length: 0.16, roughness: 0.95 } ], roughness: [ 0.92, 0.35 ] } );
const FELT = {
	wide: 1.7, deep: 1.25, up: 0.26, cove: 0.045, thick: 0.0045,
	sheet: sheeted( { surface: 'felt', skin: SLATE }, { fine: 0.0021, along: 0.0021, waves: [ { long: 0.35, wide: 0.3, high: 0.003 }, { long: 0.08, wide: 0.1, high: 0.0007 }, { long: 0.02, wide: 0.02, high: 0.0002 } ] } ),
	bead: sheeted( { surface: 'bitumen', skin: plainSkin( [ [ 0.014, 0.0135, 0.013 ], [ 0.018, 0.017, 0.016 ] ], { roughness: [ 0.34, 0.2 ], coats: [ { colour: [ [ 0.05, 0.046, 0.04 ], [ 0.07, 0.064, 0.055 ] ], share: 0.4, cover: 0.5, length: 0.03, roughness: 0.75 } ] } ) }, { fine: 0.0012, along: 0.0016 } ),
	bar: sheeted( bright( TONES.aluminium, { gone: 0, rough: 0.42 } ), { fine: 0.001, along: 0.004, waves: [ { long: 0.25, wide: 0.1, high: 0.0006 } ] } ), sealant: sheeted( GREY, { fine: 0.0012, along: 0.002, waves: [ { long: 0.02, wide: 0.02, high: 0.0007 } ] } ),
	screw: milled( { kind: 'joined', of: [ screwHead( 0.006 ) ] }, ZINC, { fine: 0.0005, edge: 0.0003 } ),
	wall: rendered( [ [ 0.4, 0.385, 0.35 ], [ 0.375, 0.36, 0.325 ] ], undefined, 0.36 ), coping: milled( { kind: 'box', size: [ 1.74, 0.05, 0.2 ] }, { surface: 'render', skin: rendered( [ [ 0.34, 0.33, 0.305 ], [ 0.31, 0.3, 0.28 ] ] ).skin }, { fine: 0.0028, edge: 0.004, chips: { per: 3, deep: [ 0.001, 0.006 ], long: [ 2, 6 ] } } ),
	deck: milled( { kind: 'box', size: [ 1.7, 0.08, 1.24 ] }, { surface: 'render', skin: rendered( [ [ 0.3, 0.29, 0.27 ] ] ).skin }, { fine: 0.004, edge: 0.003 } ),
};

const ALLOY = enamelled( [ [ 0.68, 0.67, 0.63 ], [ 0.66, 0.65, 0.61 ] ], { gone: 0.01, flake: 0.004, rough: 0.36 } );
const AWNING = {
	wide: 2.1, stripe: 0.105, from: [ 1.96, 0.1 ] as Point, to: [ 1.56, 1.16 ] as Point, sag: 0.034, hang: 0.215, scallop: { every: 0.21, deep: 0.045 }, arm: 0.62, green: [ 0.03, 0.105, 0.062 ] as Colour, cream: [ 0.66, 0.61, 0.49 ] as Colour,
	cloth: { ...EVEN, thick: 0, surface: 'canvas', skin: plainSkin( [ [ 0.66, 0.61, 0.49 ], [ 0.65, 0.6, 0.48 ] ], { drift: [ 0.3, 0.05 ], mottle: [ [ 0.03, 0.03 ] ], grime: { colour: [ 0.3, 0.27, 0.2 ], most: 0.3, from: 0.2 }, roughness: [ 0.84, 0.3 ] } ), waves: [ { long: 0.22, wide: 0.5, high: 0.0024 }, { long: 0.06, wide: 0.09, high: 0.0007 } ], fine: 0.003, along: 0.003 } as ThinSheet,
	bar: sheeted( ALLOY, { fine: 0.0014, along: 0.004 } ), wall: rendered( [ [ 0.6, 0.55, 0.46 ], [ 0.58, 0.53, 0.44 ] ] ),
	knuckle: milled( { kind: 'joined', soft: 0.004, of: [ { form: { kind: 'turned', line: [ [ - 0.024, 0 ], ...sharp( [ - 0.024, 0.023 ] ), [ 0, 0.0255 ], ...sharp( [ 0.024, 0.023 ] ), [ 0.024, 0 ] ] } }, { form: { kind: 'turned', line: sharp( [ - 0.029, 0 ], [ - 0.029, 0.008 ], [ 0.029, 0.008 ], [ 0.029, 0 ] ) } } ] }, ALLOY, { fine: 0.0012 } ),
	bracket: milled( { kind: 'joined', soft: 0.003, of: [ box( [ 0.07, 0.17, 0.008 ], [ 0, 0, 0.004 ] ), box( [ 0.05, 0.06, 0.09 ], [ 0, - 0.03, 0.045 ] ), { form: { kind: 'sawn', thick: 0.008, line: [ ...sharp( [ - 0.004, - 0.06 ], [ - 0.03, - 0.06 ] ), [ - 0.12, - 0.02 ], [ - 0.145, 0.045 ], [ - 0.1, 0.09 ], ...sharp( [ - 0.004, 0.08 ] ) ] }, turn: [ 0, Math.PI / 2, 0 ], at: [ 0, 0, 0 ] }, ...[ - 0.065, 0.065 ].map( ( y ) => screwHead( 0.008, [ 0.022, y, 0.008 ] ) ) ] }, ALLOY, { fine: 0.0014, edge: 0.0014 } ),
	end: milled( { kind: 'box', size: [ 0.004, 0.05, 0.044 ] }, plastic( [ [ 0.5, 0.5, 0.48 ] ], 0.45 ), { fine: 0.0012, edge: 0.0012 } ),
};

const COPPER = bright( TONES.copper, { gone: 0.3, flake: 0.002, length: 0.01, rough: 0.35 } );
/** The colour of a sheath and how thick it is. */
interface Strand { r: number; colour: Colour; rough: number }
const CABLES = {
	wide: 1.36, high: 1.06, holds: [ - 0.72, - 0.5, - 0.04, 0.4, 0.72 ], at: 0.84, sag: 0.034, out: 0.03,
	strands: [
		{ r: 0.0062, colour: [ 0.02, 0.02, 0.021 ], rough: 0.5 }, { r: 0.0048, colour: [ 0.6, 0.59, 0.54 ], rough: 0.42 }, { r: 0.0036, colour: [ 0.24, 0.25, 0.25 ], rough: 0.45 }, { r: 0.0055, colour: [ 0.022, 0.022, 0.024 ], rough: 0.55 }, { r: 0.003, colour: [ 0.06, 0.14, 0.32 ], rough: 0.4 },
		{ r: 0.0042, colour: [ 0.024, 0.024, 0.025 ], rough: 0.5 }, { r: 0.0046, colour: [ 0.03, 0.03, 0.03 ], rough: 0.5 }, { r: 0.0032, colour: [ 0.035, 0.036, 0.036 ], rough: 0.42 }, { r: 0.0028, colour: [ 0.025, 0.025, 0.025 ], rough: 0.48 },
	] as Strand[],
	wall: rendered( [ [ 0.44, 0.425, 0.385 ], [ 0.42, 0.405, 0.365 ], [ 0.46, 0.445, 0.4 ] ], undefined, 0.34 ),
	sheath: sheeted( plastic( [ [ 0.5, 0.5, 0.5 ] ], 0.45 ), { fine: 0.0011, along: 0.0024 } ), fine: sheeted( plastic( [ [ 0.5, 0.5, 0.5 ] ], 0.45 ), { fine: 0.0007, along: 0.0008 } ), tube: sheeted( PALE, { fine: 0.0011, along: 0.002, waves: [ { long: 0.3, wide: 0.1, high: 0.0004 } ] } ), copper: sheeted( COPPER, { fine: 0.0004, along: 0.002 } ), metal: sheeted( ZINC, { thick: 0.0009, fine: 0.0009, along: 0.0009 } ),
	box: milled( { kind: 'joined', of: [
		{ form: { kind: 'sawn', thick: 0.034, line: [ ...arc( 0.066, 0.046, 0.008, 0, 1.57, 4 ), ...arc( - 0.066, 0.046, 0.008, 1.57, 3.14, 4 ), ...arc( - 0.066, - 0.046, 0.008, 3.14, 4.71, 4 ), ...arc( 0.066, - 0.046, 0.008, 4.71, 6.28, 4 ) ] }, at: [ 0, 0, 0.017 ] },
		{ form: { kind: 'sawn', thick: 0.014, line: [ ...arc( 0.068, 0.048, 0.008, 0, 1.57, 4 ), ...arc( - 0.068, 0.048, 0.008, 1.57, 3.14, 4 ), ...arc( - 0.068, - 0.048, 0.008, 3.14, 4.71, 4 ), ...arc( 0.068, - 0.048, 0.008, 4.71, 6.28, 4 ) ] }, at: [ 0, 0, 0.0425 ], carved: [ { on: 'front', of: [ { line: [ [ - 0.054, - 0.034 ], [ 0.054, - 0.034 ], [ 0.054, 0.034 ], [ - 0.054, 0.034 ], [ - 0.054, - 0.034 ] ], straight: true, wide: 0.0014, high: 0.0009 } ] } ] },
		...[ - 1, 1 ].flatMap( ( e ) => [ - 1, 1 ].flatMap( ( f ): Placed[] => [ outward( sharp( [ 0.045, 0 ], [ 0.045, 0.0052 ], [ 0.055, 0.0052 ], [ 0.055, 0 ] ), [ e * 0.0625, f * 0.0425, 0 ], { less: true } ), screwHead( 0.0045, [ e * 0.0625, f * 0.0425, 0.0465 ] ) ] ) ),
		// (soft plugs round where a pipe may go in)
		...[ [ 0, 0.054, Math.PI / 2 ], [ 0, - 0.054, - Math.PI / 2 ], [ 0.074, 0, 0 ], [ - 0.074, 0, Math.PI ], [ - 0.04, - 0.054, - Math.PI / 2 ], [ 0.04, 0.054, Math.PI / 2 ] ].map( ( [ x, y, a ] ): Placed => ( { form: { kind: 'turned', line: [ [ - 0.002, 0 ], ...sharp( [ - 0.002, 0.0145 ] ), [ 0.002, 0.014 ], [ 0.005, 0.0125 ], ...sharp( [ 0.007, 0.0118 ] ), [ 0.007, 0 ] ] }, at: [ x, y, 0.018 ], turn: [ 0, 0, a ] } ) ),
	] }, PALE, { fine: 0.0009, edge: 0.0011 } ),
	saddle: milled( { kind: 'joined', soft: 0.0008, of: [ { form: { kind: 'turned', hollow: true, straight: true, line: [ [ - 0.009, 0.0101 ], [ 0.009, 0.0101 ], [ 0.009, 0.0124 ], [ - 0.009, 0.0124 ] ] }, at: [ 0, 0, 0.0125 ] }, box( [ 0.018, 0.0205, 0.0125 ], [ 0, 0, 0.0062 ] ), box( [ 0.018, 0.05, 0.003 ], [ 0, 0, 0.0015 ] ), ...[ - 0.0195, 0.0195 ].map( ( y ) => screwHead( 0.0036, [ 0, y, 0.003 ] ) ) ] }, PALE, { fine: 0.0007, edge: 0.0006 } ),
	hook: milled( { kind: 'joined', soft: 0.001, of: [ { form: { kind: 'limb', line: [ [ 0, 0, - 0.01, 0.003 ], [ 0, 0, 0.05, 0.003 ], [ 0, 0.006, 0.058, 0.003 ], [ 0, 0.02, 0.06, 0.003 ] ] } }, outward( sharp( [ 0, 0 ], [ 0, 0.011 ], [ 0.0015, 0.011 ], [ 0.0015, 0 ] ) ) ] }, ZINC, { fine: 0.0008 } ),
	screw: milled( { kind: 'joined', of: [ screwHead( 0.005 ) ] }, ZINC, { fine: 0.0005, edge: 0.0003 } ),
	head: milled( { kind: 'box', size: [ 0.0062, 0.0055, 0.0045 ] }, plastic( [ [ 0.6, 0.59, 0.55 ] ] ), { fine: 0.0005, edge: 0.0005 } ),
};

export const CITY_PLASTICS = { materials: MATERIALS, pipes: PIPES, sheets: SHEETS, felt: FELT, awning: AWNING, cables: CABLES };

/** A sleeve over a pipe: it begins and ends on it with a step, and over a rubber ring near each mouth it swells. */
const sleeve = ( r: number, over: number, long: number, rings: readonly number[] ) => ( s: number ): number => r + over * Math.min( smoothstep( 0, 0.0022, s ), smoothstep( 0, 0.0022, long - s ) ) + rings.reduce( ( t, at ) => t + 0.0036 * Math.exp( - ( ( ( s - at ) / 0.0085 ) ** 4 ) ), 0 );

export const CITY_PLASTIC_SAMPLES: Readonly<Record<string, Sample<typeof CITY_PLASTICS>>> = {
	pipes: ( build, { pipes: n }, seed ) => {

		const s = build.structure( { age: 0.45, damp: 0.03 }, seed ), { main, branch, thin, high, tee } = n, upright = ( x: number, z: number, from: number, to: number ) => wayOf( [ [ x, from, z ], [ x, ( from + to ) / 2, z ], [ x, to, z ] ] );
		alone( s, 'wall', ( mesh, own ) => {

			const runs: Run[] = [ { at: [ 0.36, 1.02 ], long: 0.3, wide: 0.03, much: 1 }, { at: [ thin.x, 0.72 ], long: 0.2, wide: 0.02, much: 0.8 }, { at: [ main.x + 0.03, 0.44 ], long: 0.16, wide: 0.03, much: 1 }, { at: [ main.x - 0.02, 1.24 ], long: 0.2, wide: 0.026, much: 0.8 } ];
			growWall( mesh, n.wall, 1.3, high, own, ( p ) => {

				tinted( p, [ 0.15, 0.135, 0.1 ], 0.7 * runsAt( runs, p.x, p.y, own % 50 ), 0.92 );
				// (what the gutter splashes up, and a paler strip behind the pipe that no brush has reached)
				const splash = smoothstep( 0.3, 0.02, p.y + 0.12 * uneven( p.x / 0.12, p.y / 0.12, 3 ) + 0.35 * Math.abs( p.x - main.x ) );
				tinted( p, [ 0.13, 0.115, 0.08 ], 0.8 * splash, 0.93 );
				tinted( p, [ 0.42, 0.4, 0.35 ], 0.6 * smoothstep( 0.035, 0.02, Math.abs( p.x - main.x ) + 0.01 * noise3( p.y / 0.05, 1, 2 ) ), 0.92 );

			} );

		} );
		const X0 = main.x, z = main.off, R = main.r, r = branch.r, print = printed( n.text, 0.00125 );
		alone( s, 'stack', ( mesh, own ) => {

			growPipe( mesh, n.white, upright( X0, z, 0.2, tee - 0.08 ), R, own );
			growPipe( mesh, n.white, upright( X0, z, tee + 0.12, high ), R, own + 1 );
			touched( mesh, 'plastic', ( p ) => {

				// (the lower length is the older one)
				sunned( p, own % 40, p.y < tee ? 1.35 : 0.8 );
				if ( p.y < tee ) shaded( p, 0.93 );
				soiled( p, own % 30, 1.7 );
				const a = Math.atan2( p.x - X0, p.z - z ) * R + 0.022;
				tinted( p, [ 0.03, 0.035, 0.05 ], 0.8 * print( p.y < tee ? p.y - 0.42 : p.y - 0.93, 0.0088 - a ) * clamped( 0.75 + 0.6 * noise3( p.x / 0.01, p.y / 0.03, 4 ) ), 0.5 );
				// (mortar the plasterer let fall)
				if ( noise3( p.x / 0.006, p.y / 0.007, p.z / 0.006 ) + 0.5 * noise3( p.x / 0.07, p.y / 0.1, 9 ) > 0.78 ) { tinted( p, [ 0.36, 0.34, 0.3 ], 0.9, 0.95 ); p.lift = 0.0006; }

			} );

		} );
		alone( s, 'shoe', ( mesh, own ) => {

			const w = wayOf( bentAt( [ [ X0, 0.262, z ], [ X0, 0.135, z ], [ X0, 0.055, z + 0.1 ] ], 0.11 ) );
			growPipe( mesh, { ...n.hollow }, w, R + 0.003, own, ( q ) => R + 0.0004 + ( q < 0.06 ? sleeve( 0, 0.0052, 0.12, [ 0.012 ] )( q ) : 0.0052 - 0.003 * smoothstep( 0.06, 0.066, q ) ) );
			touched( mesh, 'plastic', ( p ) => { sunned( p, 7, 0.55 ); soiled( p, own % 30, 1.6 ); dusted( p, 0.5, 3, [ 0.2, 0.18, 0.13 ] ); if ( p.y < 0.13 ) tinted( p, [ 0.13, 0.12, 0.08 ], 0.5 * smoothstep( 0.13, 0.03, p.y ), 0.85 ); } );

		} );
		s.place( s.kind( 'wye', [], 1, ( mesh, own ) => { growCarved( mesh, n.wye, own ); touched( mesh, 'plastic', ( p ) => { const k = p.nz; p.r *= 1 - 0.02 * ( 1 - k ); p.g *= 0.95 + 0.04 * k; p.b *= 0.84 + 0.12 * k; dusted( p, 0.4, 2, DUST, p.nx ); } ); } ), [ X0, tee, z ], Y, X );
		// the arm: up at 45°, level for a hand's breadth, and round into the wall
		const c = Math.SQRT1_2, start = 0.15, reach = 0.4, P = ( t: number ): Vec => [ X0 + c * t, tee + c * t, z ], top = P( reach ), side: Vec = [ 0.33, top[ 1 ] + 0.004, z ], fitting = ( from: Vec, at: Vec, to: Vec, own: number, mesh: Mesh ) => { const back = unit( minus( from, at ) ), on = unit( minus( to, at ) ), l = 0.088, w = wayOf( bentAt( [ [ 0, 1, 2 ].map( ( e ) => at[ e ] + l * back[ e ] ) as Vec, at, [ 0, 1, 2 ].map( ( e ) => at[ e ] + l * on[ e ] ) as Vec ], 0.052 ) ); growPipe( mesh, n.white, w, r + 0.004, own, sleeve( r + 0.0003, 0.0036, w.long, [ 0.0125, w.long - 0.0125 ] ) ); };
		alone( s, 'arm', ( mesh, own ) => {

			growPipe( mesh, n.white, wayOf( [ P( start ), P( ( start + reach ) / 2 ), P( reach - 0.05 ) ] ), r, own );
			growPipe( mesh, n.white, wayOf( [ blend( top, side, 0.3 ), blend( top, side, 0.5 ), blend( top, side, 0.7 ) ] ), r, own + 1 );
			growPipe( mesh, n.white, wayOf( [ [ side[ 0 ], side[ 1 ], z - 0.05 ], [ side[ 0 ], side[ 1 ], z / 3 ], [ side[ 0 ], side[ 1 ], - 0.01 ] ], [ 0, - 1, 0 ] ), r, own + 2 );
			fitting( P( start ), top, side, own + 3, mesh );
			fitting( top, side, [ side[ 0 ], side[ 1 ], - 0.2 ], own + 4, mesh );
			touched( mesh, 'plastic', ( p ) => { sunned( p, own % 40, 0.45 ); soiled( p, own % 30, 1.5 ); dusted( p, 0.9, own % 20, [ 0.2, 0.18, 0.135 ] ); } );

		} );
		s.place( s.kind( 'rose', [], 1, ( mesh, own ) => { growCarved( mesh, n.rose, own ); touched( mesh, 'plastic', ( p ) => tinted( p, [ 0.4, 0.35, 0.24 ], 0.3 ) ); } ), [ side[ 0 ], side[ 1 ], - 0.001 ], [ 0, 0, 1 ], Y );
		alone( s, 'thin', ( mesh, own ) => {

			growPipe( mesh, n.grey, upright( thin.x, thin.off, 0, 0.66 ), thin.r, own );
			growPipe( mesh, n.grey, upright( thin.x + 0.001, thin.off, 0.62, high ), thin.r, own + 1 );
			growPipe( mesh, n.grey, upright( thin.x, thin.off, 0.595, 0.675 ), thin.r + 0.004, own + 2, sleeve( thin.r + 0.0003, 0.0032, 0.08, [ 0.069 ] ) );
			touched( mesh, 'plastic', ( p ) => { tinted( p, [ 0.42, 0.42, 0.4 ], 0.4 * smoothstep( - 0.2, 0.9, p.nz ) * clamped( 0.7 + 0.5 * uneven( p.x / 0.1, p.y / 0.2, 5 ) ), 0.7 ); soiled( p, own % 30 ); dusted( p, 0.7, 4 ); } );

		} );
		const clipped = ( k: number, at: Vec, y: Vec = X ) => s.place( s.kind( 'clip', [ k ], 2, ( mesh, own ) => { growCarved( mesh, n.clips[ k ], own ); touched( mesh, 'steel', ( p ) => { rusted( p, 0.55 * bell( ( p.z + 0.004 ) / 0.012, ( Math.abs( p.y ) - 0.066 ) / 0.012 ) + 0.18, own % 40 ); dusted( p, 0.5, 3, DUST, p.nx ); } ); } ), at, y === X ? Y : X, y );
		for ( const y of [ 0.4, 1.2 ] ) clipped( 0, [ X0, y, z ] );
		for ( const y of [ 0.28, 1.13 ] ) clipped( 2, [ thin.x, y, thin.off ] );

	},
	polycarbonate: ( build, { sheets: n }, seed ) => {

		const s = build.structure( { age: 0.5, damp: 0.05 }, seed ), { thick, skin, rib, wide, long, pitch, high, join } = n, up: Vec = [ 0, Math.sin( pitch ), - Math.cos( pitch ) ], out: Vec = [ 0, Math.cos( pitch ), Math.sin( pitch ) ], Z: Vec = [ 0, 0, 1 ];
		// (all that lies in the slope is grown flat, x across, y up the slope, z out of it, and laid there as one)
		const laid = ( name: string, grow: ( mesh: Mesh, own: number ) => void ) => s.place( s.kind( name, [], 1, grow ), [ 0, high, 0 ], X, up ), H = long / 2;
		for ( const e of [ - 1, 1 ] ) laid( `sheet ${ e }`, ( mesh, own ) => {

			const x0 = e < 0 ? - wide - 0.004 : 0.004, count = Math.floor( wide / rib ), o = own % 60, chance = ( k: number, m: number ) => { const v = Math.sin( ( k + 1 ) * 12.9898 + m * 78.233 + o ) * 43758.5453; return v - Math.floor( v ); };
			// (in one channel it has crept far up, in the next hardly at all)
			const dirt = ( x: number, y: number ) => { const k = Math.floor( ( x - x0 ) / rib ), far = 0.05 + 0.75 * chance( k, 1 ) ** 3 + 0.12 * ( 1 + noise3( k / 9, o, 1 ) ), t = ( y + H ) / far; return clamped( ( 0.85 - 0.35 * chance( k, 2 ) ) * smoothstep( 1.1, 0.1, t + 0.25 * noise3( k * 3.1, y / 0.04, o ) ) + 0.5 * smoothstep( 0.05, 0, H - y ) ); };
			const bow = ( x: number, y: number ) => 0.0022 * noise3( x / 0.35 + o, y / 0.45, 1 ), at: Sides = [ x0, x0 + count * rib, - H, H ], light: Light = { surface: 'cellular', thick: skin, fine: [ rib / 4, 0.02 ], bow };
			growLight( mesh, { ...light, dust: ( x, y ) => 0.32 * clamped( 0.6 + uneven( x / 0.12 + o, y / 0.3, 2 ) ) + 0.3 * smoothstep( 0.1, 0, y + H ) }, at, thick - skin / 2, o );
			growLight( mesh, { ...light, dust: dirt }, at, skin / 2, o );
			// the ribs between the two skins
			const m = mesh.surface( 'cellular' ), steps = 28;
			for ( let k = 0; k <= count; k ++ ) for ( const f of [ - 1, 1 ] ) {

				const x = x0 + k * rib + f * 0.00022, first = m.count;
				for ( let j = 0; j <= steps; j ++ ) for ( const h of f > 0 ? [ 1, 0 ] : [ 0, 1 ] ) { const y = - H + long * j / steps; m.vertex( [ x, y, bow( x, y ) + ( h ? thick - skin : skin ) ], [ f, 0, 0 ], x, y, [ h ? 0 : 0.6 * dirt( x - f * 0.001, y ), 1, 0, 0 ], 0, 0, 0 ); }
				// (up the slope, crossed with the way from skin to skin, looks to one side or the other)
				m.grid( first, steps, 1 );

			}

		} );
		laid( 'profiles', ( mesh, own ) => {

			const b = join, t = 0.0016, low = - 0.0022, over = thick + 0.0022;
			// (an H where two sheets meet, a U along the eave over the tape, a flat bar at the head)
			growBar( mesh, n.aluminium, [ [ - b, low - t ], [ b, low - t ], [ b, low ], [ 0.001, low ], [ 0.001, over ], [ b, over ], [ b, over + t ], [ 0.6 * b, over + 0.003 ], [ - 0.6 * b, over + 0.003 ], [ - b, over + t ], [ - b, over ], [ - 0.001, over ], [ - 0.001, low ], [ - b, low ] ], { from: [ 0, - H - 0.004, 0 ], to: [ 0, H, 0 ], a: X, b: Z }, own, 0.0005 );
			for ( const [ x0, x1 ] of [ [ - wide - 0.008, - b - 0.001 ], [ b + 0.001, wide + 0.008 ] ] ) growBar( mesh, n.aluminium, [ [ - 0.005, - 0.0028 ], [ 0.024, - 0.0028 ], [ 0.024, - 0.0014 ], [ - 0.0035, - 0.0014 ], [ - 0.0035, thick + 0.0014 ], [ 0.024, thick + 0.0014 ], [ 0.024, thick + 0.0028 ], [ - 0.005, thick + 0.0028 ] ], { from: [ x0, - H, 0 ], to: [ x1, - H, 0 ], a: Y, b: Z }, own + 3, 0.0005 );
			touched( mesh, 'steel', ( p ) => { dusted( p, 0.6, 3, DUST, p.nz ); tinted( p, [ 0.25, 0.24, 0.2 ], 0.3 * clamped( uneven( p.x / 0.03, p.y / 0.05, 4 ) + 0.3 ), 0.7 ); } );

		} );
		const purlins = [ - 0.4, 0.36 ], down = - 0.004;
		laid( 'rubber', ( mesh, own ) => { for ( const y of purlins ) growBar( mesh, n.rubber, oblong( - 0.016, 0.016, down, - 0.0002 ), { from: [ - wide - 0.01, y, 0 ], to: [ wide + 0.01, y, 0 ], a: Y, b: Z }, own ); } );
		laid( 'steelwork', ( mesh, own ) => {

			for ( const y of purlins ) growBar( mesh, n.tube, oblong( - 0.02, 0.02, down - 0.04, down ), { from: [ - wide - 0.03, y, 0 ], to: [ wide + 0.03, y, 0 ], a: Y, b: Z }, own, 0.004 );
			for ( const x of [ - 0.62, 0.62 ] ) growBar( mesh, n.tube, oblong( - 0.025, 0.025, down - 0.09, down - 0.0398 ), { from: [ x, - H + 0.02, 0 ], to: [ x, H, 0 ], a: X, b: Z }, own + 5, 0.004 );
			touched( mesh, 'enamel', ( p ) => { rusted( p, 0.42 * Math.max( ...purlins.map( ( y ) => bell( ( Math.abs( p.x ) - 0.62 ) / 0.04, ( p.y - y ) / 0.035, ( p.z + 0.044 ) / 0.012 ) ) ) + 0.3 * smoothstep( 0.02, 0, Math.min( p.y + H - 0.02, wide + 0.03 - Math.abs( p.x ) ) ), own % 40 ); tinted( p, [ 0.2, 0.19, 0.15 ], 0.2 * clamped( 0.2 + uneven( p.x / 0.05, p.y / 0.05, 7 ) ), 0.7 ); } );

		} );
		for ( const x of [ - 0.62, 0.62 ] ) s.place( s.kind( 'cap', [], 1, ( mesh, own ) => growCarved( mesh, n.cap, own ) ), [ x, high + up[ 1 ] * ( - H + 0.018 ) + out[ 1 ] * ( down - 0.065 ), up[ 2 ] * ( - H + 0.018 ) + out[ 2 ] * ( down - 0.065 ) ], X, out );
		for ( const x of [ - 0.62, - 0.36, 0.36, 0.62 ] ) for ( const y of purlins ) s.place( s.kind( 'screw', [], 2, ( mesh, own ) => growCarved( mesh, n.screw, own ) ), [ x, high + up[ 1 ] * y + out[ 1 ] * thick, up[ 2 ] * y + out[ 2 ] * thick ], X, up );
		// the posts it stands on
		alone( s, 'posts', ( mesh, own ) => {

			for ( const x of [ - 0.62, 0.62 ] ) for ( const y of [ - 0.4, 0.44 ] ) growBar( mesh, n.tube, oblong( - 0.025, 0.025, - 0.025, 0.025 ), { from: [ x, 0, up[ 2 ] * y ], to: [ x, high + up[ 1 ] * y + ( down - 0.09 ) / out[ 1 ] + 0.004, up[ 2 ] * y ], a: X, b: Z }, own, 0.004 );
			touched( mesh, 'enamel', ( p ) => tinted( p, [ 0.2, 0.19, 0.15 ], 0.2 * threads( p.x + p.z, p.y, 5 ), 0.7 ) );

		} );

	},
	feltroof: ( build, { felt: n }, seed ) => {

		const s = build.structure( { age: 0.45, damp: 0.08 }, seed ), { wide, deep, up, cove, thick } = n, back = - deep / 2, quarter = cove * Math.PI / 2, long = up + quarter + deep - cove, o = seed % 13;
		/** So far down the upstand, round the cove and out over the roof: where that is, and which way the face looks. */
		const along = ( d: number ): { y: number; z: number; ny: number; nz: number } => { if ( d < up ) return { y: cove + up - d, z: back, ny: 0, nz: 1 }; if ( d < up + quarter ) { const a = ( d - up ) / cove; return { y: cove * ( 1 - Math.sin( a ) ), z: back + cove * ( 1 - Math.cos( a ) ), ny: Math.sin( a ), nz: Math.cos( a ) }; } return { y: 0, z: back + cove + d - up - quarter, ny: 1, nz: 0 }; };
		// the edges of what lies on top: a second roll beside the first, the next one over its end, the strip that goes up the wall, a repair
		const flat = up + quarter - cove, wob = ( t: number, k: number ) => 0.0035 * noise3( t / 0.09 + o, k, 1.3 ) + 0.0016 * noise3( t / 0.02, k + o, 4.1 );
		const seam = 0.1, end = 0.42, strip = up + quarter + 0.1, patch = { x: - 0.42, d: flat + 0.78, w: 0.17, h: 0.13, turn: 0.13 };
		const inPatch = ( x: number, d: number ) => { const c = Math.cos( patch.turn ), t = Math.sin( patch.turn ), u = Math.abs( ( x - patch.x ) * c + ( d - patch.d ) * t ) - patch.w + 0.02, v = Math.abs( ( d - patch.d ) * c - ( x - patch.x ) * t ) - patch.h + 0.02; return 0.02 - Math.hypot( Math.max( 0, u ), Math.max( 0, v ) ) - Math.min( 0, Math.max( u, v ) ) + wob( x + d, 5 ); };
		// (how far a place lies within each of them, metres)
		const rolls: ReadonlyArray<( x: number, d: number ) => number> = [ ( x, d ) => x - seam + wob( d, 1 ), ( x, d ) => Math.min( seam - 0.004 - x, d - flat - end + wob( x, 2 ) ), ( x, d ) => strip - d + wob( x, 3 ), inPatch ];
		const blister = ( x: number, d: number ) => 0.013 * bell( ( x - 0.5 ) / 0.085, ( d - flat - 0.86 ) / 0.07 ), step = ( v: number ) => smoothstep( - 0.0012, 0.0012, v );
		const height = ( x: number, d: number ) => rolls.reduce( ( h, f ) => h + thick * step( f( x, d ) ), 0 ) + blister( x, d );
		const lies = ( x: number, d: number, more = 0 ): Vec => { const { y, z, ny, nz } = along( d ), h = height( x, d ) + more; return [ x, y + h * ny, z + h * nz ]; };
		alone( s, 'felt', ( mesh, own ) => {

			growSheet( mesh, n.sheet, [ wide, long ], ( u, v ) => lies( u, v + long / 2 ), own );
			touched( mesh, 'felt', ( p ) => {

				const d = p.z > back + cove ? p.z - back - cove + up + quarter : up + quarter * 0.5 - ( p.y - 0.02 ), f = rolls.map( ( g ) => g( p.x, d ) ), fresh = step( f[ 3 ] );
				shaded( p, 1 - 0.38 * fresh );
				// (each roll came from another batch)
				shaded( p, 1 + 0.07 * step( f[ 0 ] ) - 0.06 * step( f[ 1 ] ) - 0.05 * step( f[ 2 ] ) );
				// (the flame has sunk the grit along a lap, and tar has come through)
				for ( const [ k, v ] of f.entries() ) { const w = 0.013 + 0.013 * noise3( ( p.x + d ) / 0.05, k, o ); tinted( p, [ 0.022, 0.021, 0.02 ], 0.92 * smoothstep( w, 0.35 * w, Math.abs( v - 0.3 * w ) + 0.004 * noise3( p.x / 0.004, d / 0.004, k ) ), 0.6 ); }
				if ( p.ny < 0.5 ) return tinted( p, [ 0.2, 0.19, 0.16 ], 0.35 * threads( p.x, p.y, o, 0.02 ), 0.95 );
				// (a puddle that has dried from its rim inward, ring by ring)
				const pond = Math.hypot( ( p.x - 0.36 ) / 0.36, ( d - flat - 0.98 ) / 0.24 ) + 0.16 * uneven( p.x / 0.2 + o, d / 0.2, 2 ), ring = Math.max( bell( ( pond - 1 ) / 0.035 ), 0.7 * bell( ( pond - 0.8 ) / 0.03 ), 0.5 * bell( ( pond - 0.58 ) / 0.04 ) );
				tinted( p, [ 0.25, 0.232, 0.19 ], clamped( 0.32 * smoothstep( 1.02, 0.5, pond ) + 0.45 * ring ) * clamped( 0.8 + 0.5 * noise3( p.x / 0.012, d / 0.012, 8 ) ), 0.95 );
				// (moss and silt where a lap holds the water back)
				tinted( p, [ 0.085, 0.09, 0.045 ], 0.6 * smoothstep( 0.02, 0, d - strip ) * smoothstep( - 0.02, 0.01, d - strip ) * clamped( 0.3 + uneven( p.x / 0.06, 1, o ) ), 0.95 );

			} );

		} );
		alone( s, 'beads', ( mesh, own ) => {

			/** a bead of tar along an edge, broad here and gone there */
			const bead = ( points: readonly Point[], key: number, side: number ) => {

				const w = wayOf( points.map( ( [ x, d ] ) => lies( x, d ) ), [ 0, - 1, 0.02 ] );
				if ( side === 0 ) return;
				growPipe( mesh, n.bead, w, 0.0055, own + key, ( q, a ) => { const fat = 0.0052 * ( 0.75 + 0.75 * noise3( q / 0.035 + o, key, 2 ) + 0.35 * noise3( q / 0.011, key + o, 5 ) ), end = Math.min( 1, q / 0.004, ( w.long - q ) / 0.004 ); return Math.max( 0.0005, fat * end * ( 0.62 + 0.38 * Math.abs( Math.sin( a ) ) ) ); } );

			}, line = ( from: Point, to: Point, off: ( t: number ) => number, over: 0 | 1 ): Point[] => Array.from( { length: 161 }, ( _, k ): Point => { const t = k / 160, x = from[ 0 ] + ( to[ 0 ] - from[ 0 ] ) * t, d = from[ 1 ] + ( to[ 1 ] - from[ 1 ] ) * t; return over ? [ x, d + off( x ) ] : [ x + off( d ), d ]; } );
			bead( line( [ seam - 0.0012, strip ], [ seam - 0.0012, long ], ( d ) => - wob( d, 1 ), 0 ), 1, 1 );
			bead( line( [ - wide / 2, flat + end - 0.0012 ], [ seam - 0.004, flat + end - 0.0012 ], ( x ) => - wob( x, 2 ), 1 ), 2, 1 );
			bead( line( [ - wide / 2, strip + 0.0012 ], [ wide / 2, strip + 0.0012 ], ( x ) => wob( x, 3 ), 1 ), 3, 1 );
			const c = Math.cos( patch.turn ), t = Math.sin( patch.turn ), rim = [ [ - 1, - 1 ], [ 1, - 1 ], [ 1, 1 ], [ - 1, 1 ], [ - 1, - 1 ] ].map( ( [ a, b ] ): Vec => [ a * patch.w, 0, b * patch.h ] ), bent = bentAt( rim, 0.02, 8 );
			bead( bent.flatMap( ( q, k ) => k + 1 < bent.length ? Array.from( { length: 10 }, ( _, i ) => blend( q, bent[ k + 1 ], i / 10 ) ) : [ q ] ).map( ( [ u, , v ] ): Point => [ patch.x + u * c - v * t, patch.d + v * c + u * t ] ), 4, 1 );
			touched( mesh, 'bitumen', ( p ) => dusted( p, 0.2, own % 30 ) );

		} );
		alone( s, 'bar', ( mesh, own ) => {

			const y = cove + up - 0.03, z = back + 2 * thick;
			growBar( mesh, n.bar, [ [ 0, - 0.0125 ], [ 0.0028, - 0.0125 ], [ 0.0028, 0.0125 ], [ 0.007, 0.018 ], [ 0.0055, 0.0195 ], [ 0, 0.0135 ] ], { from: [ - wide / 2, y, z ], to: [ wide / 2, y, z ], a: [ 0, 0, 1 ], b: Y }, own );
			growBar( mesh, n.sealant, [ [ - 0.012, 0.012 ], [ 0.003, 0.0145 ], [ 0.0045, 0.02 ], [ - 0.002, 0.027 ], [ - 0.012, 0.031 ] ], { from: [ - wide / 2, y, z ], to: [ wide / 2, y, z ], a: [ 0, 0, 1 ], b: Y }, own + 1, 0.003 );
			touched( mesh, 'steel', ( p ) => { dusted( p, 0.7, 3 ); tinted( p, [ 0.2, 0.19, 0.16 ], 0.3 * threads( p.x, p.y, 4 ), 0.75 ); } );
			touched( mesh, 'plastic', ( p ) => { dusted( p, 0.6, 4 ); soiled( p, 5 ); } );

		} );
		for ( let k = 0; k < 7; k ++ ) s.place( s.kind( 'screw', [], 3, ( mesh, own ) => { growCarved( mesh, n.screw, own ); touched( mesh, 'steel', ( p ) => rusted( p, 0.3, own % 30 ) ); } ), [ - 0.75 + 0.25 * k, cove + up - 0.032, back + 2 * thick + 0.0028 ], X, Y );
		s.place( s.kind( 'wall', [], 1, ( mesh, own ) => growWall( mesh, { ...n.wall, thick: 0.13 }, wide, 0.5, own, ( p ) => tinted( p, [ 0.1, 0.095, 0.075 ], 0.55 * smoothstep( 0.32, 0.5, p.y + 0.06 * uneven( p.x / 0.06, p.y / 0.1, 3 ) ), 0.93 ) ) ), [ 0, - 0.08, back - 0.001 ], X, Y );
		s.place( s.kind( 'coping', [], 1, ( mesh, own ) => { growCarved( mesh, n.coping, own ); touched( mesh, 'render', ( p ) => tinted( p, [ 0.085, 0.085, 0.07 ], 0.55 * clamped( 0.35 * p.ny + 0.2 + 0.6 * uneven( p.x / 0.1, p.y / 0.1, p.z / 0.1 ) ), 0.93 ) ); } ), [ 0, 0.448, back - 0.066 ], X, Y );
		s.place( s.kind( 'deck', [], 1, ( mesh, own ) => growCarved( mesh, n.deck, own ) ), [ 0, - 0.0445, 0 ], X, Y );

	},
	awning: ( build, { awning: n }, seed ) => {

		const s = build.structure( { age: 0.4, damp: 0.02 }, seed ), { wide, from, to, sag, hang, scallop, stripe, green, cream } = n, W = wide / 2, ly = to[ 0 ] - from[ 0 ], lz = to[ 1 ] - from[ 1 ], long = Math.hypot( ly, lz ), Z: Vec = [ 0, 0, 1 ], o = seed % 17;
		const striped = ( p: Place, x: number, bleach: number ): void => {

			// (woven in, not printed: the edge of a stripe is as sharp as a thread)
			const k = Math.floor( ( x + W ) / stripe ), dark = k % 2 === 0, c = dark ? green : cream, f = [ p.r / cream[ 0 ], p.g / cream[ 1 ], p.b / cream[ 2 ] ], faded = dark ? bleach : 0.35 * bleach;
			[ p.r, p.g, p.b ] = [ c[ 0 ] + ( 0.3 - c[ 0 ] ) * faded, c[ 1 ] + ( 0.35 - c[ 1 ] ) * faded, c[ 2 ] + ( 0.3 - c[ 2 ] ) * faded ].map( ( v, e ) => v * f[ e ] );

		};
		alone( s, 'cloth', ( mesh, own ) => {

			// (it hangs between the roller and the bar; the hem over each arm is drawn tight, and its free sides curl up a little)
			growSheet( mesh, n.cloth, [ wide, long ], ( u, v ) => { const t = v / long + 0.5, dip = 4 * t * ( 1 - t ), h = - sag * dip * ( 1 - 0.55 * Math.abs( u / W ) ** 5 ) + 0.004 * dip * noise3( u / 0.4 + o, t * 2, 1 ) - 0.003 * t * Math.cos( 9 * u ); return [ u, from[ 0 ] + ly * t + h, from[ 1 ] + lz * t ]; }, own );
			touched( mesh, 'canvas', ( p ) => {

				const t = ( p.z - from[ 1 ] ) / lz, bleach = clamped( 0.12 + 0.3 * smoothstep( 0.2, 1, t ) + 0.3 * smoothstep( 0.93, 1, t ) + 0.1 * uneven( p.x / 0.4 + o, p.z / 0.3, 2 ) );
				striped( p, p.x, bleach );
				// (two widths sewn together, thread and all)
				const hem = Math.min( Math.abs( p.x + 0.42 ), Math.abs( p.x - 0.63 ), W - Math.abs( p.x ) );
				shaded( p, 1 - 0.3 * smoothstep( 0.012, 0.009, hem ) + 0.1 * smoothstep( 0.003, 0, hem ) );
				// (soot and algae where it lies against the wall, streaks down from there)
				tinted( p, [ 0.08, 0.085, 0.055 ], 0.42 * clamped( smoothstep( 0.3, 0, t + 0.12 * uneven( p.x / 0.1, p.z / 0.1, o ) ) + 0.35 * threads( p.x, 1 - t, o, 0.03 ) - 0.05 ), 0.9 );
				// (and what birds do)
				tinted( p, [ 0.62, 0.61, 0.56 ], 0.8 * smoothstep( 0.8, 0.86, noise3( p.x / 0.02 + o, p.z / 0.026, 5 ) + 0.5 * noise3( p.x / 0.3, p.z / 0.3, 8 ) ), 0.9 );

			} );

		} );
		alone( s, 'valance', ( mesh, own ) => {

			const { every, deep } = scallop, top = to[ 0 ] - 0.012, foot = ( u: number ) => { const t = ( ( u + W ) / every % 1 + 1 ) % 1; return hang / 2 - deep + deep * Math.sqrt( Math.max( 0, 1 - ( 2 * t - 1 ) ** 2 ) ); };
			growSheet( mesh, { ...n.cloth, fine: 0.0016, along: 0.0016 }, [ wide, hang ], ( u, v ) => { const t = v / hang + 0.5; return [ u, top - t * hang, to[ 1 ] + 0.0285 + t * ( 0.013 * Math.sin( 13 * u + 1.2 * Math.sin( 4 * u + o ) ) + 0.008 * noise3( u / 0.1, o, t ) ) - 0.012 * t * t ]; }, own, ( u, v ) => v - foot( u ) );
			touched( mesh, 'canvas', ( p ) => { striped( p, p.x, 0.32 + 0.1 * uneven( p.x / 0.3, p.y / 0.1, o ) ); const v = top - p.y - hang / 2, rim = foot( p.x ) - v; if ( rim < 0.013 ) tinted( p, [ 0.05, 0.14, 0.085 ], 0.92 * smoothstep( 0.0135, 0.0125, rim ), 0.85 ); tinted( p, [ 0.1, 0.095, 0.06 ], 0.4 * smoothstep( 0.06, 0, rim + 0.03 * uneven( p.x / 0.04, p.y / 0.04, o ) ), 0.9 ); } );

		} );
		const y0 = from[ 0 ] - 0.1, elbow = ( e: number ): { shoulder: Vec; elbow: Vec; hand: Vec; flat: Vec } => { const shoulder: Vec = [ e * ( W - 0.12 ), y0, 0.13 ], hand: Vec = [ e * ( W - 0.15 ), to[ 0 ] - 0.028, to[ 1 ] - 0.03 ], span = minus( hand, shoulder ), l = Math.hypot( ...span ), u = unit( span ), inward = unit( minus( [ - e, 0, 0 ], [ u[ 0 ] * - e * u[ 0 ], u[ 1 ] * - e * u[ 0 ], u[ 2 ] * - e * u[ 0 ] ] ) ), far = Math.sqrt( n.arm ** 2 - ( l / 2 ) ** 2 ); return { shoulder, hand, elbow: [ 0, 1, 2 ].map( ( k ) => ( shoulder[ k ] + hand[ k ] ) / 2 + far * inward[ k ] ) as Vec, flat: unit( crossed( u, inward ) ) }; };
		alone( s, 'bars', ( mesh, own ) => {

			// (the bar in front, a groove along it for the hem; the square bar on the wall; the arms)
			growBar( mesh, n.bar, [ [ - 0.022, - 0.03 ], [ 0.018, - 0.03 ], [ 0.024, - 0.012 ], [ 0.021, - 0.01 ], [ 0.021, - 0.006 ], [ 0.024, - 0.004 ], [ 0.02, 0.012 ], [ - 0.004, 0.019 ], [ - 0.022, 0.012 ] ], { from: [ - W - 0.02, to[ 0 ] - 0.016, to[ 1 ] ], to: [ W + 0.02, to[ 0 ] - 0.016, to[ 1 ] ], a: Z, b: Y }, own, 0.003 );
			growBar( mesh, n.bar, oblong( - 0.02, 0.02, - 0.02, 0.02 ), { from: [ - W - 0.04, y0 + 0.012, 0.055 ], to: [ W + 0.04, y0 + 0.012, 0.055 ], a: Z, b: Y }, own + 1, 0.002 );
			for ( const e of [ - 1, 1 ] ) { const { shoulder, elbow: mid, hand, flat } = elbow( e ); for ( const [ p, q ] of [ [ shoulder, mid ], [ mid, hand ] ] ) { const u = unit( minus( q, p ) ); growBar( mesh, n.bar, [ [ - 0.012, - 0.02 ], [ 0.012, - 0.02 ], [ 0.015, 0 ], [ 0.012, 0.02 ], [ - 0.012, 0.02 ], [ - 0.015, 0 ] ], { from: p, to: q, a: flat, b: crossed( flat, u ) }, own + 2 + e, 0.006 ); } }
			touched( mesh, 'enamel', ( p ) => { dusted( p, 0.7, 3 ); soiled( p, 4, 0.8 ); } );

		} );
		alone( s, 'roller', ( mesh, own ) => { growPipe( mesh, { ...n.cloth, fine: 0.0022 }, wayOf( [ [ - W - 0.015, from[ 0 ] - 0.036, from[ 1 ] ], [ 0, from[ 0 ] - 0.037, from[ 1 ] ], [ W + 0.015, from[ 0 ] - 0.036, from[ 1 ] ] ], [ 0, 1, 0 ] ), 0.036, own ); touched( mesh, 'canvas', ( p ) => { striped( p, p.x, 0.12 ); tinted( p, [ 0.08, 0.08, 0.055 ], 0.35, 0.9 ); } ); } );
		const knuckle = s.kind( 'knuckle', [], 1, ( mesh, own ) => growCarved( mesh, n.knuckle, own ) );
		for ( const e of [ - 1, 1 ] ) {

			const { shoulder, elbow: mid, hand, flat } = elbow( e );
			for ( const p of [ shoulder, mid, hand ] ) s.place( knuckle, p, flat, X );
			s.place( s.kind( 'bracket', [], 1, ( mesh, own ) => { growCarved( mesh, n.bracket, own ); touched( mesh, 'enamel', ( p ) => { dusted( p, 0.7, 3 ); rusted( p, 0.45 * bell( ( Math.abs( p.y ) - 0.065 ) / 0.014, ( p.x - 0.022 ) / 0.014 ), 4 ); } ); } ), [ e * ( W + 0.01 ), y0 + 0.02, 0 ], X, Y );
			s.place( s.kind( 'end', [], 1, ( mesh, own ) => growCarved( mesh, n.end, own ) ), [ e * ( W + 0.022 ), to[ 0 ] - 0.021, to[ 1 ] ], X, Y );

		}
		s.place( s.kind( 'wall', [], 1, ( mesh, own ) => growWall( mesh, { ...n.wall, fine: 0.004, along: 0.004 }, 3.8, 2.7, own, ( p ) => tinted( p, [ 0.14, 0.125, 0.09 ], 0.6 * runsAt( [ { at: [ - W, 1.78 ], long: 0.25, wide: 0.03, much: 1 }, { at: [ W, 1.78 ], long: 0.3, wide: 0.03, much: 1 } ], p.x, p.y, 4 ), 0.92 ) ) ), ORIGIN, X, Y );

	},
	cables: ( build, { cables: n }, seed ) => {

		const s = build.structure( { age: 0.45, damp: 0.03 }, seed ), { holds, at, sag, out, strands } = n, o = seed % 19, last = holds.length - 1;
		/** The middle of the bundle at a place along the wall: it hangs from clip to clip. */
		const hung = ( x: number ): { y: number; t: number } => { let k = 0; while ( k + 2 <= last && holds[ k + 1 ] < x ) k ++; const t = clamped( ( x - holds[ k ] ) / ( holds[ k + 1 ] - holds[ k ] ) ), span = holds[ k + 1 ] - holds[ k ]; return { y: at + 0.006 * Math.sin( 7 * k ) - sag * ( span / 0.45 ) ** 2 * 4 * t * ( 1 - t ), t: 4 * t * ( 1 - t ) }; };
		const colour = ( p: Place, { colour: c, rough }: Strand, own: number ): void => {

			const f = p.g / 0.5;
			[ p.r, p.g, p.b ] = [ c[ 0 ] * f, c[ 1 ] * f, c[ 2 ] * f ];
			p.rough = rough + 0.1 * noise3( p.x / 0.04 + own, p.y / 0.04, 2 );
			if ( c[ 0 ] > 0.4 ) sunned( p, own, 0.9 );
			else tinted( p, [ 0.16, 0.16, 0.155 ], 0.22 * smoothstep( - 0.2, 0.9, p.nz ), 0.75 );
			dusted( p, 0.65, own, [ 0.24, 0.215, 0.17 ] );
			soiled( p, own, 0.7 );

		};
		const laid = ( name: string, strand: Strand, points: readonly Vec[], radius?: ( r: number, long: number ) => ( s: number, a: number ) => number ) => alone( s, name, ( mesh, own ) => { const w = wayOf( points ); growPipe( mesh, strand.r < 0.0034 ? { ...n.sheath, fine: 0.0009 } : n.sheath, w, strand.r, own, radius ? radius( strand.r, w.long ) : drawnIn( strand.r, w.long ) ); touched( mesh, 'plastic', ( p ) => colour( p, strand, own % 40 ) ); } );
		// the bundle: one in the middle, the others round it, looser between two ties
		const ring = strands.slice( 1 );
		const lane = ( k: number, x: number ): Vec => { const { y, t } = hung( x ), a = k / ring.length * 6.2832 + 0.9 * noise3( x / 0.5, o, 3 ) + 1.1 * x, slack = 1 + t * ( 0.35 + 0.55 * noise3( x / 0.16 + 7 * k, o, k ) ), q = k < 0 ? 0 : ( 0.0115 + 0.0015 * Math.sin( 3 * k ) ) * slack; return [ x, y + q * Math.sin( a ) - ( k >= 0 ? 0.004 * t * Math.max( 0, noise3( x / 0.2, 3 * k, o ) ) : 0 ), out + q * Math.cos( a ) ]; };
		const xs = Array.from( { length: 137 }, ( _, k ) => - 0.68 + 0.01 * k ), whole = xs.filter( ( x ) => x <= 0.681 );
		laid( 'cable', strands[ 0 ], whole.map( ( x ) => lane( - 1, x ) ) );
		ring.forEach( ( strand, k ) => {

			// (one turns down to the box, another has been cut and hangs)
			if ( k === 3 ) return laid( `cable ${ k }`, strand, limp( [ ...whole.filter( ( x, i ) => x < - 0.01 && i % 4 === 0 ).map( ( x ) => lane( k, x ) ), [ 0.03, at - 0.045, out + 0.004 ], [ 0.055, at - 0.16, out - 0.004 ], [ 0.1, at - 0.4, out - 0.006 ], [ 0.17, 0.33, out - 0.006 ], [ 0.245, 0.36, 0.022 ], [ 0.268, 0.4, 0.018 ], [ 0.27, 0.45, 0.018 ] ], 10 ) );
			if ( k === 5 ) return laid( `cable ${ k }`, strand, limp( [ ...whole.filter( ( x, i ) => x < 0.38 && i % 4 === 0 ).map( ( x ) => lane( k, x ) ), [ 0.43, at - 0.012, out + 0.01 ], [ 0.47, at - 0.06, out + 0.012 ], [ 0.485, at - 0.13, out + 0.006 ], [ 0.478, at - 0.21, out + 0.012 ] ], 10 ) );
			laid( `cable ${ k }`, strand, whole.map( ( x ) => lane( k, x ) ) );

		} );
		alone( s, 'cut end', ( mesh, own ) => { for ( let k = 0; k < 3; k ++ ) growPipe( mesh, n.copper, wayOf( limp( [ [ 0.478, at - 0.206, out + 0.012 ], [ 0.4775 + 0.002 * ( k - 1 ), at - 0.217, out + 0.012 + 0.0015 * ( k % 2 ) ], [ 0.476 + 0.006 * ( k - 1 ), at - 0.232, out + 0.014 - 0.002 * k ] ], 8 ) ), 0.0008, own + k ); touched( mesh, 'steel', ( p ) => tinted( p, [ 0.14, 0.09, 0.05 ], 0.4, 0.7 ) ); } );
		// what was added later and never tied in: a loop let down, a long slack line, one that goes up and away
		const thinner: Strand = { r: 0.0029, colour: [ 0.022, 0.022, 0.023 ], rough: 0.46 }, stout: Strand = { r: 0.0036, colour: [ 0.027, 0.027, 0.028 ], rough: 0.52 };
		laid( 'loop', thinner, limp( [ [ - 0.68, at + 0.012, out + 0.02 ], [ - 0.5, at + 0.014, out + 0.018 ], [ - 0.3, at - 0.012, out + 0.024 ], [ - 0.1, at + 0.002, out + 0.02 ], [ 0.04, at - 0.03, out + 0.02 ], [ 0.12, at - 0.115, out + 0.012 ], [ 0.2, at - 0.15, out + 0.004 ], [ 0.275, at - 0.1, out + 0.01 ], [ 0.265, at - 0.03, out + 0.02 ], [ 0.2, at + 0.02, out + 0.024 ], [ 0.21, at + 0.075, out + 0.014 ], [ 0.27, at + 0.085, out + 0.006 ], [ 0.33, at + 0.04, out + 0.016 ], [ 0.42, at + 0.014, out + 0.02 ], [ 0.68, at + 0.012, out + 0.02 ] ], 12 ) );
		laid( 'slack', stout, limp( [ [ - 0.68, at - 0.06, out + 0.004 ], [ - 0.52, at - 0.03, out + 0.014 ], [ - 0.4, at - 0.085, out + 0.012 ], [ - 0.2, at - 0.15, out ], [ 0.02, at - 0.155, out - 0.004 ], [ 0.22, at - 0.1, out + 0.018 ], [ 0.39, at - 0.018, out + 0.018 ], [ 0.52, at - 0.075, out + 0.008 ], [ 0.68, at - 0.09, out ] ], 14 ) );
		laid( 'riser', stout, limp( [ [ 0.68, at - 0.01, out - 0.012 ], [ 0.56, at - 0.016, out - 0.012 ], [ 0.5, at + 0.02, out - 0.014 ], [ 0.485, at + 0.1, 0.008 ], [ 0.488, at + 0.22, 0.006 ] ], 14 ) );
		// a line that was mended: the joint is wound with tape and hangs lower than the rest
		const white: Strand = { r: 0.0036, colour: [ 0.58, 0.565, 0.5 ], rough: 0.46 }, slung = limp( [ [ - 0.5, at - 0.012, out + 0.012 ], [ - 0.42, at - 0.05, out + 0.012 ], [ - 0.27, at - 0.108, out + 0.004 ], [ - 0.12, at - 0.06, out + 0.008 ], [ - 0.04, at - 0.014, out + 0.013 ] ], 16 );
		laid( 'mended', white, slung );
		alone( s, 'tape', ( mesh, own ) => {

			const w = wayOf( slung.slice( 25, 41 ) ), end = drawnIn( 1, w.long, 0.02 );
			growPipe( mesh, n.fine, w, 0.0066, own, ( q, a ) => 0.0039 + 0.0033 * Math.min( 1, end( q ) ) * ( 0.8 + 0.3 * noise3( q / 0.02, 1, o ) ) + 0.0005 * ( ( q / 0.0085 + a / 6.2832 + 9 ) % 1 ) );
			touched( mesh, 'plastic', ( p ) => { shaded( p, 0.05 ); p.rough = 0.42; dusted( p, 0.6, 3 ); } );
			// (its end has let go and stands off)
			growSheet( mesh, { ...n.fine, thick: 0.0002 }, [ 0.03, 0.017 ], ( u, v ) => { const { p } = w.at( w.long * 0.62 ), t = u / 0.03 + 0.5; return [ p[ 0 ] + v, p[ 1 ] - 0.006 - 0.024 * t, p[ 2 ] + 0.004 + 0.006 * Math.sin( 3 * t ) ]; }, own );
			touched( mesh, 'plastic', ( p ) => { if ( p.g > 0.3 ) { shaded( p, 0.05 ); p.rough = 0.42; } } );

		} );
		// ties, their tails left on
		const tie = ( x: number, pale: boolean, key: number ) => alone( s, `tie ${ key }`, ( mesh, own ) => {

			const { y, t } = hung( x ), r = 0.0185 + 0.004 * t, loop = Array.from( { length: 41 }, ( _, k ): Vec => { const a = k / 40 * 6.2832 + 0.9; return [ x + 0.0016 * Math.sin( a ), y + r * Math.sin( a ), out + r * Math.cos( a ) ]; } ), tail = 0.9, p0: Vec = [ x + 0.0016 * Math.sin( tail ), y + r * Math.sin( tail ), out + r * Math.cos( tail ) ], flat = ( q: number, a: number ) => { const c = Math.abs( Math.cos( a ) ), d = Math.abs( Math.sin( a ) ); return Math.min( 0.0006 / ( c + 1e-3 ), 0.0022 / ( d + 1e-3 ) ) + 0 * q; };
			growPipe( mesh, n.fine, wayOf( loop, [ 0.001, - Math.sin( 0.9 ), - Math.cos( 0.9 ) ] ), 0.0017, own, flat );
			growPipe( mesh, n.fine, wayOf( limp( [ p0, [ x + 0.004, p0[ 1 ] + 0.012, p0[ 2 ] + 0.013 ], [ x + 0.009, p0[ 1 ] + 0.016, p0[ 2 ] + 0.03 ], [ x + 0.012, p0[ 1 ] + 0.01, p0[ 2 ] + 0.045 ] ], 8 ), [ 0.001, 1, 0.2 ] ), 0.0017, own + 1, flat );
			growCarved( mesh, { ...n.head, form: { kind: 'joined', of: [ { form: n.head.form, at: [ p0[ 0 ], p0[ 1 ] + 0.001, p0[ 2 ] + 0.001 ], turn: [ - 0.75, 0, 0 ] } ] } }, own );
			touched( mesh, 'plastic', ( p ) => { if ( ! pale ) shaded( p, 0.045 ); else sunned( p, 3 ); dusted( p, 0.4, key ); } );

		} );
		[ - 0.62, - 0.29, - 0.16, 0.1, 0.27, 0.56 ].forEach( ( x, k ) => tie( x, k % 3 !== 1, k ) );
		// the straps that carry it, each on one screw
		holds.slice( 1, - 1 ).forEach( ( x, k ) => {

			const { y } = hung( x );
			alone( s, `strap ${ k }`, ( mesh, own ) => { const r = 0.0195, a0 = 2.3, turn = r * ( 6.2832 - 1.35 ), plate = 0.034; growSheet( mesh, n.metal, [ 0.013, turn + plate ], ( u, v ) => { const d = v + ( turn + plate ) / 2; if ( d < plate ) return [ x + u, y + r + 0.004 + plate - d, 0.0012 ]; const a = a0 - ( d - plate ) / r; return [ x + u, y + r * Math.sin( a ) * 1.05, out + r * Math.cos( a ) * ( Math.cos( a ) < 0 ? 1.35 : 1 ) ]; }, own ); touched( mesh, 'steel', ( p ) => { rusted( p, 0.3 + 0.3 * noise3( p.x / 0.02, p.y / 0.02, k ), own % 30 ); dusted( p, 0.5, 2 ); } ); } );
			s.place( s.kind( 'screw', [], 2, ( mesh, own ) => { growCarved( mesh, n.screw, own ); touched( mesh, 'steel', ( p ) => rusted( p, 0.5, own % 30 ) ); } ), [ x, y + 0.041, 0.0018 ], X, Y );

		} );
		// a coil of what was left over, on a hook
		alone( s, 'coil', ( mesh, own ) => {

			const cx = - 0.4, cy = 0.46, strand = strands[ 6 ], turns = 7, line: Vec[] = [ [ cx - 0.16, at - 0.012, out + 0.01 ], [ cx - 0.155, at - 0.08, out + 0.008 ], [ cx - 0.125, at - 0.2, out ] ];
			for ( let k = 0; k <= turns * 16; k ++ ) { const a = 2.5 - k / 16 * 6.2832, i = k / 16, r = 0.096 + 0.006 * Math.sin( 2.4 * i ) + 0.003 * Math.sin( 5 * a ); line.push( [ cx + r * Math.cos( a ) * 0.92 + 0.004 * Math.sin( 1.7 * i ), cy + r * Math.sin( a ) * 1.06 + 0.004 * Math.cos( 2.1 * i ), 0.016 + 0.0052 * i + 0.003 * Math.sin( 3 * a + i ) ] ); }
			line.push( [ cx + 0.06, cy - 0.13, 0.05 ], [ cx + 0.085, cy - 0.2, 0.035 ], [ cx + 0.08, cy - 0.27, 0.03 ] );
			const w = wayOf( limp( line, 6 ) );
			growPipe( mesh, n.sheath, w, strand.r, own, drawnIn( strand.r, w.long ) );
			touched( mesh, 'plastic', ( p ) => colour( p, strand, own % 40 ) );

		} );
		s.place( s.kind( 'hook', [], 1, ( mesh, own ) => { growCarved( mesh, n.hook, own ); touched( mesh, 'steel', ( p ) => rusted( p, 0.4, 5 ) ); } ), [ - 0.402, 0.545, 0 ], X, Y );
		// the box and the pipes that come to it
		s.place( s.kind( 'box', [], 1, ( mesh, own ) => { growCarved( mesh, n.box, own ); touched( mesh, 'plastic', ( p ) => { sunned( p, 6, 0.5 ); soiled( p, 8, 0.8 ); dusted( p, 0.8, 5, [ 0.2, 0.18, 0.14 ] ); } ); } ), [ 0.31, 0.51, 0 ], X, Y );
		alone( s, 'conduits', ( mesh, own ) => {

			growPipe( mesh, n.tube, wayOf( bentAt( [ [ 0.385, 0.51, 0.018 ], [ 0.6, 0.51, 0.018 ], [ 0.6, 0, 0.018 ] ], 0.05 ) ), 0.01, own );
			growPipe( mesh, n.tube, wayOf( [ [ 0.31, 0.456, 0.018 ], [ 0.31, 0.2, 0.0175 ], [ 0.31, 0, 0.018 ] ] ), 0.01, own + 1 );
			growPipe( mesh, n.tube, wayOf( [ [ 0.35, 0.565, 0.018 ], [ 0.35, 0.8, 0.0178 ], [ 0.35, n.high, 0.018 ] ] ), 0.01, own + 2 );
			growPipe( mesh, n.tube, wayOf( [ [ 0.31, 0.25, 0.018 ], [ 0.31, 0.275, 0.018 ], [ 0.31, 0.3, 0.018 ] ] ), 0.0117, own + 3, sleeve( 0.0101, 0.0014, 0.05, [] ) );
			touched( mesh, 'plastic', ( p ) => { sunned( p, 5, 0.45 ); soiled( p, own % 20 ); dusted( p, 0.7, 6 ); } );

		} );
		for ( const [ x, y, level ] of [ [ 0.47, 0.51, 1 ], [ 0.6, 0.22, 0 ], [ 0.31, 0.13, 0 ], [ 0.35, 0.95, 0 ], [ 0.35, 0.68, 0 ] ] ) s.place( s.kind( 'saddle', [], 2, ( mesh, own ) => { growCarved( mesh, n.saddle, own ); touched( mesh, 'plastic', ( p ) => soiled( p, own % 20, 0.8 ) ); } ), [ x, y, 0.0045 ], level ? X : [ 0, - 1, 0 ], level ? Y : X );
		alone( s, 'wall', ( mesh, own ) => growWall( mesh, n.wall, n.wide, n.high, own, ( p ) => {

			const runs: Run[] = [ { at: [ 0.25, 0.46 ], long: 0.16, wide: 0.012, much: 0.6 }, { at: [ 0.375, 0.46 ], long: 0.13, wide: 0.012, much: 0.55 }, { at: [ - 0.31, 0.2 ], long: 0.12, wide: 0.02, much: 0.5 }, ...holds.slice( 1, - 1 ).map( ( x ): Run => ( { at: [ x, at - 0.02 ], long: 0.14, wide: 0.011, much: 0.55 } ) ) ];
			tinted( p, [ 0.13, 0.12, 0.095 ], 0.95 * runsAt( runs, p.x, p.y, own % 40 ), 0.92 );
			// (soot settles above what hangs there, and old holes have been filled)
			tinted( p, [ 0.17, 0.16, 0.13 ], 0.5 * bell( ( p.y - hung( p.x ).y - 0.01 ) / 0.04 ) * clamped( 0.7 + 0.5 * uneven( p.x / 0.07, p.y / 0.04, 6 ) ), 0.92 );
			for ( const [ x, y ] of [ [ - 0.13, 0.62 ], [ - 0.1, 0.63 ], [ 0.12, 0.2 ] ] ) tinted( p, [ 0.55, 0.54, 0.5 ], 0.8 * smoothstep( 0.012, 0.008, Math.hypot( p.x - x, p.y - y ) + 0.004 * noise3( p.x / 0.006, p.y / 0.006, 1 ) ), 0.93 );

		} ) );

	},
};
