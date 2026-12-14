import React, { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import { API_URL } from "../utils/config";
import { PRIMARY_WHATSAPP } from "../utils/contact";

interface ServiceProps {
  onBook: (service?: string) => void;
}

interface ServiceItem {
  name: string; // as stored in the database (used to preselect it when booking)
}

// Display title and photo for known services, keyed by lowercase name.
const SERVICE_DETAILS: Record<string, { title: string; image: string }> = {
  "haircuts and styling": { title: "Haircuts & Styling", image: "/images/haircut-styling-img.png" },
  "manicure and pedicure": { title: "Manicure & Pedicure", image: "/images/manicure-img.png" },
  "facial treatment": { title: "Facial Treatment", image: "/images/facial-treatment-img.png" },
  // Photos below are openly licensed; see public/images/CREDITS.txt
  "hair coloring": { title: "Hair Coloring", image: "/images/hair-coloring.jpg" },
  "hair spa": { title: "Hair Spa", image: "/images/hair-spa.jpg" },
  "keratin treatment": { title: "Keratin Treatment", image: "/images/keratin-treatment.jpg" },
  smoothing: { title: "Smoothing", image: "/images/smoothing.jpg" },
  "make up": { title: "Make Up", image: "/images/make-up.jpg" },
  "body treatment": { title: "Body Treatment", image: "/images/body-treatment.jpg" },
};

// Shown until the API responds (and if it fails).
const DEFAULT_SERVICES: ServiceItem[] = [
  { name: "Haircuts and styling" },
  { name: "Manicure and pedicure" },
  { name: "Facial treatment" },
];

const ArrowIcon: React.FC<{ direction: "left" | "right" }> = ({ direction }) => (
  <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" d={direction === "left" ? "M15 19l-7-7 7-7" : "M9 5l7 7-7 7"} />
  </svg>
);

const ServiceCard: React.FC<{ service: ServiceItem; onBook: (service: string) => void }> = ({ service, onBook }) => {
  const details = SERVICE_DETAILS[service.name.toLowerCase()];
  const title = details?.title ?? service.name;

  return (
    <button
      type="button"
      onClick={() => onBook(service.name)}
      aria-label={`Book ${title}`}
      className="group relative block w-full max-w-[280px] mx-auto aspect-[5/8] overflow-hidden rounded-[2rem] shadow-xl focus:outline-none focus:ring-4 focus:ring-cyan-300"
    >
      {details ? (
        <img
          src={details.image}
          alt=""
          className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
        />
      ) : (
        // Services added by an admin without a photo get a branded card.
        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-cyan-400 via-cyan-500 to-cyan-600">
          <img src="/images/sea-salon-logo-no-background.png" alt="" className="w-32 opacity-80" />
        </div>
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" aria-hidden="true" />
      <div className="absolute inset-x-0 bottom-0 px-5 pb-8 text-center text-white">
        <h3 className="text-lg font-semibold">{title}</h3>
        <span className="block mt-2 text-xs font-semibold tracking-[0.2em] uppercase text-cyan-300 opacity-0 translate-y-2 transition-all duration-300 group-hover:opacity-100 group-hover:translate-y-0 group-focus:opacity-100 group-focus:translate-y-0">
          Book now
        </span>
      </div>
    </button>
  );
};

const Service: React.FC<ServiceProps> = ({ onBook }) => {
  const [services, setServices] = useState<ServiceItem[]>(DEFAULT_SERVICES);
  const trackRef = useRef<HTMLDivElement>(null);
  const [carousel, setCarousel] = useState({ canPrev: false, canNext: false, active: 0, pages: 1 });

  useEffect(() => {
    axios
      .get(`${API_URL}/services`)
      .then((response) => {
        if (!Array.isArray(response.data) || response.data.length === 0) return;
        const items: ServiceItem[] = response.data.map((s: { name: string }) => ({ name: s.name }));
        // Services with a photo first, in their usual order; the rest after.
        const order = Object.keys(SERVICE_DETAILS);
        const rank = (s: ServiceItem) => {
          const i = order.indexOf(s.name.toLowerCase());
          return i === -1 ? order.length : i;
        };
        setServices([...items].sort((a, b) => rank(a) - rank(b)));
      })
      .catch((error) => console.error("Error fetching services:", error));
  }, []);

  const slotWidth = () => {
    const slot = trackRef.current?.firstElementChild as HTMLElement | null;
    return slot?.offsetWidth || 1;
  };

  const updateCarousel = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const width = slotWidth();
    const visible = Math.max(1, Math.round(track.clientWidth / width));
    setCarousel({
      canPrev: track.scrollLeft > 4,
      canNext: track.scrollLeft + track.clientWidth < track.scrollWidth - 4,
      active: Math.round(track.scrollLeft / width),
      pages: Math.max(1, services.length - visible + 1),
    });
  }, [services.length]);

  useEffect(() => {
    updateCarousel();
    window.addEventListener("resize", updateCarousel);
    return () => window.removeEventListener("resize", updateCarousel);
  }, [updateCarousel]);

  const scrollToIndex = (index: number) => {
    trackRef.current?.scrollTo({ left: index * slotWidth(), behavior: "smooth" });
  };

  const arrowClasses =
    "absolute top-1/2 -translate-y-1/2 z-10 flex items-center justify-center w-10 h-10 rounded-full bg-gray-200 text-gray-700 shadow hover:bg-cyan-700 hover:text-white disabled:opacity-40 disabled:hover:bg-gray-200 disabled:hover:text-gray-700 disabled:cursor-not-allowed";

  return (
    <section id="services" className="bg-white py-16 md:py-20 scroll-mt-16 overflow-hidden">
      <div className="max-w-screen-xl mx-auto px-4">
        <h2 className="text-5xl md:text-7xl font-bold uppercase tracking-tight text-center md:text-right">
          <span className="bg-gradient-to-r from-cyan-400 via-cyan-500 to-cyan-600 inline-block text-transparent bg-clip-text">
            Our Services
          </span>
        </h2>
        <p className="mt-4 mb-10 text-center text-xl md:text-2xl font-medium uppercase text-gray-700">
          Our Signature Service
        </p>

        <div className="relative md:px-14">
          {carousel.pages > 1 && (
            <button
              type="button"
              onClick={() => scrollToIndex(carousel.active - 1)}
              disabled={!carousel.canPrev}
              aria-label="Previous services"
              className={`${arrowClasses} left-0 max-md:hidden`}
            >
              <ArrowIcon direction="left" />
            </button>
          )}

          <div
            ref={trackRef}
            onScroll={updateCarousel}
            className="flex overflow-x-auto snap-x snap-mandatory hide-scrollbar py-4"
          >
            {services.map((service) => (
              <div
                key={service.name}
                className="snap-start shrink-0 basis-[80%] sm:basis-1/2 lg:basis-1/3 px-3 sm:px-6"
              >
                <ServiceCard service={service} onBook={onBook} />
              </div>
            ))}
          </div>

          {carousel.pages > 1 && (
            <button
              type="button"
              onClick={() => scrollToIndex(carousel.active + 1)}
              disabled={!carousel.canNext}
              aria-label="Next services"
              className={`${arrowClasses} right-0 max-md:hidden`}
            >
              <ArrowIcon direction="right" />
            </button>
          )}
        </div>

        {carousel.pages > 1 && (
          <div className="flex justify-center gap-2 mt-6">
            {Array.from({ length: carousel.pages }, (_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => scrollToIndex(i)}
                aria-label={`Go to slide ${i + 1}`}
                aria-current={i === carousel.active}
                className={`h-2.5 rounded-full transition-all ${
                  i === carousel.active ? "w-6 bg-cyan-700" : "w-2.5 bg-gray-300 hover:bg-gray-400"
                }`}
              />
            ))}
          </div>
        )}

        <div className="grid sm:grid-cols-2 gap-4 sm:gap-6 mt-12">
          <a
            href={PRIMARY_WHATSAPP}
            target="_blank"
            rel="noopener noreferrer"
            className="py-2.5 text-center text-base text-gray-900 border border-gray-900 rounded-md hover:bg-cyan-700 hover:border-cyan-700 hover:text-white transition-colors"
          >
            WhatsApp Now
          </a>
          <button
            type="button"
            onClick={() => onBook()}
            className="py-2.5 text-base text-gray-900 border border-gray-900 rounded-md hover:bg-cyan-700 hover:border-cyan-700 hover:text-white transition-colors"
          >
            Book Now
          </button>
        </div>
      </div>
    </section>
  );
};

export default Service;
