import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { CheckCircle2 } from 'lucide-react';

gsap.registerPlugin(ScrollTrigger);

const FEATURES = [
  'Personalized counseling for every student',
  'Direct partnerships with 100+ universities',
  '98% visa success rate',
  'Post-arrival support in destination countries',
];

export default function WhyChooseUs() {
  const sectionRef = useRef<HTMLElement>(null);
  const leftRef = useRef<HTMLDivElement>(null);
  const rightRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo(
        leftRef.current,
        { opacity: 0, x: -40 },
        {
          opacity: 1,
          x: 0,
          duration: 0.8,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 75%',
            toggleActions: 'play none none none',
          },
        }
      );

      gsap.fromTo(
        rightRef.current,
        { opacity: 0, x: 40 },
        {
          opacity: 1,
          x: 0,
          duration: 0.8,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 75%',
            toggleActions: 'play none none none',
          },
        }
      );
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      id="about"
      className="w-full"
      style={{ backgroundColor: '#FFFFFF', padding: '100px 0' }}
    >
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-12">
        <div className="flex flex-col lg:flex-row items-center gap-12 lg:gap-16">
          {/* Left Column - 55% */}
          <div ref={leftRef} className="w-full lg:w-[55%]" style={{ opacity: 0 }}>
            <p
              className="uppercase tracking-[0.12em] mb-3"
              style={{
                fontFamily: 'Inter, sans-serif',
                fontWeight: 500,
                fontSize: '13px',
                color: '#8B90A8',
              }}
            >
              Why Progress Foundation
            </p>
            <h2
              className="mb-5"
              style={{
                fontFamily: 'Playfair Display, serif',
                fontWeight: 700,
                fontSize: 'clamp(32px, 4vw, 40px)',
                color: '#1A1D35',
                lineHeight: 1.2,
              }}
            >
              Your Success is Our Mission
            </h2>
            <p
              className="mb-8"
              style={{
                fontFamily: 'Inter, sans-serif',
                fontWeight: 400,
                fontSize: '16px',
                color: '#5A5F7A',
                lineHeight: 1.7,
              }}
            >
              With years of experience and a dedicated team of counselors, we
              have helped thousands of students achieve their dream of studying
              abroad. Our personalized approach ensures every student receives
              the attention and guidance they deserve.
            </p>

            {/* Feature List */}
            <div className="space-y-4 mb-8">
              {FEATURES.map((feature) => (
                <div key={feature} className="flex items-start gap-3">
                  <CheckCircle2
                    size={20}
                    color="#10B981"
                    strokeWidth={2}
                    className="mt-0.5 shrink-0"
                  />
                  <span
                    style={{
                      fontFamily: 'Inter, sans-serif',
                      fontWeight: 500,
                      fontSize: '15px',
                      color: '#1A1D35',
                    }}
                  >
                    {feature}
                  </span>
                </div>
              ))}
            </div>

            <a
              href="#contact"
              onClick={(e) => {
                e.preventDefault();
                document.querySelector('#contact')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="inline-flex items-center px-6 py-3 rounded-md font-semibold transition-all duration-300 border-2"
              style={{
                backgroundColor: 'transparent',
                borderColor: '#42469D',
                color: '#42469D',
                fontFamily: 'Inter, sans-serif',
                fontSize: '14px',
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
              Meet Our Team
            </a>
          </div>

          {/* Right Column - 45% */}
          <div ref={rightRef} className="w-full lg:w-[45%]" style={{ opacity: 0 }}>
            <div
              className="rounded-2xl overflow-hidden"
              style={{ aspectRatio: '3/4', maxHeight: '540px' }}
            >
              <img
                src="/images/why-choose.jpg"
                alt="Professional counseling session"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
