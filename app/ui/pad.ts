// A gamepad as keys: its buttons and its left stick press the keys the interface knows, so nothing else has to know of it.

const BUTTONS: Record<number, string> = { 0: 'Enter', 1: 'Escape', 2: ' ', 4: 'PageUp', 5: 'PageDown', 6: '-', 7: '=', 8: 'Tab', 9: 'Tab', 12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight' };

/** Asks the pads once a frame. An arrow held goes on by itself, after a moment, and so does what brings a map nearer. */
export function pad( key: ( name: string, down: boolean ) => void ): ( dt: number ) => void {

	const held = new Map<string, number>();
	return ( dt ) => {

		const now = new Set<string>();
		for ( const p of navigator.getGamepads() ) {

			if ( ! p ) continue;
			for ( const [ i, name ] of Object.entries( BUTTONS ) ) if ( p.buttons[ Number( i ) ]?.pressed ) now.add( name );
			// (the way it leans most, once it leans enough)
			const [ x = 0, y = 0 ] = p.axes;
			if ( Math.max( Math.abs( x ), Math.abs( y ) ) > 0.55 ) now.add( Math.abs( x ) > Math.abs( y ) ? x < 0 ? 'ArrowLeft' : 'ArrowRight' : y < 0 ? 'ArrowUp' : 'ArrowDown' );

		}
		for ( const name of held.keys() ) if ( ! now.has( name ) ) { held.delete( name ); key( name, false ); }
		for ( const name of now ) {

			const wait = held.get( name );
			if ( wait === undefined ) held.set( name, 0.36 ); else if ( ( name.startsWith( 'Arrow' ) || name === '-' || name === '=' ) && wait - dt <= 0 ) held.set( name, 0.09 ); else { held.set( name, wait - dt ); continue; }
			key( name, true );

		}

	};

}
