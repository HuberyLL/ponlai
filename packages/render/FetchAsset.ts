// The packages' one fetch of the app's data files, and the address they are under.
//
// Code under packages/ reads its data files through `fetchAsset`, never `fetch` itself, so what the code
// takes from the network is in one place (tools/repo/verify-layers.mjs, the page check). What three's
// loaders load goes through their own requests, from the same base address (`assetUrl`): the build's
// (`import.meta.env.BASE_URL`, where Vite serves `public/`).

export const assetUrl = ( path: string ): string => import.meta.env.BASE_URL + path;

export const fetchAsset = ( path: string ): Promise<Response> => fetch( assetUrl( path ) );
