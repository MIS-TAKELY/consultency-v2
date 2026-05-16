import { useState, useEffect, useRef } from 'react';
import { ChevronDown, Menu, X } from 'lucide-react';

interface NavDropdown {
  label: string;
  items: { label: string; href: string }[];
}

const NAV_DROPDOWNS: NavDropdown[] = [
  {
    label: 'Study Abroad',
    items: [
      { label: 'Study in Australia', href: '#destinations' },
      { label: 'Study in UK', href: '#destinations' },
      { label: 'Study in Canada', href: '#destinations' },
      { label: 'Study in USA', href: '#destinations' },
      { label: 'Study in Japan', href: '#destinations' },
      { label: 'Study in Finland', href: '#destinations' },
      { label: 'Study in New Zealand', href: '#destinations' },
      { label: 'Study in Europe', href: '#destinations' },
      { label: 'Study in South Korea', href: '#destinations' },
    ],
  },
  {
    label: 'Our Services',
    items: [
      { label: 'Career Counseling', href: '#services' },
      { label: 'University Selection', href: '#services' },
      { label: 'Application Assistance', href: '#services' },
      { label: 'Visa Guidance', href: '#services' },
      { label: 'Test Preparation', href: '#services' },
      { label: 'Scholarship Assistance', href: '#services' },
      { label: 'Pre-Departure Briefing', href: '#services' },
      { label: 'Accommodation Support', href: '#services' },
    ],
  },
  {
    label: 'About Us',
    items: [
      { label: 'Our Story', href: '#about' },
      { label: 'Our Team', href: '#about' },
      { label: 'Why Choose Us', href: '#about' },
      { label: 'Success Stories', href: '#success' },
      { label: 'Gallery', href: '#success' },
    ],
  },
  {
    label: 'Test Preparation',
    items: [
      { label: 'IELTS Coaching', href: '#services' },
      { label: 'TOEFL Coaching', href: '#services' },
      { label: 'PTE Coaching', href: '#services' },
      { label: 'SAT Preparation', href: '#services' },
      { label: 'GRE Preparation', href: '#services' },
      { label: 'GMAT Preparation', href: '#services' },
    ],
  },
  {
    label: 'Resources',
    items: [
      { label: 'Blog', href: '#' },
      { label: 'FAQs', href: '#' },
      { label: 'Document Checklist', href: '#' },
      { label: 'Country Guide', href: '#destinations' },
    ],
  },
];

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<number | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 50);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setActiveDropdown(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleDropdownEnter = (index: number) => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    setActiveDropdown(index);
  };

  const handleDropdownLeave = () => {
    timeoutRef.current = setTimeout(() => {
      setActiveDropdown(null);
    }, 150);
  };

  const scrollToSection = (href: string) => {
    setMobileOpen(false);
    setActiveDropdown(null);
    if (href.startsWith('#') && href.length > 1) {
      const el = document.querySelector(href);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
      }
    }
  };

  return (
    <>
      <nav
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          scrolled
            ? 'bg-white/95 backdrop-blur-xl shadow-sm'
            : 'bg-white/95 backdrop-blur-xl'
        }`}
        style={{ borderBottom: '1px solid #E2E5F0', height: '72px' }}
      >
        <div className="max-w-[1280px] mx-auto h-full flex items-center justify-between px-4 sm:px-6 lg:px-12">
          {/* Logo */}
          <a href="#" className="flex items-center gap-3 shrink-0" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
            <img
              src="/images/logo.png"
              alt="Progress Foundation"
              className="h-10 w-10 rounded-full object-cover"
            />
            <span className="font-semibold text-lg" style={{ color: '#42469D', fontFamily: 'Inter, sans-serif' }}>
              PROGRESS
            </span>
          </a>

          {/* Desktop Nav */}
          <div className="hidden lg:flex items-center gap-1" ref={dropdownRef}>
            {NAV_DROPDOWNS.map((dropdown, index) => (
              <div
                key={dropdown.label}
                className="relative"
                onMouseEnter={() => handleDropdownEnter(index)}
                onMouseLeave={handleDropdownLeave}
              >
                <button
                  className="flex items-center gap-1 px-4 py-2 text-sm font-medium transition-colors"
                  style={{
                    color: activeDropdown === index ? '#42469D' : '#1A1D35',
                    fontFamily: 'Inter, sans-serif',
                  }}
                >
                  {dropdown.label}
                  <ChevronDown
                    size={14}
                    className={`transition-transform duration-200 ${
                      activeDropdown === index ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {/* Dropdown */}
                <div
                  className={`absolute top-full left-0 pt-2 transition-all duration-200 ${
                    activeDropdown === index
                      ? 'opacity-100 translate-y-0 pointer-events-auto'
                      : 'opacity-0 -translate-y-2 pointer-events-none'
                  }`}
                >
                  <div
                    className="bg-white rounded-lg shadow-xl py-2 min-w-[220px]"
                    style={{
                      borderLeft: '2px solid #42469D',
                      border: '1px solid #E2E5F0',
                      borderLeftWidth: '2px',
                      borderLeftColor: '#42469D',
                    }}
                  >
                    {dropdown.items.map((item) => (
                      <a
                        key={item.label}
                        href={item.href}
                        onClick={(e) => {
                          e.preventDefault();
                          scrollToSection(item.href);
                        }}
                        className="block px-4 py-2.5 text-sm transition-colors hover:bg-[#42469D]/5"
                        style={{
                          color: '#1A1D35',
                          fontFamily: 'Inter, sans-serif',
                          fontWeight: 500,
                          fontSize: '14px',
                        }}
                        onMouseEnter={(e) => {
                          (e.target as HTMLElement).style.color = '#42469D';
                        }}
                        onMouseLeave={(e) => {
                          (e.target as HTMLElement).style.color = '#1A1D35';
                        }}
                      >
                        {item.label}
                      </a>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* CTA Button */}
          <div className="hidden lg:block">
            <a
              href="#contact"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('#contact');
              }}
              className="inline-flex items-center px-6 py-2.5 rounded-md text-sm font-semibold text-white transition-all duration-300 hover:shadow-lg"
              style={{
                backgroundColor: '#42469D',
                fontFamily: 'Inter, sans-serif',
              }}
              onMouseEnter={(e) => {
                (e.target as HTMLElement).style.backgroundColor = '#2E3180';
              }}
              onMouseLeave={(e) => {
                (e.target as HTMLElement).style.backgroundColor = '#42469D';
              }}
            >
              Free Counselling
            </a>
          </div>

          {/* Mobile Menu Button */}
          <button
            className="lg:hidden p-2"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X size={24} color="#1A1D35" /> : <Menu size={24} color="#1A1D35" />}
          </button>
        </div>
      </nav>

      {/* Mobile Overlay */}
      <div
        className={`fixed inset-0 z-40 bg-white transition-all duration-300 lg:hidden ${
          mobileOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        style={{ paddingTop: '72px' }}
      >
        <div className="h-full overflow-y-auto px-6 py-8">
          {NAV_DROPDOWNS.map((dropdown) => (
            <div key={dropdown.label} className="mb-6">
              <h3
                className="text-sm font-semibold uppercase tracking-wider mb-3"
                style={{ color: '#8B90A8', fontFamily: 'Inter, sans-serif' }}
              >
                {dropdown.label}
              </h3>
              <div className="space-y-1">
                {dropdown.items.map((item) => (
                  <a
                    key={item.label}
                    href={item.href}
                    onClick={(e) => {
                      e.preventDefault();
                      scrollToSection(item.href);
                    }}
                    className="block py-2 text-base transition-colors"
                    style={{ color: '#1A1D35', fontFamily: 'Inter, sans-serif' }}
                  >
                    {item.label}
                  </a>
                ))}
              </div>
            </div>
          ))}
          <a
            href="#contact"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('#contact');
            }}
            className="block w-full text-center py-3 rounded-md text-white font-semibold mt-4"
            style={{ backgroundColor: '#42469D', fontFamily: 'Inter, sans-serif' }}
          >
            Free Counselling
          </a>
        </div>
      </div>
    </>
  );
}
