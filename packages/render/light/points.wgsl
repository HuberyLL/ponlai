// needs: common.wgsl, volume.wgsl
// The points strewn evenly over things, one for each invocation: what fills the cells asks them. All sets of them are gone
// through in one run, work group by work group. Declares its bindings itself.
struct Box { corner: vec3f, cell: f32, brightest: f32, level: u32, sets: u32, across: u32, many: vec3u, ratio: u32 }     // the cells filled, so many each way; the brightest light, so that sums in whole numbers hold a moonlit night as well as noon; how many sets, and how many groups run side by side
struct Set { firstPoint: u32, points: u32, firstRow: u32, rows: u32, material: u32, begins: u32, all_: u32, none: u32 }     // points: how many of a thing's points are asked of each copy, of all there are; begins: the first group that runs over them
/** Eight numbers: where it lies on its thing, the way the surface faces there, how much of it the point stands for. */
struct Strewn { x: f32, y: f32, z: f32, facesX: f32, facesY: f32, facesZ: f32, area: f32, none: f32 }

@group( 0 ) @binding( 0 ) var<uniform> box: Box;
@group( 0 ) @binding( 1 ) var<storage, read> sets: array<Set>;
@group( 0 ) @binding( 2 ) var<storage, read> points: array<Strewn>;
@group( 0 ) @binding( 3 ) var<storage, read> rows: array<vec4f>;         // three for each copy of a thing
@group( 0 ) @binding( 4 ) var<storage, read> materials: array<Material>;

const EACH_GROUP = 256u;
const FINE = 1048576.0;       // sums are kept in whole numbers of this small a part

/** `index`: a number of its own, whatever else is asked with it. */
struct Point { index: u32, place: vec3f, faces: vec3f, area: f32, copy: u32 }       // the area in faces of a cell; 0: there is no such point; which copy of its thing it is on (common.wgsl `copyAt`)

/** The set that `pointAt` has just found a point of. */
var<private> one: Set;

fn pointAt( id: vec2u ) -> Point {

	let group = id.y * box.across + id.x / EACH_GROUP;
	var first = 0u;
	var past = box.sets;
	while ( past - first > 1 ) {

		let middle = ( first + past ) / 2;
		if ( sets[ middle ].begins <= group ) { first = middle; } else { past = middle; }

	}
	one = sets[ first ];
	let index = ( group - one.begins ) * EACH_GROUP + id.x % EACH_GROUP;
	if ( index >= one.points * one.rows ) { return Point(); }
	let row = ( one.firstRow + index / one.points ) * 3;
	let a = rows[ row ];
	let b = rows[ row + 1 ];
	let c = rows[ row + 2 ];
	// (each copy is asked others of them, or a few would speak for all the leaves of a tree)
	let copy = copyAt( a.w, c.w );
	let own = points[ one.firstPoint + ( index % one.points + copy % one.all_ ) % one.all_ ];
	let at = vec4f( own.x, own.y, own.z, 1 );
	let faces = vec3f( own.facesX, own.facesY, own.facesZ );
	let turned = vec3f( dot( a.xyz, faces ), dot( b.xyz, faces ), dot( c.xyz, faces ) );
	let size = length( turned );
	return Point( ( one.firstRow + index / one.points ) * one.points + index % one.points, vec3f( dot( a, at ), dot( b, at ), dot( c, at ) ), turned / size, own.area * f32( one.all_ ) / f32( one.points ) * size * size / ( box.cell * box.cell ), copy );

}

/** Where a point's sums begin, so many to a cell; - 1 outside the cells. */
fn sumsAt( place: vec3f, counts: u32 ) -> i32 {

	let cell = vec3i( floor( ( place - box.corner ) / box.cell ) );
	if ( any( cell < vec3i( 0 ) ) || any( cell >= vec3i( box.many ) ) ) { return - 1; }
	return i32( boxAt( vec3u( cell ), box.many ) * counts );

}
