import { PageRoute, Product } from '../types.ts';

export const GLOBAL_SEO_KEYWORDS = [
  'NAVODAYA MART',
  'Navodaya Mart online shopping',
  'Jawahar Navodaya Vidyalaya',
  'JNV Dakshin Dinajpur',
  'JNV school dress',
  'JNV boys school uniform',
  'JNV girls school uniform',
  'JNV winter blazer',
  'JNV house t-shirts',
  'Aravali house t-shirt',
  'Nilgiri house t-shirt',
  'Shivalik house t-shirt',
  'Udaigiri house t-shirt',
  'NCERT textbooks online',
  'academic books India',
  'Class 10 NCERT combo',
  'Class 12 science reference books',
  'practical lab notebooks',
  'school stationery online',
  'stainless steel geometry box',
  'mathematical instrument box',
  'gel pens pack',
  'ball pens for exams',
  'HB graphite pencils',
  '24 shade colour pencils',
  'hostel study essentials',
  'California almonds cashews',
  'golden raisins kishmish',
  'dry fruits for students',
  'fresh mango pomegranate fruit juice',
  'Balurghat student marketplace',
  'Dakshin Dinajpur e-commerce',
  'UPI payment school store',
  'Cash on Delivery campus shopping',
];

const ROUTE_SEO: Record<
  PageRoute,
  { title: string; description: string; extraKeywords: string[] }
> = {
  home: {
    title: 'NAVODAYA MART – JNV School Uniforms, Books & Essentials',
    description:
      'Shop JNV boys and girls school uniforms, house t-shirts, NCERT academic books, geometry boxes, stationery, dry fruits, and fruit juices at NAVODAYA MART.',
    extraKeywords: ['JNV campus marketplace', 'Navodaya Vidyalaya store'],
  },
  products: {
    title: 'All Products – JNV Uniforms, Books & Stationery | NAVODAYA MART',
    description:
      'Browse all JNV school dresses, house t-shirts, NCERT textbooks, pens, pencils, geometry boxes, dry fruits, and fruit juices with live INR discounts.',
    extraKeywords: ['all campus products', 'buy JNV uniform online', 'stationery catalog'],
  },
  categories: {
    title: 'Categories – Uniforms, Books, Stationery & Snacks | NAVODAYA MART',
    description:
      'Explore product categories on NAVODAYA MART: JNV School Uniforms, House T-Shirts, Academic Books, Stationery & Geometry, and Dry Fruits & Juices.',
    extraKeywords: ['school categories', 'NCERT books category', 'JNV house jerseys'],
  },
  'product-detail': {
    title: 'Product Details | NAVODAYA MART',
    description:
      'View product specifications, sizes, stock availability, verified seller details, and INR pricing on NAVODAYA MART.',
    extraKeywords: ['product details', 'campus delivery'],
  },
  search: {
    title: 'Search Campus Catalog | NAVODAYA MART',
    description:
      'Search JNV uniforms, academic books, geometry kits, colour pencils, dry fruits, and verified sellers on NAVODAYA MART.',
    extraKeywords: ['search school supplies', 'find NCERT books'],
  },
  cart: {
    title: 'Shopping Cart | NAVODAYA MART',
    description:
      'Review items, quantities, discounts, delivery charges, and INR totals in your NAVODAYA MART shopping cart.',
    extraKeywords: ['shopping cart', 'school supplies checkout'],
  },
  checkout: {
    title: 'Secure Checkout – UPI & Cash on Delivery | NAVODAYA MART',
    description:
      'Complete your NAVODAYA MART order with saved addresses, Cash on Delivery (COD), or verified Online UPI payment.',
    extraKeywords: ['UPI checkout', 'COD school store', 'Dakshin Dinajpur delivery'],
  },
  login: {
    title: 'Login & Register – Customer & Seller Accounts | NAVODAYA MART',
    description:
      'Sign in or register as a Customer or Seller on NAVODAYA MART with verified authentication and OTP verification.',
    extraKeywords: ['seller registration', 'customer login', 'OTP verification'],
  },
  'user-dashboard': {
    title: 'User Corner – Profile, Addresses & Orders | NAVODAYA MART',
    description:
      'Manage your NAVODAYA MART customer profile, delivery addresses, wishlist, notifications, and recent orders.',
    extraKeywords: ['customer dashboard', 'manage delivery addresses'],
  },
  'seller-dashboard': {
    title: 'Seller Corner – Manage Products, Stock & Sales | NAVODAYA MART',
    description:
      'Register as a seller on NAVODAYA MART to list products, upload photos, set sizes and discounts, and track order fulfillment.',
    extraKeywords: ['multi-vendor seller portal', 'sell school uniforms online'],
  },
  'owner-dashboard': {
    title: 'Owner Administration | NAVODAYA MART',
    description: 'Private platform owner administration dashboard for NAVODAYA MART.',
    extraKeywords: ['platform administration'],
  },
  orders: {
    title: 'My Orders & Purchase History | NAVODAYA MART',
    description:
      'View your complete NAVODAYA MART order history, payment verification status, and itemized receipts.',
    extraKeywords: ['order history', 'payment receipt'],
  },
  'order-tracking': {
    title: 'Real-Time Order Tracking | NAVODAYA MART',
    description:
      'Track your NAVODAYA MART order live from Order Placed, Accepted, Processing, Packed, and Shipped to Delivered.',
    extraKeywords: ['live order tracking', 'campus shipment status'],
  },
  wishlist: {
    title: 'Saved Wishlist | NAVODAYA MART',
    description:
      'View your saved JNV school uniforms, academic books, stationery, and hostel nutrition items on NAVODAYA MART.',
    extraKeywords: ['saved wishlist', 'favorite school items'],
  },
  'help-desk': {
    title: 'Help Desk – Customer, Seller & Owner Support | NAVODAYA MART',
    description:
      'Message sellers directly or raise support tickets with the NAVODAYA MART owner team in real time.',
    extraKeywords: ['customer support', 'seller help desk', 'complaint portal'],
  },
  about: {
    title: 'About Us – JNV Dakshin Dinajpur Marketplace | NAVODAYA MART',
    description:
      'Learn about NAVODAYA MART, the student-focused campus marketplace for Jawahar Navodaya Vidyalaya, Dakshin Dinajpur.',
    extraKeywords: ['JNV Dakshin Dinajpur project', 'Swastik Pradhan', 'Pranita Sharma', 'Sandip Dutta'],
  },
  contact: {
    title: 'Contact Us | NAVODAYA MART',
    description:
      'Contact NAVODAYA MART at Jawahar Navodaya Vidyalaya, Dakshin Dinajpur for order inquiries, seller onboarding, and support.',
    extraKeywords: ['contact Navodaya Mart', 'Balurghat campus support'],
  },
  privacy: {
    title: 'Privacy Policy | NAVODAYA MART',
    description:
      'Read how NAVODAYA MART protects customer profiles, delivery addresses, and private seller financial records.',
    extraKeywords: ['privacy policy', 'data protection'],
  },
  terms: {
    title: 'Terms & Conditions | NAVODAYA MART',
    description:
      'Review NAVODAYA MART marketplace terms for INR pricing, UPI payment verification, Cash on Delivery, and seller policies.',
    extraKeywords: ['terms and conditions', 'marketplace policy'],
  },
};

function setMetaTag(attr: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setCanonical(url: string) {
  let link = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', url);
}

export function routeToPath(page: PageRoute, productId?: string | null): string {
  if (page === 'home') return '/';
  if (page === 'product-detail' && productId) return `/product/${encodeURIComponent(productId)}`;
  return `/${page}`;
}

export function pathToRoute(pathname: string): { page: PageRoute; productId?: string } {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/') return { page: 'home' };
  if (clean.startsWith('/product/')) {
    const productId = decodeURIComponent(clean.slice('/product/'.length));
    return { page: 'product-detail', productId };
  }
  const candidate = clean.slice(1) as PageRoute;
  if (candidate in ROUTE_SEO) {
    return { page: candidate };
  }
  return { page: 'home' };
}

export function applyDynamicSeo(params: {
  page: PageRoute;
  selectedProduct: Product | null;
  products: Product[];
  searchQuery?: string;
}) {
  const { page, selectedProduct, products, searchQuery } = params;
  const origin = window.location.origin;
  const canonicalUrl = origin + window.location.pathname;

  let title = ROUTE_SEO[page].title;
  let description = ROUTE_SEO[page].description;
  const keywords = new Set<string>([
    ...GLOBAL_SEO_KEYWORDS,
    ...ROUTE_SEO[page].extraKeywords,
  ]);
  let ogImage = `${origin}/src/assets/images/hero_navodaya_campus_1795871795839.jpg`;

  if (page === 'search' && searchQuery?.trim()) {
    title = `Search "${searchQuery.trim()}" | NAVODAYA MART`;
    description = `Browse search results for ${searchQuery.trim()} across JNV uniforms, NCERT books, stationery, house t-shirts, and dry fruits on NAVODAYA MART.`;
    keywords.add(searchQuery.trim());
  }

  if (page === 'product-detail' && selectedProduct) {
    title = `${selectedProduct.name} (${selectedProduct.category}) | NAVODAYA MART`;
    description = `${selectedProduct.description.slice(0, 140)} Buy online at ₹${selectedProduct.finalPrice} from ${selectedProduct.sellerName}.`;
    keywords.add(selectedProduct.name);
    keywords.add(selectedProduct.category);
    keywords.add(selectedProduct.sellerName);
    (selectedProduct.keywords || []).forEach((k) => keywords.add(k));
    if (selectedProduct.images?.[0] && !selectedProduct.images[0].startsWith('data:')) {
      ogImage = selectedProduct.images[0].startsWith('http')
        ? selectedProduct.images[0]
        : `${origin}${selectedProduct.images[0]}`;
    }
  }

  document.title = title;
  setMetaTag('name', 'description', description);
  setMetaTag('name', 'keywords', Array.from(keywords).join(', '));
  setMetaTag('name', 'robots', page === 'owner-dashboard' ? 'noindex, nofollow' : 'index, follow, max-image-preview:large, max-snippet:-1');

  setMetaTag('property', 'og:type', page === 'product-detail' ? 'product' : 'website');
  setMetaTag('property', 'og:title', title);
  setMetaTag('property', 'og:description', description);
  setMetaTag('property', 'og:url', canonicalUrl);
  setMetaTag('property', 'og:image', ogImage);
  setMetaTag('property', 'og:site_name', 'NAVODAYA MART');

  setMetaTag('name', 'twitter:card', 'summary_large_image');
  setMetaTag('name', 'twitter:title', title);
  setMetaTag('name', 'twitter:description', description);
  setMetaTag('name', 'twitter:image', ogImage);

  setCanonical(canonicalUrl);

  // Dynamic Schema.org JSON-LD
  let script = document.getElementById('dynamic-seo-jsonld') as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = 'dynamic-seo-jsonld';
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }

  if (page === 'product-detail' && selectedProduct) {
    const productSchema = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Product',
          name: selectedProduct.name,
          description: selectedProduct.description,
          sku: selectedProduct.id,
          category: selectedProduct.category,
          image: [ogImage],
          brand: {
            '@type': 'Brand',
            name: 'NAVODAYA MART',
          },
          offers: {
            '@type': 'Offer',
            url: canonicalUrl,
            priceCurrency: 'INR',
            price: String(selectedProduct.finalPrice),
            availability:
              selectedProduct.isAvailable && selectedProduct.stock > 0
                ? 'https://schema.org/InStock'
                : 'https://schema.org/OutOfStock',
            seller: {
              '@type': 'Organization',
              name: selectedProduct.sellerName,
            },
          },
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
            { '@type': 'ListItem', position: 2, name: selectedProduct.category, item: `${origin}/products` },
            { '@type': 'ListItem', position: 3, name: selectedProduct.name, item: canonicalUrl },
          ],
        },
      ],
    };
    script.textContent = JSON.stringify(productSchema);
  } else {
    const catalogSample = products.slice(0, 12);
    const homeGraph = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'ItemList',
          name: 'NAVODAYA MART Featured Campus Catalog',
          numberOfItems: catalogSample.length,
          itemListElement: catalogSample.map((p, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            url: `${origin}/product/${encodeURIComponent(p.id)}`,
            name: p.name,
          })),
        },
        {
          '@type': 'FAQPage',
          mainEntity: [
            {
              '@type': 'Question',
              name: 'What products can I buy on NAVODAYA MART?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'NAVODAYA MART offers JNV boys and girls school uniforms, winter blazers, Aravali/Nilgiri/Shivalik/Udaigiri house t-shirts, NCERT academic books, lab notebooks, stainless steel geometry boxes, pens, pencils, colour pencils, dry fruits, and fresh fruit juices.',
              },
            },
            {
              '@type': 'Question',
              name: 'What payment methods are accepted on NAVODAYA MART?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'Customers can pay in Indian Rupees (INR) using Cash on Delivery (COD) or Online UPI Payment (7001830925@fam) with scannable QR code and UTR transaction verification.',
              },
            },
            {
              '@type': 'Question',
              name: 'Can local vendors and students register as sellers on NAVODAYA MART?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'Yes. Anyone can register as a seller in the Seller Corner to upload product images, sizes, stock, delivery rates, and pricing, subject to platform owner approval.',
              },
            },
          ],
        },
      ],
    };
    script.textContent = JSON.stringify(homeGraph);
  }
}
