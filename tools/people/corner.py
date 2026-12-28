"""The small round flesh in the inner corner of an eye ( traits.corner ), and what lies round it.

The renderer colours the ball there as the flesh is ( eyes.wgsl, from `eye.corner`, the way to it from the
ball's middle, and `eye.flesh`, its colour ), so that it fills the corner as it does in life. The piece
swells out of the ball: at its edge it faces as the ball does and has the ball's light, or it looked like
a bead that lies on the eye. It takes nothing from the ball's light either: export.py measures that
without it, and calls beside() last.
"""

import numpy as np
from pack import oct16

# its number among the kinds of what is worn ( cloths.KIND ); how much deeper its colour is than the
# card's
FLESH, DEEPER = 6, .88

def unbox( q, b ):
	return q[ :, :3 ] / 65535 * np.array( b[ 'size' ] ) + np.array( b[ 'lo' ] )

def beside( numbers, arrays ):
	from shade import frame
	import eyeshade
	fk = np.nonzero( arrays[ 'wornStyle' ][ :, 0 ] == FLESH )[ 0 ]
	eye = numbers[ 'eye' ]
	centre = np.array( eye[ 'centre' ] )
	Q = unbox( arrays[ 'wornPosition' ][ fk ], numbers[ 'worn' ][ 'box' ] )
	of = np.linalg.norm( Q[ :, None ] - centre[ None ], axis=2 ).argmin( 1 )
	way = np.stack( [ Q[ of == e ].mean( 0 ) - centre[ e ] for e in ( 0, 1 ) ] )
	eye[ 'corner' ] = ( way / np.linalg.norm( way, axis=1 )[ :, None ] ).tolist()
	X = eyeshade.axes( numbers[ 'ahead' ], numbers[ 'up' ] )
	D, _, _, which = eyeshade.ball()
	first = np.unique( which, return_index=True )[ 1 ]
	n = len( which )
	hw, op = arrays[ 'wornHorizon' ].copy(), arrays[ 'wornOpen' ].copy()
	face = arrays[ 'wornNormal' ].copy()
	up = np.radians( np.arange( 0, 90, 2.5 ) )
	for e in ( 0, 1 ):
		i = np.nonzero( of == e )[ 0 ]
		d = np.array( eye[ 'corner' ][ e ] )
		N = D @ X
		q = Q[ i ] - centre[ e ]
		r = np.linalg.norm( q, axis=1 )
		at = ( ( q / r[ :, None ] ) @ N.T ).argmax( 1 )
		flat = q - ( q @ d )[ :, None ] * d
		_, ax = np.linalg.eigh( flat.T @ flat )
		ax = ax[ :, 1: ].T
		# ( its two breadths, where it comes out of the ball )
		half = abs( flat @ ax.T ).max( 0 ) * .85
		x = flat @ ax.T
		far = np.minimum( np.sqrt( ( ( x / half ) ** 2 ).sum( 1 ) ), 1 )
		high = max( float( ( r - eye[ 'radius' ][ e ] ).max() ), 1e-5 )
		slope = high * np.pi / 2 * np.sin( np.pi * far ) / np.maximum( far, 1e-3 )
		n_ = q / r[ :, None ] + ( slope[ :, None ] * x / half ** 2 ) @ ax
		n_ /= np.linalg.norm( n_, axis=1 )[ :, None ]
		face[ fk[ i ] ] = oct16( n_ )
		# what the lids leave the ball there, and the lashes as far as they stop the light, asked anew
		# from the way the flesh faces: the lowest place in each of its directions that is clear for the
		# ball
		row = lambda k: arrays[ k ][ e * n + first[ at ] ].astype( float ) / 255
		lid, fan = row( 'eyeHorizon' )[ :, ::2 ], row( 'eyeFan' )
		hz = lid + ( fan - lid ) * ( 1 - eye[ 'lets' ] )
		T, B = frame( n_ )
		tb, bb = frame( N[ at ] )
		m = 8
		got = np.ones( ( len( i ), m ) )
		for k in range( m ):
			t = T * np.cos( 2 * np.pi * k / m ) + B * np.sin( 2 * np.pi * k / m )
			for u in up[ ::-1 ]:
				w = t * np.cos( u ) + n_ * np.sin( u )
				s_ = ( w * N[ at ] ).sum( 1 )
				p = ( np.arctan2( ( w * bb ).sum( 1 ), ( w * tb ).sum( 1 ) ) / ( 2 * np.pi ) * m ) % m
				j = np.floor( p ).astype( int ) % m
				f = p - np.floor( p )
				o = np.arange( len( i ) )
				edge = hz[ o, j ] * ( 1 - f ) + hz[ o, ( j + 1 ) % m ] * f
				got[ :, k ] = np.where(
					( s_ > edge ) & ( got[ :, k ] >= np.sin( u ) ), np.sin( u ), got[ :, k ]
				)
		hw[ fk[ i ] ] = np.round( got * 255 ).astype( np.uint8 )
		op[ fk[ i ] ] = arrays[ 'eyeOpen' ].reshape( 2 * n, -1 )[ e * n + first[ at ], :1 ]
	arrays[ 'wornNormal' ] = face
	arrays[ 'wornHorizon' ], arrays[ 'wornOpen' ] = hw, op
	dyes = numbers[ 'worn' ][ 'dyes' ]
	k = int( arrays[ 'wornStyle' ][ fk[ 0 ], 2 ] )
	dyes[ k ] = [ float( v ) * DEEPER for v in dyes[ k ] ]
	numbers[ 'worn' ][ 'corner' ] = DEEPER
	eye[ 'flesh' ] = list( dyes[ k ] )
	return len( fk )
