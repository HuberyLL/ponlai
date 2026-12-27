// A gamepad as keys: which of its buttons went down and up, each by the name game/interface/keys.ts knows it by, its left stick as four more.

const BUTTONS = [ 'PadA', 'PadB', 'PadX', 'PadY', 'PadLB', 'PadRB', 'PadLT', 'PadRT', 'PadView', 'PadMenu', 'PadL3', 'PadR3', 'PadUp', 'PadDown', 'PadLeft', 'PadRight' ];
/** what goes on by itself while it is held on a page: the arrows, and what brings a map nearer */
const GOES_ON = /^Pad(Up|Down|Left|Right|LT|RT|LeftStick\w+)$/;

/** Asks the pads once a frame. `paged`: a page lies open, where a button held down is pressed again and again. */
export function pad( key: ( code: string, down: boolean ) => void, paged: () => boolean ): ( dt: number ) => void {

	const held = new Map<string, number>();
	return ( dt ) => {

		const now = new Set<string>();
		for ( const p of navigator.getGamepads() ) {

			if ( ! p ) continue;
			BUTTONS.forEach( ( name, i ) => { if ( p.buttons[ i ]?.pressed ) now.add( name ); } );
			// (the way it leans most, once it leans enough)
			const [ x = 0, y = 0 ] = p.axes;
			if ( Math.max( Math.abs( x ), Math.abs( y ) ) > 0.55 ) now.add( `PadLeftStick${ Math.abs( x ) > Math.abs( y ) ? x < 0 ? 'Left' : 'Right' : y < 0 ? 'Up' : 'Down' }` );

		}
		for ( const name of [ ...held.keys() ] ) if ( ! now.has( name ) ) { held.delete( name ); key( name, false ); }
		for ( const name of now ) {

			const wait = held.get( name );
			if ( wait === undefined ) held.set( name, 0.36 ); else if ( paged() && GOES_ON.test( name ) && wait <= dt ) held.set( name, 0.09 ); else { held.set( name, wait - dt ); continue; }
			key( name, true );

		}

	};

}
