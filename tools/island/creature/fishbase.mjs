// A fish that was scanned lying straight, its head towards +z once it is turned: what unroll.mjs is to be told of it, from as little as can be read off
// one picture of its side. `knots`: how high and how far ahead the body's middle is at each ( and how far to the left, if not at `x` ); `reach`: how far its skin is from there at most; `eye`: its
// left one, and its radius; `pairs`: balls that take in the left fins of each pair with their roots; `odd`: from where on the back and the belly bear fins;
// `stray`: how far the middle found may lie from the one told, in shares of the reach: not at all as a rule, for where one side's fin stands out it would be drawn that way.
export const straight = ( { file, credit, turn = [ 0, 90, 0 ], x = 0, knots, reach, eye, pairs = [], odd = 'nape', rise = 0.09, wide = 11, lip, up, stray = 0, plain = [ [ 'breast', 'tip' ] ], thick, jaw, without = [] } ) => {

	const both = ( { at, r } ) => [ 1, - 1 ].map( ( s ) => ( { at: [ x + s * ( at[ 0 ] - x ), at[ 1 ], at[ 2 ] ], r, over: true } ) );
	return {
		sort: 'body', side: 'left', free: [ [ 'snout', 'tip' ] ], plain, lip, up, stray, thick, jaw, reach, eye,
		knots: Object.fromEntries( Object.entries( knots ).map( ( [ k, [ y, z, own = x ] ] ) => [ k, [ own, y, z ] ] ) ),
		fins: [ { from: odd, to: 'tip', wide, rise } ], without: [ ...both( { at: eye.at, r: eye.r * 1.04 } ), ...pairs.flatMap( ( [ at, r ] ) => both( { at, r } ) ), ...without ],
		file, credit, turn,
	};

};
/** A base of one straight fish. */
export const fishBase = ( name, told ) => { const { file, credit, turn, ...sleeve } = straight( { file: `thin/${ name }.mesh`, ...told } ); return { file, credit, turn, sleeves: { [ name ]: sleeve } }; };
