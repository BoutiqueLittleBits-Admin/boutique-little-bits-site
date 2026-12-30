"use client";
import { useState } from 'react';
import { usePathname } from 'next/navigation';
import { useCart } from './CartContext';

export default function Header() {
  const { cart = [], cartCount, cartTotal, removeFromCart, isLoaded } = useCart();
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();

  const freeShippingThreshold = 50;
  const amountToFreeShipping = freeShippingThreshold - cartTotal;
  const qualifiesForFreeShipping = cartTotal >= freeShippingThreshold;
  const headerButtonClass = "inline-flex h-11 min-w-[92px] items-center justify-center rounded-full border border-brand-plum/70 bg-white/58 px-4 text-sm font-bold text-brand-plum shadow-sm transition hover:bg-brand-plum hover:text-white whitespace-nowrap";
  const navLinkClass = "relative inline-flex h-11 items-center justify-center px-2 text-xs font-bold uppercase tracking-[0.16em] transition whitespace-nowrap";

  return (
    <header className="relative z-50 border-b border-brand-lavender bg-white/90">
      <a href="/" className="etsy-header-banner" aria-label="Little Bits Boutique home — The best gifts come in little bits, thoughtfully curated by HolleeAnn">
        <img src="/brand/etsy-rainbow-banner.png" alt="Little Bits Boutique. The best gifts come in little bits. Thoughtfully curated by HolleeAnn." width="2172" height="724" />
      </a>
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:gap-6 sm:px-5 md:gap-8 md:px-8">
        <a href="/" className="flex-shrink-0 etsy-header-icon" aria-label="Little Bits Boutique home">
          <img src="/brand/etsy-shop-icon.png" alt="Little Bits Boutique" width="64" height="64" />
        </a>
        <nav className="hidden lg:flex flex-1 justify-center min-w-0">
          <div className="inline-flex h-11 items-center gap-6 whitespace-nowrap">
            {[
              ['/', 'Home'],
              ['/shop', 'Shop'],
              ['/gift-guide', 'Gift Guide'],
              ['/about', 'About'],
              ['/contact', 'Contact'],
            ].map(([href, label]) => {
              const active = href === '/' ? pathname === '/' : pathname === href;
              return (
                <a
                  key={label}
                  href={href}
                  className={`${navLinkClass} ${
                    active
                      ? 'text-brand-plum after:absolute after:left-2 after:right-2 after:bottom-1 after:h-px after:bg-brand-plum'
                      : 'text-brand-ink/55 hover:text-brand-plum'
                  }`}
                >
                  {label}
                </a>
              );
            })}
          </div>
        </nav>

        <div className="flex flex-shrink-0 items-center justify-end gap-2 md:gap-3">
          <a href="/shop" className={`${headerButtonClass} hidden xl:inline-flex min-w-[124px]`}>
            Search gifts
          </a>
          <div className="relative group">
            <a href="/cart" className={headerButtonClass}>
              Cart ({cartCount})
            </a>

            <div className="absolute right-0 top-full pt-2 w-80 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50">
              <div className="overflow-hidden rounded-[1.25rem] border border-brand-lavender bg-[#fffdfb] shadow-boutique">
                {isLoaded && cartCount > 0 && (
                  <div className="border-b border-brand-lavender bg-brand-cream p-4">
                    {qualifiesForFreeShipping ? (
                      <p className="text-green-700 font-semibold text-sm">You qualify for FREE shipping.</p>
                    ) : (
                      <>
                        <p className="text-sm text-brand-sage mb-2">Add <strong>${amountToFreeShipping.toFixed(2)}</strong> more for free shipping.</p>
                        <div className="w-full bg-white rounded-full h-2 shadow-inner">
                          <div className="bg-brand-coral rounded-full h-2 transition-all" style={{ width: `${Math.min((cartTotal / freeShippingThreshold) * 100, 100)}%` }}></div>
                        </div>
                      </>
                    )}
                  </div>
                )}

                {!isLoaded ? (
                  <div className="p-6 text-center text-brand-taupe">Loading...</div>
                ) : cartCount === 0 ? (
                  <div className="bg-[#fffdfb] p-6 text-center">
                    <p className="text-brand-taupe mb-4">Your cart is empty</p>
                    <a href="/shop" className="inline-block bg-brand-sage text-white px-4 py-2 rounded-lg font-semibold hover:bg-brand-coral transition-colors text-sm">Start Shopping</a>
                  </div>
                ) : (
                  <>
                    <div className="max-h-64 overflow-y-auto">
                      {cart.slice(0, 3).map((item, index) => (
                        <div key={item.cartKey || item.slug || index} className="flex items-center gap-3 p-4 border-b border-brand-lavender bg-[#fffdfb] last:border-b-0">
                          <div className="w-12 h-12 bg-brand-cream rounded-lg overflow-hidden flex-shrink-0">
                            <img src={item.image} alt={item.name} className="w-full h-full object-contain p-1" />
                          </div>
                          <div className="flex-grow min-w-0">
                            <h4 className="text-sm font-semibold text-brand-sage truncate">{item.name}</h4>
                            <p className="text-sm text-brand-coral font-bold">${item.price} x {item.quantity || 1}</p>
                          </div>
                          <button
                            onClick={(e) => {
                              e.preventDefault();
                              removeFromCart(item.cartKey || item.slug);
                            }}
                            className="text-brand-taupe hover:text-brand-coral transition-colors flex-shrink-0 text-xs font-semibold"
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                      {cart.length > 3 && (
                        <p className="text-center text-sm text-brand-taupe py-2">+{cart.length - 3} more item{cart.length - 3 > 1 ? 's' : ''}</p>
                      )}
                    </div>

                    <div className="p-4 bg-brand-cream border-t border-brand-lavender">
                      <div className="flex justify-between mb-3">
                        <span className="font-semibold text-brand-sage">Subtotal:</span>
                        <span className="font-bold text-brand-coral">${cartTotal.toFixed(2)}</span>
                      </div>
                      <a href="/cart" className="block w-full bg-brand-coral text-white py-3 rounded-lg font-semibold text-center hover:bg-brand-sage transition-colors">View Cart & Checkout</a>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          <button onClick={() => setMenuOpen(!menuOpen)} className={`${headerButtonClass} lg:hidden`} aria-label="Toggle menu">
            {menuOpen ? 'x' : 'Menu'}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav className="lg:hidden border-t border-brand-lavender bg-white/88 px-6 py-4 backdrop-blur-md">
          <div className="flex flex-col gap-4 text-brand-ink font-medium">
            <a href="/" className="hover:text-brand-coral transition-colors py-2">Home</a>
            <a href="/shop" className="hover:text-brand-coral transition-colors py-2">Shop</a>
            <a href="/gift-guide" className="hover:text-brand-coral transition-colors py-2">Gift Guide</a>
            <a href="/about" className="hover:text-brand-coral transition-colors py-2">About</a>
            <a href="/contact" className="hover:text-brand-coral transition-colors py-2">Contact</a>
          </div>
        </nav>
      )}
    </header>
  );
}
