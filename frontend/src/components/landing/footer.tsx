import Link from 'next/link';
import { Phone, Mail, MapPin } from 'lucide-react';

const footerLinks = {
  Projects: [
    { label: 'ARKP Phase 2', href: '#projects' },
    { label: 'AM Nagar 3', href: '#projects' },
    { label: 'ALNE Ext-1', href: '#projects' },
    { label: 'ASR Nagar', href: '#projects' },
  ],
  Company: [
    { label: 'About Us', href: 'https://www.sritirumalahousing.in/about-us.html' },
    { label: 'Our Projects', href: '#projects' },
    { label: 'Customer Stories', href: '#testimonials' },
    { label: 'Careers', href: 'mailto:Careers@sritirumalahousing.in' },
  ],
  Legal: [
    { label: 'HMDA / DTCP Approvals', href: '#' },
    { label: 'TS-RERA Registrations', href: '#' },
    { label: 'Privacy Policy', href: '#' },
    { label: 'Terms of Service', href: '#' },
  ],
};

export function Footer() {
  return (
    <footer className="bg-brand-navy-900 border-brand-navy-800 border-t py-12 text-white">
      <div className="mx-auto max-w-7xl px-6">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
          {/* Brand */}
          <div className="col-span-2 md:col-span-1">
            <Link href="/" className="flex items-center gap-2">
              <img
                src="/brand/sth-icon.jpg"
                alt="Sri Tirumala Housing"
                className="size-9 rounded-md object-contain"
              />
              <span className="font-display text-lg font-semibold text-white">
                Sri Tirumala Housing
              </span>
              <span className="bg-brand-yellow-400 size-1.5 shrink-0 rounded-full" aria-hidden="true" />
            </Link>
            <p className="mt-4 text-sm leading-relaxed text-neutral-300">
              45 years of trust. 2.3 lakh+ families. The only company in
              Telangana offering 0% interest EMI for plots.
            </p>

            {/* Contact info */}
            <div className="mt-6 space-y-2 text-sm text-neutral-300">
              <a
                href="tel:+919582122999"
                className="hover:text-brand-yellow-400 flex items-center gap-2"
              >
                <Phone className="size-4 shrink-0" />
                +91 95821 22999
              </a>
              <a
                href="mailto:Sales@sritirumalahousing.in"
                className="hover:text-brand-yellow-400 flex items-center gap-2"
              >
                <Mail className="size-4 shrink-0" />
                Sales@sritirumalahousing.in
              </a>
              <p className="flex items-start gap-2">
                <MapPin className="mt-0.5 size-4 shrink-0" />
                <span>
                  #16-2-702/2/C &amp; 703/1 to 4,<br />
                  Malakpet, Hyderabad,<br />
                  Telangana, India
                </span>
              </p>
            </div>
          </div>

          {/* Link columns */}
          {Object.entries(footerLinks).map(([title, links]) => (
            <div key={title}>
              <h4 className="text-brand-yellow-400 text-sm font-semibold">{title}</h4>
              <ul className="mt-4 space-y-2">
                {links.map((link) => (
                  <li key={link.label}>
                    <a
                      href={link.href}
                      className="hover:text-brand-yellow-400 text-sm text-neutral-300 transition-colors"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom bar */}
        <div className="border-brand-navy-700 mt-12 flex flex-col items-center justify-between gap-4 border-t pt-8 md:flex-row">
          <p className="text-sm text-neutral-400">
            &copy; 2026 Sri Tirumala Housing Pvt. Ltd. · Estd. 1981 · All rights reserved.
          </p>
          <p className="text-xs text-neutral-500">
            Built with &hearts; by The Bot Company
          </p>
        </div>
      </div>
    </footer>
  );
}
