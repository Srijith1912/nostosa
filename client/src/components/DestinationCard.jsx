import SmartImage from "./SmartImage";
import { Chip } from "./ui";
import { primaryCategory } from "../utils/categories";

// DestinationCard (docs/DESIGN_SYSTEM.md §4): a 4:5 photo tile with the
// category label chip top-left and the name and country on a soft gradient.
// The whole tile is one button; onSelect gets the destination.
// away: "320 km away" when Explore sorts by distance
export default function DestinationCard({ destination: d, onSelect, away = "", className = "" }) {
  const category = primaryCategory(d);
  const showCountry = d.country && d.name?.toLowerCase() !== d.country.toLowerCase();
  // Curated places have a written hook; AI trending picks get their top highlights
  const tagline = d.hook || d.highlights?.slice(0, 2).join(" · ");
  // No curated photo (AI trending picks): search by the first highlight, usually a
  // landmark ("Alberobello"), which finds a real photo more often than a region
  // name, whose Wikipedia lead image is often a map or a flag.
  const query = d.highlights?.[0]
    ? `${d.highlights[0]} ${d.name}`
    : d.imageQuery || `${d.name} ${d.country || ""}`.trim();

  return (
    <button
      type="button"
      onClick={() => onSelect?.(d)}
      aria-label={`Plan a trip to ${d.name}${showCountry ? `, ${d.country}` : ""}`}
      className={`group relative block w-full aspect-[4/5] rounded-2xl overflow-hidden bg-raised text-left ${className}`}
    >
      <SmartImage
        src={d.imageUrl}
        query={query}
        alt=""
        size={400}
        className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
      />

      {category && (
        <Chip
          variant="label"
          color={category.color}
          icon={category.icon}
          className="absolute top-2 left-2 !text-[11px] !px-2 !py-0.5"
        >
          {category.label}
        </Chip>
      )}

      {/* On hover (or keyboard focus) the tagline slides open under the country,
          lifting the name and country, and the gradient deepens to keep it readable */}
      <div className="absolute inset-x-0 bottom-0 pt-10 px-3 pb-2.5">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent transition-opacity duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -top-8 bg-gradient-to-t from-black/85 via-black/55 to-transparent opacity-0 transition-opacity duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:opacity-100 group-focus-visible:opacity-100"
        />
        <div className="relative">
          <h3 className="font-display text-base font-semibold leading-tight !text-white truncate">{d.name}</h3>
          <p className="text-[13px] text-white/85 truncate">{showCountry ? d.country : d.continent}</p>
          {away && <p className="text-[12px] font-semibold text-white/85 truncate">{away}</p>}
          {tagline && (
            <p className="grid grid-rows-[0fr] opacity-0 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:grid-rows-[1fr] group-hover:opacity-100 group-focus-visible:grid-rows-[1fr] group-focus-visible:opacity-100">
              <span className="overflow-hidden">
                <span className="pt-1 text-[13px] leading-snug text-white line-clamp-2">{tagline}</span>
              </span>
            </p>
          )}
        </div>
      </div>
    </button>
  );
}
