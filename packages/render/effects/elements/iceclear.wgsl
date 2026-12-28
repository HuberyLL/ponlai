// needs: writes.wgsl, icedrawn.wgsl
// A clear crystal on its layer: what is white in it, and which one it is and how much its skin hides (the last byte), in the place of the light that it would give of
// itself, which nobody reads there (Layer.ts). What is seen through it is added once that is lit (iceover.wgsl).
@fragment fn clear( i: Corner ) -> Thing {

	var thing = written( iced( i, vec3f( 0 ) ) );
	thing.glow = ( i.which + 1 ) | ( u32( 255 * hidden ) << 24 );
	return thing;

}
