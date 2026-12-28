"""How much light the lids, the lashes, the brow and the nose leave to each place of an eyeball. The balls
are one mesh for everybody ( `ball`, the same as in Rows.ts ), set in each head and at rest in it: the
iris moves over them.

Each point gets `stands`, as a point of the skin does: up to what height the body hides the light, in 16
directions round it; `fan`: up to what height the lashes over the lid's edge still take most of it, in 8;
`lets`: what comes through them, one number for a person; `open`: how much of the sky's even light comes
to it, with what lids and lashes hand on. The renderer's axes, metres.
"""

import numpy as np
from shade import evened, frame, height, opened

RINGS, SECTORS, REACH = 30, 48, 1.75
# how high over the lid's edge the lashes are asked
FAN, OVER = 8, np.radians( [ 2., 6., 11., 17., 24., 32., 42. ] )

def ball():
	"""Directions from the ball's middle, in the head's axes ( x to the person's left, y up, z ahead ):
	what lies straight ahead, then rings round it; how far ( radians ) each lies from there; the
	triangles; and which of them each point of the game's mesh is, whose rows go round once more to
	close
	"""
	t = np.arange( 1, RINGS + 1 ) / RINGS
	a = REACH * ( .55 * t + .45 * t * t )
	b = np.arange( SECTORS ) / SECTORS * 2 * np.pi
	D = np.concatenate(
		[
			[ [ 0, 0, 1. ] ],
			np.stack(
				[
					np.outer( np.sin( a ), np.cos( b ) ), np.outer( np.sin( a ), np.sin( b ) ),
					np.outer( np.cos( a ), np.ones( SECTORS ) )
				],
				-1
			).reshape( -1, 3 )
		]
	)
	which = np.concatenate(
		[
			np.zeros( ( 1, SECTORS + 1 ), int ),
			1 + np.arange( RINGS )[ :, None ] * SECTORS + np.arange( SECTORS + 1 )[ None ] % SECTORS
		]
	)
	p, q, r, s = which[ :-1, :-1 ], which[ 1:, :-1 ], which[ 1:, 1: ], which[ :-1, 1: ]
	F = np.concatenate(
		[
			np.stack( [ p, q, r ], -1 ).reshape( -1, 3 ),
			np.stack( [ p, r, s ], -1 ).reshape( -1, 3 )[ SECTORS: ]
		]
	)
	return D, np.concatenate( [ [ 0. ], np.repeat( a, SECTORS ) ] ), F, which.ravel()

def axes( ahead, up ):
	z = np.asarray( ahead, float )
	z = z / np.linalg.norm( z )
	x = np.cross( up, z )
	x = x / np.linalg.norm( x )
	return np.stack( [ x, np.cross( z, x ), z ] )

LIMB, APEX = .50, 1.10
RISE = APEX - ( 1 - LIMB * LIMB ) ** .5
DOME = ( LIMB * LIMB + RISE * RISE ) / ( 2 * RISE )
# the cornea, as in eyes.wgsl: its edge, how far its top stands; its own radius and middle
MIDDLE = APEX - DOME

def bulge( D, look ):
	a = D @ look
	return np.maximum( a * MIDDLE + np.sqrt( np.maximum( DOME ** 2 - MIDDLE ** 2 * ( 1 - a * a ), 0 ) ), 1 )

def lashed( O, D, A, B, R, wide=.0006, far=.02 ):
	"""How much of the light along D from O the lashes take ( as -log of what passes ), evened over a width
	of twice `wide`: the sun is broader than a lash is, seen from the eye. A, B, R: the pieces' ends and
	radii
	"""
	out = np.zeros( len( O ), np.float32 )
	E = ( B - A ).astype( np.float32 )
	A = A.astype( np.float32 )
	ee = ( E * E ).sum( 1 )
	ae = ( A * E ).sum( 1 )
	aa = ( A * A ).sum( 1 )
	share = np.minimum( R / wide, 1. ).astype( np.float32 )
	for s in range( 0, len( O ), 2048 ):
		# ( the nearest places of a ray and a piece, by dot products alone )
		o, d = O[ s:s + 2048 ].astype( np.float32 ), D[ s:s + 2048 ].astype( np.float32 )
		de = d @ E.T
		dw = ( o * d ).sum( 1 )[ :, None ] - d @ A.T
		ew = o @ E.T - ae[ None ]
		ww = ( o * o ).sum( 1 )[ :, None ] - 2 * o @ A.T + aa[ None ]
		k = np.maximum( ee[ None ] - de * de, 1e-13 )
		u = np.clip( ( ew - dw * de ) / k, 0, 1 )
		v = u * de - dw
		q = ww + v * v + u * u * ee[ None ] + 2 * v * dw - 2 * u * ew - 2 * u * v * de
		out[ s:s + 2048 ] = ( ( q < wide * wide ) & ( v > .0002 ) & ( v < far ) ) @ share
	return out

def pieces( P, R, n ):
	"""Lashes ( n points each ) as straight pieces, every other point left out"""
	st = np.cumsum( n ) - n
	i = np.concatenate( [ np.arange( s, s + m - 1, 2 ) for s, m in zip( st, n ) ] )
	return P[ i ], P[ i + 2 ], ( R[ i ] + R[ i + 2 ] ) / 2

def shades( tree, centre, radius, X, lash, look, far=.10 ):
	"""For one eye: stands ( points, 16 ), fan ( points, 8 ), lets, open. X: the head's axes ( `axes` );
	lash: ( P, R, n ), this eye's lashes; look: the way it looks at rest, in those axes ( the cornea
	stands out there, before the lids' edges ). What lies behind the lids takes what the open places
	beside it have, so that no dark rim runs along them
	"""
	D, a, F, which = ball()
	N = D @ X
	O = centre + N * radius * bulge( D, look )[ :, None ]
	m = len( D )
	stands, fan, light = np.ones( ( m, 16 ) ), np.ones( ( m, FAN ) ), np.zeros( m )
	k = np.nonzero( a < 1.15 )[ 0 ]
	T, B = frame( N[ k ] )
	ways = [ T * np.cos( 2 * np.pi * i / 32 ) + B * np.sin( 2 * np.pi * i / 32 ) for i in range( 32 ) ]
	hs = np.stack( [ height( tree, O[ k ], N[ k ], w, 1e3, .0003, far ) for w in ways ], 1 )
	hs = ( np.roll( hs, 1, 1 ) + 2 * hs + np.roll( hs, -1, 1 ) ) / 4
	stands[ k ] = hs[ :, ::2 ]
	see = np.nonzero( hs.mean( 1 ) < .80 )[ 0 ]
	q = k[ see ]
	few = pieces( *lash )
	took = np.ones( ( len( q ), FAN, len( OVER ) ) )
	lid = np.arcsin( np.clip( hs[ see ][ :, ::32 // FAN ], 0, 1 ) )
	for f in range( FAN ):
		for j, over in enumerate( OVER ):
			e = np.minimum( lid[ :, f ] + over, np.radians( 89. ) )
			took[ :, f, j ] = np.exp(
				-lashed(
					O[ q ],
					ways[ f * 32 // FAN ][ see ] * np.cos( e )[ :, None ] + N[ q ] * np.sin( e )[ :, None ],
					*few
				)
			)
	# ( the fan's edge stands where, letting `lets` through below it and all above, it takes as much light
	# as the lashes do )
	broad = np.diff( np.concatenate( [ [ 0 ], ( OVER[ 1: ] + OVER[ :-1 ] ) / 2, [ OVER[ -1 ] + .1 ] ] ) )
	above = np.stack( [ ways[ f * 32 // FAN ][ see ] @ X[ 1 ] for f in range( FAN ) ], 1 ) > .7
	lets = float( np.clip( np.median( took[ above ].min( 1 ) ), .05, .7 ) )
	lost = ( ( 1 - took ) * broad ).sum( 2 ) / ( 1 - lets )
	fan[ q ] = np.sin( np.minimum( lid + lost, np.pi / 2 ) )
	shut = np.ones( m, bool )
	shut[ q ] = False
	both, _ = opened( np.repeat( fan, 2, 1 ), np.zeros( ( m, 1 ) ), O, N, F, shut, 6 )
	both = evened( both, O, N, F, 2 )
	stands, _ = opened( stands, np.zeros( ( m, 1 ) ), O, N, F, shut, 6 )
	stands = evened( stands, O, N, F )
	fan = np.maximum( both, stands )[ :, ::2 ]
	low, high = stands ** 2, np.maximum( both, stands ) ** 2
	free = ( 1 - high + lets * ( high - low ) ).mean( 1 )
	# ( lids and white hand on some four tenths of what falls on them )
	return stands[ which ], fan[ which ], lets, ( free / ( 1 - .4 * ( 1 - free ) ) )[ which ]
