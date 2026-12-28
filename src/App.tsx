import { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { TeonoxStorySections } from './components/TeonoxStorySections';
import { LearningMethodologySection } from './components/LearningMethodologySection';
import { trackPageView } from './utils/analytics';
import { trackMetaPageView } from './utils/metaPixel';
import { isPublishedLandingPageRoute } from './utils/landingPages';
import { lazyWithRetry } from './utils/lazyWithRetry';
import { ToolsSection } from './components/ToolsSection';
import { ProgramsSection } from './components/ProgramsSection';
import { LearningExperienceSection } from './components/LearningExperienceSection';
import { AboutSection } from './components/AboutSection';
import { CareerPathsSection } from './components/CareerPathsSection';
import { WorkWithUsSection } from './components/WorkWithUsSection';
import { HireFromUsSection } from './components/HireFromUsSection';
import { InsightsSection } from './components/InsightsSection';
import { ContactSection } from './components/ContactSection';
import { GoogleReviewsSection } from './components/GoogleReviewsSection';
import { HomepageFAQ, FAQ_DATA } from './components/HomepageFAQ';
import { Footer } from './components/Footer';
import { EnquireModal } from './components/EnquireModal';
import { BrochureModal } from './components/BrochureModal';
import { FloatingControls } from './components/FloatingControls';
import { BrochureCTABanner } from './components/BrochureCTABanner';
import { TeonoxCultureSection } from './components/sections/TeonoxCultureSection';
import { LifeAtTeonoxSection } from './components/sections/LifeAtTeonoxSection';
import { CertificationsSection } from './components/CertificationsSection';
import { SEO } from './components/SEO';
import { buildFaqPageNode } from './utils/faqSchema';
import auditSchemas from './data/schemaAudit.json';
import { Program, BlogPost } from './types';
import { INSIGHTS_DATA } from './data';
import { fetchLiveBlogDetail } from './services/blogService';

const AboutUsPage = lazyWithRetry(() => import('./components/AboutUsPage').then((m) => ({ default: m.AboutUsPage })));
const BlogPage = lazyWithRetry(() => import('./components/BlogPage').then((m) => ({ default: m.BlogPage })));
const BlogDetailPage = lazyWithRetry(() => import('./components/BlogDetailPage').then((m) => ({ default: m.BlogDetailPage })));
const ContactPage = lazyWithRetry(() => import('./components/ContactPage').then((m) => ({ default: m.ContactPage })));
const ProgramsPage = lazyWithRetry(() => import('./components/ProgramsPage').then((m) => ({ default: m.ProgramsPage })));
const CareerOutcomesPage = lazyWithRetry(() => import('./components/CareerOutcomesPage').then((m) => ({ default: m.CareerOutcomesPage })));
const WhyTeonoxPage = lazyWithRetry(() => import('./components/WhyTeonoxPage').then((m) => ({ default: m.WhyTeonoxPage })));
const AdmissionsPage = lazyWithRetry(() => import('./components/AdmissionsPage').then((m) => ({ default: m.AdmissionsPage })));
const ProgramDetailPage = lazyWithRetry(() => import('./components/ProgramDetailPage').then((m) => ({ default: m.ProgramDetailPage })));
const PrivacyPolicyPage = lazyWithRetry(() => import('./components/PrivacyPolicyPage').then((m) => ({ default: m.PrivacyPolicyPage })));
const TermsAndConditionsPage = lazyWithRetry(() => import('./components/TermsAndConditionsPage').then((m) => ({ default: m.TermsAndConditionsPage })));
const NotFoundPage = lazyWithRetry(() => import('./components/NotFoundPage').then((m) => ({ default: m.NotFoundPage })));
const ThankYouPage = lazyWithRetry(() => import('./components/ThankYouPage').then((m) => ({ default: m.ThankYouPage })));
const CareerUnlockedPage = lazyWithRetry(() => import('./pages/CareerUnlocked/CareerUnlockedPage').then((m) => ({ default: m.CareerUnlockedPage })));
const CareerUnlockedThankYouPage = lazyWithRetry(() => import('./pages/CareerUnlocked/CareerUnlockedThankYouPage').then((m) => ({ default: m.CareerUnlockedThankYouPage })));
const OnlineProgrammePage = lazyWithRetry(() => import('./pages/programmes/OnlineProgrammePage').then((m) => ({ default: m.OnlineProgrammePage })));
const EnquiryFormPage = lazyWithRetry(() => import('./pages/enquiry/EnquiryFormPage').then((m) => ({ default: m.EnquiryFormPage })));

export type Page = 'home' | 'about' | 'blog' | 'contact' | 'programs' | 'careers' | 'why-teonox' | 'admissions' | 'privacy-policy' | 'terms-and-conditions' | 'thank-you' | 'career-unlocked' | 'career-unlocked-thank-you' | 'enquiry-form' | 'not-found';

interface Route {
  page: Page;
  programId?: string;
  postId?: string;
}

// Clean URL paths for each top-level page (no hashes - SEO friendly)
const PAGE_PATHS: Record<Page, string> = {
  home: '/',
  about: '/about',
  blog: '/blog',
  contact: '/contact',
  programs: '/programmes',
  careers: '/careers',
  'why-teonox': '/why-teonox',
  admissions: '/admissions',
  'privacy-policy': '/privacy-policy',
  'terms-and-conditions': '/terms-and-conditions',
  'thank-you': '/thank-you',
  'career-unlocked': '/career-unlocked',
  'career-unlocked-thank-you': '/career-unlocked/thank-you',
  'enquiry-form': '/enquiry-form',
  'not-found': '/404',
};

const LEGACY_PROGRAMME_REDIRECT_PATHS = new Set([
  '/programmes/build-digital-marketing-skills-with-ai',
  '/programmesspecialization-in-performance-marketing',
]);

function isLegacyProgrammeRedirect(pathname: string): boolean {
  return LEGACY_PROGRAMME_REDIRECT_PATHS.has(pathname.replace(/\/+$/, '') || '/');
}

// Parse a window.location.pathname into a Route
function parsePath(pathname: string): Route {
  const clean = pathname.replace(/\/+$/, '') || '/';
  const segments = clean.split('/').filter(Boolean);
  if (segments.length === 0) return { page: 'home' };

  const [first, second] = segments;
  switch (first) {
    case 'about':
      return { page: 'about' };
    case 'contact':
      return { page: 'contact' };
    case 'careers':
      return { page: 'careers' };
    case 'why-teonox':
      return { page: 'why-teonox' };
    case 'admissions':
      return { page: 'admissions' };
    case 'enquiry-form':
      return { page: 'enquiry-form' };
    case 'inquiry-form':
      return { page: 'enquiry-form' };
    case 'privacy-policy':
      return { page: 'privacy-policy' };
    case 'terms-and-conditions':
      return { page: 'terms-and-conditions' };
    case 'thank-you':
      return { page: 'thank-you' };
    case 'career-unlocked':
      return second === 'thank-you' ? { page: 'career-unlocked-thank-you' } : { page: 'career-unlocked' };
    // /programmes/<slug> -> single programme detail page (primary route)
    // /programmes -> programme listing page
    case 'programmes':
      return second ? { page: 'programs', programId: second } : { page: 'programs' };
    // /programs/<slug> -> 301 redirect backward compat (kept for existing links / SEO equity)
    case 'programs':
      return second ? { page: 'programs', programId: second } : { page: 'programs' };
    // /program/<slug> -> legacy backward compat redirect (kept for existing links)
    case 'program':
      return { page: 'programs', programId: second };
    case 'blog':
      return second ? { page: 'blog', postId: second } : { page: 'blog' };
    default:
      return { page: 'not-found' };
  }
}

// Split a link href like "/why-teonox" or "/#hire-from-us" into path + optional in-page anchor
function parseHref(href: string): { path: string; anchor?: string } {
  const [path, anchor] = href.split('#');
  return { path: path || '/', anchor };
}

// Normalize an internal path (ensure leading slash, no trailing slash)
function normalizePath(path: string): string {
  const trimmed = path.trim();
  const withSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withSlash.length > 1 ? withSlash.replace(/\/+$/, '') : '/';
}

/** Minimal BlogPost built from the report entry, used when the CMS is unavailable. */
function auditBlogStub(slug: string): BlogPost | null {
  const entry = (auditSchemas.blogPosts as Record<string, any>)[slug];
  if (!entry) return null;
  const authorName =
    entry.author && typeof entry.author === 'object' ? entry.author.name : entry.author;
  return {
    id: slug,
    slug,
    category: 'Insights',
    title: entry.headline,
    excerpt: entry.headline,
    author: authorName || 'By TEONOX Team',
    date: entry.datePublished,
    image: entry.image,
    content: [entry.headline],
    link: entry.mainEntityOfPage,
  };
}

/**
 * Create a minimal Program stub for any route segment. The actual content is
 * resolved dynamically by ProgramDetailPage via the WP REST API â€” no static
 * maps needed here. Returns null for empty slugs.
 */
const ONLINE_PROGRAMME_SLUG = 'business-digital-marketing-with-ai-6-months-online';

function stubProgram(slug: string): Program | null {
  if (!slug) return null;
  return {
    id: slug,
    title: slug,
    repeatedTitle: slug,
    description: '',
    duration: '',
    durationLabel: 'Duration',
    eligibility: '',
    eligibilityLabel: 'Eligibility',
    mode: '',
    modeLabel: 'Mode',
    buttonText: 'View Programme',
  };
}

// Resolve the full route state synchronously from the URL on first render.
// Initializing from window.location.pathname here (instead of a post-mount
// effect) prevents a flash of the Home page when hard-refreshing subpages.
function getInitialRouteState(): {
  page: Page;
  program: Program | null;
  post: BlogPost | null;
  blogLoading: boolean;
} {
  if (isLegacyProgrammeRedirect(window.location.pathname)) {
    return { page: 'programs', program: null, post: null, blogLoading: false };
  }

  const route = parsePath(window.location.pathname);

  if (route.programId) {
    const prog = stubProgram(route.programId);
    return { page: 'programs', program: prog, post: null, blogLoading: false };
  }

  if (route.postId) {
    const cached = INSIGHTS_DATA.posts.find((p) => p.id === route.postId || p.slug === route.postId);
    if (cached) {
      return { page: 'blog', program: null, post: cached, blogLoading: false };
    }
    const auditStub = auditBlogStub(route.postId);
    if (auditStub) {
      return { page: 'blog', program: null, post: auditStub, blogLoading: false };
    }
    // Directly-linked article not in cache - show skeleton while the live API resolves it
    return { page: 'blog', program: null, post: null, blogLoading: true };
  }

  return { page: route.page, program: null, post: null, blogLoading: false };
}

// Clean skeleton shown while a lazy-loaded page chunk is still downloading
function PageSkeleton() {
  return (
    <div className="bg-white pt-20 sm:pt-24 pb-16">
      <div className="w-[88%] max-w-7xl mx-auto">
        <div className="py-12 sm:py-16">
          <div className="h-6 w-40 rounded-full bg-[#F3EDE6] mb-6 animate-pulse" />
          <div className="h-12 sm:h-16 w-3/4 max-w-2xl rounded-2xl bg-[#F3EDE6] animate-pulse mb-5" />
          <div className="h-4 w-full max-w-3xl rounded-full bg-[#F3EDE6] animate-pulse mb-3" />
          <div className="h-4 w-2/3 max-w-xl rounded-full bg-[#F3EDE6] animate-pulse" />
        </div>
        <div className="py-12 sm:py-16 grid grid-cols-1 md:grid-cols-12 gap-10 lg:gap-14 items-start">
          <div className="md:col-span-4 hidden md:block space-y-4">
            <div className="h-4 w-28 rounded-full bg-[#F3EDE6] animate-pulse mb-6" />
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-10 rounded-xl bg-[#F3EDE6] animate-pulse" />
            ))}
          </div>
          <div className="md:col-span-8 space-y-10">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="space-y-3">
                <div className="h-6 w-1/2 rounded-full bg-[#F3EDE6] animate-pulse" />
                <div className="h-4 w-full rounded-full bg-[#F3EDE6] animate-pulse" />
                <div className="h-4 w-5/6 rounded-full bg-[#F3EDE6] animate-pulse" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function resolveEnquireFormName(interestTopic: string, source: string, formName: string): string {
  if (formName) return formName;
  if (source === 'campus-visit') return 'Campus Visit Booking';
  const path = window.location.pathname.toLowerCase();
  const topic = interestTopic.toLowerCase();
  if (path.includes('/careers') || topic.includes('career')) return 'Career Enquiry';
  if (path.includes('/admissions') || topic.includes('admissions')) return 'Admissions Enquiry';
  if (path.includes('/about') || topic.includes('about')) return 'About TEONOX';
  if (path.includes('/why-teonox') || topic.includes('why teonox')) return 'Why TEONOX';
  if (path.includes('/programmes') || topic.includes('programme') || topic.includes('program')) return 'Programmes Enquiry';
  if (path.includes('/blog') || topic.includes('blog')) return 'Blog Enquiry';
  if (path.includes('/contact') || topic.includes('counselling') || topic.includes('counseling')) return 'Contact Enquiry';
  return 'Home Hero Enquiry';
}

export default function App() {
  const initialRoute = useRef(getInitialRouteState()).current;
  const [currentPage, setCurrentPage] = useState<Page>(initialRoute.page);
  const [selectedProgram, setSelectedProgram] = useState<Program | null>(initialRoute.program);
  const [selectedPost, setSelectedPost] = useState<BlogPost | null>(initialRoute.post);
  const [selectedInterest, setSelectedInterest] = useState<string>('');
  const [isEnquireModalOpen, setIsEnquireModalOpen] = useState<boolean>(false);
  const [enquireDefaultCourse, setEnquireDefaultCourse] = useState<string>('');
  const [enquireSource, setEnquireSource] = useState<string>('');
  const [enquireFormName, setEnquireFormName] = useState<string>('Home Hero Enquiry');  const [isBrochureModalOpen, setIsBrochureModalOpen] = useState<boolean>(false);
  const [brochureDefaultCourse, setBrochureDefaultCourse] = useState<string>('');
  const [blogLoading, setBlogLoading] = useState<boolean>(initialRoute.blogLoading);
  const requestedPostIdRef = useRef<string | null>(null);

  // Load a blog post for the detail view (from cache/fallback first, then live API)
  const loadBlogPost = useCallback(async (idOrSlug: string, knownPost?: BlogPost | null) => {
    if (knownPost) {
      setSelectedPost(knownPost);
      return;
    }
    const cached = INSIGHTS_DATA.posts.find((p) => p.id === idOrSlug || p.slug === idOrSlug);
    if (cached) {
      setSelectedPost(cached);
      return;
    }
    const auditStub = auditBlogStub(idOrSlug);
    if (auditStub) {
      setSelectedPost(auditStub);
    }
    requestedPostIdRef.current = idOrSlug;
    if (!auditStub) setBlogLoading(true);
    try {
      const post = await fetchLiveBlogDetail(idOrSlug);
        if (requestedPostIdRef.current === idOrSlug) {
        if (post) {
          setSelectedPost(post);
        } else if (!auditStub) {
          setCurrentPage('not-found');
        }
      }
    } finally {
      if (requestedPostIdRef.current === idOrSlug) {
        setBlogLoading(false);
        requestedPostIdRef.current = null;
      }
    }
  }, []);

  // Central navigation: update React state, push a clean URL, and scroll
  const navigate = useCallback(
    (href: string, opts?: { replace?: boolean; noScroll?: boolean }) => {
      const { path, anchor } = parseHref(href);
      if (isLegacyProgrammeRedirect(path)) {
        window.location.replace('/programmes');
        return;
      }
      // Registry-backed standalone landing pages are full documents, not SPA routes.
      const normalizedLandingPath = normalizePath(path);
      if (isPublishedLandingPageRoute(normalizedLandingPath)) {
        window.location.assign(`${normalizedLandingPath}${anchor ? `#${anchor}` : ''}`);
        return;
      }
      // Legacy standalone landing page: hand off to the server-rendered document.
      if (normalizedLandingPath === '/marketing-uncovered') {
        window.location.assign('/marketing-uncovered');
        return;
      }
      const route = parsePath(path);
      const url = normalizePath(path);

      // Reset detail/loading state before switching routes
      setSelectedPost(null);
      setSelectedProgram(null);
      setBlogLoading(false);
      requestedPostIdRef.current = null;
      setCurrentPage(route.page);

      if (route.programId) {
        setSelectedProgram(stubProgram(route.programId));
      } else if (route.postId) {
        loadBlogPost(route.postId);
      }

      try {
        if (opts?.replace) {
          window.history.replaceState({ type: 'page', page: route.page }, '', url);
        } else {
          window.history.pushState({ type: 'page', page: route.page }, '', url);
        }
      } catch {
        // Ignore security errors in sandboxed iframes
      }

      trackPageView(url);
      trackMetaPageView(url);

      // Reset chunk-load retry flag after successful navigation
      window.sessionStorage.setItem('page_has_been_refreshed', 'false');

      if (anchor) {
        setTimeout(() => {
          try {
            const element = document.getElementById(anchor);
            if (element) {
              element.scrollIntoView({ behavior: 'smooth' });
            }
          } catch {
            // Fallback
          }
        }, 80);
      } else if (!opts?.noScroll) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [loadBlogPost],
  );

  // Sync component state from the current URL (initial load + back/forward)
  const syncFromUrl = useCallback(
    (opts?: { scroll?: boolean }) => {
      if (isLegacyProgrammeRedirect(window.location.pathname)) {
        window.location.replace('/programmes');
        return;
      }
      const route = parsePath(window.location.pathname);
      const hash = window.location.hash;
      setSelectedPost(null);
      setSelectedProgram(null);
      setBlogLoading(false);
      requestedPostIdRef.current = null;
      setCurrentPage(route.page);

      if (route.programId) {
        setSelectedProgram(stubProgram(route.programId));
      } else if (route.postId) {
        loadBlogPost(route.postId);
      }

      if (hash) {
        setTimeout(() => {
          try {
            const element = document.getElementById(hash.slice(1));
            if (element) {
              element.scrollIntoView({ behavior: 'smooth' });
            }
          } catch {
            // Fallback
          }
        }, 100);
      } else if (opts?.scroll !== false) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        trackPageView(window.location.pathname);
        trackMetaPageView(window.location.pathname);
      }
    },
    [loadBlogPost],
  );

  useEffect(() => {
    // Match the initial URL on mount
    syncFromUrl({ scroll: false });

    const handlePopState = () => {
      syncFromUrl();
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [syncFromUrl]);

  // 🔧 Safety net: server-level 301 might fail due to CDN/LiteSpeed cache.
  // On initial mount (and popstate), strip trailing slash except root "/",
  // preserving search params and hash so no SEO or analytics data is lost.
  useEffect(() => {
    if (window.location.pathname.length > 1 && window.location.pathname.endsWith('/')) {
      const search = window.location.search; // e.g. "?foo=bar"
      const hash = window.location.hash;     // e.g. "#section"
      const cleanPath = window.location.pathname.replace(/\/+$/, '') || '/';
      const newUrl = cleanPath + search + hash;
      try {
        window.history.replaceState({ type: 'page', page: window.location.pathname }, '', newUrl);
      } catch {
        // Ignore sandboxed iframe errors
      }
    }
  }, []);

  const handleSelectProgram = (program: Program) => {
    navigate(`/programmes/${program.id}`);
  };

  const handleSelectPost = (post: BlogPost) => {
    navigate(`/blog/${post.slug || post.id}`);
  };

  const handleEnquireClick = (interestTopic: string = '', source: string = '', formName: string = '') => {
    setSelectedInterest(interestTopic);
    setEnquireDefaultCourse(interestTopic);
    setEnquireSource(source);
    setEnquireFormName(resolveEnquireFormName(interestTopic, source, formName));
    setIsEnquireModalOpen(true);
  };

  const handleBrochureClick = (interestTopic: string = '') => {
    setBrochureDefaultCourse(interestTopic);
    setIsBrochureModalOpen(true);
  };

  // Bridge for the static online-programme markup (rendered via
  // dangerouslySetInnerHTML): it can't call React state directly, so it
  // dispatches this event and we open the shared <BrochureModal/> here.
  useEffect(() => {
    const handleOpenBrochure = (event: Event) => {
      handleBrochureClick((event as CustomEvent<string>).detail || '');
    };
    window.addEventListener('teonox:open-brochure', handleOpenBrochure);
    return () => window.removeEventListener('teonox:open-brochure', handleOpenBrochure);
    // handleBrochureClick only uses stable state setters, so a mount-time
    // subscription is safe.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleNavClick = (href: string, _label: string) => {
    navigate(href);
  };

  // Active nav label used by the Header/Mobile menu highlight
  const getActiveNavLabel = (): string => {
    if (selectedPost) return 'Blog';
    if (selectedProgram) return 'Programmes';
    switch (currentPage) {
      case 'why-teonox':
        return 'Why TEONOX';
      case 'careers':
        return 'Career Outcomes';
      case 'admissions':
        return 'Admissions';
      case 'programs':
        return 'Programmes';
      case 'contact':
        return 'Contact';
      case 'about':
        return 'About';
      case 'blog':
        return 'Blog';
      default:
        return 'Home';
    }
  };

  return (
    <div className="min-h-screen bg-white text-[#201A17] flex flex-col font-['Sora',sans-serif]">
      {/* Skip to main content (keyboard accessibility) */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[9999] focus:bg-[#FF6A2B] focus:text-white focus:px-4 focus:py-2 focus:rounded-lg focus:font-sora focus:font-semibold focus:shadow-lg"
      >
        Skip to main content
      </a>

      {/* Navigation */}
      {!(selectedProgram && selectedProgram.id === ONLINE_PROGRAMME_SLUG) && currentPage !== 'career-unlocked' && currentPage !== 'career-unlocked-thank-you' && (
        <Navbar
          onEnquireClick={() => handleEnquireClick()}
          activeSection={getActiveNavLabel()}
          onNavigate={(href, label) => handleNavClick(href, label)}
        />
      )}

      {/* Main Page Layout */}
      <main id="main-content" className="flex-grow">
          <Suspense fallback={<PageSkeleton />}>
{selectedProgram && selectedProgram.id === ONLINE_PROGRAMME_SLUG ? (
            /* Online Programme Static Page */
            <OnlineProgrammePage />
          ) : selectedProgram ? (
            /* Dedicated Course Details Page */
            <ProgramDetailPage
            program={selectedProgram}
            onBack={() => navigate('/programmes')}
            onEnquire={(topic) => handleEnquireClick(topic)}
            onBrochure={(title) => handleBrochureClick(title)}
          />
        ) : selectedPost ? (
          /* Full Page Blog Detail View */
          <BlogDetailPage
            post={selectedPost}
            onBack={() => navigate('/blog')}
            onSelectPost={(post) => handleSelectPost(post)}
            onEnquireClick={(topic) => handleEnquireClick(topic)}
            onExplorePrograms={() => navigate('/programmes')}
          />
        ) : blogLoading ? (
          /* Loading state while resolving a directly-linked blog article */
          <PageSkeleton />
        ) : currentPage === 'why-teonox' ? (
          /* Dedicated Why TEONOX Page */
          <WhyTeonoxPage
            onEnquireClick={(topic) => handleEnquireClick(topic || 'Why TEONOX Advisory')}
            onExplorePrograms={() => navigate('/programmes')}
          />
        ) : currentPage === 'careers' ? (
          /* Dedicated Career Outcomes Page */
          <CareerOutcomesPage
            onEnquireClick={(topic) => handleEnquireClick(topic || 'Career Advisory')}
            onExplorePrograms={() => navigate('/programmes')}
          />
        ) : currentPage === 'admissions' ? (
          /* Dedicated Admissions Page */
          <AdmissionsPage
            onEnquireClick={(topic) => handleEnquireClick(topic || 'Admissions Enquiry')}
            onExplorePrograms={() => navigate('/programmes')}
          />
        ) : currentPage === 'programs' ? (
          /* Dedicated Programs Page */
          <ProgramsPage
            onSelectProgram={(program) => handleSelectProgram(program)}
            onEnquireProgram={(programTitle) => handleEnquireClick(programTitle)}
            onBrochureClick={(programTitle) => handleBrochureClick(programTitle)}
          />
        ) : currentPage === 'contact' ? (
          /* Dedicated Contact Page */
          <ContactPage onEnquireClick={(topic, source, formName) => handleEnquireClick(topic || 'Contact Page Enquiry', source || '', formName || '')} />
        ) : currentPage === 'enquiry-form' ? (
          /* Dedicated multi-section Enquiry Form Page */
          <EnquiryFormPage />
        ) : currentPage === 'about' ? (
          /* Dedicated About Us Brand Storytelling Page */
          <AboutUsPage onEnquireClick={(topic) => handleEnquireClick(topic || 'About TEONOX')} />
        ) : currentPage === 'privacy-policy' ? (
          /* Privacy Policy Legal Page */
          <PrivacyPolicyPage onNavigate={(href, label) => handleNavClick(href, label)} />
        ) : currentPage === 'terms-and-conditions' ? (
          /* Terms & Conditions Legal Page */
          <TermsAndConditionsPage onNavigate={(href, label) => handleNavClick(href, label)} />
        ) : currentPage === 'blog' && selectedPost ? (
          /* Blog Detail Page */
          <BlogDetailPage 
            post={selectedPost} 
            onBack={() => navigate('/blog')}
            onSelectPost={(post) => handleSelectPost(post)}
            onEnquireClick={(topic) => handleEnquireClick(topic)} 
            onExplorePrograms={() => navigate('/programmes')}
          />
        ) : currentPage === 'blog' ? (
          /* Premium Editorial Blog Page */
          <BlogPage
            onSelectPost={(post) => handleSelectPost(post)}
            onEnquireClick={(topic) => handleEnquireClick(topic || 'Blog Subscription')}
            onExplorePrograms={() => navigate('/programmes')}
          />
        ) : currentPage === 'career-unlocked-thank-you' ? (
          <CareerUnlockedThankYouPage />
        ) : currentPage === 'career-unlocked' ? (
          <CareerUnlockedPage />
        ) : currentPage === 'thank-you' ? (
          <ThankYouPage />
        ) : currentPage === 'not-found' ? (
          /* 404 Page */
          <NotFoundPage onNavigate={(href, label) => handleNavClick(href, label || '')} />
        ) : (
          /* Home Page Layout */
          <>
            <SEO
              title="AI Automation & Digital Marketing Courses in Pune | Teonox"
              description="Upskill with Teonox's AI automation & digital marketing courses in Pune. 100% placement support for students, graduates & career switchers. Enrol today!"
              canonical="/"
              jsonLdId="home"
              jsonLd={{
                '@context': 'https://schema.org',
                '@graph': [
                  auditSchemas.homepage.organizationRef,
                  auditSchemas.homepage.website,
                  auditSchemas.homepage.webpage,
                  buildFaqPageNode(FAQ_DATA, {
                    id: 'https://teonox.com/#faq',
                    aboutId: 'https://teonox.com/#organization',
                    isPartOfId: 'https://teonox.com/#webpage',
                  }),
                ],
              }}
            />
            {/* Hero Section */}
            <Hero
              onExploreClick={() => navigate('/programmes')}
              onEnquireClick={() => handleEnquireClick()}
              onBrochureClick={() => handleBrochureClick()}
            />

            {/* Premium Story Sections (What is TEONOX?, Why TEONOX?) */}
            <TeonoxStorySections onNavigate={(href, label) => handleNavClick(href, label)} />

            {/* Reworked Why TEONOX - "More Than a Course. A Community That Builds You."
                COMMENTED OUT per request. Restore by uncommenting the line below.
            {false && <WhyTeonoxSection onExplorePrograms={() => handleNavClick('/programmes', 'Programmes')} />} */}

            {/* Our Programmes - directly after the Why TEONOX section and before Learning Methodology */}
            <ProgramsSection
              onSelectProgram={(program) => handleSelectProgram(program)}
              onEnquireProgram={(programName) => handleEnquireClick(programName)}
              onBrochureClick={(programName) => handleBrochureClick(programName)}
            />

            {/* Learning Methodology */}
            <LearningMethodologySection />

            {/* Industry Standard Tools Section */}
            <ToolsSection />

            {/* Download Brochure Conversion Banner */}
            <BrochureCTABanner onBrochureClick={() => handleBrochureClick()} />

            {/* The Learning Experience */}
            <LearningExperienceSection />

            {/* Certifications Showcase */}
            <CertificationsSection />

            {/* About TEONOX */}
            <AboutSection onConnect={() => navigate('/about')} />

            {/* Career Paths */}
            <CareerPathsSection />

            {/* Download Brochure Conversion Banner */}
            <BrochureCTABanner onBrochureClick={() => handleBrochureClick()} />

            {/* Work With Us */}
            <WorkWithUsSection
              onEnquire={(interest) => handleEnquireClick(interest)}
            />

            {/* Why Hire From TEONOX - Value Proposition */}
            <HireFromUsSection
              onEnquireHire={() => handleEnquireClick('Hire Talent from TEONOX')}
            />

            {/* TEONOX Culture â€” hero, pillars, feature block, industry experts */}
            <TeonoxCultureSection
              onVisitCampus={() => handleEnquireClick('Visit Campus / Campus Tour')}
            />

            {/* Life at TEONOX gallery */}
            <LifeAtTeonoxSection />

            {/* Download Brochure conversion banner (same as the one below Career Paths) */}
            <BrochureCTABanner onBrochureClick={() => handleBrochureClick()} />

            {/* Blog / Insights */}
            <InsightsSection
              onSelectPost={(post) => handleSelectPost(post)}
              onViewAll={() => navigate('/blog')}
            />
            {/* Contact CTA */}
            <ContactSection
              onExplorePrograms={() => navigate('/programmes')}
              onEnquireClick={(topic) => handleEnquireClick(topic || 'Talk to TEONOX')}
            />
            {/* Google Reviews */}
            <GoogleReviewsSection />
            {/* FAQ Section */}
            <HomepageFAQ />
          </>
        )}
        </Suspense>
      </main>

      {/* Footer */}
      {!(selectedProgram && selectedProgram.id === ONLINE_PROGRAMME_SLUG) && currentPage !== 'career-unlocked' && currentPage !== 'career-unlocked-thank-you' && (
        <Footer
          onEnquireClick={() => handleEnquireClick()}
          onNavigate={(href, label) => handleNavClick(href, label)}
        />
      )}

      {/* Enquire Now Popup Form Modal */}
      <EnquireModal
        isOpen={isEnquireModalOpen}
        onClose={() => setIsEnquireModalOpen(false)}
        onNavigate={(href, label) => handleNavClick(href, label)}
        defaultCourse={enquireDefaultCourse}
        source={enquireSource}
        formName={enquireFormName}
      />

      {/* Download Brochure Popup Form Modal */}
      <BrochureModal
        isOpen={isBrochureModalOpen}
        onClose={() => setIsBrochureModalOpen(false)}
        defaultCourse={brochureDefaultCourse}
      />

      {currentPage !== 'career-unlocked' && currentPage !== 'career-unlocked-thank-you' && <FloatingControls />}
    </div>
  );
}


