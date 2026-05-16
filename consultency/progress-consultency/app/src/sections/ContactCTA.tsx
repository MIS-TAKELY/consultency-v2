import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Phone, Mail, MapPin } from 'lucide-react';

gsap.registerPlugin(ScrollTrigger);

export default function ContactCTA() {
  const sectionRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo(
        contentRef.current,
        { opacity: 0, y: 20 },
        {
          opacity: 1,
          y: 0,
          duration: 0.6,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 80%',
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
      id="contact"
      className="w-full"
      style={{ backgroundColor: '#42469D', padding: '80px 0' }}
    >
      <div
        ref={contentRef}
        className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-12 text-center"
        style={{ opacity: 0 }}
      >
        <h2
          className="mb-4"
          style={{
            fontFamily: 'Playfair Display, serif',
            fontWeight: 700,
            fontSize: 'clamp(28px, 4vw, 40px)',
            color: 'white',
            lineHeight: 1.2,
          }}
        >
          Ready to Start Your Journey?
        </h2>
        <p
          className="mx-auto mb-8"
          style={{
            fontFamily: 'Inter, sans-serif',
            fontWeight: 400,
            fontSize: '16px',
            color: 'rgba(255,255,255,0.8)',
            maxWidth: '520px',
            lineHeight: 1.6,
          }}
        >
          Get free expert counseling and take the first step towards your
          international education.
        </p>

        <a
          href="tel:025-590428"
          className="inline-block px-10 py-4 rounded-md font-semibold transition-all duration-300 mb-10"
          style={{
            backgroundColor: 'white',
            color: '#42469D',
            fontFamily: 'Inter, sans-serif',
            fontSize: '16px',
          }}
          onMouseEnter={(e) => {
            (e.target as HTMLElement).style.backgroundColor = '#F8F9FC';
            (e.target as HTMLElement).style.boxShadow = '0 10px 30px rgba(0,0,0,0.2)';
          }}
          onMouseLeave={(e) => {
            (e.target as HTMLElement).style.backgroundColor = 'white';
            (e.target as HTMLElement).style.boxShadow = 'none';
          }}
        >
          Book Free Consultation
        </a>

        {/* Contact Info */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-6 sm:gap-12">
          <div className="flex items-center gap-2">
            <Phone size={18} color="rgba(255,255,255,0.7)" />
            <span
              style={{
                fontFamily: 'Inter, sans-serif',
                fontWeight: 400,
                fontSize: '14px',
                color: 'rgba(255,255,255,0.8)',
              }}
            >
              025-590428 | 9862328527
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Mail size={18} color="rgba(255,255,255,0.7)" />
            <span
              style={{
                fontFamily: 'Inter, sans-serif',
                fontWeight: 400,
                fontSize: '14px',
                color: 'rgba(255,255,255,0.8)',
              }}
            >
              progress.itahari@gmail.com
            </span>
          </div>
          <div className="flex items-center gap-2">
            <MapPin size={18} color="rgba(255,255,255,0.7)" />
            <span
              style={{
                fontFamily: 'Inter, sans-serif',
                fontWeight: 400,
                fontSize: '14px',
                color: 'rgba(255,255,255,0.8)',
              }}
            >
              Itahari-6, Dipendra Chowk, Level 2, Sunsari
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
