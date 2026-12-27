// needs: common.wgsl, fitted.wgsl
// What is too fine to be seen one by one: dust, smoke, steam. It is flown in parcels, each a small cloud of
// its own (parcels.wgsl); all those of one release are gathered in a block of cells (cloud.wgsl), so that they
// can shade one another (cloudlit.wgsl) and be looked through (clouded.wgsl).
struct Parcel {
	at: vec3f,
	wide: f32,        // how far it reaches, metres
	rolls: vec3f,     // round what it has turned, and how far, radians
	thick: f32,       // what part of a beam a metre of it turns aside in its middle
	shines: f32,      // how much is left of what it shone with
	unstirred: vec3f, // where it would be without the eddies of the last moment, where those draw it out
}
struct Cloud {
	cells: Fitted,    // where its cells lie
	white: vec3f,     // what part of the light it turns back
	ahead: f32,       // and how far ahead
	shines: vec3f,    // what it sends to the eye itself at first, where nothing is seen through it
	spread: f32,      // how far its parcels lie from its middle, on the whole
	middle: vec3f,
	folds: f32,       // how much it lies in folds of its own, 0 to 1; 0: it is drawn out by the eddies that it goes up in
	first: u32,       // where its parcels begin, and how many there are
	@size( 140 ) count: u32,
}
