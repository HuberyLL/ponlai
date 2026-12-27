"""Where the nails lie, once for everybody: all people share one set of points, so a place on a finger is
the same point on each.

make() leaves DATAnails.npz. For every finger and toe it finds the tip, the way it runs and which side is
its back; from them, for the points near a nail, how far across ( -1 to 1 ) and how far down it ( 0 at the
free edge, 1 at the root ) they lie. The shader draws the nail's edge from it, sharper than the mesh.
"""

from surface import *

def tips( V, F, on, seed, count, apart, ahead=None ):
	"""The ends of fingers: the points farthest along the skin from the seed, one to a finger"""
	i = np.nonzero( on )[ 0 ]
	lut = np.full( len( V ), -1 )
	lut[ i ] = np.arange( len( i ) )
	q = np.where( F >= 0, F, F[ :, :1 ] )
	f = lut[ q[ on[ q ].all( 1 ) ] ]
	e = np.concatenate( [ f[ :, [ 0, 1 ] ], f[ :, [ 1, 2 ] ], f[ :, [ 2, 3 ] ], f[ :, [ 3, 0 ] ] ] )
	e = np.unique( np.sort( e, 1 ), axis=0 )
	e = e[ e[ :, 0 ] != e[ :, 1 ] ]
	P = V[ i ]
	L = np.linalg.norm( P[ e[ :, 0 ] ] - P[ e[ :, 1 ] ], axis=1 )
	d = np.full( len( i ), 9. )
	d[ lut[ seed[ on[ seed ] ] ] ] = 0
	for _ in range( 4000 ):
		o = d.copy()
		np.minimum.at( d, e[ :, 0 ], d[ e[ :, 1 ] ] + L )
		np.minimum.at( d, e[ :, 1 ], d[ e[ :, 0 ] ] + L )
		if ( o - d ).max() < 1e-7:
			break
	d[ d > 8 ] = -1
	out = []
	k = np.argsort( -d )
	for j in k:
		if len( out ) == count:
			break
		near = np.linalg.norm( P - P[ j ], axis=1 ) < ( .007 if ahead is None else .0042 )
		if d[ j ] >= d[ near ].max() - 1e-9 and all(
			np.linalg.norm( P[ j ] - V[ t ] ) > apart for t in out
		):
			out.append( i[ j ] )
	return out

def groove( V, F, N ):
	"""How hollow the skin is at each point, per cm: the base mesh has its nails modelled, and round each
	runs a groove
	"""
	e = np.concatenate( [ F[ :, [ i, ( i + 1 ) % 4 ] ] for i in range( 4 ) ] )
	e = np.unique( np.sort( e, 1 ), axis=0 )
	e = e[ ( e[ :, 0 ] != e[ :, 1 ] ) & ( e[ :, 0 ] >= 0 ) ]
	d = V[ e[ :, 1 ] ] - V[ e[ :, 0 ] ]
	l2 = ( d ** 2 ).sum( 1 ).clip( 1e-12 )
	n = np.bincount( e.ravel(), minlength=len( V ) ).clip( 1 )
	return (
		np.bincount( e[ :, 0 ], ( d * N[ e[ :, 0 ] ] ).sum( 1 ) / l2, len( V ) )
		+ np.bincount( e[ :, 1 ], -( d * N[ e[ :, 1 ] ] ).sum( 1 ) / l2, len( V ) )
	) / n * .01

def groups( P, link ):
	D = np.linalg.norm( P[ :, None ] - P[ None ], axis=2 ) < link
	lab = np.arange( len( P ) )
	while True:
		o = lab
		lab = np.where( D, lab[ None ], 10 ** 6 ).min( 1 )
		if ( lab == o ).all():
			return [ lab == u for u in np.unique( lab ) ]

def make():
	b = np.load( DATA + 'body-male.npz' )
	import stance
	V, F = b[ 'v2' ].astype( float ), b[ 'L2' ]
	N = vnormals( V, F )
	g = stance.reach( 'male' )
	H = groove( V, F, N )
	nail = np.zeros( ( len( V ), 3 ), np.float32 )
	said = []
	ends = []
	for sg in ( 1, -1 ):
		on = ( g < .225 ) & ( V[ :, 0 ] * sg > 0 )
		found = []
		for t in tips( V, F, on, np.nonzero( on & ( g > .205 ) )[ 0 ], 5, .010 ):
			p = V[ t ]
			q = V[ on & ( np.linalg.norm( V - p, axis=1 ) < .032 ) ]
			far = np.linalg.norm( q - p, axis=1 )
			a = nz(
				q[ ( far > .004 ) & ( far < .010 ) ].mean( 0 )
				- q[ ( far > .016 ) & ( far < .024 ) ].mean( 0 )
			)
			s = ( p - V ) @ a
			r = np.linalg.norm( V - p, axis=1 )
			near = on & ( r < .025 ) & ( s > -.001 ) & ( s < .019 )
			mid = V[ near & ( s > .006 ) & ( s < .014 ) ].mean( 0 )
			k = near & ( H > .45 )
			o = V[ k ] - mid
			o = nz( o - ( o @ a )[ :, None ] * a )
			e1 = nz( np.cross( a, ( .3, .5, .8 ) ) )
			e2 = np.cross( a, e1 )
			th = np.linspace( 0, 2 * np.pi, 72, endpoint=False )
			D = np.cos( th )[ :, None ] * e1 + np.sin( th )[ :, None ] * e2
			h_ = np.minimum( H[ k ], 3. )
			y = V[ k ] - mid
			sc = []
			for d in D:
				x = np.cross( a, d )
				u_, up_ = y @ x, ( N[ k ] @ d > .10 ) * ( y @ d > .001 )
				# the way it faces: where a side of the groove is seen on either hand
				sc.append(
					min(
						( h_ * up_ * ( ( u_ > .0022 ) & ( u_ < .0075 ) ) ).sum(),
						( h_ * up_ * ( ( u_ < -.0022 ) & ( u_ > -.0075 ) ) ).sum()
					)
				)
			sc = np.array( sc )
			sc = np.convolve( np.concatenate( [ sc[ -4: ], sc, sc[ :4 ] ] ), np.ones( 9 ) / 9, 'valid' )
			d = D[ sc.argmax() ]
			m = ( N[ k ] @ d > .10 ) & ( y @ d > .001 ) & ( abs( y @ np.cross( a, d ) ) < .0080 )
			found.append( ( 'hand', a, d, V[ k ][ m ] ) )
		k = ( H > .55 ) & ( V[ :, 2 ] < .040 ) & ( V[ :, 1 ] < -.055 ) & (
			V[ :, 0 ] * sg > 0
		) & ( N[ :, 2 ] > .15 )
		P, n_ = V[ k ], N[ k ]
		c = sorted( ( m for m in groups( P, .0036 ) if m.sum() > 7 ), key=lambda m: -m.sum() )[ :5 ]
		foot = V[ ( V[ :, 2 ] < .04 ) & ( V[ :, 0 ] * sg > 0 ) ]
		ahead = np.append(
			np.array( [ P[ m ].mean( 0 ) for m in c ] ).mean( 0 )[ :2 ]
			- foot[ foot[ :, 1 ] > foot[ :, 1 ].max() - .03 ].mean( 0 )[ :2 ],
			0.
		)
		for m in c:
			d = nz( n_[ m ].mean( 0 ) )
			found.append( ( 'foot', nz( ahead - d * ( ahead @ d ) ), d, P[ m ] ) )
		for part, a, d, q in found:
			# the plate: as broad and as long as what the groove encloses, seen square
			x = np.cross( a, d )
			c = q.mean( 0 )
			u, s = ( q - c ) @ x, ( q - c ) @ a
			l, r_, lo, hi = np.percentile( u, 4 ), np.percentile(
				u, 96
			), np.percentile( s, 3 ), np.percentile(
				s, 97
			)
			c = c + x * ( l + r_ ) / 2
			w = ( r_ - l ) / 2
			w = max( w, .0040 if part == 'hand' else .0026 )
			long_ = max( hi - lo, 1.5 * w if part == 'hand' else 1.1 * w )
			y = V - c
			near = ( abs( y @ x ) < 1.7 * w ) & ( abs( y @ d ) < .010 ) & ( ( N @ d ) > .05 ) & (
				( y @ a ) < hi + .5 * long_
			) & (
				( y @ a ) > hi - 1.8 * long_
			)
			nail[ near ] = np.stack(
				[ ( y @ x )[ near ] / w, ( hi - ( y @ a )[ near ] ) / long_, np.ones( near.sum() ) ], 1
			)
			ends.append( np.concatenate( [ c + a * hi, a, d ] ) )
			said.append(
				(
					part, sg, *( c * 1000 ).round().astype( int ).tolist(), 'broad, long, mm',
					round( w * 2000, 1 ), round( long_ * 1000, 1 )
				)
			)
	np.savez( DATA + 'nails.npz', nail=nail, tips=np.array( ends ) )
	print( *said, sep='\n' )
