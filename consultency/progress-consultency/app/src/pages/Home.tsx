import Navbar from '../sections/Navbar';
import Hero from '../sections/Hero';
import TrustedPartners from '../sections/TrustedPartners';
import StudyDestinations from '../sections/StudyDestinations';
import Services from '../sections/Services';
import WhyChooseUs from '../sections/WhyChooseUs';
import SuccessStories from '../sections/SuccessStories';
import ContactCTA from '../sections/ContactCTA';
import Footer from '../sections/Footer';

export default function Home() {
  return (
    <div className="min-h-screen bg-white">
      <Navbar />
      <Hero />
      <TrustedPartners />
      <StudyDestinations />
      <Services />
      <WhyChooseUs />
      <SuccessStories />
      <ContactCTA />
      <Footer />
    </div>
  );
}
