import { useEffect, useRef } from 'react';
import GlobeCanvas from './GlobeCanvas';
import gsap from 'gsap';

export default function Hero() {
  const sectionRef = useRef<HTMLElement>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const headline1Ref = useRef<HTMLSpanElement>(null);
  const headline2Ref = useRef<HTMLSpanElement>(null);
  const subtitleRef = useRef<HTMLParagraphElement>(null);
  const ctaRef = useRef<HTMLDivElement>(null);
  const statsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      const tl = gsap.timeline();

      tl.to(labelRef.current, {
        opacity: 1,
        duration: 0.6,
        delay: 0.3,
      })
        .to(
          headline1Ref.current,
          {
            opacity: 1,
            y: 0,
            duration: 0.8,
            ease: 'cubic-bezier(0.16, 1, 0.3, 1)',
          },
          0.5
        )
        .to(
          headline2Ref.current,
          {
            opacity: 1,
            y: 0,
            duration: 0.8,
            ease: 'cubic-bezier(0.16, 1, 0.3, 1)',
          },
          0.65
        )
        .to(
          subtitleRef.current,
          {
            opacity: 1,
            duration: 0.6,
          },
          0.9
        )
        .to(
          ctaRef.current,
          {
            opacity: 1,
            y: 0,
            duration: 0.6,
          },
          1.1
        )
        .to(
          statsRef.current,
          {
            opacity: 1,
            y: 0,
            duration: 0.6,
          },
          1.3
        );
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  const scrollToSection = (id: string) => {
    const el = document.querySelector(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section
      ref={sectionRef}
      id="hero"
      className="relative w-full overflow-hidden"
      style={{ height: '100vh', minHeight: '600px' }}
    >
      {/* Globe Canvas Background */}
      <GlobeCanvas />

      {/* Gradient Overlay */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          zIndex: 1,
          background:
            'radial-gradient(ellipse at center, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0.85) 35%, rgba(255,255,255,0.6) 65%, rgba(255,255,255,0.3) 100%)',
        }}
      />

      {/* Hero Content */}
      <div
        className="relative flex flex-col items-center justify-center h-full px-4"
        style={{ zIndex: 2 }}
      >
        {/* Label */}
        <div
          ref={labelRef}
          className="flex items-center gap-2 mb-6 opacity-0"
        >
          <span
            className="inline-block rounded-full"
            style={{
              width: '6px',
              height: '6px',
              backgroundColor: '#E5A84B',
            }}
          />
          <span
            className="uppercase tracking-[0.15em]"
            style={{
              fontFamily: 'Inter, sans-serif',
              fontWeight: 500,
              fontSize: '13px',
              color: '#42469D',
            }}
          >
            Your Gateway to Global Education
          </span>
        </div>

        {/* Headline */}
        <h1
          className="text-center mb-6"
          style={{ fontFamily: 'Playfair Display, serif' }}
        >
          <span
            ref={headline1Ref}
            className="block opacity-0 translate-y-[30px]"
            style={{
              fontSize: 'clamp(40px, 6vw, 64px)',
              fontWeight: 700,
              color: '#1A1D35',
              lineHeight: 1.15,
            }}
          >
            Let's Grow
          </span>
          <span
            ref={headline2Ref}
            className="block opacity-0 translate-y-[30px]"
            style={{
              fontSize: 'clamp(40px, 6vw, 64px)',
              fontWeight: 700,
              color: '#42469D',
              lineHeight: 1.15,
            }}
          >
            Together
          </span>
        </h1>

        {/* Subtitle */}
        <p
          ref={subtitleRef}
          className="text-center mb-8 max-w-[560px] opacity-0"
          style={{
            fontFamily: 'Inter, sans-serif',
            fontWeight: 400,
            fontSize: '18px',
            color: '#5A5F7A',
            lineHeight: 1.6,
          }}
        >
          Premier education consultancy in Itahari, Nepal. Guiding students to
          world-class universities across 9 countries since our establishment.
        </p>

        {/* CTA Buttons */}
        <div
          ref={ctaRef}
          className="flex flex-col sm:flex-row items-center gap-4 opacity-0 translate-y-[20px]"
        >
          <button
            onClick={() => scrollToSection('#contact')}
            className="px-8 py-3.5 rounded-md text-white font-semibold transition-all duration-300 hover:shadow-lg"
            style={{
              backgroundColor: '#42469D',
              fontFamily: 'Inter, sans-serif',
              fontSize: '15px',
            }}
            onMouseEnter={(e) => {
              (e.target as HTMLElement).style.backgroundColor = '#2E3180';
              (e.target as HTMLElement).style.transform = 'translateY(-2px)';
            }}
            onMouseLeave={(e) => {
              (e.target as HTMLElement).style.backgroundColor = '#42469D';
              (e.target as HTMLElement).style.transform = 'translateY(0)';
            }}
          >
            Get Free Counselling
          </button>
          <button
            onClick={() => scrollToSection('#destinations')}
            className="px-8 py-3.5 rounded-md font-semibold transition-all duration-300 border-2"
            style={{
              backgroundColor: 'transparent',
              borderColor: '#42469D',
              color: '#42469D',
              fontFamily: 'Inter, sans-serif',
              fontSize: '15px',
            }}
            onMouseEnter={(e) => {
              (e.target as HTMLElement).style.backgroundColor = '#42469D';
              (e.target as HTMLElement).style.color = 'white';
            }}
            onMouseLeave={(e) => {
              (e.target as HTMLElement).style.backgroundColor = 'transparent';
              (e.target as HTMLElement).style.color = '#42469D';
            }}
          >
            Explore Destinations
          </button>
        </div>

        {/* Stats Row */}
        <div
          ref={statsRef}
          className="absolute bottom-8 left-0 right-0 flex items-center justify-center gap-6 sm:gap-12 opacity-0 translate-y-[20px] px-4"
        >
          {[
            { number: '1,500+', label: 'Students Guided' },
            { number: '9', label: 'Countries' },
            { number: '98%', label: 'Visa Success Rate' },
          ].map((stat, i) => (
            <div key={i} className="text-center">
              <div
                style={{
                  fontFamily: 'Playfair Display, serif',
                  fontWeight: 700,
                  fontSize: 'clamp(20px, 3vw, 28px)',
                  color: '#42469D',
                }}
              >
                {stat.number}
              </div>
              <div
                className="uppercase tracking-[0.1em] mt-1"
                style={{
                  fontFamily: 'Inter, sans-serif',
                  fontWeight: 400,
                  fontSize: 'clamp(10px, 1.2vw, 13px)',
                  color: '#5A5F7A',
                }}
              >
                {stat.label}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
