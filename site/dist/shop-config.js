// Add the verified Shopify storefront URL when the store is ready.
// Example configuration: storefront: 'https://your-store.myshopify.com',
// collections: [{ name:'Jerseys', url:'https://your-store.myshopify.com/collections/jerseys' }]
const SHOP_CONFIG={storefront:'',collections:[]};
function shopPage(){
 const url=safeUrl(SHOP_CONFIG.storefront);
 const collections=SHOP_CONFIG.collections.filter(c=>c.name&&safeUrl(c.url)!=='#');
 return `<h1 class="page-title">Shop</h1><div class="shop-card"><div class="shop-brand"><img src="brand/tipoff-fonts/TT_logo.png" alt="TipoffTalk logo"><div><h2>TipoffTalk Shop</h2>${url==='#'?'<p>The storefront is not connected yet.</p>':'<a class="btn" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">Shop the collection</a>'}</div></div>${collections.length?`<div class="shop-collections">${collections.map(c=>`<a class="shop-collection" href="${esc(safeUrl(c.url))}" target="_blank" rel="noopener noreferrer">${esc(c.name)}</a>`).join('')}</div>`:'<div class="shop-collections"><span class="shop-collection">Jerseys</span><span class="shop-collection">Apparel</span><span class="shop-collection">Accessories</span></div><small>Products will appear once the store is available.</small>'}</div>`
}
