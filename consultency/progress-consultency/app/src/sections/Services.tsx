import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  Globe,
  School,
  FileCheck,
  FileText,
  BookOpen,
  Award,
  Plane,
  Home,
} from 'lucide-react';

gsap.registerPlugin(ScrollTrigger);

const SERVICES = [
  {
    icon: Globe,
    title: 'Career Counseling',
    description:
      'Personalized guidance to help you choose the right career path and academic program aligned with your goals.',
  },
  {
    icon: School,
    title: 'University Selection',
    description:
      'Expert assistance in selecting the best universities and colleges that match your academic profile.',
  },
  {
    icon: FileCheck,
    title: 'Application Assistance',
    description:
      'Complete support with documentation, application forms, and submission to your chosen institutions.',
  },
  {
    icon: FileText,
    title: 'Visa Guidance',
    description:
      'Step-by-step visa application support with a 98% success rate for all major study destinations.',
  },
  {
    icon: BookOpen,
    title: 'Test Preparation',
    description:
      'Comprehensive coaching for IELTS, TOEFL, PTE, SAT, GRE, and GMAT with experienced instructors.',
  },
  {
    icon: Award,
    title: 'Scholarship Assistance',
    description:
      'Help identifying and applying for scholarships, grants, and financial aid opportunities.',
  },
  {
    icon: Plane,
    title: 'Pre-Departure Briefing',
    description:
      'Essential orientation sessions covering travel, accommodation, and cultural adaptation.',
  },
  {
    icon: Home,
    title: 'Accommodation Support',
    description:
      'Assistance in finding safe and affordable student housing in your destination country.',
  },
];

export default function Services() {
  const sectionRef = useRef<HTMLElement>(null);
  const cardsRef = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const ctx = gsap.context(() => {
      cardsRef.current.forEach((card, i) => {
        if (!card) return;
        gsap.fromTo(
          card,
          { opacity: 0, y: 30 },
          {
            opacity: 1,
            y: 0,
            duration: 0.5,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: card,
              start: 'top 85%',
              toggleActions: 'play none none none',
            },
            delay: i * 0.06,
          }
        );
      });
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      id="services"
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
            What We Offer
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
            Comprehensive Services
          </h2>
          <p
            style={{
              fontFamily: 'Inter, sans-serif',
              fontWeight: 400,
              fontSize: '16px',
              color: '#5A5F7A',
            }}
          >
            End-to-end support for your study abroad journey
          </p>
        </div>

        {/* Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {SERVICES.map((service, i) => (
            <div
              key={service.title}
              ref={(el) => { cardsRef.current[i] = el; }}
              className="group bg-white rounded-xl p-8 transition-all duration-300"
              style={{
                border: '1px solid #E2E5F0',
                opacity: 0,
              }}
              onMouseEnter={(e) => {
                const el = e.currentTarget;
                el.style.boxShadow = '0 10px 30px rgba(66, 70, 157, 0.08)';
                el.style.transform = 'translateY(-4px)';
              }}
              onMouseLeave={(e) => {
                const el = e.currentTarget;
                el.style.boxShadow = 'none';
                el.style.transform = 'translateY(0)';
              }}
            >
              {/* Icon */}
              <div
                className="w-14 h-14 rounded-full flex items-center justify-center mb-5"
                style={{ backgroundColor: 'rgba(66, 70, 157, 0.1)' }}
              >
                <service.icon size={24} color="#42469D" strokeWidth={1.5} />
              </div>

              <h3
                style={{
                  fontFamily: 'Inter, sans-serif',
                  fontWeight: 600,
                  fontSize: '17px',
                  color: '#1A1D35',
                  marginBottom: '10px',
                }}
              >
                {service.title}
              </h3>
              <p
                style={{
                  fontFamily: 'Inter, sans-serif',
                  fontWeight: 400,
                  fontSize: '14px',
                  color: '#5A5F7A',
                  lineHeight: 1.6,
                }}
              >
                {service.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
