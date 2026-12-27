"""The hips and legs as what hangs over them feels them ( packages/render/people/LowerBody.ts ). Cloth
slides over a belly, a thigh and a knee, so it is not enough that each point of it stays off the skin it
was made over.

table(): how far the skin stands from the line between two joints, at each height and in each direction,
as somebody stands: the belly, the loins, each thigh and each shin are one sheet. A point of the cloth is
turned back by the bone that carries it, and stands off the line as far as the sheet says.
clear(): does what the renderer's shader does.
"""

from surface import *
from bones import J

# rows and directions of a sheet, what its full byte stands for ( m ), how far beyond the joints it goes
# on ( of the way between them )
HIGH, ROUND, REACH, OVER = 24, 32, .25, .1
# over how much of a sheet it comes to count, over how much of a shin's it ceases to, and how far past a
# line a place still belongs to the side it was made over ( m )
COMES, CEASES, SIDE = .1, .1, .03
PARTS = (
	( 'spine', 'chest', 'spine' ), ( 'hips', 'spine', 'hips' ),
	*(
		( s + a, s + a, s + b ) for s in ( 'left', 'right' )
		for a, b in ( ( 'UpperLeg', 'LowerLeg' ), ( 'LowerLeg', 'Foot' ) )
	)
)
SHIN = tuple( 'LowerLeg' in p[ 0 ] for p in PARTS )

def over( fine ):
	"""A sheet's numbers from three times as many: those in the middle of its cells, raised by as much as
	the skin would stand out of what the game reads between them
	"""
	r = fine[ 1::3, 1::3 ]
	h, w = r.shape
	y = ( ( np.arange( h * 3 ) + .5 ) / 3 - .5 ).clip( 0, h - 1.001 )
	x = ( np.arange( w * 3 ) + .5 ) / 3 - .5
	j, i = np.floor( y ).astype( int ), np.floor( x ).astype( int )
	g, f = ( y - j )[ :, None ], ( x - i )[ None ]
	lack = fine - (
		( r[ j ][ :, i % w ] * ( 1 - f ) + r[ j ][ :, ( i + 1 ) % w ] * f ) * ( 1 - g )
		+ ( r[ j + 1 ][ :, i % w ] * ( 1 - f ) + r[ j + 1 ][ :, ( i + 1 ) % w ] * f ) * g
	)
	lack = np.pad( np.pad( lack, ( ( 2, 2 ), ( 0, 0 ) ), 'edge' ), ( ( 0, 0 ), ( 2, 2 ) ), 'wrap' )
	return r + np.max(
		[
			lack[ 3 + a:3 + a + h * 3:3, 3 + b:3 + b + w * 3:3 ] for a in range( -2, 3 )
			for b in range( -2, 3 )
		],
		0
	).clip( 0 )

def table( skin, tri, at ):
	"""( 6, HIGH, ROUND ) bytes: the belly, the loins, left thigh, left shin, right thigh, right shin: what
	is read between its numbers does not lie in the skin; and from where on down each it counts: a thigh
	where it stands free of the other
	"""
	t = Tree( skin, tri )
	out, begins = np.zeros( ( len( PARTS ), HIGH, ROUND ) ), []
	v = ( np.arange( HIGH * 3 ) + .5 ) / HIGH / 3 * ( 1 + 2 * OVER ) - OVER
	f = ( np.arange( ROUND * 3 ) + .5 ) / ROUND / 3 * 2 * np.pi
	D = np.stack( [ np.sin( f ), 0 * f, np.cos( f ) ], 1 )
	line = lambda p, y: (
		lambda a, b: a + ( b - a ) * ( ( a[ 1 ] - y ) / ( a[ 1 ] - b[ 1 ] ) )[ :, None ]
	)( at[ J[ PARTS[ p ][ 1 ] ] ], at[ J[ PARTS[ p ][ 2 ] ] ] )
	for p, ( _, a, b ) in enumerate( PARTS ):
		a, b = at[ J[ a ] ], at[ J[ b ] ]
		L = a + ( b - a ) * v[ :, None ]
		r = t.trace( np.repeat( L, len( D ), 0 ), np.tile( D, ( len( L ), 1 ) ), REACH )[ 0 ]
		r = np.where( np.isfinite( r ), r, REACH ).reshape( len( L ), len( D ) )
		start = 0.
		if p > 1:
			# ( the other leg: no further than the middle between the two )
			off = ( L[ :, 0 ] - line( p % 4 + 2, L[ :, 1 ] )[ :, 0 ] ) / 2
			wall = np.where(
				D[ None, :, 0 ] * off[ :, None ] < -1e-4,
				abs( off )[ :, None ] / abs( D[ None, :, 0 ] ).clip( 1e-3 ), 9.
			)
			own = ( r < wall + .006 )[ :, D[ :, 0 ] * off[ 0 ] < -.95 * abs( off[ 0 ] ) ].all( 1 )
			r = np.minimum( r, wall )
			if not SHIN[ p ]:
				start = (
					v[
						min( np.nonzero( ~own[ :len( v ) // 2 ] )[ 0 ].max( initial=-1 ) + 1, len( v ) - 1 )
					] + OVER
				) / ( 1 + 2 * OVER )
		out[ p ] = over( r ).clip( 0, REACH )
		begins.append( round( float( start ), 3 ) )
	return np.round( out / REACH * 255 ).astype( np.uint8 ), begins

def over_legs( X, at, begins ):
	"""Whether a place of somebody who stands lies so far down ( 0 to 1 ) that the legs' sheets alone say
	where the body is
	"""
	return np.minimum(
		*(
			ss(
				begins[ p ], begins[ p ] + COMES,
				(
					( at[ J[ PARTS[ p ][ 1 ] ], 1 ] - X[ :, 1 ] )
					/ ( at[ J[ PARTS[ p ][ 1 ] ], 1 ] - at[ J[ PARTS[ p ][ 2 ] ], 1 ] ) + OVER
				)
				/ ( 1 + 2 * OVER )
			)
			for p in ( 2, 4 )
		)
	)

def look( S, u, v ):
	"""A sheet read as a filtering sampler reads it, the directions going round"""
	x, y = ( u % 1 ) * ROUND - .5, np.clip( v, 0, 1 ) * HIGH - .5
	i, j = np.floor( x ).astype( int ), np.floor( y ).astype( int )
	a, b = x - i, y - j
	r = lambda i, j: S[ np.clip( j, 0, HIGH - 1 ), i % ROUND ] / 255. * REACH
	return (
		r( i, j ) * ( 1 - a ) + r( i + 1, j ) * a
	) * ( 1 - b ) + ( r( i, j + 1 ) * ( 1 - a ) + r( i + 1, j + 1 ) * a ) * b

def lies( P, p, M, at, side ):
	"""How a place lies to a part: how far down its sheet, the way from the line there ( across, up past
	the joint, ahead ), the way out, and where on the sheet that is
	"""
	a, b = at[ J[ PARTS[ p ][ 1 ] ] ], at[ J[ PARTS[ p ][ 2 ] ] ]
	long_ = a[ 1 ] - b[ 1 ]
	q = ( P - M[ :, 3 ] ) @ M[ :, :3 ]
	v = ( a[ 1 ] - q[ :, 1 ] ) / long_
	w = q[ :, ( 0, 2 ) ] - ( a[ [ 0, 2 ] ] + ( b - a )[ [ 0, 2 ] ] * v[ :, None ] )
	on = np.maximum( v, 0 ) if SHIN[ p ] else np.minimum( v, 1 )
	past = -( v - on ) * long_
	w = np.stack( [ w[ :, 0 ], past, w[ :, 1 ] ], 1 )
	e = w + side * SIDE * np.stack( [ np.ones( len( w ) ), past != 0, np.ones( len( w ) ) ], 1 )
	return ( v + OVER ) / ( 1 + 2 * OVER ), w, e / np.maximum(
		np.linalg.norm( e, axis=1 ), 1e-4
	)[ :, None ], ( on + OVER ) / ( 1 + 2 * OVER )

def stands( S, p, e, on ):
	return look( S[ p ], np.arctan2( e[ :, 0 ], e[ :, 2 ] ) / 2 / np.pi, on )

def counts( p, v, begins ):
	return 1 - ss( 1 - CEASES, 1, v ) if SHIN[ p ] else ss( begins[ p ], begins[ p ] + COMES, v )

def room( X, at, S, begins, side ):
	"""How far over the sheets that count there a place of somebody who stands lies ( m )"""
	out = np.full( len( X ), 9. )
	for p in range( len( PARTS ) ):
		v, w, e, on = lies( X, p, np.eye( 3, 4 ), at, side )
		out = np.where(
			counts( p, v, begins ) > 0,
			np.minimum( out, np.linalg.norm( w, axis=1 ) - stands( S, p, e, on ) ), out
		)
	return out

# what the game's Worn.ts takes a point's byte `wornLow` from, in tenths of a millimetre; 0 is for what
# does not hang
LOWEST = -.0051
