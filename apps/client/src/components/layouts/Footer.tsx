import { Link } from 'react-router-dom';
import { Container } from '../ui/Container';

const FOOTER_LINKS = {
  explore: [
    { label: 'Destinations', href: '/destinations' },
    { label: 'Signature Packages', isComingSoon: true },
    { label: 'Hotels & Stays', isComingSoon: true },
    { label: 'Experiences', isComingSoon: true },
  ],
  services: [
    { label: 'Build Your Trip', href: '/build-my-trip' },
    { label: 'Travel Concierge', isComingSoon: true },
    { label: 'Transfers & Cabs', isComingSoon: true },
    { label: 'Local Guides', isComingSoon: true },
  ],
  company: [
    { label: 'About Us', isComingSoon: true },
    { label: 'Careers', isComingSoon: true },
    { label: 'Journal & Stories', isComingSoon: true },
    { label: 'Partners', isComingSoon: true },
  ],
  support: [
    { label: 'Help Center', isComingSoon: true },
    { label: 'Contact Us', isComingSoon: true },
    { label: 'Trust & Safety', isComingSoon: true },
    { label: 'Cancellation Policy', isComingSoon: true },
  ],
};

function FooterLinkItem({ label, href, isComingSoon }: { label: string; href?: string; isComingSoon?: boolean }) {
  if (isComingSoon || !href) {
    return (
      <li className="flex items-center gap-2 opacity-60">
        <span className="text-sm text-muted-foreground cursor-default">
          {label}
        </span>
      </li>
    );
  }
  return (
    <li>
      <Link to={href} className="text-sm text-muted-foreground transition-colors hover:text-primary">
        {label}
      </Link>
    </li>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-border/40 bg-card/30 pt-16 pb-8">
      <Container>
        <div className="grid grid-cols-1 gap-12 md:grid-cols-2 lg:grid-cols-5 lg:gap-8">
          
          {/* Brand Col */}
          <div className="lg:col-span-2">
            <Link to="/" className="inline-block mb-6">
              <span className="font-heading text-3xl font-bold tracking-tight text-foreground">
                Aurevia<span className="text-primary">Travels</span>
              </span>
            </Link>
            <p className="max-w-sm text-muted-foreground leading-relaxed">
              Travel, Your Way. We curate premium, personalized journeys that blend luxury, 
              authenticity, and seamless technology for the modern explorer.
            </p>
            <div className="mt-8 flex items-center gap-4">
              {/* Social Placeholders */}
              <span className="flex h-10 w-10 cursor-default items-center justify-center rounded-full bg-secondary text-secondary-foreground opacity-60" aria-label="Instagram coming soon">
                <span className="text-xs font-bold">IG</span>
              </span>
              <span className="flex h-10 w-10 cursor-default items-center justify-center rounded-full bg-secondary text-secondary-foreground opacity-60" aria-label="Twitter coming soon">
                <span className="text-xs font-bold">TW</span>
              </span>
              <span className="flex h-10 w-10 cursor-default items-center justify-center rounded-full bg-secondary text-secondary-foreground opacity-60" aria-label="Facebook coming soon">
                <span className="text-xs font-bold">FB</span>
              </span>
            </div>
          </div>

          {/* Link Cols */}
          <div>
            <h3 className="mb-6 font-semibold text-foreground tracking-wide">Explore</h3>
            <ul className="space-y-4">
              {FOOTER_LINKS.explore.map((link) => (
                <FooterLinkItem key={link.label} {...link} />
              ))}
            </ul>
          </div>

          <div>
            <h3 className="mb-6 font-semibold text-foreground tracking-wide">Services</h3>
            <ul className="space-y-4">
              {FOOTER_LINKS.services.map((link) => (
                <FooterLinkItem key={link.label} {...link} />
              ))}
            </ul>
          </div>

          <div>
            <h3 className="mb-6 font-semibold text-foreground tracking-wide">Company</h3>
            <ul className="space-y-4">
              {FOOTER_LINKS.company.map((link) => (
                <FooterLinkItem key={link.label} {...link} />
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-16 flex flex-col items-center justify-between border-t border-border/40 pt-8 sm:flex-row gap-4">
          <p className="text-sm text-muted-foreground">
            &copy; {new Date().getFullYear()} Aurevia Travels. All rights reserved.
          </p>
          <div className="flex gap-6">
            <span className="text-sm text-muted-foreground opacity-60 cursor-default">
              Privacy Policy
            </span>
            <span className="text-sm text-muted-foreground opacity-60 cursor-default">
              Terms of Service
            </span>
          </div>
        </div>
      </Container>
    </footer>
  );
}
