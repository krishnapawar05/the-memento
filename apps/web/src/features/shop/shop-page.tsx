import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ArrowRight, Search, SlidersHorizontal } from "lucide-react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { EmptyState, ErrorState, LoadingState, Notification } from "@/components/shared/feedback";
import { Breadcrumbs, SectionHeading } from "@/components/shared/presentation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/forms";
import { apiRequest, ClientApiError } from "@/features/auth/api";
import { useAuth } from "@/features/auth/auth-context";
import {
  formatMoney,
  type CollectionsResponse,
  type ProductCategoryDto,
  type ProductsResponse,
  type WishlistRow,
} from "./api";
import { ProductAssetImage, ProductCard } from "./components";

export function ShopPage() {
  const { categorySlug } = useParams();
  const [params, setParams] = useSearchParams();
  const { user, csrfToken } = useAuth();

  const q = params.get("q") ?? "";
  const category = categorySlug ?? params.get("category") ?? "";
  const sort = params.get("sort") ?? "featured";
  const size = params.get("size") ?? "";
  const colour = params.get("colour") ?? "";
  const material = params.get("material") ?? "";
  const minPrice = params.get("minPrice") ?? "";
  const maxPrice = params.get("maxPrice") ?? "";
  const collection = params.get("collection") ?? "";
  const page = Math.max(1, Number(params.get("page") ?? 1) || 1);

  const [searchInput, setSearchInput] = useState(q);
  const [categories, setCategories] = useState<ProductCategoryDto[]>([]);
  const [collections, setCollections] = useState<CollectionsResponse | null>(null);
  const [data, setData] = useState<ProductsResponse | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [wishlistIds, setWishlistIds] = useState<Set<string>>(new Set());
  const [compareSlugs, setCompareSlugs] = useState<string[]>([]);
  const [recent, setRecent] = useState<WishlistRow["product"][]>([]);
  const [filtersOpen, setFiltersOpen] = useState(false);

  useEffect(() => {
    setSearchInput(q);
  }, [q]);

  useEffect(() => {
    const activeCat = categories.find((c) => c.slug === category);
    document.title = (activeCat ? activeCat.name : "Shop") + " | THE MEMENTO";
  }, [category, categories]);

  useEffect(() => {
    apiRequest<{ items: ProductCategoryDto[] }>("/categories")
      .then((res) => setCategories(res.items))
      .catch(() => {});
    apiRequest<CollectionsResponse>("/collections")
      .then(setCollections)
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) {
      setWishlistIds(new Set());
      setRecent([]);
      return;
    }
    apiRequest<{ items: WishlistRow[] }>("/me/wishlist")
      .then((res) => setWishlistIds(new Set(res.items.map((item) => item.product.id))))
      .catch(() => {});
    apiRequest<{ items: Array<{ product: WishlistRow["product"] }> }>("/me/recently-viewed")
      .then((res) => setRecent(res.items.map((item) => item.product)))
      .catch(() => {});
  }, [user]);

  const loadProducts = useCallback(async () => {
    setError("");
    const query = new URLSearchParams({ sort, page: String(page), limit: "12" });
    if (q) query.set("q", q);
    if (category) query.set("category", category);
    if (size) query.set("size", size);
    if (colour) query.set("colour", colour);
    if (material) query.set("material", material);
    if (minPrice) query.set("minPrice", String(Math.max(0, Math.round(Number(minPrice) * 100))));
    if (maxPrice) query.set("maxPrice", String(Math.max(0, Math.round(Number(maxPrice) * 100))));
    if (collection === "prints") query.set("collection", "prints");
    if (collection === "featured") query.set("featured", "true");
    if (collection === "trending") query.set("trending", "true");
    if (collection === "bestSeller") query.set("bestSeller", "true");
    if (collection === "newArrival") query.set("newArrival", "true");
    if (collection === "customisable") query.set("customisable", "true");

    try {
      const res = await apiRequest<ProductsResponse>("/products?" + query.toString());
      setData(res);
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not load products.");
    }
  }, [q, category, sort, size, colour, material, minPrice, maxPrice, collection, page]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  function updateParam(key: string, value: string) {
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (value) next.set(key, value);
      else next.delete(key);
      if (key !== "page") next.delete("page");
      return next;
    });
  }

  function clearFilters() {
    setParams(new URLSearchParams());
    setSearchInput("");
  }

  function submitSearch(event: FormEvent) {
    event.preventDefault();
    updateParam("q", searchInput.trim());
  }

  async function toggleWishlist(productId: string) {
    if (!user) {
      setNotice("Sign in to save items to your wishlist.");
      return;
    }
    setNotice("");
    const isSaved = wishlistIds.has(productId);
    try {
      if (isSaved) {
        await apiRequest(`/me/wishlist/${productId}`, { method: "DELETE", csrfToken });
        setWishlistIds((prev) => {
          const next = new Set(prev);
          next.delete(productId);
          return next;
        });
      } else {
        await apiRequest(`/me/wishlist/${productId}`, { method: "PUT", csrfToken });
        setWishlistIds((prev) => new Set(prev).add(productId));
      }
    } catch (err) {
      setNotice(err instanceof ClientApiError ? err.message : "Could not update wishlist.");
    }
  }

  function toggleCompare(slug: string) {
    setCompareSlugs((prev) => {
      if (prev.includes(slug)) return prev.filter((item) => item !== slug);
      if (prev.length >= 4) {
        setNotice("You can compare up to 4 products at a time.");
        return prev;
      }
      return [...prev, slug];
    });
  }

  const activeCategory = categories.find((c) => c.slug === category);
  const showCollections = !category && !q && !collection && !size && !colour && !material && !minPrice && !maxPrice && page === 1;

  return (
    <div className="shell shop-page">
      <Breadcrumbs current={activeCategory ? activeCategory.name : "Shop"} />
      <header className="photo-intro">
        <p className="eyebrow">The keepsake shop</p>
        <h1>{activeCategory ? activeCategory.name : "Objects made to last."}</h1>
        <p className="photo-description">
          {activeCategory
            ? activeCategory.description
            : "Frames, heirloom albums, fine-art canvases and personalised gifts made for real photographs."}
        </p>
        {data?.items.some((item) => item.fixture) && (
          <p className="sample-note">Sample products and example pricing — final catalogue approval pending.</p>
        )}
      </header>

      <div className="shop-search-row">
        <form onSubmit={submitSearch} className="shop-search-form" role="search">
          <label htmlFor="shop-search" className="sr-only">Search products</label>
          <Input
            id="shop-search"
            type="search"
            placeholder="Search frames, albums, canvases, gifts…"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
          <Button type="submit">
            <Search size={16} aria-hidden="true" /> Search
          </Button>
        </form>
        <div className="shop-sort-wrap">
          <label htmlFor="shop-sort">Sort</label>
          <select
            id="shop-sort"
            className="ui-select"
            value={sort}
            onChange={(e) => updateParam("sort", e.target.value)}
          >
            <option value="featured">Featured</option>
            <option value="price-asc">Price: Low to high</option>
            <option value="price-desc">Price: High to low</option>
            <option value="newest">Newest</option>
            <option value="name">Name: A to Z</option>
          </select>
        </div>
        <Button
          type="button"
          variant="outline"
          className="shop-filter-toggle"
          onClick={() => setFiltersOpen((prev) => !prev)}
          aria-expanded={filtersOpen}
        >
          <SlidersHorizontal size={16} aria-hidden="true" /> Filters
        </Button>
      </div>

      <nav className="category-nav photo-filters" aria-label="Product categories">
        <Link
          to="/shop"
          className={!category ? "chip-active" : undefined}
        >
          All keepsakes
        </Link>
        {categories.map((cat) => (
          <Link
            key={cat.slug}
            to={`/shop/category/${cat.slug}`}
            className={category === cat.slug ? "chip-active" : undefined}
          >
            {cat.name}
          </Link>
        ))}
      </nav>

      {notice && <Notification>{notice} {!user && <Link className="text-link" to="/login">Sign in</Link>}</Notification>}

      {showCollections && collections && (collections.trending.length > 0 || collections.newArrivals.length > 0) && (
        <section className="shop-collections" aria-labelledby="collections-title">
          <SectionHeading id="collections-title" label="Curated" title="Explore collections" />
          <div className="collection-links">
            <button type="button" onClick={() => updateParam("collection", "featured")}>Featured</button>
            <button type="button" onClick={() => updateParam("collection", "trending")}>Trending</button>
            <button type="button" onClick={() => updateParam("collection", "bestSeller")}>Best sellers</button>
            <button type="button" onClick={() => updateParam("collection", "newArrival")}>New arrivals</button>
            <button type="button" onClick={() => updateParam("collection", "customisable")}>Customisable</button>
          </div>
        </section>
      )}

      <div className="shop-layout">
        <aside className={`shop-filters${filtersOpen ? " shop-filters-open" : ""}`} aria-label="Product filters">
          <div className="shop-filter-head">
            <h2>Filters</h2>
            <button type="button" className="text-link" onClick={clearFilters}>Clear all</button>
          </div>

          <fieldset>
            <legend>Collection</legend>
            <select aria-label="Filter by collection" className="ui-select" value={collection} onChange={(e) => updateParam("collection", e.target.value)}>
              <option value="">All collections</option>
              <option value="prints">Photo prints</option>
              <option value="featured">Featured</option>
              <option value="trending">Trending</option>
              <option value="bestSeller">Best sellers</option>
              <option value="newArrival">New arrivals</option>
              <option value="customisable">Customisable only</option>
            </select>
          </fieldset>

          <fieldset>
            <legend>Price range (₹)</legend>
            <div className="price-range-row">
              <label>
                <span className="sr-only">Minimum price</span>
                <Input
                  type="number"
                  min={0}
                  placeholder="Min"
                  value={minPrice}
                  onChange={(e) => updateParam("minPrice", e.target.value)}
                />
              </label>
              <label>
                <span className="sr-only">Maximum price</span>
                <Input
                  type="number"
                  min={0}
                  placeholder="Max"
                  value={maxPrice}
                  onChange={(e) => updateParam("maxPrice", e.target.value)}
                />
              </label>
            </div>
          </fieldset>

          {data?.facets.sizes.length ? (
            <fieldset>
              <legend>Size</legend>
              <select aria-label="Filter by size" className="ui-select" value={size} onChange={(e) => updateParam("size", e.target.value)}>
                <option value="">All sizes</option>
                {data.facets.sizes.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </fieldset>
          ) : null}

          {data?.facets.colours.length ? (
            <fieldset>
              <legend>Colour</legend>
              <select aria-label="Filter by colour" className="ui-select" value={colour} onChange={(e) => updateParam("colour", e.target.value)}>
                <option value="">All colours</option>
                {data.facets.colours.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}
              </select>
            </fieldset>
          ) : null}

          {data?.facets.materials.length ? (
            <fieldset>
              <legend>Material</legend>
              <select aria-label="Filter by material" className="ui-select" value={material} onChange={(e) => updateParam("material", e.target.value)}>
                <option value="">All materials</option>
                {data.facets.materials.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </fieldset>
          ) : null}
        </aside>

        <section aria-label="Product results" className="shop-results">
          {error ? (
            <ErrorState title="Products unavailable" description={error} action={<Button onClick={loadProducts}>Try again</Button>} />
          ) : !data ? (
            <LoadingState label="Loading catalogue…" />
          ) : data.items.length === 0 ? (
            <EmptyState
              title="No matching keepsakes"
              description="Try clearing a filter or searching with a different keyword."
              action={<Button variant="outline" onClick={clearFilters}>Reset filters</Button>}
            />
          ) : (
            <>
              <p className="shop-count" aria-live="polite">
                Showing {data.items.length} of {data.total} {data.total === 1 ? "piece" : "pieces"}
              </p>
              <div className="shop-grid">
                {data.items.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    wishlisted={wishlistIds.has(product.id)}
                    onToggleWishlist={toggleWishlist}
                    compared={compareSlugs.includes(product.slug)}
                    onToggleCompare={toggleCompare}
                  />
                ))}
              </div>
              {(page > 1 || data.nextPage) && (
                <nav className="photo-pagination" aria-label="Pagination">
                  <Button variant="outline" disabled={page <= 1} onClick={() => updateParam("page", String(page - 1))}>Previous</Button>
                  <span aria-live="polite">Page {page}</span>
                  <Button variant="outline" disabled={!data.nextPage} onClick={() => data.nextPage && updateParam("page", String(data.nextPage))}>Next</Button>
                </nav>
              )}
            </>
          )}
        </section>
      </div>

      {compareSlugs.length > 0 && (
        <div className="compare-bar" role="region" aria-label="Product comparison tray">
          <p>{compareSlugs.length} selected for comparison</p>
          <div className="photo-actions">
            <Button variant="light" asChild>
              <Link to={`/shop/compare?slugs=${encodeURIComponent(compareSlugs.join(","))}`}>
                Compare now <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </Button>
            <Button variant="outline" type="button" onClick={() => setCompareSlugs([])}>Clear</Button>
          </div>
        </div>
      )}

      {recent.length > 0 && (
        <section className="photo-section" aria-labelledby="recent-title">
          <SectionHeading id="recent-title" label="Your history" title="Recently viewed" />
          <div className="shop-recent-grid">
            {recent.map((item) => (
              <Link key={item.id} to={`/shop/products/${item.slug}`} className="shop-recent-card">
                <div className="media-tile shop-card-image">
                  {item.image && <ProductAssetImage asset={item.image.asset} alt={item.image.alt} />}
                </div>
                <p className="shop-recent-name">{item.name}</p>
                <p className="shop-recent-price">{formatMoney(item.minPriceMinor, item.currency)}</p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
