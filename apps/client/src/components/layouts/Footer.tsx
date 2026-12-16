import { Link } from 'react-router-dom';
import { Container } from '../ui/Container';

const FOOTER_COLUMNS = {
  explore: [
    { label: 'Home', href: '/' },
    { label: 'Explore Destinations', href: '/destinations' },
    { label: 'Curated Journeys', href: '/#packages' },
    { label: 'Travel Styles', href: '/#travel-styles' },
  ],
  services: [
    { label: 'Signature Experiences', href: '/#experiences' },
    { label: 'Stays & Transport', href: '/#services' },
    { label: 'Human + AI Concierge', href: '/#concierge' },
    { label: 'Build My Trip', href: '/build-my-trip' },
  ],
  company: [
    { label: 'How Aurevia Works', href: '/#how-it-works' },
    { label: 'Why Aurevia Travels', href: '/#trust' },
    { label: 'Frequently Asked Questions', href: '/#faq' },
    { label: 'Sign In', href: '/auth/login' },
    { label: 'Create Account', href: '/auth/register' },
  ],
};

function FooterLinkItem({ label, href }: { label: string; href: string }) {
  return (
    <li>
      <Link
        to={href}
        className="text-sm text-white/70 transition-colors hover:text-[#D4AF37] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] rounded"
      >
        {label}
      </Link>
    </li>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-white/10 bg-[#051124] pt-16 pb-10 text-white">
      <Container>
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
          {/* Brand Column */}
          <div>
            <Link to="/" className="inline-block mb-4">
              <span className="font-heading text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Aurevia<span className="text-accent">Travels</span>
              </span>
            </Link>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent mb-3">
              Discover. Personalize. Book. Experience.
            </p>
            <p className="max-w-xs text-sm text-white/70 leading-relaxed font-light">
              A hybrid travel platform blending curated destinations, thoughtful travel planning, and dedicated human guidance.
            </p>
          </div>

          {/* Explore */}
          <div>
            <h3 className="mb-5 text-xs font-semibold uppercase tracking-[0.2em] text-accent">
              Explore
            </h3>
            <ul className="space-y-3">
              {FOOTER_COLUMNS.explore.map((link) => (
                <FooterLinkItem key={link.label} {...link} />
              ))}
            </ul>
          </div>

          {/* Travel Services */}
          <div>
            <h3 className="mb-5 text-xs font-semibold uppercase tracking-[0.2em] text-accent">
              Travel Services
            </h3>
            <ul className="space-y-3">
              {FOOTER_COLUMNS.services.map((link) => (
                <FooterLinkItem key={link.label} {...link} />
              ))}
            </ul>
          </div>

          {/* Company & Support */}
          <div>
            <h3 className="mb-5 text-xs font-semibold uppercase tracking-[0.2em] text-accent">
              Company &amp; Account
            </h3>
            <ul className="space-y-3">
              {FOOTER_COLUMNS.company.map((link) => (
                <FooterLinkItem key={link.label} {...link} />
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-14 flex flex-col items-center justify-between border-t border-white/10 pt-8 sm:flex-row gap-4 text-center sm:text-left">
          <p className="text-xs text-white/60">
            &copy; {new Date().getFullYear()} Aurevia Travels. Every Traveller. Every Budget. Every Journey.
          </p>
          <div className="flex items-center gap-6">
            <Link
              to="/#faq"
              className="text-xs text-white/70 hover:text-white transition-colors"
            >
              Travel Guidance &amp; FAQs
            </Link>
            <Link
              to="/build-my-trip"
              className="text-xs font-semibold uppercase tracking-widest text-accent hover:text-white transition-colors"
            >
              Talk to a Travel Expert →
            </Link>
          </div>
        </div>
      </Container>
    </footer>
  );
}
