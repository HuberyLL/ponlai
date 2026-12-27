"""A person's scalp, to be asked from inside: where the way D from the head's middle comes out, and the way
along it from one place to another. In the head's frame, cm, the head upright.
"""

from surface import *
from head import headmesh

class Scalp:
	def __init__( s, look ):
		X, F, *_ = headmesh( look, 1 )
		s.X = X[ :, :3 ]
		s.F = tris( F )
		s.T = Tree( s.X, s.F )
		s.N = vnormals( s.X, F )
		s.C = np.array( [ 0, 5., 0 ] )

	def __call__( s, D ):
		D = nz( np.asarray( D, float ) )
		t, h = s.T.trace( np.tile( s.C, ( len( D ), 1 ) ), D, 40. )
		return s.C + D * t[ :, None ], nz( s.N[ s.F[ h ] ].mean( 1 ) )

	def way( s, A, B, n=60, bow=None ):
		a, b = nz( np.asarray( A, float ) - s.C ), nz( np.asarray( B, float ) - s.C )
		w = np.arccos( np.clip( a @ b, -1, 1 ) )
		t = np.linspace( 0, 1, n )[ :, None ]
		D = ( np.sin( ( 1 - t ) * w ) * a + np.sin( t * w ) * b ) / np.sin( w )
		if bow is not None:
			D = nz( D + np.sin( np.pi * t ) * np.asarray( bow, float ) )
		return s( D )
