import { CheckCircle2, ChevronRight, Clock, Flame, ShoppingBag } from 'lucide-react';
import { Language, Product } from '../types/marketplace';
import { useGlobalPreferences } from '../lib/currencyContext';
import { isProductAvailableInCountry } from '../lib/globalCatalog';
import { getEffectiveProductAvailability } from '../lib/catalogHelpers';
import { resolveStudioImage, isCustomUploadedProductImage } from '../lib/studioAssets';

interface FreeFireTopUpSectionProps {
  products: Product[];
  lang: Language;
  limit?: number;
  onOrderNow: (product: Product) => void;
  onSelectProduct: (product: Product) => void;
  onViewAll: () => void;
}

export function FreeFireTopUpSection({
  products,
  lang,
  limit = 12,
  onOrderNow,
  onSelectProduct,
  onViewAll,
}: FreeFireTopUpSectionProps) {
  const { countryCode, resolvePrice } = useGlobalPreferences();

  const items = products
    .filter(
      (p) =>
        p.active &&
        p.categoryId === 'cat_ff_membership' &&
        isProductAvailableInCountry(p, countryCode)
    )
    .sort((a, b) => {
      const sortDiff = (a.sortOrder ?? 999) - (b.sortOrder ?? 999);
      if (sortDiff !== 0) return sortDiff;
      return (a.priceBdt || 0) - (b.priceBdt || 0);
    })
    .slice(0, limit);

  if (items.length === 0) return null;

  return (
    <section className="space-y-3.5">
      {/* Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#FFF7EE] dark:bg-[#FF9000]/15 border border-[#FF9000]/30 text-[#FF9000] flex items-center justify-center shrink-0">
            <Flame className="w-5 h-5 fill-current" />
          </div>
          <div>
            <h2 className="text-base sm:text-xl font-extrabold text-[#06142F] dark:text-white tracking-tight uppercase">
              {lang === 'bn' ? 'FREE FIRE MEMBERSHIP & TOP UP' : 'FREE FIRE MEMBERSHIP & TOP UP'}
            </h2>
            <p className="text-[11px] sm:text-xs text-[#52627A] dark:text-[#AAB4C5]">
              {lang === 'bn'
                ? 'সরাসরি Player UID দিয়ে Weekly Lite, Weekly ও Monthly মেম্বারশিপ ইনস্ট্যান্ট টপ-আপ'
                : 'Official Free Fire Weekly Lite, Weekly & Monthly membership passes delivered by Player UID'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onViewAll}
          className="px-3.5 py-1.5 rounded-xl dh-accent-gradient text-white text-xs font-bold inline-flex items-center gap-1 shadow-xs hover:opacity-95 transition-opacity cursor-pointer"
        >
          <span>{lang === 'bn' ? 'সব দেখুন' : 'View All'}</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Membership Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
        {items.map((product) => {
          const pricing = resolvePrice(product);
          const avail = getEffectiveProductAvailability(product);
          const isOut = avail === 'out_of_stock';
          const title = lang === 'bn' ? product.titleBn || product.titleEn : product.titleEn;
          const desc =
            lang === 'bn'
              ? product.descriptionBn || product.descriptionEn
              : product.descriptionEn;
          const validity =
            lang === 'bn'
              ? product.validityBn || product.durationLabelBn || product.deliveryDurationBn
              : product.validityEn || product.durationLabelEn || product.deliveryDurationEn;
          const imgSrc =
            product.customLogoUrl && isCustomUploadedProductImage(product.customLogoUrl)
              ? product.customLogoUrl
              : resolveStudioImage(product.imageUrl, product.categoryId, product.brandKey, product.id);
          const featurePoints =
            Array.isArray(product.features) && product.features.length > 0
              ? product.features.slice(0, 3)
              : [];

          return (
            <div
              key={product.id}
              className="group rounded-2xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] hover:border-[#FF9000] p-4 flex flex-col justify-between gap-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(6,20,47,0.16)]"
            >
              {/* Top Row: Logo/Image + Name + Price */}
              <div className="flex items-start gap-3.5">
                <button
                  type="button"
                  onClick={() => onSelectProduct(product)}
                  className="w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-2xl overflow-hidden border border-[#D5E0F2] dark:border-[#263752] bg-[#0B1933] shrink-0 cursor-pointer"
                >
                  <img
                    src={imgSrc}
                    alt={title}
                    onError={(e) => {
                      e.currentTarget.src = resolveStudioImage(undefined, product.categoryId, product.brandKey, product.id);
                    }}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    loading="lazy"
                  />
                </button>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectProduct(product)}
                      className="text-left min-w-0 cursor-pointer"
                    >
                      <h3 className="text-base font-extrabold text-[#06142F] dark:text-white group-hover:text-[#FF9000] transition-colors truncate">
                        {title}
                      </h3>
                    </button>
                    {product.badge && (
                      <span className="px-2 py-0.5 rounded-md bg-[#FFF7EE] dark:bg-[#FF9000]/15 border border-[#FF9000]/30 text-[#FF9000] text-[10px] font-extrabold uppercase shrink-0">
                        {product.badge}
                      </span>
                    )}
                  </div>

                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-xl sm:text-2xl font-extrabold font-mono-num text-[#FF9000] dark:text-[#FFAA24]">
                      {pricing.formattedPrice}
                    </span>
                    {pricing.formattedOriginalPrice && (
                      <span className="text-xs font-mono-num text-[#52627A] dark:text-[#AAB4C5] line-through">
                        {pricing.formattedOriginalPrice}
                      </span>
                    )}
                  </div>

                  {validity && (
                    <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#52627A] dark:text-[#AAB4C5] mt-1">
                      <Clock className="w-3 h-3 text-[#FF9000]" />
                      <span>{validity}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Package Details */}
              <div className="space-y-2 border-t border-[#D5E0F2] dark:border-[#263752] pt-3">
                <p className="text-xs text-[#52627A] dark:text-[#AAB4C5] leading-relaxed line-clamp-2">
                  {desc}
                </p>
                {featurePoints.length > 0 && (
                  <ul className="space-y-1">
                    {featurePoints.map((feat) => (
                      <li
                        key={feat}
                        className="text-[11px] font-medium text-[#06142F] dark:text-white/90 flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#FF9000] shrink-0" />
                        <span className="truncate">{feat}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Action Row */}
              <div className="flex items-center gap-2 pt-0.5">
                <button
                  type="button"
                  disabled={isOut}
                  onClick={() => onOrderNow(product)}
                  className="flex-1 py-2.5 px-4 rounded-xl dh-accent-gradient text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-sm hover:opacity-95 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity cursor-pointer"
                >
                  <ShoppingBag className="w-4 h-4 shrink-0" />
                  <span>{isOut ? (lang === 'bn' ? 'স্টক শেষ' : 'OUT OF STOCK') : 'ORDER NOW'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSelectProduct(product)}
                  className="py-2.5 px-3 rounded-xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] text-[#06142F] dark:text-[#AAB4C5] hover:border-[#FF9000] hover:text-[#FF9000] text-xs font-bold transition-colors cursor-pointer shrink-0"
                >
                  {lang === 'bn' ? 'বিস্তারিত' : 'Details'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
