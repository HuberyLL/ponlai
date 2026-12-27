// The page a tool opens when its URL names none: the configuration's `page.path` (tools/project.mjs).
//
// Every tool that loads a page hands its URL through `pageUrl`: one that names a page (`.html`) stays
// as it is, one of a server alone opens the default page. The default's own options stand unless the
// URL gives them.
//   import { pageUrl } from '../kit/page-query.mjs';
//   page.goto( pageUrl( `${ base }?paused&t=12` ) );
import PROJECT from '../project.mjs';

export function pageUrl( url ) {

	const u = new URL( String( url ) );
	if ( u.pathname.endsWith( '.html' ) ) return u.href;
	const page = new URL( PROJECT.page.path, u );
	const own = new URLSearchParams( u.search );
	const given = [ ...page.searchParams ].filter( ( [ name ] ) => ! own.has( name ) ).map( ( [ name, value ] ) => value ? `${ name }=${ value }` : name );
	page.search = [ ...given, u.search.slice( 1 ) ].filter( Boolean ).join( '&' );
	return page.href;

}
