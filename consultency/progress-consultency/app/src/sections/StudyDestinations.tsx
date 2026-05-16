import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowRight } from 'lucide-react';

gsap.registerPlugin(ScrollTrigger);

const DESTINATIONS = [
  {
    name: 'Australia',
    description: 'World-class education with post-study work opportunities',
    image: '/images/dest-australia.jpg',
    flag: '\uD83C\uDDE6\uD83C\uDDFA',
  },
  {
    name: 'United Kingdom',
    description: 'Historic universities with internationally recognized degrees',
    image: '/images/dest-uk.jpg',
    flag: '\uD83C\uDDEC\uD83C\uDDE7',
  },
  {
    name: 'Canada',
    description: 'Affordable education with pathway to permanent residency',
    image: '/images/dest-canada.jpg',
    flag: '\uD83C\uDDE8\uD83C\uDDE6',
  },
  {
    name: 'USA',
    description: 'Cutting-edge research facilities and diverse academic programs',
    image: '/images/dest-usa.jpg',
    flag: '\uD83C\uDDFA\uD83C\uDDF8',
  },
  {
    name: 'Japan',
    description: 'Unique cultural experience with advanced technology education',
    image: '/images/dest-japan.jpg',
    flag: '\uD83C\uDDEF\uD83C\uDDF5',
  },
  {
    name: 'Finland',
    description: 'Top-ranked education system with innovative teaching methods',
    image: '/images/dest-finland.jpg',
    flag: '\uD83C\uDDEB\uD83C\uDDEE',
  },
  {
    name: 'New Zealand',
    description: 'Quality education in a safe and welcoming environment',
    image: '/images/dest-nz.jpg',
    flag: '\uD83C\uDDF3\uD83C\uDDFF',
  },
  {
    name: 'Europe',
    description: 'Schengen visa access to explore multiple countries',
    image: '/images/dest-europe.jpg',
    flag: '\uD83C\uDDEA\uD83C\uDDFA',
  },
  {
    name: 'South Korea',
    description: 'Innovative education hub with scholarship opportunities',
    image: '/images/dest-korea.jpg',
    flag: '\uD83C\uDDF0\uD83C\uDDF7',
  },
];

export default function StudyDestinations() {
  const sectionRef = useRef<HTMLElement>(null);
  const cardsRef = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const ctx = gsap.context(() => {
      cardsRef.current.forEach((card, i) => {
        if (!card) return;
        gsap.fromTo(
          card,
          { opacity: 0, y: 40 },
          {
            opacity: 1,
            y: 0,
            duration: 0.6,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: card,
              start: 'top 85%',
              toggleActions: 'play none none none',
            },
            delay: i * 0.08,
          }
        );
      });
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      id="destinations"
      className="w-full"
      style={{ backgroundColor: '#FFFFFF', padding: '100px 0' }}
    >
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-12">
        {/* Header */}
        <div className="text-center mb-12">
          <p
            className="uppercase tracking-[0.12em] mb-3"
            style={{
              fontFamily: 'Inter, sans-serif',
              fontWeight: 500,
              fontSize: '13px',
              color: '#8B90A8',
            }}
          >
            Where We Can Send You
          </p>
          <h2
            style={{
              fontFamily: 'Playfair Display, serif',
              fontWeight: 700,
              fontSize: 'clamp(32px, 4vw, 44px)',
              color: '#1A1D35',
              marginBottom: '12px',
            }}
          >
            Study Abroad Destinations
          </h2>
          <p
            style={{
              fontFamily: 'Inter, sans-serif',
              fontWeight: 400,
              fontSize: '16px',
              color: '#5A5F7A',
            }}
          >
            Choose from top educational destinations around the world
          </p>
        </div>

        {/* Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {DESTINATIONS.map((dest, i) => (
            <div
              key={dest.name}
              ref={(el) => { cardsRef.current[i] = el; }}
              className="group bg-white rounded-xl overflow-hidden transition-all duration-300 cursor-pointer"
              style={{
                border: '1px solid #E2E5F0',
                opacity: 0,
              }}
              onMouseEnter={(e) => {
                const el = e.currentTarget;
                el.style.boxShadow = '0 20px 40px rgba(66, 70, 157, 0.12)';
                el.style.transform = 'translateY(-4px)';
                el.style.borderColor = '#42469D';
              }}
              onMouseLeave={(e) => {
                const el = e.currentTarget;
                el.style.boxShadow = 'none';
                el.style.transform = 'translateY(0)';
                el.style.borderColor = '#E2E5F0';
              }}
            >
              {/* Image */}
              <div className="relative overflow-hidden" style={{ aspectRatio: '16/9' }}>
                <img
                  src={dest.image}
                  alt={dest.name}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                {/* Flag badge */}
                <div
                  className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 w-10 h-10 rounded-full bg-white flex items-center justify-center text-xl shadow-md"
                >
                  {dest.flag}
                </div>
              </div>

              {/* Content */}
              <div className="p-6 pt-8">
                <h3
                  style={{
                    fontFamily: 'Inter, sans-serif',
                    fontWeight: 600,
                    fontSize: '18px',
                    color: '#1A1D35',
                    marginBottom: '8px',
                  }}
                >
                  {dest.name}
                </h3>
                <p
                  className="mb-4"
                  style={{
                    fontFamily: 'Inter, sans-serif',
                    fontWeight: 400,
                    fontSize: '14px',
                    color: '#5A5F7A',
                    lineHeight: 1.5,
                    display: '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                  }}
                >
                  {dest.description}
                </p>
                <a
                  href="#contact"
                  onClick={(e) => {
                    e.preventDefault();
                    document.querySelector('#contact')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="inline-flex items-center gap-1 transition-colors duration-300"
                  style={{
                    fontFamily: 'Inter, sans-serif',
                    fontWeight: 600,
                    fontSize: '13px',
                    color: '#42469D',
                  }}
                >
                  Learn More
                  <ArrowRight size={14} className="transition-transform duration-300 group-hover:translate-x-1" />
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
