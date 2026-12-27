// Woods, each with its side and its end: as it was sawn, kept under an eave, gone silver in the rain, stained,
// smoked, charred, varnished. The end of `oak` is `oakEnd`, and so with every other.
import type { Colour } from '../../../packages/render/making.ts';
import { type Materials, type Wood } from './Weather.ts';

type Two = readonly [ side: Wood, end: Wood ];
/** the wood of a pine: pale outside, tawny at the heart */
const pine: Wood = {
	kind: 'wood', gloss: 0.62, shine: 0.32, relief: { years: [ 0.00012, 0.0011 ], fibres: 0.00022 },
	paint: { kind: 'years', years: 32, late: 0.36, proud: 1, fibres: 0, long: 1, cracks: 0.35, streaks: 0.5, rays: 0, clear: 0, size: 2048 },
	fibre: { kind: 'grain', fibres: 110, long: 11, cracks: 30, dark: 0.9, streaks: 0.6, holes: 0, size: 1024 },
	colours: { sap: [ 0.62, 0.49, 0.33 ], heart: [ 0.5, 0.33, 0.185 ], knot: [ 0.19, 0.085, 0.038 ], dark: [ 0.035, 0.024, 0.017 ], hard: [ 0.66, 0.48, 0.34 ], streaks: 0.45 },
	weathering: { browned: { soft: [ 0.2, 0.1, 0.045 ], hard: [ 0.43, 0.26, 0.125 ] }, greyed: { soft: [ 0.088, 0.077, 0.067 ], hard: [ 0.3, 0.27, 0.228 ] }, strips: 0.8, soaked: [ 0.42, 0.38, 0.35 ], slick: 0.35, moss: 0.7 },
};
const pineEnd: Wood = {
	kind: 'wood', gloss: 0.8, shine: 0.16, relief: { years: [ 0.0002, 0.0008 ], fibres: 0.0003 },
	paint: { kind: 'years', years: 32, late: 0.36, proud: 0.8, fibres: 5, long: 1.5, cracks: 0.2, streaks: 0.5, rays: 110, clear: 0.7, size: 2048 },
	fibre: { kind: 'grain', fibres: 60, long: 1, cracks: 8, dark: 0.3, streaks: 0.5, holes: 0, size: 512 },
	colours: { sap: [ 0.47, 0.33, 0.195 ], heart: [ 0.36, 0.205, 0.105 ], knot: [ 0.15, 0.07, 0.034 ], dark: [ 0.03, 0.021, 0.015 ], hard: [ 0.6, 0.44, 0.32 ], streaks: 0.5 },
	weathering: { browned: { soft: [ 0.2, 0.115, 0.06 ], hard: [ 0.12, 0.066, 0.036 ] }, greyed: { soft: [ 0.16, 0.145, 0.125 ], hard: [ 0.085, 0.077, 0.068 ] }, strips: 0, soaked: [ 0.4, 0.36, 0.33 ], slick: 0.3, moss: 0.8 },
};

/** A wood by its colours: the sapwood, the heart, the dark late wood of a year, a knot; and how many lines a year shows. */
const wood = ( sap: Colour, heart: Colour, hard: Colour, knot: Colour, { late = 0.36, proud = 1, streaks = 0.45, fibres = 110, gloss = 0.62, shine = 0.32 } = {} ): [ Wood, Wood ] => {

	const dim = ( c: Colour, k: number ): Colour => [ c[ 0 ] * k, c[ 1 ] * k * 0.94, c[ 2 ] * k * 0.88 ], colours = { ...pine.colours, sap, heart, hard, knot, streaks };
	return [ { ...pine, gloss, shine, colours, paint: { ...pine.paint, late, proud } as Wood[ 'paint' ], fibre: { ...pine.fibre, fibres } as Wood[ 'fibre' ] }, { ...pineEnd, colours: { ...pineEnd.colours, sap: dim( sap, 0.75 ), heart: dim( heart, 0.72 ), hard, knot, streaks } } ];

};
/** Wood under an eave darkens evenly to a warm brown; where the rain comes it goes grey, and one strip hardly sooner than the next. */
const kept = ( w: Wood ): Wood => ( { ...w, weathering: { ...w.weathering, strips: 0.16, browned: { soft: [ 0.145, 0.082, 0.044 ], hard: [ 0.29, 0.18, 0.099 ] }, greyed: { soft: [ 0.105, 0.088, 0.073 ], hard: [ 0.25, 0.215, 0.175 ] } } } );
/** The same, and what becomes of the wood of one: brown where it is dry, grey where the rain comes. */
type Aged = Readonly<Record<'soft' | 'hard', Colour>>;
const aged = ( w: Wood, browned: Aged, greyed: Aged ): Wood => ( { ...w, weathering: { ...w.weathering, strips: 0.16, browned, greyed } } );
const outAges = ( [ side, end ]: Two, browned: Aged, greyed: Aged ): Two => [ aged( side, browned, greyed ), end ];
const underEaves = ( [ side, end ]: Two ): Two => [ kept( side ), end ];
/** Oak: open pores and hard, it goes dark brown under a roof and silver in the rain. */
const OAK = ( () => {

	const [ side, end ] = wood( [ 0.55, 0.42, 0.27 ], [ 0.36, 0.235, 0.125 ], [ 0.52, 0.37, 0.215 ], [ 0.1, 0.055, 0.03 ], { late: 0.46, proud: 1.2, streaks: 0.55, fibres: 78, gloss: 0.6 } );
	return [ { ...side, weathering: { ...side.weathering, strips: 0.22, browned: { soft: [ 0.098, 0.06, 0.035 ], hard: [ 0.2, 0.128, 0.074 ] }, greyed: { soft: [ 0.125, 0.115, 0.1 ], hard: [ 0.29, 0.275, 0.245 ] } } }, end ] as [ Wood, Wood ];

} )();
const silver = ( w: Wood ): Wood => ( { ...w, relief: { years: [ 0.0002, 0.0013 ], fibres: 0.0003 }, weathering: { ...w.weathering, strips: 0.45, greyed: { soft: [ 0.17, 0.162, 0.145 ], hard: [ 0.37, 0.355, 0.325 ] }, moss: 0.6 } } );
/** Varnish on wood: it fills the pores, and what is seen of the grain lies under it. */
const varnished = ( w: Wood, gloss: number, shine: number, fade = 0 ): Wood => {

	const pale = ( c: Colour ): Colour => [ c[ 0 ] + ( 0.33 - c[ 0 ] ) * fade, c[ 1 ] + ( 0.27 - c[ 1 ] ) * fade, c[ 2 ] + ( 0.2 - c[ 2 ] ) * fade ];
	return { ...w, gloss, shine, relief: { years: [ 0.00001, 0.00004 ], fibres: 0.00001 + 0.00005 * fade }, colours: { ...w.colours, sap: pale( w.colours.sap ), heart: pale( w.colours.heart ), streaks: 0.6 }, weathering: { ...w.weathering, moss: 0 } };

};
/** Oak has little between its years and much in its fibres: short dark pores, all one way. One block is honey, the next nearly the brown of smoke. */
const oakOf = ( sap: Colour, heart: Colour ): Wood => wood( sap, heart, [ 0.84, 0.78, 0.7 ], [ 0.1, 0.05, 0.025 ], { late: 0.5, streaks: 0.6, fibres: 70 } )[ 0 ];
const FLOOR_OAK = oakOf( [ 0.35, 0.21, 0.1 ], [ 0.27, 0.15, 0.068 ] ), SMOKED_OAK = oakOf( [ 0.175, 0.105, 0.058 ], [ 0.135, 0.08, 0.046 ] );
const VENEER = wood( [ 0.6, 0.43, 0.26 ], [ 0.56, 0.39, 0.23 ], [ 0.8, 0.71, 0.6 ], [ 0.2, 0.1, 0.05 ], { late: 0.3, proud: 0.4, streaks: 0.35, fibres: 120, gloss: 0.7, shine: 0.25 } ), LARCH = wood( [ 0.5, 0.34, 0.2 ], [ 0.42, 0.25, 0.13 ], [ 0.55, 0.4, 0.26 ], [ 0.15, 0.07, 0.035 ], { late: 0.4, streaks: 0.45 } );
/** a ply that shows its end: brown with the glue it has drunk */
const GLUED = wood( [ 0.29, 0.165, 0.085 ], [ 0.25, 0.14, 0.07 ], [ 0.8, 0.7, 0.6 ], [ 0.1, 0.05, 0.03 ], { streaks: 0.5, fibres: 150, gloss: 0.8, shine: 0.15 } )[ 0 ];
/** Larch that lies open to the sun and is walked on: a pale grey, darker where the soft wood of a year has been washed out. */
const silvered = ( w: Wood ): Wood => {

	const k = kept( w );
	return { ...k, relief: { years: [ 0.0001, 0.00045 ], fibres: 0.00018 }, colours: { ...k.colours, streaks: 0.3 }, weathering: { ...k.weathering, strips: 0.1, greyed: { soft: [ 0.19, 0.176, 0.15 ], hard: [ 0.285, 0.265, 0.222 ] }, browned: { soft: [ 0.25, 0.185, 0.125 ], hard: [ 0.33, 0.25, 0.17 ] }, moss: 0.25 } };

};
const ASPEN = wood( [ 0.5, 0.46, 0.38 ], [ 0.46, 0.41, 0.33 ], [ 0.4, 0.35, 0.28 ], [ 0.2, 0.16, 0.12 ], { late: 0.25, proud: 0.8, streaks: 0.35, fibres: 90, gloss: 0.5 } ), SAWN = wood( [ 0.42, 0.3, 0.18 ], [ 0.34, 0.215, 0.115 ], [ 0.27, 0.16, 0.08 ], [ 0.1, 0.055, 0.03 ], { late: 0.4, proud: 1, streaks: 0.5, fibres: 90 } ), SILVER = { soft: [ 0.24, 0.235, 0.225 ], hard: [ 0.42, 0.415, 0.4 ] } as const;
const TEAK = wood( [ 0.42, 0.27, 0.15 ], [ 0.25, 0.135, 0.066 ], [ 0.36, 0.22, 0.12 ], [ 0.08, 0.04, 0.022 ], { late: 0.4, proud: 1, streaks: 0.5, fibres: 90 } ), PALM = wood( [ 0.34, 0.25, 0.16 ], [ 0.2, 0.135, 0.085 ], [ 0.3, 0.22, 0.14 ], [ 0.07, 0.045, 0.03 ], { late: 0.3, proud: 1.6, streaks: 0.8, fibres: 40 } );
const BURNT = { soft: [ 0.02, 0.018, 0.017 ], hard: [ 0.05, 0.047, 0.045 ] } as const;
const charred = ( [ w, e ]: Two ): Two => [ { ...w, weathering: { ...w.weathering, browned: BURNT, greyed: { soft: [ 0.06, 0.057, 0.054 ], hard: [ 0.16, 0.155, 0.15 ] } } }, { ...e, weathering: { ...e.weathering, browned: BURNT, greyed: BURNT } } ];

/** A wood by its name: its side and its end. */
const both = <Name extends string>( name: Name, [ side, end ]: Two ) => ( { [ name ]: side, [ `${ name }End` ]: end } ) as Record<Name | `${ Name }End`, Wood>;

export const WOODS = {
	/** a pine as it was sawn, and a few years under a roof; one sawn thin, out in the rain */
	...both( 'timber', [ pine, pineEnd ] ), ...both( 'pine', underEaves( [ pine, pineEnd ] ) ), ...both( 'sawnPine', [ { ...kept( SAWN[ 0 ] ), weathering: { ...kept( SAWN[ 0 ] ).weathering, greyed: { soft: [ 0.17, 0.15, 0.125 ], hard: [ 0.33, 0.3, 0.255 ] } } }, SAWN[ 1 ] ] ),
	// a red heart in white sapwood, light and straight: columns and boards
	...both( 'fir', underEaves( wood( [ 0.66, 0.5, 0.34 ], [ 0.42, 0.21, 0.115 ], [ 0.6, 0.38, 0.25 ], [ 0.13, 0.05, 0.026 ], { late: 0.3, streaks: 0.35 } ) ) ),
	...both( 'cypress', underEaves( wood( [ 0.68, 0.53, 0.33 ], [ 0.56, 0.37, 0.18 ], [ 0.72, 0.54, 0.34 ], [ 0.2, 0.09, 0.04 ], { late: 0.22, proud: 0.7, streaks: 0.25, gloss: 0.52, shine: 0.38 } ) ) ),
	// gold that shifts to green: the columns of palaces
	...both( 'nanmu', underEaves( wood( [ 0.46, 0.335, 0.17 ], [ 0.3, 0.205, 0.092 ], [ 0.42, 0.31, 0.16 ], [ 0.11, 0.06, 0.03 ], { late: 0.28, proud: 0.6, streaks: 0.5, fibres: 140, gloss: 0.45, shine: 0.42 } ) ) ),
	...both( 'elm', underEaves( wood( [ 0.54, 0.38, 0.22 ], [ 0.3, 0.165, 0.08 ], [ 0.44, 0.27, 0.15 ], [ 0.11, 0.052, 0.028 ], { late: 0.52, proud: 1.4, streaks: 0.6, fibres: 70 } ) ) ),
	// so heavy that it sinks: polished with rushes and wax
	...both( 'rosewood', underEaves( wood( [ 0.34, 0.16, 0.07 ], [ 0.115, 0.032, 0.017 ], [ 0.17, 0.055, 0.028 ], [ 0.03, 0.01, 0.007 ], { late: 0.4, proud: 0.4, streaks: 0.9, fibres: 180, gloss: 0.3, shine: 0.5 } ) ) ),
	...both( 'teak', [ kept( TEAK[ 0 ] ), kept( TEAK[ 1 ] ) ] ), ...both( 'palm', PALM ),
	/** aspen or spruce out in the rain: silver, with a shine of satin */
	...both( 'aspen', [ { ...ASPEN[ 0 ], weathering: { ...ASPEN[ 0 ].weathering, strips: 0.3, browned: SILVER, greyed: SILVER } }, ASPEN[ 1 ] ] ),
	/** larch that lies open to the sun and is walked on */
	...both( 'larch', [ silvered( LARCH[ 0 ] ), silvered( LARCH[ 1 ] ) ] ),
	/** oak in a frame; on a roof, where it weathers more */
	...both( 'oak', OAK ), ...both( 'roofOak', [ silver( OAK[ 0 ] ), silver( OAK[ 1 ] ) ] ),
	/** varnished, on a floor: fresh, dulled, worn off; and a block nearly the brown of smoke */
	oakVarnished: varnished( FLOOR_OAK, 0.24, 0.5 ), oakDull: varnished( FLOOR_OAK, 0.36, 0.42, 0.12 ), oakWorn: varnished( FLOOR_OAK, 0.56, 0.3, 0.34 ), oakSmoked: varnished( SMOKED_OAK, 0.3, 0.46 ),
	...both( 'veneer', VENEER ), glued: GLUED,
	...both( 'char', charred( wood( [ 0.03, 0.027, 0.025 ], [ 0.022, 0.02, 0.019 ], [ 0.05, 0.046, 0.043 ], [ 0.015, 0.014, 0.013 ], { streaks: 0.3, gloss: 0.8 } ) ) ),
	// with a colour brushed on thin, long ago, so that it has gone dull: an earth red; the red, green and blue of a palace, and gold leaf
	...both( 'woodWashed', underEaves( wood( [ 0.27, 0.128, 0.072 ], [ 0.17, 0.07, 0.04 ], [ 0.24, 0.112, 0.064 ], [ 0.055, 0.022, 0.013 ], { late: 0.16, streaks: 0.5 } ) ) ),
	...both( 'woodRed', underEaves( wood( [ 0.34, 0.05, 0.028 ], [ 0.26, 0.034, 0.02 ], [ 0.3, 0.043, 0.025 ], [ 0.09, 0.02, 0.013 ], { late: 0.1, streaks: 0.3 } ) ) ),
	...both( 'woodGreen', underEaves( wood( [ 0.05, 0.17, 0.11 ], [ 0.034, 0.125, 0.08 ], [ 0.045, 0.15, 0.098 ], [ 0.02, 0.045, 0.03 ], { late: 0.1, streaks: 0.4 } ) ) ),
	...both( 'woodBlue', underEaves( wood( [ 0.045, 0.105, 0.24 ], [ 0.032, 0.075, 0.18 ], [ 0.04, 0.09, 0.21 ], [ 0.017, 0.03, 0.06 ], { late: 0.1, streaks: 0.4 } ) ) ),
	...both( 'woodGilt', underEaves( wood( [ 0.6, 0.315, 0.085 ], [ 0.48, 0.235, 0.058 ], [ 0.55, 0.28, 0.072 ], [ 0.16, 0.075, 0.03 ], { late: 0.05, streaks: 0.25, gloss: 0.36, shine: 0.55 } ) ) ),
	// planed and never oiled, a few winters old; the same after a hundred years and after a thousand; smoked and wiped with soot in oil; burnt black so that it neither burns nor rots; red with cinnabar; a tree's bark laid as a roof; and thin shingles
	...both( 'woodFresh', outAges( wood( [ 0.6, 0.46, 0.29 ], [ 0.5, 0.35, 0.2 ], [ 0.62, 0.46, 0.29 ], [ 0.2, 0.1, 0.05 ], { late: 0.2, proud: 0.6, streaks: 0.25, gloss: 0.55, shine: 0.34 } ), { soft: [ 0.36, 0.235, 0.13 ], hard: [ 0.43, 0.29, 0.165 ] }, { soft: [ 0.29, 0.25, 0.2 ], hard: [ 0.4, 0.35, 0.285 ] } ) ),
	...both( 'woodGrey', outAges( wood( [ 0.3, 0.245, 0.185 ], [ 0.235, 0.18, 0.13 ], [ 0.32, 0.255, 0.19 ], [ 0.09, 0.06, 0.04 ], { late: 0.34, proud: 1.2, streaks: 0.45 } ), { soft: [ 0.2, 0.158, 0.115 ], hard: [ 0.285, 0.23, 0.17 ] }, { soft: [ 0.17, 0.155, 0.136 ], hard: [ 0.3, 0.276, 0.244 ] } ) ),
	...both( 'woodOld', outAges( wood( [ 0.17, 0.115, 0.075 ], [ 0.115, 0.075, 0.05 ], [ 0.165, 0.11, 0.072 ], [ 0.045, 0.028, 0.02 ], { late: 0.36, proud: 1.2, streaks: 0.5 } ), { soft: [ 0.095, 0.06, 0.039 ], hard: [ 0.15, 0.098, 0.063 ] }, { soft: [ 0.105, 0.088, 0.073 ], hard: [ 0.2, 0.17, 0.14 ] } ) ),
	...both( 'woodSmoked', outAges( wood( [ 0.088, 0.054, 0.036 ], [ 0.058, 0.035, 0.025 ], [ 0.082, 0.05, 0.034 ], [ 0.022, 0.014, 0.01 ], { late: 0.2, proud: 0.7, streaks: 0.4, gloss: 0.5, shine: 0.36 } ), { soft: [ 0.05, 0.031, 0.022 ], hard: [ 0.084, 0.053, 0.037 ] }, { soft: [ 0.07, 0.056, 0.047 ], hard: [ 0.13, 0.107, 0.09 ] } ) ),
	...both( 'woodCharred', outAges( wood( [ 0.022, 0.021, 0.021 ], [ 0.015, 0.0145, 0.015 ], [ 0.03, 0.029, 0.029 ], [ 0.012, 0.011, 0.011 ], { late: 0.5, proud: 2.2, streaks: 0.3, gloss: 0.5, shine: 0.4 } ), { soft: [ 0.017, 0.0165, 0.017 ], hard: [ 0.031, 0.03, 0.03 ] }, { soft: [ 0.028, 0.027, 0.027 ], hard: [ 0.055, 0.053, 0.052 ] } ) ),
	...both( 'woodVermilion', outAges( wood( [ 0.47, 0.082, 0.028 ], [ 0.4, 0.062, 0.022 ], [ 0.45, 0.076, 0.027 ], [ 0.17, 0.034, 0.016 ], { late: 0.06, streaks: 0.22 } ), { soft: [ 0.38, 0.06, 0.021 ], hard: [ 0.43, 0.075, 0.027 ] }, { soft: [ 0.36, 0.085, 0.045 ], hard: [ 0.42, 0.115, 0.066 ] } ) ),
	...both( 'woodBark', outAges( wood( [ 0.135, 0.092, 0.064 ], [ 0.096, 0.064, 0.045 ], [ 0.15, 0.105, 0.075 ], [ 0.05, 0.034, 0.025 ], { late: 0.5, proud: 1.6, streaks: 0.7, fibres: 60 } ), { soft: [ 0.085, 0.056, 0.039 ], hard: [ 0.135, 0.093, 0.066 ] }, { soft: [ 0.092, 0.079, 0.066 ], hard: [ 0.165, 0.145, 0.122 ] } ) ),
	...both( 'woodShingle', underEaves( wood( [ 0.235, 0.2, 0.165 ], [ 0.18, 0.15, 0.12 ], [ 0.25, 0.215, 0.175 ], [ 0.08, 0.06, 0.05 ], { late: 0.4, proud: 1.2, streaks: 0.7 } ) ) ),
} as const satisfies Materials;
