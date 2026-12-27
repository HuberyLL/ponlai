"""What hangs from somebody's belt, for the renderer's cloth ( packages/render/people/Hanging.ts ). A
wrap, a child's skirt and the ends of a sash fall by their own weight, so they go with no bone of the body
but with knots of their own: a coarse ring round the legs, ROWS from the belt down to the hem and COLUMNS
threads round it, which the renderer lets fall.

add() gives a person's file the knots, how each point of the cloth goes with the four round it (
`wornHolds` ), and what keeps it out of the body however it falls. Over the hips that is the skin each
point was made over, with which it would go if it were skin itself ( `wornSkin` ), the way out of it
there, and how much nearer to it the point may come ( `wornOut` ). Further down, and wherever it slides
to, hips and legs keep it out as solids, and it lies at least `wornLow` over them ( below.py ).
"""

from surface import *
import below as below_
import bones
import grips
from bones import BONES, JOINTS

COLUMNS, ROWS = 24, 9
# how near cloth comes to the skin, and to cloth beneath it; as far as `wornOut` reaches
NEAR, THICK, FAR = .0025, .0018, .10

def goes_round( q ):
	return len(
		np.unique(
			np.floor(
				(
					np.arctan2( q[ :, 0 ], q[ :, 2 ] - ( q[ :, 2 ].min() + q[ :, 2 ].max() ) / 2 ) / 2
					/ np.pi + .5
				)
				* 23.999
			)
		)
	) > 21

def ring( X, own, grids, but=() ):
	"""The knots as the cloth was made to hang ( ROWS, COLUMNS, 3 ), how far its folds reach in from there
	toward the body, how much longer than from knot to knot each row's cloth is, which pieces hang from
	the belt, and where a place lies on the ring ( row, column )
	"""
	on = { i: X[ own == i ].reshape( *grids[ i ], 3 ) for i in grids }
	on = { i: q for i, q in on.items() if goes_round( q[ len( q ) // 2 ] ) }
	cloth = max( on, key=lambda i: np.ptp( on[ i ][ :, :, 1 ].mean( 1 ) ) )
	C = on[ cloth ]
	top = C[ 0, :, 1 ].mean()
	mid = np.array( [ 0, 0, ( C[ :, :, 2 ].min( 1 ) + C[ :, :, 2 ].max( 1 ) ).mean() / 2 ] )
	each = [ ( i, X[ own == i ] ) for i in range( own.max() + 1 ) if i not in but ]
	belt = [ q for i, q in each if i != cloth and abs( q[ :, 1 ].mean() - top ) < .05 and goes_round( q ) ]
	# the belt's lower edge
	y0 = min( [ q[ :, 1 ].min() for q in belt ] + [ top - .01 ] )
	turn = lambda q: ( np.arctan2( q[ :, 0 ], q[ :, 2 ] - mid[ 2 ] ) / 2 / np.pi ) % 1. * COLUMNS
	q = C.reshape( -1, 3 )
	t, r = turn( q ), np.hypot( q[ :, 0 ], q[ :, 2 ] - mid[ 2 ] )
	apart = lambda a, b: ( a - b + COLUMNS / 2 ) % COLUMNS - COLUMNS / 2
	j = np.arange( COLUMNS )
	hem = np.array( [ q[ abs( apart( t, a ) ) < .6 ][ :, 1 ].min() for a in j ] )
	hem = .5 * hem + .25 * ( np.roll( hem, 1 ) + np.roll( hem, -1 ) )
	at = lambda t: (
		lambda a, f: hem[ a % COLUMNS ] * ( 1 - f ) + hem[ ( a + 1 ) % COLUMNS ] * f
	)( np.floor( t ).astype( int ), t % 1 )
	down = lambda q: ( y0 - q[ :, 1 ] ) / ( y0 - at( turn( q ) ) ) * ( ROWS - 1 )
	d = down( q )
	K, deep = np.zeros( ( ROWS, COLUMNS, 3 ) ), np.zeros( ( ROWS, COLUMNS ) )
	for i in range( ROWS ):
		for a in j:
			w = np.exp( -( apart( t, a ) / .55 ) ** 2 - ( ( d - i ) / .5 ) ** 2 )
			w[ w < 1e-3 ] = 0
			m = ( w * r ).sum() / w.sum()
			u = a / COLUMNS * 2 * np.pi
			K[ i, a ] = mid + (
				np.sin( u ) * m, y0 - i / ( ROWS - 1 ) * ( y0 - hem[ a ] ), np.cos( u ) * m
			)
	n = ( d > -.5 ) & ( d < ROWS - .5 )
	o, v = shares( np.clip( d[ n ], 0, ROWS - 1 ), t[ n ] )
	R = np.hypot( K[ :, :, 0 ], K[ :, :, 2 ] - mid[ 2 ] ).ravel()
	fold = ( R[ o ] * v ).sum( 1 ) - r[ n ]
	for i in range( ROWS ):
		for a in j:
			b = ( abs( apart( t[ n ], a ) ) < .8 ) & ( abs( d[ n ] - i ) < .8 )
			deep[ i, a ] = max( 0, np.percentile( fold[ b ], 92 ) )
	long_ = lambda P: np.linalg.norm( np.diff( P, axis=0 ), axis=1 ).sum()
	rows = np.linspace( 0, len( C ) - 1, ROWS ).astype( int )
	flat = np.array(
		[
			long_(
				np.stack(
					[
						np.convolve( np.pad( c[ :, k ], 12, 'edge' ), np.ones( 25 ) / 25, 'valid' )
						for k in range( 3 )
					],
					1
				)
			)
			for c in C[ rows ]
		]
	)
	more = np.array( [ long_( c ) for c in C[ rows ] ] ) / flat - 1
	hangs = [ i for i, q in each if i == cloth or top + .05 > q[ :, 1 ].mean() > hem.min() - .08 ]
	return K, deep, np.clip( more, 0, .3 ), hangs, lambda q: (
		np.clip( down( q ), 0, ROWS - 1 ), turn( q )
	)

def shares( row, col ):
	"""A place on the ring as the four knots round it and how much of it goes with each"""
	i, a = np.minimum( np.floor( row ).astype( int ), ROWS - 2 ), np.floor( col ).astype( int ) % COLUMNS
	f, g = row - i, col % 1
	b = ( a + 1 ) % COLUMNS
	return np.stack(
		[ i * COLUMNS + a, i * COLUMNS + b, ( i + 1 ) * COLUMNS + a, ( i + 1 ) * COLUMNS + b ], 1
	), np.stack( [ ( 1 - f ) * ( 1 - g ), ( 1 - f ) * g, f * ( 1 - g ), f * g ], 1 )

def facing( V, T ):
	return vnormals( V, np.c_[ T.astype( int ), np.full( len( T ), -1 ) ] )

def nearest_skin( X, S ):
	"""For each place the nearest point of the skin, and the 24 nearest with their distances squared"""
	X, S = X.astype( np.float32 ), S.astype( np.float32 )
	s2 = ( S * S ).sum( 1 )
	I, D = [], []
	for x in np.array_split( X, len( X ) // 700 + 1 ):
		d = np.maximum( ( x * x ).sum( 1 )[ :, None ] + s2[ None ] - 2 * x @ S.T, 0 )
		i = np.argpartition( d, 24, 1 )[ :, :24 ]
		I.append( i )
		D.append( np.take_along_axis( d, i, 1 ) )
	I, D = np.concatenate( I ), np.concatenate( D )
	return I, D, np.take_along_axis( I, D.argmin( 1 )[ :, None ], 1 )[ :, 0 ]

def over( X, tri, skin, N, W ):
	"""What lies on the body, point by point: the shares it goes with as the skin below it, the way out of
	the skin, and how much nearer to it than it was made it may come: to the skin, or to the cloth that
	lies between
	"""
	I, D, _ = nearest_skin( X, skin )
	e = D.min( 1, keepdims=True )
	g = np.exp( -( D - e ) / ( .006 ** 2 + .25 * e ) )
	g /= g.sum( 1, keepdims=True )
	mean = lambda A: np.einsum( 'nk,nkb->nb', g, A[ I ] )
	out = nz( mean( N ) )
	far = ( ( X - mean( skin ) ) * out ).sum( 1 )
	t, hit = Tree( X, tri ).trace( X - out * .0006, -out, .2 )
	between = np.isfinite( t ) & ( t < far - .001 )
	low = np.full( len( X ), NEAR )
	below = tri[ np.where( between, hit, 0 ) ]
	ed = np.unique(
		np.sort( np.concatenate( [ tri[ :, [ 0, 1 ] ], tri[ :, [ 1, 2 ] ], tri[ :, [ 2, 0 ] ] ] ), 1 ),
		axis=0
	)
	a, b = np.concatenate( [ ed, ed[ :, ::-1 ] ] ).T
	cnt = np.bincount( a, minlength=len( X ) ).clip( 1 )
	even = lambda v, k: v if k == 0 else even(
		.5 * v + .5 * np.bincount( a, v[ b ], len( X ) ) / cnt, k - 1
	)
	for _ in range( 4 ):
		low = np.where( between, low[ below ].max( 1 ) + THICK, NEAR )
	low = even( low, 14 )
	return mean( W ), nz(
		np.stack( [ even( out[ :, k ], 6 ) for k in range( 3 ) ], 1 )
	), np.clip( even( far, 1 ) - low, 0, FAR ), low, int( between.sum() )

def add( numbers, arrays, X, own, grids, arms, skin, tri, at, W, w, low=None ):
	"""Arms: which points are worn on an arm; w: the shares of what is worn as it goes with the skin beside
	it ( grips.py `beside` ); low: the breeches ( breeches.py ), which lie on the skin or in its place
	"""
	if low:
		on = low[ 'skin' ] >= 0
		skin = skin.copy()
		skin[ low[ 'skin' ][ on ] ] = X[ low[ 'at' ] ][ on ]
	N = facing( skin, tri )
	K, deep, more, hangs, where = ring( X, own, grids, own[ low[ 'at' ] ][ :1 ] if low else () )
	limb = W[ :, sum( grips.LIMBS, [] ) ].sum( 1 ) > .5
	trunk = np.nonzero( ~limb )[ 0 ][ ::3 ]
	S = skin[ trunk ]
	k = K.reshape( -1, 3 )
	d = ( ( k[ :, None ] - S[ None ] ) ** 2 ).sum( 2 )
	e = d.min( 1, keepdims=True )
	g = np.exp( -( d - e ) / ( .025 ** 2 + .35 * e ) )
	go = g @ W[ trunk ] / g.sum( 1, keepdims=True )
	legs = [
		i for i, n in enumerate( JOINTS + [ JOINTS[ h[ 0 ] ] for h in bones.HELPERS ] )
		if 'Leg' in n or 'Foot' in n or 'Toes' in n
	]
	go[ :COLUMNS, legs ] = 0
	# the belt is tied round the hips: no leg lifts it
	go[ :COLUMNS ] /= go[ :COLUMNS ].sum( 1, keepdims=True )
	n = np.isin( own, hangs ) & ~arms
	o, v = shares( *where( X[ n ] ) )
	h = grips.holds( w ).astype( np.uint32 )
	arrays[ 'wornSkin' ] = grips.holds( w )
	h[ n ] = grips.numbers( o + BONES, v ).astype( np.uint32 )
	arrays[ 'wornHolds' ] = h
	below = ~limb & (
		skin[ :, 1 ] > X[ n ][ :, 1 ].min() - .05
	) & ( skin[ :, 1 ] < X[ n ][ :, 1 ].max() + .05 )
	T = arrays[ 'wornIndex' ].reshape( -1, 3 ).astype( int )
	T = T[ n[ T ].all( 1 ) ]
	new = np.cumsum( n ) - 1
	w_, out, free, least, between = over( X[ n ], new[ T ], skin[ below ], N[ below ], W[ below ] )
	arrays[ 'wornSkin' ][ n ] = grips.holds( w_ )
	arrays[ 'below' ], begins = below_.table( skin, tri, at )
	leg = below_.over_legs( X[ n ], at, begins )
	q = np.tile( [ 0., 1., 0., 1. ], ( len( X ), 1 ) )
	q[ n ] = np.c_[ out, free / FAR * ( 1 - leg ) + leg ]
	arrays[ 'wornOut' ] = np.round( q * 32767 ).astype( np.int16 )
	l = np.zeros( len( X ), np.uint8 )
	l[ n ] = np.floor(
		(
			np.minimum( least, below_.room( X[ n ], at, arrays[ 'below' ], begins, out ) ) - below_.LOWEST
		) * 1e4
	).clip( 1, 255 ).astype( np.uint8 )
	arrays[ 'wornLow' ] = l
	arrays[ 'ring' ] = k.astype( np.float32 )
	arrays[ 'ringDeep' ] = deep.ravel().astype( np.float32 )
	arrays[ 'ringHolds' ] = grips.holds( go )
	arrays[ 'ringOver' ] = np.sqrt( e[ :, 0 ] ).astype( np.float32 )
	numbers[ 'hangs' ] = dict(
		columns=COLUMNS, rows=ROWS, more=[ round( float( v ), 4 ) for v in more ], begins=begins
	)
	return dict(
		hang=int( n.sum() ), of=len( X ), on_cloth=between,
		free_mm=( np.percentile( free, ( 5, 50, 95 ) ) * 1000 ).round( 1 ).tolist(),
		long=round( float( K[ 0, :, 1 ].mean() - K[ -1, :, 1 ].mean() ), 3 ),
		more=round( float( more[ -1 ] ), 3 ), folds_mm=( deep.mean( 1 ) * 1000 ).round( 1 ).tolist()
	)
