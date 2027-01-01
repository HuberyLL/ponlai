/** Something that swings after what it is drawn to: `quick` how fast it swings (rad/s), `firm` how soon it stops (1: without going past),
 * `most` how hard it is drawn at most. */
export class Spring {

	readonly at: Float64Array;
	readonly rate: Float64Array;
	quick: number;
	private readonly firm: number;
	private readonly most: number;

	constructor( n: number, quick: number, firm: number, most = Infinity ) {

		this.at = new Float64Array( n );
		this.rate = new Float64Array( n );
		this.quick = quick;
		this.firm = firm;
		this.most = most;

	}

	reset( ...to: number[] ): void {

		this.at.set( to );
		this.rate.fill( 0 );

	}

	step( dt: number, ...to: number[] ): void {

		const { at, rate, quick, firm, most } = this;
		for ( let i = 0; i < at.length; i ++ ) {

			rate[ i ] += Math.min( Math.max( quick * quick * ( ( to[ i ] ?? 0 ) - at[ i ] ) - 2 * firm * quick * rate[ i ], - most ), most ) * dt;
			at[ i ] += rate[ i ] * dt;

		}

	}

}
