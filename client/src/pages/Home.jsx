import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { getBooks, getSettings } from '../api/client';
import CoverImage from '../components/CoverImage';
import Seo from '../components/Seo';

const emptySettings = {
  logoName: 'Little Fox',
  amazonProfileUrl: '[AMAZON PROFILE URL]',
  pinterestProfileUrl: 'https://pin.it/4NDCPpQZR',
};

const filterOptions = ['All', 'Coloring', 'Dot to Dot', 'Halloween'];

function Home() {
  const collectionRef = useRef(null);
  const carouselRef = useRef(null);
  const heroCarouselRef = useRef(null);
  const [books, setBooks] = useState([]);
  const [settings, setSettings] = useState(emptySettings);
  const [activeFilter, setActiveFilter] = useState('All');

  const carouselDragRef = useRef({
    active: false,
    startX: 0,
    scrollLeft: 0,
    moved: false,
    suppressClick: false,
  });

  useEffect(() => {
    async function loadHomeData() {
      try {
        const [booksData, settingsData] = await Promise.all([getBooks(), getSettings()]);
        setBooks(booksData || []);
        setSettings(settingsData || emptySettings);
      } catch (error) {
        console.error('Failed to load Home page data', error);
        setBooks([]);
        setSettings(emptySettings);
      }
    }

    loadHomeData();
  }, []);

  useEffect(() => {
    const revealItems = document.querySelectorAll('.reveal');

    if (!('IntersectionObserver' in window)) {
      revealItems.forEach((item) => item.classList.add('is-visible'));
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
          }
        });
      },
      { threshold: 0.12 }
    );

    revealItems.forEach((item) => observer.observe(item));

    return () => observer.disconnect();
  }, [books.length]);

  const handleBrowseClick = () => {
    collectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const heroBooks = books;

  useEffect(() => {
    const carousel = heroCarouselRef.current;
    if (!carousel || heroBooks.length === 0) return undefined;

    const covers = Array.from(carousel.querySelectorAll('.hero-cover'));
    const originalCount = heroBooks.length;
    if (covers.length < originalCount * 3) return undefined;

    let activeIndex = originalCount;
    const reducedMotion = typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false;
    let paused = reducedMotion;
    let resumeTimer;
    let autoTimer;
    let resetFrame;
    let isDragging = false;
    let dragStartX = 0;
    let dragStartScrollLeft = 0;
    let heroSuppressClick = false;

    const getNearestIndex = () => {
      const carouselRect = carousel.getBoundingClientRect();
      const carouselCenter = carouselRect.left + carouselRect.width / 2;
      let nearest = 0;
      let nearestDistance = Infinity;

      covers.forEach((cover, index) => {
        const rect = cover.getBoundingClientRect();
        const distance = Math.abs(rect.left + rect.width / 2 - carouselCenter);
        if (distance < nearestDistance) {
          nearestDistance = distance;
          nearest = index;
        }
      });

      return nearest;
    };

    const updateCoverFlow = () => {
      const carouselRect = carousel.getBoundingClientRect();
      const carouselCenter = carouselRect.left + carouselRect.width / 2;

      covers.forEach((cover) => {
        const rect = cover.getBoundingClientRect();
        const coverCenter = rect.left + rect.width / 2;
        const distance = Math.abs(coverCenter - carouselCenter);
        const normalized = Math.min(distance / (rect.width * 1.15), 2);
        const scale = Math.max(0.82, 1 - normalized * 0.18);
        const opacity = Math.max(0.58, 1 - normalized * 0.42);
        const side = coverCenter < carouselCenter ? -1 : 1;
        const rotate = distance < 4 ? 0 : side * Math.min(normalized * 4, 5);

        cover.style.setProperty('--cover-scale', scale.toFixed(3));
        cover.style.setProperty('--cover-opacity', opacity.toFixed(3));
        cover.style.setProperty('--cover-rotate', `${rotate.toFixed(1)}deg`);
        cover.style.zIndex = `${100 - Math.round(normalized * 20)}`;
      });

      activeIndex = getNearestIndex();

      if (activeIndex < originalCount || activeIndex >= originalCount * 2) {
        cancelAnimationFrame(resetFrame);
        resetFrame = requestAnimationFrame(() => {
          const mappedIndex = ((activeIndex % originalCount) + originalCount) % originalCount;
          const target = covers[originalCount + mappedIndex];
          if (target) {
            const left = target.offsetLeft - (carousel.clientWidth - target.offsetWidth) / 2;
            carousel.scrollLeft = left;
            activeIndex = originalCount + mappedIndex;
          }
        });
      }
    };

    const scrollToIndex = (index) => {
      const target = covers[index];
      if (!target) return;
      const left = target.offsetLeft - (carousel.clientWidth - target.offsetWidth) / 2;
      carousel.scrollLeft = left;
    };

    const startAutoRotation = () => {
      window.clearInterval(autoTimer);
      if (paused) return;
      autoTimer = window.setInterval(() => {
        if (paused || isDragging) return;
        activeIndex = getNearestIndex();
        scrollToIndex(activeIndex + 1);
      }, 3000);
    };

    const resumeAfterDelay = () => {
      window.clearTimeout(resumeTimer);
      window.clearInterval(autoTimer);
      resumeTimer = window.setTimeout(() => {
        paused = false;
        startAutoRotation();
      }, 2000);
    };

    const handlePointerDown = (event) => {
      isDragging = true;
      heroSuppressClick = false;
      paused = true;
      window.clearInterval(autoTimer);
      dragStartX = event.clientX;
      dragStartScrollLeft = carousel.scrollLeft;
      carousel.classList.add('is-dragging');
    };

    const handlePointerMove = (event) => {
      if (!isDragging) return;
      const distance = event.clientX - dragStartX;
      if (Math.abs(distance) > 6) heroSuppressClick = true;
      carousel.scrollLeft = dragStartScrollLeft - distance;
    };

    const handlePointerUp = () => {
      if (!isDragging) return;
      isDragging = false;
      carousel.classList.remove('is-dragging');
      resumeAfterDelay();
    };

    const handleHeroClick = (event) => {
      if (!heroSuppressClick) return;
      event.preventDefault();
      heroSuppressClick = false;
    };

    const handleWheel = (event) => {
      const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
      if (!delta) return;
      event.preventDefault();
      paused = true;
      window.clearInterval(autoTimer);
      carousel.scrollLeft += delta;
      resumeAfterDelay();
    };

    const handleMouseEnter = () => {
      paused = true;
      window.clearInterval(autoTimer);
    };

    const handleMouseLeave = () => {
      if (!isDragging) resumeAfterDelay();
    };

    const handleScroll = () => {
      cancelAnimationFrame(resetFrame);
      resetFrame = requestAnimationFrame(updateCoverFlow);
    };

    carousel.addEventListener('scroll', handleScroll, { passive: true });
    carousel.addEventListener('wheel', handleWheel, { passive: false });
    carousel.addEventListener('pointerdown', handlePointerDown);
    carousel.addEventListener('pointermove', handlePointerMove);
    carousel.addEventListener('pointerup', handlePointerUp);
    carousel.addEventListener('pointercancel', handlePointerUp);
    carousel.addEventListener('click', handleHeroClick, true);
    carousel.addEventListener('mouseenter', handleMouseEnter);
    carousel.addEventListener('mouseleave', handleMouseLeave);

    const middleStart = covers[originalCount];
    if (middleStart) {
      const left = middleStart.offsetLeft - (carousel.clientWidth - middleStart.offsetWidth) / 2;
      carousel.scrollLeft = left;
    }

    updateCoverFlow();
    startAutoRotation();

    return () => {
      window.clearInterval(autoTimer);
      window.clearTimeout(resumeTimer);
      cancelAnimationFrame(resetFrame);
      carousel.removeEventListener('scroll', handleScroll);
      carousel.removeEventListener('wheel', handleWheel);
      carousel.removeEventListener('pointerdown', handlePointerDown);
      carousel.removeEventListener('pointermove', handlePointerMove);
      carousel.removeEventListener('pointerup', handlePointerUp);
      carousel.removeEventListener('pointercancel', handlePointerUp);
      carousel.removeEventListener('click', handleHeroClick, true);
      carousel.removeEventListener('mouseenter', handleMouseEnter);
      carousel.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, [heroBooks]);

  const normalizeCategory = (value) => value.toLowerCase().trim();

  const getCategorySlug = (book) => {
    const category = normalizeCategory(book.category || '');
    const title = normalizeCategory(book.title || '');

    if (category.includes('dot') || title.includes('dot to dot')) return 'dot-to-dot';
    if (category.includes('halloween')) return 'halloween';
    if (category.includes('color') || title.includes('coloring')) return 'coloring';
    return category;
  };

  const categoryLabels = {
    coloring: 'COLORING BOOK',
    'dot-to-dot': 'DOT TO DOT BOOK',
    halloween: 'HALLOWEEN BOOK',
  };

  const getCategoryLabel = (book) => categoryLabels[getCategorySlug(book)] || 'ACTIVITY BOOK';

  const filteredBooks = books.filter((book) => {
    if (activeFilter === 'All') return true;

    const categorySlug = getCategorySlug(book);
    if (activeFilter === 'Coloring') return categorySlug === 'coloring';
    if (activeFilter === 'Dot to Dot') return categorySlug === 'dot-to-dot';
    if (activeFilter === 'Halloween') return categorySlug === 'halloween';

    return true;
  });

  const scrollCollection = (direction) => {
    const carousel = carouselRef.current;
    if (!carousel) return;

    const card = carousel.querySelector('.book-card');
    const gap = 28;
    const distance = card ? card.getBoundingClientRect().width + gap : 320;
    carousel.scrollBy({ left: direction * distance, behavior: 'smooth' });
  };

  const handleMouseDown = (e) => {
    const carousel = carouselRef.current;
    if (!carousel) return;

    carouselDragRef.current.active = true;
    carouselDragRef.current.startX = e.pageX - carousel.offsetLeft;
    carouselDragRef.current.scrollLeft = carousel.scrollLeft;
  };

  const handleMouseLeave = () => {
    carouselDragRef.current.active = false;
  };

  const handleMouseUp = () => {
    carouselDragRef.current.active = false;
  };

  const handleMouseMove = (e) => {
    const carousel = carouselRef.current;
    if (!carouselDragRef.current.active || !carousel) return;

    e.preventDefault();
    const x = e.pageX - carousel.offsetLeft;
    const walk = (x - carouselDragRef.current.startX) * 2; // The multiplier controls the scroll speed
    carousel.scrollLeft = carouselDragRef.current.scrollLeft - walk;
  };

  const handleWheel = (e) => {
    e.preventDefault();
    const delta = Math.sign(e.deltaY);
    scrollCollection(delta);
  };

  const handleCarouselWheel = (event) => {
    const carousel = carouselRef.current;
    if (!carousel) return;

    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    if (delta === 0) return;

    event.preventDefault();
    carousel.scrollBy({ left: delta, behavior: 'auto' });
  };

  const handleCarouselPointerDown = (event) => {
    const carousel = carouselRef.current;
    if (!carousel) return;

    carouselDragRef.current = {
      active: true,
      startX: event.clientX,
      scrollLeft: carousel.scrollLeft,
      moved: false,
      suppressClick: false,
    };
    carousel.classList.add('is-dragging');
  };

  const handleCarouselPointerMove = (event) => {
    const carousel = carouselRef.current;
    const drag = carouselDragRef.current;
    if (!carousel || !drag.active) return;

    const distance = event.clientX - drag.startX;
    if (Math.abs(distance) > 6) {
      drag.moved = true;
      drag.suppressClick = true;
    }
    carousel.scrollLeft = drag.scrollLeft - distance;
  };

  const handleCarouselPointerEnd = () => {
    const carousel = carouselRef.current;
    if (!carousel) return;

    carouselDragRef.current.active = false;
    carousel.classList.remove('is-dragging');
  };

  const handleCarouselClick = (event) => {
    if (!carouselDragRef.current.suppressClick) return;

    event.preventDefault();
    event.stopPropagation();
    carouselDragRef.current.suppressClick = false;
  };

  useEffect(() => {
    const carousel = carouselRef.current;
    if (!carousel) return;

    carousel.addEventListener('mousedown', handleMouseDown);
    carousel.addEventListener('mouseleave', handleMouseLeave);
    carousel.addEventListener('mouseup', handleMouseUp);
    carousel.addEventListener('mousemove', handleMouseMove);
    carousel.addEventListener('wheel', handleWheel);
    carousel.addEventListener('pointerdown', handleCarouselPointerDown);
    carousel.addEventListener('pointermove', handleCarouselPointerMove);
    carousel.addEventListener('pointerup', handleCarouselPointerEnd);
    carousel.addEventListener('pointercancel', handleCarouselPointerEnd);
    carousel.addEventListener('click', handleCarouselClick, true);

    return () => {
      carousel.removeEventListener('mousedown', handleMouseDown);
      carousel.removeEventListener('mouseleave', handleMouseLeave);
      carousel.removeEventListener('mouseup', handleMouseUp);
      carousel.removeEventListener('mousemove', handleMouseMove);
      carousel.removeEventListener('wheel', handleWheel);
      carousel.removeEventListener('pointerdown', handleCarouselPointerDown);
      carousel.removeEventListener('pointermove', handleCarouselPointerMove);
      carousel.removeEventListener('pointerup', handleCarouselPointerEnd);
      carousel.removeEventListener('pointercancel', handleCarouselPointerEnd);
      carousel.removeEventListener('click', handleCarouselClick, true);
    };
  }, []);

  return (
    <>
      <Seo
        title="Little Fox | Book Recommendations"
        description="Little Fox book recommendations and reading picks."
        path="/"
      />

      <main className="site-shell mx-auto flex w-full max-w-[var(--content-width)] flex-1 flex-col gap-8 px-4 py-8 sm:px-6 lg:px-8">
        <section className="reveal hero-shell rounded-[32px] p-6 shadow-[0_24px_70px_rgba(239,68,68,0.2)] sm:p-8 lg:p-12">
          <div className="grid items-center gap-10 lg:grid-cols-[1.08fr_0.92fr]">
            <div>
              <p className="mb-4 text-xs font-semibold uppercase tracking-[0.22em] text-[var(--color-accent)]">Little Fox Picks</p>
              <h1 className="max-w-xl text-5xl font-extrabold leading-[0.98] tracking-[-0.05em] text-[var(--color-text)] sm:text-6xl lg:text-[64px]">
                My Book Recommendations
              </h1>
              <p className="mt-5 max-w-xl text-base leading-7 text-[var(--color-text-muted)] sm:text-lg">
                Hand-picked coloring, puzzle and activity books that turn screen time into creative time.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleBrowseClick}
                  className="inline-flex items-center justify-center rounded-full bg-white px-6 py-3.5 text-sm font-semibold text-[var(--color-text)] shadow-[0_18px_30px_rgba(15,23,42,0.12)] transition hover:-translate-y-0.5"
                >
                  Browse Books
                </button>
                <a
                  href="https://www.instagram.com/little_fox_publishers?psln=ZnJwNm9vYnF2b24z"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center rounded-full border border-white/70 bg-transparent px-6 py-3.5 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-white/10"
                >
                  Follow on Instagram
                </a>
              </div>
            </div>

            <div className="relative mx-auto flex h-[360px] w-full max-w-[440px] items-center justify-center lg:h-[420px]">
              <div className="hero-books-shell">
                <div
                  ref={heroCarouselRef}
                  className="hero-books-carousel"
                  role="region"
                  aria-roledescription="carousel"
                  aria-label="Recommended books"
                >
                  {heroBooks.length ? (
                    [0, 1, 2].flatMap((copy) =>
                      heroBooks.map((book) => (
                        <Link
                          key={`${copy}-${book.id}`}
                          to={`/book/${book.id}`}
                          aria-label={`Open ${book.title}`}
                          className="hero-cover"
                        >
                          <CoverImage
                            src={book.coverImage}
                            alt={book.title}
                            className="h-[300px] w-[220px] rounded-[18px] border border-white/30 object-cover shadow-[0_28px_40px_rgba(15,23,42,0.26)] sm:w-[240px]"
                          />
                        </Link>
                      ))
                    )
                  ) : (
                    Array.from({ length: 3 }).map((_, index) => (
                      <div
                        key={index}
                        className="hero-cover h-[300px] w-[220px] shrink-0 rounded-[18px] bg-white/15 shadow-[0_18px_30px_rgba(15,23,42,0.12)] sm:w-[240px]"
                      />
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="reveal rounded-[28px] border border-[var(--color-border)] bg-[var(--color-surface-strong)] p-5 shadow-[0_18px_48px_rgba(15,23,42,0.05)] sm:p-6">
          <h2 className="text-2xl font-extrabold tracking-[-0.04em] text-[var(--color-text)]">Find me on</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <a
              href="https://www.instagram.com/little_fox_publishers?psln=ZnJwNm9vYnF2b24z"
              target="_blank"
              rel="noopener noreferrer"
              className="social-card group"
            >
              <div className="social-icon instagram-gradient">
                <span aria-hidden="true">◎</span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-base font-semibold text-[var(--color-text)]">Instagram</p>
                <p className="mt-1 text-sm text-[var(--color-text-muted)]">@little_fox_publishers</p>
              </div>
              <span className="text-lg font-semibold text-[var(--color-accent)] transition group-hover:translate-x-1">Follow →</span>
            </a>

            <a
              href={settings.pinterestProfileUrl || '#'}
              target="_blank"
              rel="noopener noreferrer"
              className="social-card group"
            >
              <div className="social-icon pinterest-gradient">
                <span aria-hidden="true">P</span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-base font-semibold text-[var(--color-text)]">Pinterest</p>
                <p className="mt-1 text-sm text-[var(--color-text-muted)]">@littlefoxbooks</p>
              </div>
              <span className="text-lg font-semibold text-[var(--color-accent)] transition group-hover:translate-x-1">Follow →</span>
            </a>
          </div>
        </section>

        <section ref={collectionRef} id="book-collection" className="reveal book-carousel-section rounded-[28px] border border-[var(--color-border)] bg-[var(--color-surface-strong)] p-5 shadow-[0_18px_48px_rgba(15,23,42,0.04)] sm:p-6">
          <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="mb-1 text-xs font-bold uppercase tracking-[0.18em] text-[var(--color-accent)]">Little Fox Picks</p>
              <h2 className="text-2xl font-extrabold tracking-[-0.04em] text-[var(--color-text)]">Book collection</h2>
            </div>

            <div className="flex flex-wrap gap-2">
              {filterOptions.map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setActiveFilter(option)}
                  className={`chip ${activeFilter === option ? 'chip-active' : ''}`}
                  aria-pressed={activeFilter === option}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>

          <div className="book-carousel-shell">
            <button
              type="button"
              onClick={() => scrollCollection(-1)}
              className="carousel-control carousel-control-left"
              aria-label="Scroll books left"
            >
              ←
            </button>

            <div
              ref={carouselRef}
              className="book-carousel"
              aria-label="Scrollable book collection"
              onWheel={handleCarouselWheel}
              onPointerDown={handleCarouselPointerDown}
              onPointerMove={handleCarouselPointerMove}
              onPointerUp={handleCarouselPointerEnd}
              onPointerCancel={handleCarouselPointerEnd}
              onPointerLeave={(event) => {
                if (event.buttons === 0) handleCarouselPointerEnd(event);
              }}
            >
              {filteredBooks.length ? (
                filteredBooks.map((book, index) => (
                  <article key={book.id} className="book-card group book-carousel-card" style={{ '--float-delay': `${index * 0.12}s` }}>
                    <Link to={`/book/${book.id}`} className="block" aria-label={`View ${book.title}`}>
                      <div className="book-cover-wrap">
                        <CoverImage
                          src={book.coverImage}
                          alt={book.title}
                          className="book-cover-image"
                        />
                      </div>
                    </Link>

                    <div className="space-y-4 p-4 pt-5">
                      <span className="inline-flex rounded-full bg-[rgba(234,88,12,0.12)] px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--color-accent)]">
                        {getCategoryLabel(book)}
                      </span>

                      <div className="space-y-2">
                        <h3 className="text-2xl font-extrabold leading-tight tracking-[-0.04em] text-[var(--color-text)]">
                          {book.title}
                        </h3>
                      </div>

                      <p className="line-clamp-3 text-sm leading-6 text-[var(--color-text-muted)]">
                        {book.shortDescription || 'A playful pick for curious young readers.'}
                      </p>

                      <a
                        href={book.affiliateUrl || '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-flex w-full items-center justify-center rounded-full bg-gradient-to-r from-[var(--color-primary)] to-[var(--color-secondary)] px-4 py-3 text-sm font-semibold text-white shadow-[0_15px_32px_rgba(239,68,68,0.26)] transition hover:-translate-y-0.5"
                      >
                        View on Amazon
                      </a>
                    </div>
                  </article>
                ))
              ) : (
                <div className="w-full rounded-[22px] border border-dashed border-[var(--color-border)] bg-[var(--color-surface-muted)] p-10 text-center text-[var(--color-text-muted)]">
                  No books match this category yet.
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => scrollCollection(1)}
              className="carousel-control carousel-control-right"
              aria-label="Scroll books right"
            >
              →
            </button>
          </div>
        </section>
      </main>
    </>
  );
}

export default Home;
