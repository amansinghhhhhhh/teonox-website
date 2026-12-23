import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Quote, Star } from 'lucide-react';
import { Reveal } from './Reveal';
import { GOOGLE_REVIEWS, type GoogleReview } from '../data/googleReviews';

const REVIEWS = GOOGLE_REVIEWS;

function getVisibleCount(width: number): number {
  if (width >= 1024) return 3;
  if (width >= 640) return 2;
  return 1;
}

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'G';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function StarRating({ rating, label }: { rating: number; label?: string }) {
  const filled = Math.round(rating);
  return (
    <div
      className="inline-flex items-center gap-1"
      role="img"
      aria-label={label ?? `${rating} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          aria-hidden="true"
          strokeWidth={1.5}
          className={`h-[15px] w-[15px] ${
            star <= filled
              ? 'fill-[#F5A623] text-[#F5A623]'
              : 'fill-transparent text-[#E7D7C8]'
          }`}
        />
      ))}
    </div>
  );
}

function ReviewCard({ review }: { review: GoogleReview }) {
  return (
    <figure className="group flex h-full flex-col rounded-3xl border border-[#F0DFCE] bg-[#FFF6EE] p-6 sm:p-7 transition-all duration-500 ease-out hover:-translate-y-1 hover:border-[#F5C4A6] hover:shadow-[0_24px_48px_-26px_rgba(241,90,41,0.32)]">
      <div className="flex items-start justify-between gap-4">
        <StarRating rating={review.rating} />
        <Quote
          aria-hidden="true"
          strokeWidth={1.4}
          className="h-6 w-6 shrink-0 -scale-x-100 text-[#EDC2A6] transition-colors duration-500 group-hover:text-[#E8A77F]"
        />
      </div>

      <blockquote className="mt-4 flex-1">
        <p className="font-inter text-[14px] sm:text-[14.5px] lg:text-[15px] leading-[1.75] text-[#42382F]">
          {review.text}
        </p>
      </blockquote>

      <figcaption className="mt-5 flex items-center gap-3 border-t border-[#F0DFCE]/80 pt-4">
        <span
          aria-hidden="true"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#F4D3BE] bg-[#FFE4CF] font-sora text-[11.5px] font-[800] tracking-[0.04em] text-[#B4471B]"
        >
          {initialsFor(review.author)}
        </span>
        <span className="min-w-0">
          <span className="block truncate font-sora text-[13.5px] sm:text-[14px] font-[700] leading-tight text-[#111111]">
            {review.author}
          </span>
          <span className="mt-1 block font-inter text-[12px] leading-none text-[#8A7B6C]">
            Google review
          </span>
        </span>
      </figcaption>
    </figure>
  );
}

const arrowButtonClass =
  'inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#F0DFCE] bg-white text-[#F15A29] shadow-[0_10px_24px_-16px_rgba(241,90,41,0.55)] transition-all duration-300 hover:-translate-y-0.5 hover:border-[#F15A29] hover:bg-[#F15A29] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F15A29] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:border-[#EFE4D8] disabled:bg-[#FAF8F5] disabled:text-[#C9B7A5] disabled:opacity-70 disabled:shadow-none';

export function GoogleReviewsSection() {
  const [visibleCount, setVisibleCount] = useState(() =>
    typeof window === 'undefined' ? 3 : getVisibleCount(window.innerWidth),
  );
  const [index, setIndex] = useState(0);
  const [step, setStep] = useState(0);
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  const maxIndex = Math.max(0, REVIEWS.length - visibleCount);
  const activeIndex = Math.min(index, maxIndex);

  useEffect(() => {
    const viewport = viewportRef.current;

    const updateLayout = () => {
      setVisibleCount(getVisibleCount(window.innerWidth));
      const slides = trackRef.current?.children;
      if (slides && slides.length > 1) {
        const first = slides[0].getBoundingClientRect();
        const second = slides[1].getBoundingClientRect();
        setStep(second.left - first.left);
      }
    };

    updateLayout();
    window.addEventListener('resize', updateLayout);

    let observer: ResizeObserver | undefined;
    if (viewport && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(updateLayout);
      observer.observe(viewport);
    }

    return () => {
      window.removeEventListener('resize', updateLayout);
      observer?.disconnect();
    };
  }, []);

  useEffect(() => {
    setIndex((current) => Math.min(current, maxIndex));
  }, [maxIndex]);

  const goPrevious = () => setIndex((current) => Math.max(0, Math.min(current, maxIndex) - 1));
  const goNext = () => setIndex((current) => Math.min(maxIndex, Math.min(current, maxIndex) + 1));

  const firstVisible = activeIndex + 1;
  const lastVisible = Math.min(activeIndex + visibleCount, REVIEWS.length);

  return (
    <section
      id="google-reviews"
      aria-labelledby="google-reviews-heading"
      className="relative overflow-hidden border-y border-[#F0DFCE] bg-white text-[#111111]"
    >
      {/* Soft warm ambient accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 right-[-8%] h-72 w-72 rounded-full bg-[#FF6A2B]/[0.06] blur-3xl"
      />

      <div className="relative mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <Reveal className="mb-8 max-w-2xl sm:mb-10">
          <p className="flex items-center gap-2.5 font-mono text-[11px] font-[600] uppercase tracking-[0.2em] text-[#D8420F] sm:text-xs">
            <span aria-hidden="true" className="h-px w-6 bg-[#F15A29]" />
            Google Reviews
          </p>
          <h2
            id="google-reviews-heading"
            className="mt-3 font-sora text-[28px] font-[800] leading-[1.15] tracking-tight text-[#111111] sm:text-[36px] lg:text-[42px]"
          >
            What Our Learners Say on <span className="text-[#F15A29]">Google</span>
          </h2>
          <p className="mt-3 max-w-xl font-inter text-[15px] leading-relaxed text-[#665A4E] sm:text-[16px]">
            Real feedback from learners and professionals who have trained with TEONOX in Pune.
          </p>
        </Reveal>

        <Reveal delay={0.06} y={20}>
          <div
            role="region"
            aria-roledescription="carousel"
            aria-label="Google reviews"
          >
            <div
              ref={viewportRef}
              className="-mx-2 -my-4 overflow-hidden px-2 py-4 sm:-mx-3 sm:px-3"
            >
              <div
                id="google-reviews-track"
                ref={trackRef}
                className="flex items-stretch gap-4 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none sm:gap-5 lg:gap-6"
                style={{ transform: `translate3d(-${activeIndex * step}px, 0, 0)` }}
              >
                {REVIEWS.map((review, i) => (
                  <div
                    key={review.id}
                    role="group"
                    aria-roledescription="slide"
                    aria-label={`${i + 1} of ${REVIEWS.length}`}
                    className="w-full flex-none sm:w-[calc((100%_-_1.25rem)/2)] lg:w-[calc((100%_-_3rem)/3)]"
                  >
                    <ReviewCard review={review} />
                  </div>
                ))}
              </div>
            </div>

            <p className="sr-only" aria-live="polite" aria-atomic="true">
              Showing reviews {firstVisible} to {lastVisible} of {REVIEWS.length}
            </p>

            <div className="mt-5 flex items-center justify-end gap-3 sm:mt-6">
              <button
                type="button"
                onClick={goPrevious}
                disabled={activeIndex === 0}
                aria-label="Previous review"
                aria-controls="google-reviews-track"
                className={arrowButtonClass}
              >
                <ChevronLeft aria-hidden="true" className="h-5 w-5" strokeWidth={2} />
              </button>
              <button
                type="button"
                onClick={goNext}
                disabled={activeIndex >= maxIndex}
                aria-label="Next review"
                aria-controls="google-reviews-track"
                className={arrowButtonClass}
              >
                <ChevronRight aria-hidden="true" className="h-5 w-5" strokeWidth={2} />
              </button>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
