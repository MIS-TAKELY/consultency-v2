import { GraduationCap, BookOpen, Globe, Award, Landmark, Shield } from 'lucide-react';

const PARTNERS = [
  { icon: GraduationCap, name: 'University of Sydney' },
  { icon: BookOpen, name: 'University of Melbourne' },
  { icon: Globe, name: 'Toronto Metropolitan' },
  { icon: Award, name: 'York St John University' },
  { icon: Landmark, name: 'Arden University' },
  { icon: Shield, name: 'CQ University' },
];

export default function TrustedPartners() {
  return (
    <section
      className="w-full"
      style={{ backgroundColor: '#F8F9FC', padding: '48px 0' }}
    >
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-12">
        <p
          className="text-center uppercase tracking-[0.12em] mb-8"
          style={{
            fontFamily: 'Inter, sans-serif',
            fontWeight: 500,
            fontSize: '13px',
            color: '#8B90A8',
          }}
        >
          Trusted by Leading Institutions
        </p>
        <div className="flex items-center justify-center gap-8 sm:gap-12 flex-wrap">
          {PARTNERS.map((partner, i) => (
            <div
              key={i}
              className="flex items-center gap-2 opacity-50 hover:opacity-80 transition-opacity duration-300"
              title={partner.name}
            >
              <partner.icon size={28} color="#8B90A8" strokeWidth={1.5} />
              <span
                className="hidden sm:inline"
                style={{
                  fontFamily: 'Inter, sans-serif',
                  fontWeight: 500,
                  fontSize: '14px',
                  color: '#8B90A8',
                }}
              >
                {partner.name}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
