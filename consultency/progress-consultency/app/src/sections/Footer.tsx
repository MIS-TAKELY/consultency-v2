import { Facebook, Instagram, Youtube, MessageCircle } from 'lucide-react';

const QUICK_LINKS = [
  { label: 'Home', href: '#' },
  { label: 'About Us', href: '#about' },
  { label: 'Services', href: '#services' },
  { label: 'Destinations', href: '#destinations' },
  { label: 'Success Stories', href: '#success' },
  { label: 'Contact', href: '#contact' },
];

const DESTINATIONS = [
  'Study in Australia',
  'Study in UK',
  'Study in Canada',
  'Study in USA',
  'Study in Japan',
  'Study in Finland',
];

const SERVICES = [
  'Career Counseling',
  'Visa Guidance',
  'Test Preparation',
  'Scholarship Assistance',
  'University Selection',
];

export default function Footer() {
  const scrollTo = (href: string) => {
    if (href === '#') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const el = document.querySelector(href);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <footer
      className="w-full"
      style={{ backgroundColor: '#1A1D35', paddingTop: '64px', paddingBottom: '32px' }}
    >
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 lg:gap-12">
          {/* Column 1 - Logo & About */}
          <div>
            <div className="flex items-center gap-3 mb-4">
              <img
                src="/images/logo.png"
                alt="Progress Foundation"
                className="w-10 h-10 rounded-full object-cover"
              />
              <div>
                <div
                  style={{
                    fontFamily: 'Inter, sans-serif',
                    fontWeight: 600,
                    fontSize: '16px',
                    color: 'white',
                  }}
                >
                  Progress Foundation
                </div>
                <div
                  style={{
                    fontFamily: 'Inter, sans-serif',
                    fontWeight: 400,
                    fontSize: '12px',
                    color: 'rgba(255,255,255,0.5)',
                  }}
                >
                  Let's Grow Together
                </div>
              </div>
            </div>
            <p
              style={{
                fontFamily: 'Inter, sans-serif',
                fontWeight: 400,
                fontSize: '14px',
                color: 'rgba(255,255,255,0.6)',
                lineHeight: 1.6,
              }}
            >
              Premier education consultancy helping Nepali students achieve their
              dreams of studying abroad since our establishment.
            </p>
          </div>

          {/* Column 2 - Quick Links */}
          <div>
            <h4
              className="mb-5"
              style={{
                fontFamily: 'Inter, sans-serif',
                fontWeight: 600,
                fontSize: '15px',
                color: 'white',
              }}
            >
              Quick Links
            </h4>
            <ul className="space-y-2.5">
              {QUICK_LINKS.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    onClick={(e) => {
                      e.preventDefault();
                      scrollTo(link.href);
                    }}
                    className="transition-colors duration-300 hover:text-white"
                    style={{
                      fontFamily: 'Inter, sans-serif',
                      fontWeight: 400,
                      fontSize: '14px',
                      color: 'rgba(255,255,255,0.6)',
                    }}
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3 - Study Destinations */}
          <div>
            <h4
              className="mb-5"
              style={{
                fontFamily: 'Inter, sans-serif',
                fontWeight: 600,
                fontSize: '15px',
                color: 'white',
              }}
            >
              Study Destinations
            </h4>
            <ul className="space-y-2.5">
              {DESTINATIONS.map((dest) => (
                <li key={dest}>
                  <a
                    href="#destinations"
                    onClick={(e) => {
                      e.preventDefault();
                      scrollTo('#destinations');
                    }}
                    className="transition-colors duration-300 hover:text-white"
                    style={{
                      fontFamily: 'Inter, sans-serif',
                      fontWeight: 400,
                      fontSize: '14px',
                      color: 'rgba(255,255,255,0.6)',
                    }}
                  >
                    {dest}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 4 - Our Services */}
          <div>
            <h4
              className="mb-5"
              style={{
                fontFamily: 'Inter, sans-serif',
                fontWeight: 600,
                fontSize: '15px',
                color: 'white',
              }}
            >
              Our Services
            </h4>
            <ul className="space-y-2.5">
              {SERVICES.map((service) => (
                <li key={service}>
                  <a
                    href="#services"
                    onClick={(e) => {
                      e.preventDefault();
                      scrollTo('#services');
                    }}
                    className="transition-colors duration-300 hover:text-white"
                    style={{
                      fontFamily: 'Inter, sans-serif',
                      fontWeight: 400,
                      fontSize: '14px',
                      color: 'rgba(255,255,255,0.6)',
                    }}
                  >
                    {service}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div
          className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-12 pt-6"
          style={{ borderTop: '1px solid rgba(255,255,255,0.1)' }}
        >
          <p
            style={{
              fontFamily: 'Inter, sans-serif',
              fontWeight: 400,
              fontSize: '13px',
              color: 'rgba(255,255,255,0.4)',
            }}
          >
            2026 Progress Foundation. All rights reserved.
          </p>
          <div className="flex items-center gap-4">
            {[
              { icon: Facebook, label: 'Facebook' },
              { icon: Instagram, label: 'Instagram' },
              { icon: MessageCircle, label: 'WhatsApp' },
              { icon: Youtube, label: 'YouTube' },
            ].map(({ icon: Icon, label }) => (
              <a
                key={label}
                href="#"
                aria-label={label}
                className="transition-colors duration-300 hover:text-white"
                style={{ color: 'rgba(255,255,255,0.5)' }}
              >
                <Icon size={20} />
              </a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
