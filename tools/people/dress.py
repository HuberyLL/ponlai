"""A child's dress. A sleeveless tunic of woven bast: a loose bodice cut from the shape of the trunk made
even ( nothing of the body beneath shows ), a cord at the waist, a skirt in soft folds down to the knee,
cords along its edges.

tunic() also says which faces of the body it covers: they are left out of the figure. A child is never
made, or drawn, without its dress.
"""

from surface import *
from strands import Field, rope, smooth_path

def edge_loops( F ):
	"""The borders of a patch of quads, each as a closed row of points"""
	e = np.concatenate( [ F[ :, [ i, ( i + 1 ) % 4 ] ] for i in range( 4 ) ] )
	key = np.sort( e, 1 )
	_, inv, n = np.unique( key, axis=0, return_inverse=True, return_counts=True )
	b = e[ n[ inv.ravel() ] == 1 ]
	nxt = dict( zip( b[ :, 0 ].tolist(), b[ :, 1 ].tolist() ) )
	loops = []
	while nxt:
		s = next( iter( nxt ) )
		L = [ s ]
		while L[ -1 ] in nxt:
			q = nxt.pop( L[ -1 ] )
			L.append( q )
		loops.append( np.array( L[ :-1 ] ) )
	return sorted( loops, key=len, reverse=True )

_u = []

def unmoved():
	"""Where each point of the figure's body lies on the base body, for everybody the same ( the head's
	points far off )
	"""
	if not _u:
		w = np.load( DATA + 'whole.npz' )
		nh = int( w[ 'nh' ] )
		B = np.full( ( nh + len( w[ 'body' ] ), 3 ), 9., np.float32 )
		B[ nh: ] = np.load( DATA + 'body-male.npz' )[ 'v2' ][ w[ 'body' ] ]
		_u.append( B )
	return _u[ 0 ]

# its half breadth by height on the base body: over the shoulder's end, in a little before the arm, and
# closed again right under it
ARMHOLE = (
	( 1.00, 1.10, 1.165, 1.185, 1.24, 1.30, 1.36, 1.40 ), ( .215, .200, .190, .176, .163, .162, .176, .192 )
)

def tunic( z, rg, colour='bast', hem=.30, cord='cord3' ):
	"""Returns cords ( kind, V, F, A, 0 ) and the faces of the body beneath it"""
	b, F, R, g = z[ 'V' ].astype( float ), z[ 'F' ], z[ 'rest' ].astype( float ), z[ 'reach' ]
	off = z[ 'off' ].astype( float )
	N = vnormals( b, F )
	crotch, ground = z[ 'marks' ]
	head = z[ 'head' ] > .5
	# B: the unmoved places, metres, height from the face's frame
	B = np.stack( [ R[ :, 0 ], -R[ :, 2 ], R[ :, 1 ] ], 1 ) * .01 + np.array( [ 0, off[ 1 ], 0 ] )
	body = ~head
	trunk = body & ( g > .60 )
	top = b[ trunk, 2 ].max()
	waist = crotch + .52 * ( np.percentile( b[ body & ( g > .70 ) & ( g < .74 ), 2 ], 50 ) - crotch )
	hem_z = crotch - hem * ( crotch - ground )
	# the bodice: the trunk's own faces between the waist, the neck and the shoulders' ends
	mid = b[ trunk & ( abs( b[ :, 2 ] - ( top - .06 ) ) < .02 ) ][ :, 1 ].mean()
	wide = np.percentile( abs( b[ trunk & ( abs( b[ :, 2 ] - ( top - .10 ) ) < .02 ), 0 ] ), 97 )
	size = ( wide / .16 ) ** .5
	sm = ( top - ground ) / 1.45
	neck = (
		np.hypot( b[ :, 0 ] / 1.02, b[ :, 1 ] - ( mid + .002 ) ) / ( .072 * size )
	) ** 5 + ( ( top - b[ :, 2 ] ).clip( 0 ) / ( .098 * size ) ) ** 5
	U = unmoved()
	on = body & (
		abs( U[ :, 0 ] ) < np.interp( U[ :, 2 ], *ARMHOLE )
	) & ( b[ :, 2 ] > waist - .052 * sm ) & ~( neck < 1 )
	q = np.where( F >= 0, F, F[ :, :1 ] )
	f = F[ on[ q ].all( 1 ) & ( F[ :, 3 ] >= 0 ) ]
	X, _ = compact( np.concatenate( [ b, N, np.arange( len( b ) )[ :, None ] ], 1 ), f )
	lut = np.full( len( b ), -1 )
	lut[ X[ :, 6 ].astype( int ) ] = np.arange( len( X ) )
	f = lut[ f ]
	P, n0 = X[ :, :3 ], X[ :, 3:6 ]
	o = np.concatenate( [ f[ :, [ i, ( i + 1 ) % 4 ] ] for i in range( 4 ) ] )
	deg = np.bincount( o.ravel(), minlength=len( P ) ).clip( 1 )[ :, None ]
	even = lambda Y, k, w=.6: ( lambda Y: Y )(
		__import__( 'functools' ).reduce(
			lambda Y, _: Y
			+ w * (
				np.stack(
					[
						np.bincount( o[ :, 0 ], Y[ o[ :, 1 ], c ], len( Y ) )
						+ np.bincount( o[ :, 1 ], Y[ o[ :, 0 ], c ], len( Y ) )
						for c in range( 3 )
					],
					1
				) / deg - Y
			),
			range( k ), Y
		)
	)
	n1 = nz( even( n0, 60 ) )
	near = ss( top - .175 * sm, top - .095 * sm, P[ :, 2 ] )[ :, None ]
	C = P + nz( even( n0, 10 ) ) * .0050 * near + n1 * .0085 * ( 1 - near )
	edge = np.zeros( len( P ), bool )
	# on the shoulders the cloth lies on the skin, lower down it is evened over the trunk and hangs
	edge[ np.concatenate( edge_loops( f ) ) ] = True
	rim_ = edge.astype( float )
	for _ in range( 9 ):
		rim_ = np.maximum(
			rim_,
			np.maximum.reduceat(
				np.append( rim_[ np.concatenate( [ o[ :, 1 ], o[ :, 0 ] ] )[ _by ] ], 0 ), _at
			)
			- 1 / 9.
		) if (
			_by := np.argsort( np.concatenate( [ o[ :, 0 ], o[ :, 1 ] ] ), kind='stable' )
		) is not None and (
			_at := np.searchsorted(
				np.sort( np.concatenate( [ o[ :, 0 ], o[ :, 1 ] ] ) ), np.arange( len( P ) )
			)
		) is not None else rim_
	hold = np.maximum( .97 * near, ( .97 * rim_ * ss( waist + .02, waist + .06, P[ :, 2 ] ) )[ :, None ] )
	S = C
	for _ in range( 5 ):
		T = even( S, 36 )
		S = T + ( C - T ) * hold
	out = ( ( P - S ) * n1 ).sum( 1 )
	up = even( np.repeat( np.maximum( out, 0 )[ :, None ], 3, 1 ), 60 )[ :, 0 ]
	S = S + n1 * ( up + .0045 )[ :, None ]
	sd = Field( b[ body ], N[ body ], b[ trunk ].min( 0 ) - .06, b[ trunk ].max( 0 ) + .06, .009 )
	near = near[ :, 0 ]
	for _ in range( 12 ):
		S = even( S, 2, .4 )
		d, m = sd( S )
		S = S + m * ( np.maximum( 0, .0042 - d ) - .85 * near * np.maximum( 0, d - .0058 ) )[ :, None ]
	lay = np.maximum( ss( .15, .75, near ), rim_ * ss( waist + .02, waist + .06, P[ :, 2 ] ) )[ :, None ]
	S = S + ( P + nz( even( n0, 14 ) ) * .0056 - S ) * lay
	for L in edge_loops( f ):
		q = S[ L ]
		S[ L ] = smooth_path(
			np.concatenate( [ q[ -12: ], q, q[ :12 ] ] ), 10
		)[ 12:-12 ] if len( L ) > 60 else q
	zf = ss( waist + .10, waist, S[ :, 2 ] )
	# gathered a little above the cord
	S = S + n1 * (
		.0040 * zf
		* ( 1 + np.sin( 34 * np.arctan2( S[ :, 0 ], -S[ :, 1 ] ) + 3 * np.sin( 21 * S[ :, 2 ] ) ) )
		+ .0016 * fbm( ( S * 1. ).astype( np.float32 ), 16., 3, .5, 5 )
	)[ :, None ]
	arc = np.arctan2( S[ :, 0 ], -( S[ :, 1 ] - mid ) )
	A = np.stack( [ arc * .13 * 100, ( S[ :, 2 ] - hem_z ) * 100, 0 * arc ], 1 )
	# the skirt: round both legs, wider and in deeper folds toward the hem
	low = b[ body & ( g > .58 ) & ( b[ :, 2 ] < waist + .05 ) & ( b[ :, 2 ] > hem_z - .06 ) ]
	na, nh = 400, 90
	a = np.arange( na ) / na * 2 * np.pi
	hs = np.linspace( waist + .004, hem_z, nh )
	yc = np.interp(
		hs,
		*(
			lambda zz: (
				zz,
				np.array(
					[
						(
							lambda q: ( np.percentile( q, 2 ) + np.percentile( q, 98 ) ) / 2 if len( q )
							else mid
						)( low[ abs( low[ :, 2 ] - v ) < .02, 1 ] )
						for v in zz
					]
				)
			)
		)( np.linspace( hem_z, waist, 14 ) )
	)
	yc = np.convolve( np.pad( yc, 12, 'edge' ), np.ones( 25 ) / 25, 'valid' )
	D = np.stack( [ np.sin( a ), -np.cos( a ) ], 1 )
	W = np.zeros( ( nh, na ) )
	for i, h in enumerate( hs ):
		q = low[ abs( low[ :, 2 ] - h ) < .014 ][ :, :2 ] - ( 0, yc[ i ] )
		# its reach every way: cloth spans from thigh to thigh
		W[ i ] = ( q @ D.T ).max( 0 ) if len( q ) > 30 else W[ i - 1 ]
	for _ in range( 14 ):
		W = ( W + .5 * ( np.roll( W, 2, 1 ) + np.roll( W, -2, 1 ) ) ) / 2
	W = np.maximum.accumulate( W, 0 )
	k_ = np.exp( -.5 * ( np.arange( -18, 19 ) * ( hs[ 0 ] - hs[ 1 ] ) / ( .030 * sm ) ) ** 2 )
	# cloth falls straight from the widest place above it, it never follows the body in again
	W = np.maximum(
		np.apply_along_axis(
			lambda c: np.convolve( np.pad( c, 18, 'edge' ), k_ / k_.sum(), 'valid' ), 0, W
		),
		W * .985
	)
	u = ( ( waist - hs ) / ( waist - hem_z ) ).clip( 0, 1 )[ :, None ]
	ph = np.cumsum(
		.55 + .9 * np.convolve( np.pad( rg.uniform( 0, 1, na ), 14, 'wrap' ), np.ones( 29 ) / 29, 'valid' )
	)
	ph = ph / ph[ -1 ] * 2 * np.pi * 15
	fold = np.sin(
		ph[ None ] + .9 * np.sin( 2.1 * u + ph[ None ] * .11 )
	) + .35 * np.sin( 2 * ph[ None ] + 1.3 )
	rr = W + .0055 + sm * ( u * .020 + ( .0030 + .0115 * u ** 1.2 ) * ( fold + 1.1 ) * .75 )
	K = np.stack(
		[
			D[ None, :, 0 ] * rr, yc[ :, None ] + D[ None, :, 1 ] * rr,
			hs[ :, None ] + .004 * u * np.sin( ph[ None ] * .5 )
		],
		-1
	)
	ij = np.arange( nh * na ).reshape( nh, na )
	j = np.roll( ij, -1, 1 )
	fk = np.stack( [ ij[ :-1 ], ij[ 1: ], j[ 1: ], j[ :-1 ] ], -1 ).reshape( -1, 4 )
	Ak = np.stack(
		np.broadcast_arrays( a[ None ] * rr.mean() * 100, ( hs[ :, None ] - hem_z ) * 100, 0. ), -1
	).reshape( -1, 3 )
	cords = [
		( colour, S, f, A, 0 ), ( colour, S - vnormals( S, f ) * .0011, f[ :, ::-1 ], A, 0 ),
		( colour, K.reshape( -1, 3 ), fk, Ak, 0 ),
		(
			colour, ( K - np.append( D, np.zeros( ( na, 1 ) ), 1 )[ None ] * .0011 ).reshape( -1, 3 ),
			fk[ :, ::-1 ], Ak, 0
		)
	]
	# cords along the edges and the one that ties it
	nS = vnormals( S, f )
	for L in edge_loops( f )[ :4 ]:
		q = S[ L ]
		if q[ :, 2 ].max() < waist + .03:
			continue
		q = np.concatenate( [ q, q[ :1 ] ] )
		q = smooth_path( q, 10 )
		V, F_, A_ = rope(
			q + np.concatenate( [ nS[ L ], nS[ L[ :1 ] ] ] ) * .0004, .0024, lay=2.3, strands=2,
			seed=len( L ) % 7
		)
		cords.append( ( cord, V, F_, A_, 0 ) )
	q = np.concatenate( [ K[ -1 ], K[ -1 ][ :1 ] ] )
	V, F_, A_ = rope( q, .0022, lay=2.3, strands=2, seed=3 )
	cords.append( ( cord, V, F_, A_, 0 ) )
	th = np.linspace( 0, 2 * np.pi, 361 )
	for k, ( dz, kind ) in enumerate( ( ( .0062, 'cord2' ), ( -.0010, 'cord2' ), ( -.0082, 'cord2' ) ) ):
		r_ = np.interp( th, np.append( a, 2 * np.pi ), np.append( rr[ 2 ], rr[ 2, 0 ] ) )
		r_ = np.convolve( np.pad( r_[ :-1 ], 12, 'wrap' ), np.ones( 25 ) / 25, 'valid' )
		r_ = np.append( r_, r_[ 0 ] ) + .0052
		V, F_, A_ = rope(
			np.stack(
				[ np.sin( th ) * r_, yc[ 2 ] - np.cos( th ) * r_, waist + dz + .002 * np.sin( th + k ) ], 1
			),
			.0040, lay=2.4, strands=3, seed=k
		)
		cords.append( ( kind, V, F_, A_, 0 ) )
	e = np.array( [ np.sin( .35 ), -np.cos( .35 ) ] )
	r0 = np.interp( .35, a, rr[ 2 ] ) + .010
	for sg, L in ( ( 1, .13 ), ( -1, .10 ) ):
		t = np.linspace( 0, 1, 30 )
		zz = waist - .004 - L * t
		rad = np.array(
			[
				np.interp(
					.35 + .06 * sg * tt, a, rr[ int( np.clip( np.searchsorted( -hs, -h ), 0, nh - 1 ) ) ]
				)
				for tt, h in zip( t, zz )
			]
		) + .009
		aa = .35 + sg * ( .03 + .05 * t )
		V, F_, A_ = rope(
			np.stack( [ np.sin( aa ) * rad, yc[ 2 ] - np.cos( aa ) * rad, zz ], 1 ), .0036, lay=2.4,
			strands=3, seed=8 + sg
		)
		# its two loose ends
		cords.append( ( 'cord2', V, F_, A_, 0 ) )
	# what it covers: all beneath the bodice a finger's breadth in from its open edges, and all beneath
	# the skirt but a hand's breadth above the hem
	rim = P[ edge & ( P[ :, 2 ] > waist + .02 ) ][ ::2 ]
	under = np.nonzero( on & ( b[ :, 2 ] >= waist - .03 ) )[ 0 ]
	far = np.concatenate(
		[
			np.sqrt( ( ( b[ under[ i:i + 4000 ], None ] - rim ) ** 2 ).sum( 2 ).min( 1 ) )
			for i in range( 0, len( under ), 4000 )
		]
	)
	hide = body & ( g > .60 ) & ( b[ :, 2 ] < waist - .02 ) & ( b[ :, 2 ] > hem_z + .055 )
	hide[ under[ far > .014 ] ] = True
	q_ = np.where( F >= 0, F, F[ :, :1 ] )
	return cords, hide[ q_ ].all( 1 )
