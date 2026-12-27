// What numpy is too slow for: gradient noise, and rays against a tree of triangles. Built and called by
// native.py.

#include <math.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>

// ---------------------------------------------------------------- noise

static inline uint32_t hash( int x, int y, int z, uint32_t seed ) {

	uint32_t h = seed * 0x9e3779b9u + 0x7f4a7c15u;
	h ^= (uint32_t) x * 0x8da6b343u;
	h = ( h << 13 | h >> 19 ) * 5u + 0xe6546b64u;
	h ^= (uint32_t) y * 0xd8163841u;
	h = ( h << 13 | h >> 19 ) * 5u + 0xe6546b64u;
	h ^= (uint32_t) z * 0xcb1ab31fu;
	h ^= h >> 16;
	h *= 0x85ebca6bu;
	h ^= h >> 13;
	h *= 0xc2b2ae35u;
	h ^= h >> 16;
	return h;

}

static inline float slope( uint32_t h, float x, float y, float z ) {

	h &= 15;
	const float u = h < 8 ? x : y;
	const float v = h < 4 ? y : ( h == 12 || h == 14 ? x : z );
	return ( h & 1 ? - u : u ) + ( h & 2 ? - v : v );

}

static inline float fade( float t ) {

	return t * t * t * ( t * ( t * 6 - 15 ) + 10 );

}

static float noise( float x, float y, float z, uint32_t seed ) {

	const float X = floorf( x ), Y = floorf( y ), Z = floorf( z );
	const int i = (int) X, j = (int) Y, k = (int) Z;
	x -= X;
	y -= Y;
	z -= Z;
	const float u = fade( x ), v = fade( y ), w = fade( z );

	#define CORNER( a, b, c ) slope( hash( i + a, j + b, k + c, seed ), x - a, y - b, z - c )
	float a = CORNER( 0, 0, 0 ), b = CORNER( 1, 0, 0 ), c = CORNER( 0, 1, 0 ), d = CORNER( 1, 1, 0 );
	float e = CORNER( 0, 0, 1 ), f = CORNER( 1, 0, 1 ), g = CORNER( 0, 1, 1 ), h = CORNER( 1, 1, 1 );
	#undef CORNER

	a += u * ( b - a );
	c += u * ( d - c );
	e += u * ( f - e );
	g += u * ( h - g );
	a += v * ( c - a );
	e += v * ( g - e );
	return a + w * ( e - a );

}

// octaves of it at n points ( x, y, z each ), each finer by `finer` and weaker by `gain`
void fbm( const float *p, long n, int octaves, float gain, float finer, uint32_t seed, float *out ) {

	#pragma omp parallel for schedule( static, 4096 ) if ( n > 6000 )
	for ( long i = 0; i < n; i ++ ) {

		float x = p[ i * 3 ], y = p[ i * 3 + 1 ], z = p[ i * 3 + 2 ];
		float a = 1, sum = 0, most = 0;
		for ( int k = 0; k < octaves; k ++ ) {

			sum += a * noise( x, y, z, seed + k );
			most += a;
			a *= gain;
			x = x * finer + 3.7f;
			y = y * finer + 1.3f;
			z = z * finer + 8.1f;

		}

		out[ i ] = sum / most;

	}

}

// ---------------------------------------------------------------- rays

// n > 0: a leaf of n triangles from a on; else its first child is the next node, the second is a
typedef struct { float lo[ 3 ], hi[ 3 ]; int a, n; } Node;

// index: the triangles in the leaves' order; corners: their nine numbers in that order
typedef struct { Node *nodes; int count; int *index; float *corners; } Tree;

static const float *sort_middles;
static int sort_axis;

static int by_middle( const void *a, const void *b ) {

	const float d = sort_middles[ *(int *) a * 3 + sort_axis ] - sort_middles[ *(int *) b * 3 + sort_axis ];
	return d < 0 ? - 1 : d > 0;

}

static int split( Tree *T, const float *v, const int *t, int a, int n ) {

	const int k = T->count ++;
	Node *q = T->nodes + k;
	float lo[ 3 ], hi[ 3 ]; // of the triangles' middles
	for ( int d = 0; d < 3; d ++ ) {

		q->lo[ d ] = lo[ d ] = 1e30f;
		q->hi[ d ] = hi[ d ] = - 1e30f;

	}

	for ( int i = a; i < a + n; i ++ ) for ( int d = 0; d < 3; d ++ ) {

		for ( int c = 0; c < 3; c ++ ) {

			const float x = v[ t[ T->index[ i ] * 3 + c ] * 3 + d ];
			if ( x < q->lo[ d ] ) q->lo[ d ] = x;
			if ( x > q->hi[ d ] ) q->hi[ d ] = x;

		}

		const float x = sort_middles[ T->index[ i ] * 3 + d ];
		if ( x < lo[ d ] ) lo[ d ] = x;
		if ( x > hi[ d ] ) hi[ d ] = x;

	}

	if ( n <= 4 ) {

		q->a = a;
		q->n = n;
		return k;

	}

	sort_axis = 0;
	for ( int d = 1; d < 3; d ++ ) if ( hi[ d ] - lo[ d ] > hi[ sort_axis ] - lo[ sort_axis ] ) sort_axis = d;
	qsort( T->index + a, n, sizeof( int ), by_middle );

	const int half = n / 2;
	split( T, v, t, a, half );
	const int second = split( T, v, t, a + half, n - half );
	T->nodes[ k ].a = second;
	T->nodes[ k ].n = 0;
	return k;

}

// v: points, t: n triangles
void *tree( const float *v, const int *t, int n ) {

	Tree *T = calloc( 1, sizeof( Tree ) );
	T->nodes = malloc( sizeof( Node ) * ( n * 2 + 4 ) );
	T->index = malloc( sizeof( int ) * n );
	T->corners = malloc( sizeof( float ) * n * 9 );

	float *middles = malloc( sizeof( float ) * n * 3 );
	for ( int i = 0; i < n; i ++ ) {

		T->index[ i ] = i;
		for ( int d = 0; d < 3; d ++ ) middles[ i * 3 + d ] = ( v[ t[ i * 3 ] * 3 + d ] + v[ t[ i * 3 + 1 ] * 3 + d ] + v[ t[ i * 3 + 2 ] * 3 + d ] ) / 3;

	}

	sort_middles = middles;
	split( T, v, t, 0, n );
	free( middles );

	for ( int i = 0; i < n; i ++ ) for ( int c = 0; c < 3; c ++ ) {

		memcpy( T->corners + i * 9 + c * 3, v + 3 * t[ T->index[ i ] * 3 + c ], 3 * sizeof( float ) );

	}

	return T;

}

void untree( void *p ) {

	Tree *T = p;
	free( T->nodes );
	free( T->index );
	free( T->corners );
	free( T );

}

// one ray against one triangle ( Moeller and Trumbore 1997 ): how far, or -1
static inline float meets( const float *A, const float *o, const float *d ) {

	float e[ 3 ], f[ 3 ], s[ 3 ];
	for ( int c = 0; c < 3; c ++ ) {

		e[ c ] = A[ 3 + c ] - A[ c ];
		f[ c ] = A[ 6 + c ] - A[ c ];
		s[ c ] = o[ c ] - A[ c ];

	}

	const float p[ 3 ] = { d[ 1 ] * f[ 2 ] - d[ 2 ] * f[ 1 ], d[ 2 ] * f[ 0 ] - d[ 0 ] * f[ 2 ], d[ 0 ] * f[ 1 ] - d[ 1 ] * f[ 0 ] };
	float det = e[ 0 ] * p[ 0 ] + e[ 1 ] * p[ 1 ] + e[ 2 ] * p[ 2 ];
	if ( fabsf( det ) < 1e-14f ) return - 1;
	det = 1 / det;

	const float u = ( s[ 0 ] * p[ 0 ] + s[ 1 ] * p[ 1 ] + s[ 2 ] * p[ 2 ] ) * det;
	if ( u < 0 || u > 1 ) return - 1;

	const float g[ 3 ] = { s[ 1 ] * e[ 2 ] - s[ 2 ] * e[ 1 ], s[ 2 ] * e[ 0 ] - s[ 0 ] * e[ 2 ], s[ 0 ] * e[ 1 ] - s[ 1 ] * e[ 0 ] };
	const float v = ( d[ 0 ] * g[ 0 ] + d[ 1 ] * g[ 1 ] + d[ 2 ] * g[ 2 ] ) * det;
	if ( v < 0 || u + v > 1 ) return - 1;

	return ( f[ 0 ] * g[ 0 ] + f[ 1 ] * g[ 1 ] + f[ 2 ] * g[ 2 ] ) * det;

}

static float shoot( const Tree *T, const float *o, const float *d, float far, int any, int *hit ) {

	float one_over[ 3 ], best = far;
	for ( int c = 0; c < 3; c ++ ) one_over[ c ] = 1 / ( fabsf( d[ c ] ) < 1e-8f ? 1e-8f : d[ c ] );

	int stack[ 64 ], top = 0;
	*hit = - 1;
	stack[ top ++ ] = 0;
	while ( top ) {

		const int k = stack[ -- top ];
		const Node *q = T->nodes + k;
		float a = 0, b = best;
		for ( int c = 0; c < 3; c ++ ) {

			float x = ( q->lo[ c ] - o[ c ] ) * one_over[ c ], y = ( q->hi[ c ] - o[ c ] ) * one_over[ c ];
			if ( x > y ) {

				const float z = x;
				x = y;
				y = z;

			}

			if ( x > a ) a = x;
			if ( y < b ) b = y;

		}

		if ( ! ( a <= b ) ) continue;

		if ( ! q->n ) {

			stack[ top ++ ] = q->a;
			stack[ top ++ ] = k + 1;
			continue;

		}

		for ( int i = q->a; i < q->a + q->n; i ++ ) {

			const float t = meets( T->corners + i * 9, o, d );
			if ( t > 1e-5f && t < best ) {

				best = t;
				*hit = T->index[ i ];
				if ( any ) return best;

			}

		}

	}

	return best;

}

// n rays: how far each goes ( at most `far` ) and which triangle it meets, -1 none; any: the first one
// found, not the nearest
void trace( void *T, const float *o, const float *d, long n, float far, int any, float *t, int *hit ) {

	#pragma omp parallel for schedule( dynamic, 1024 ) if ( n > 3000 )
	for ( long i = 0; i < n; i ++ ) t[ i ] = shoot( T, o + i * 3, d + i * 3, far, any, hit + i );

}
