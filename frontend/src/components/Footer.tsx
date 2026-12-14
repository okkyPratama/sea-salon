import { CONTACTS, SUPPORT_EMAIL } from "../utils/contact";

const EXPLORE_LINKS = [
  { href: "#services", label: "Services" },
  { href: "#branches", label: "Branches" },
  { href: "#reviews", label: "Reviews" },
];

const PhoneIcon = () => (
  <svg className="w-5 h-5 text-cyan-400 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 002.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 01-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 00-1.091-.852H4.5A2.25 2.25 0 002.25 4.5v2.25z" />
  </svg>
);

const MailIcon = () => (
  <svg className="w-5 h-5 text-cyan-400 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" />
  </svg>
);

export default function Footer() {
  return (
    <footer id="contact" className="bg-sky-950 text-white scroll-mt-16">
      <div className="max-w-screen-xl mx-auto px-4 pt-16 pb-8">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <div className="flex items-center gap-3">
              <img
                src="/images/sea-salon-logo-no-background.png"
                alt="SEA Salon logo"
                loading="lazy"
                className="w-16"
              />
              <p className="text-2xl font-extrabold">
                <span className="text-cyan-600">SEA</span> Salon
              </p>
            </div>
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-white/80">
              At SEA Salon, we redefine beauty and elegance through our
              exceptional services and unwavering commitment to our clients.
              With a team of highly skilled professionals and a luxurious
              ambiance, we provide a sanctuary where you can indulge in the
              latest hair trends, cutting-edge treatments, and unparalleled
              pampering.
            </p>
          </div>

          <div className="md:col-span-3">
            <p className="mb-4 text-xs font-semibold tracking-[0.3em] uppercase text-cyan-400">Explore</p>
            <ul className="space-y-3">
              {EXPLORE_LINKS.map((link) => (
                <li key={link.href}>
                  <a href={link.href} className="text-sm text-white/80 hover:text-white">
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-4">
            <p className="mb-4 text-xs font-semibold tracking-[0.3em] uppercase text-cyan-400">Contact</p>
            <ul className="space-y-4">
              {CONTACTS.map((contact) => (
                <li key={contact.phone} className="flex gap-3">
                  <PhoneIcon />
                  <div>
                    <a
                      href={contact.whatsapp}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm font-medium hover:text-cyan-300"
                    >
                      {contact.phone}
                    </a>
                    <p className="text-xs text-white/60">{contact.name}</p>
                  </div>
                </li>
              ))}
              <li className="flex gap-3">
                <MailIcon />
                <div>
                  <a href={`mailto:${SUPPORT_EMAIL}`} className="text-sm font-medium hover:text-cyan-300">
                    {SUPPORT_EMAIL}
                  </a>
                  <p className="text-xs text-white/60">Support Email</p>
                </div>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-white/10 text-center text-xs text-white/60">
          © Copyright 2024 All Rights Reserved by PT Salon Samudra Elok Abadi (SEA)
          <span className="mx-2">&middot;</span>
          <a href="/images/CREDITS.txt" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-white">
            Photo credits
          </a>
        </div>
      </div>
    </footer>
  );
}
