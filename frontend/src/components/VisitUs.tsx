import React, { useEffect, useState } from "react";
import axios from "axios";
import { API_URL } from "../utils/config";
import { CONTACTS } from "../utils/contact";

interface Branch {
  id: number;
  branch_name: string;
  branch_location: string;
  opening_time: string;
  closing_time: string;
}

const INITIAL_VISIBLE = 5;

// "09:00:00" -> "09:00"
const hhmm = (time: string) => time.slice(0, 5);

const PinIcon = () => (
  <svg className="w-6 h-6 text-cyan-700" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
    <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
  </svg>
);

const ChatIcon = () => (
  <svg className="w-6 h-6 text-cyan-700" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12.76c0 1.6 1.123 2.994 2.707 3.227 1.087.16 2.185.283 3.293.369V21l4.076-4.076a1.526 1.526 0 011.037-.443 48.282 48.282 0 005.68-.494c1.584-.233 2.707-1.626 2.707-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0012 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018z" />
  </svg>
);

const VisitUs: React.FC = () => {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    axios
      .get(`${API_URL}/branches`)
      .then((response) => setBranches(Array.isArray(response.data) ? response.data : []))
      .catch((error) => console.error("Error fetching branches:", error));
  }, []);

  const visibleBranches = showAll ? branches : branches.slice(0, INITIAL_VISIBLE);

  return (
    <section id="branches" className="relative py-20 scroll-mt-16">
      <img
        src="/images/haircut-styling-img.png"
        alt=""
        className="absolute inset-0 w-full h-full object-cover"
        aria-hidden="true"
      />
      <div className="absolute inset-0 bg-sky-950/85" aria-hidden="true" />

      <div className="relative max-w-screen-xl mx-auto px-4">
        <div className="max-w-2xl mb-10">
          <p className="mb-3 text-xs font-semibold tracking-[0.3em] uppercase text-cyan-300">
            Visit Us
          </p>
          <h2 className="text-4xl md:text-5xl font-bold text-white">Our Salons</h2>
          <p className="mt-4 text-white/80">
            Find the SEA Salon branch nearest to you, or get in touch with our team.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleBranches.map((branch) => (
            <div key={branch.id} className="flex gap-4 p-6 bg-white rounded-2xl shadow-lg">
              <PinIcon />
              <div>
                <h3 className="font-semibold text-gray-900">{branch.branch_name}</h3>
                <p className="mt-1 text-sm text-gray-600">{branch.branch_location}</p>
                <p className="mt-3 text-xs font-semibold tracking-[0.15em] uppercase text-cyan-700">
                  Open {hhmm(branch.opening_time)} &ndash; {hhmm(branch.closing_time)}
                </p>
              </div>
            </div>
          ))}

          <div className="flex gap-4 p-6 bg-white rounded-2xl shadow-lg">
            <ChatIcon />
            <div>
              <h3 className="font-semibold text-gray-900">Contact Us</h3>
              <p className="mt-1 text-sm text-gray-600">
                Need help or more information? Chat with us on WhatsApp.
              </p>
              <ul className="mt-3 space-y-1">
                {CONTACTS.map((contact) => (
                  <li key={contact.phone}>
                    <a
                      href={contact.whatsapp}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm font-semibold text-cyan-700 underline underline-offset-4 hover:text-cyan-900"
                    >
                      {contact.phone}
                    </a>
                    <span className="text-sm text-gray-500"> &middot; {contact.name}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {branches.length > INITIAL_VISIBLE && (
          <div className="mt-8 text-center">
            <button
              type="button"
              onClick={() => setShowAll(!showAll)}
              className="px-6 py-2.5 text-xs font-semibold tracking-[0.2em] uppercase text-white border border-white/70 rounded-full hover:bg-white hover:text-sky-950"
            >
              {showAll ? "Show fewer branches" : `Show all ${branches.length} branches`}
            </button>
          </div>
        )}
      </div>
    </section>
  );
};

export default VisitUs;
