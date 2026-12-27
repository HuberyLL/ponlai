// The sky and the sun of any moment of a day: between the nearest two of a row of skies made beforehand,
// one for each height of the sun, turned to where it stands.
import { sunward, type Shining, type Vec } from '../../../packages/render/light/index.ts';

/** All with the sun in the east; `sunlight`: what a card gets that faces it. */
interface DayFile { width: number; height: number; heights: number[]; sunlight: Vec[] }

export class Day {

	private readonly kept = new Map<number, Promise<Float32Array>>();

	private constructor( private readonly address: string, private readonly file: DayFile ) {}

	static async load( address: string ): Promise<Day> {

		return new Day( address, await fetch( `${ address }sky/day.json` ).then( ( r ) => r.json() as Promise<DayFile> ) );

	}

	private sky( i: number ): Promise<Float32Array> {

		if ( ! this.kept.has( i ) ) this.kept.set( i, fetch( `${ this.address }sky/day-${ i }.f32` ).then( ( r ) => r.arrayBuffer() ).then( ( b ) => new Float32Array( b ) ) );
		return this.kept.get( i )!;

	}

	/** `height` and `way` of the sun, degrees. */
	async at( height: number, way: number ): Promise<Pick<Shining, 'sun' | 'sky'>> {

		const { width, height: rows, heights, sunlight } = this.file, higher = heights.findIndex( ( h ) => h > height ), i = higher < 0 ? heights.length - 2 : Math.max( 0, higher - 1 );
		const f = Math.max( 0, Math.min( 1, ( height - heights[ i ] ) / ( heights[ i + 1 ] - heights[ i ] ) ) ), [ a, b ] = await Promise.all( [ this.sky( i ), this.sky( i + 1 ) ] );
		const turned = ( ( way / 360 ) % 1 + 1 ) % 1 * width, data = new Float32Array( width * rows * 4 );
		for ( let x = 0; x < width; x ++ ) {

			const from = ( x - turned + width ) % width, left = Math.floor( from ), t = from - left, right = ( left + 1 ) % width;
			for ( let y = 0; y < rows; y ++ ) for ( let c = 0; c < 4; c ++ ) {

				const l = ( y * width + left % width ) * 4 + c, r = ( y * width + right ) * 4 + c;
				data[ ( y * width + x ) * 4 + c ] = ( a[ l ] * ( 1 - t ) + a[ r ] * t ) * ( 1 - f ) + ( b[ l ] * ( 1 - t ) + b[ r ] * t ) * f;

			}

		}
		// (the sun comes up over a level sea far off: its disc is half a degree across)
		const up = Math.max( 0, Math.min( 1, height + 0.5 ) ), light = [ 0, 1, 2 ].map( ( c ) => ( sunlight[ i ][ c ] * ( 1 - f ) + sunlight[ i + 1 ][ c ] * f ) * up ) as unknown as Vec;
		return { sun: height > 0.3 && Math.max( ...light ) > 0 ? { toward: sunward( height, way ), light } : null, sky: { width, height: rows, data } };

	}

}
