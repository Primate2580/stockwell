import * as React from "react";
import { Package } from "lucide-react";
import { formatMoney } from "@/lib/money";
import { availableOf, type PosProduct } from "@/lib/pos";
import { cn } from "@/lib/utils";

/** One sellable SKU in the grid: picture, name, SKU and stock on hand, price. Tap to add one to the cart. */
export const ProductTile = React.memo(function ProductTile({ product, currency, inCart, onAdd }: { product: PosProduct; currency: string; inCart: number; onAdd: (p: PosProduct) => void }) {
  const left = availableOf(product) - inCart;
  const out = product.trackStock && product.qty <= 0;
  return (
    <button
      type="button" onClick={() => onAdd(product)} disabled={out}
      aria-label={`${product.name}, ${formatMoney(product.price, { currency })}${out ? ", out of stock" : ""}`}
      className={cn("group overflow-hidden rounded-xl border bg-white text-left shadow-card transition focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring", out ? "cursor-not-allowed opacity-60" : "hover:border-brand/50 hover:shadow-pop")}
    >
      <div className="relative h-[138px] bg-surface">
        {product.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- served by our own authenticated file route
          <img src={product.imageUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
        ) : (
          <span aria-hidden className="grid h-full w-full place-items-center text-subtle/50"><Package className="h-7 w-7" /></span>
        )}
        {inCart > 0 ? <span className="absolute right-2 top-2 rounded-pill bg-brand px-2 py-0.5 text-[11px] font-semibold text-white">{inCart} in cart</span> : null}
      </div>
      <div className="p-4">
        <p className="truncate font-display text-[15px] font-semibold leading-tight">{product.name}</p>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">
          {product.sku} · {out ? <span className="font-medium text-danger-fg">Out of stock</span> : product.trackStock ? `${left} left` : "In stock"}
        </p>
        <p className="mt-2 font-display text-[18px] font-semibold text-brand">{formatMoney(product.price, { currency })}</p>
      </div>
    </button>
  );
});
