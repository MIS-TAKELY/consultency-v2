import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Star } from 'lucide-react';

gsap.registerPlugin(ScrollTrigger);

const STATS = [
  { number: 1500, suffix: '+', label: 'Students Placed', description: 'In top universities worldwide' },
  { number: 98, suffix: '%', label: 'Visa Success', description: 'Highest approval rate in the region' },
  { number: 9, suffix: '', label: 'Countries', description: 'Global education destinations' },
  { number: 100, suffix: '+', label: 'Partner Universities', description: 'Direct institutional partnerships' },
];

const TESTIMONIALS = [
  {
    name: 'Pabisa Sapkota',
    country: 'Finland',
    flag: '\uD83C\uDDEB\uD83C\uDDEE',
    quote: 'Progress Foundation made my dream of studying in Finland a reality. Their visa guidance was exceptional.',
    image: '/images/testimonial-1.jpg',
  },
  {
    name: 'Sundar Rai',
    country: 'Japan',
    flag: '\uD83C\uDDEF\uD83C\uDDF5',
    quote: 'The team helped me secure admission to a top Japanese university. Forever grateful for their support!',
    image: '/images/testimonial-2.jpg',
  },
  {
    name: 'Nischal Dhungana',
    country: 'Finland',
    flag: '\uD83C\uDDEB\uD83C\uDDEE',
    quote: 'From application to visa approval, they handled everything professionally. Highly recommended!',
    image: '/images/testimonial-3.jpg',
  },
];

export default function SuccessStories() {
  const sectionRef = useRef<HTMLElement>(null);
  const statsRef = useRef<(HTMLDivElement | null)[]>([]);
  const testimonialsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      // Animate stats counter
      STATS.forEach((stat, i) => {
        const el = statsRef.current[i];
        if (!el) return;
        const numEl = el.querySelector('.stat-number');
        if (!numEl) return;

        gsap.fromTo(
          numEl,
          { innerText: 0 },
          {
            innerText: stat.number,
            duration: 2,
            ease: 'power2.out',
            snap: { innerText: 1 },
            scrollTrigger: {
              trigger: el,
              start: 'top 80%',
              toggleActions: 'play none none none',
            },
          }
        );
      });

      // Animate testimonials
      if (testimonialsRef.current) {
        gsap.fromTo(
          testimonialsRef.current.children,
          { opacity: 0, x: 40 },
          {
            opacity: 1,
            x: 0,
            duration: 0.6,
            stagger: 0.15,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: testimonialsRef.current,
              start: 'top 85%',
              toggleActions: 'play none none none',
            },
          }
        );
      }
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      id="success"
      className="w-full"
      style={{ backgroundColor: '#F8F9FC', padding: '100px 0' }}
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
            Our Achievements
          </p>
          <h2
            style={{
              fontFamily: 'Playfair Display, serif',
              fontWeight: 700,
              fontSize: 'clamp(32px, 4vw, 44px)',
              color: '#1A1D35',
            }}
          >
            Success That Speaks
          </h2>
        </div>

        {/* Stats Row */}
        <div className="flex flex-wrap justify-center gap-6 sm:gap-8 mb-16 max-w-[1000px] mx-auto">
          {STATS.map((stat, i) => (
            <div
              key={stat.label}
              ref={(el) => { statsRef.current[i] = el; }}
              className="text-center px-4 sm:px-6"
            >
              <div
                className="stat-number"
                style={{
                  fontFamily: 'Playfair Display, serif',
                  fontWeight: 700,
                  fontSize: 'clamp(36px, 5vw, 56px)',
                  color: '#42469D',
                  lineHeight: 1.1,
                }}
              >
                0{stat.suffix}
              </div>
              <div
                className="mt-2"
                style={{
                  fontFamily: 'Inter, sans-serif',
                  fontWeight: 500,
                  fontSize: '15px',
                  color: '#5A5F7A',
                }}
              >
                {stat.label}
              </div>
              <div
                style={{
                  fontFamily: 'Inter, sans-serif',
                  fontWeight: 400,
                  fontSize: '13px',
                  color: '#8B90A8',
                  marginTop: '4px',
                }}
              >
                {stat.description}
              </div>
            </div>
          ))}
        </div>

        {/* Testimonials */}
        <div
          ref={testimonialsRef}
          className="flex flex-col sm:flex-row gap-6 justify-center"
        >
          {TESTIMONIALS.map((t) => (
            <div
              key={t.name}
              className="bg-white rounded-xl p-6 shadow-sm flex-shrink-0"
              style={{
                maxWidth: '320px',
                border: '1px solid #E2E5F0',
              }}
            >
              {/* Stars */}
              <div className="flex gap-1 mb-4">
                {[...Array(5)].map((_, i) => (
                  <Star
                    key={i}
                    size={16}
                    fill="#E5A84B"
                    color="#E5A84B"
                  />
                ))}
              </div>

              {/* Quote */}
              <p
                className="mb-5 italic"
                style={{
                  fontFamily: 'Inter, sans-serif',
                  fontWeight: 400,
                  fontSize: '14px',
                  color: '#5A5F7A',
                  lineHeight: 1.6,
                }}
              >
                "{t.quote}"
              </p>

              {/* Author */}
              <div className="flex items-center gap-3">
                <img
                  src={t.image}
                  alt={t.name}
                  className="w-12 h-12 rounded-full object-cover"
                />
                <div>
                  <div
                    style={{
                      fontFamily: 'Inter, sans-serif',
                      fontWeight: 600,
                      fontSize: '15px',
                      color: '#1A1D35',
                    }}
                  >
                    {t.name}
                  </div>
                  <div
                    className="flex items-center gap-1"
                    style={{
                      fontFamily: 'Inter, sans-serif',
                      fontWeight: 400,
                      fontSize: '13px',
                      color: '#8B90A8',
                    }}
                  >
                    <span>{t.flag}</span>
                    <span>{t.country}</span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
