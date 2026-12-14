import React, { useState } from "react";
import { useAuth } from "../hooks/useAuth";
import LoginForm from "./LoginForm";
import { useNavigate } from "react-router-dom";

const NAV_LINKS = [
  { href: "#services", label: "Services" },
  { href: "#branches", label: "Branches" },
  { href: "#reviews", label: "Reviews" },
  { href: "#contact", label: "Contact" },
];

const Navbar: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const { user } = useAuth();
  const navigate = useNavigate();

  const handleGoToDashboard = () => {
    if (!user) return;
    navigate(user.role === "Admin" ? "/dashboard/services" : "/dashboard/reservations");
  };

  const accountButton = user ? (
    <button
      onClick={handleGoToDashboard}
      className="px-5 py-2 text-xs font-semibold tracking-[0.15em] uppercase text-white bg-cyan-700 rounded-full hover:bg-cyan-800 focus:ring-4 focus:outline-none focus:ring-cyan-300"
    >
      Dashboard
    </button>
  ) : (
    <button
      onClick={() => setShowLogin(true)}
      className="px-5 py-2 text-xs font-semibold tracking-[0.15em] uppercase text-cyan-700 border border-cyan-700 rounded-full hover:bg-cyan-700 hover:text-white focus:ring-4 focus:outline-none focus:ring-cyan-300"
    >
      Login
    </button>
  );

  return (
    <>
      <nav className="sticky top-0 z-40 bg-white/90 backdrop-blur border-b border-gray-100">
        <div className="flex items-center justify-between max-w-screen-xl mx-auto px-4 py-3">
          <a href="/" className="flex items-center gap-3">
            <img src="/images/sea-salon-logo.png" className="h-9" alt="SEA Salon logo" />
            <span className="text-2xl font-semibold whitespace-nowrap">
              <span className="text-cyan-800">SEA</span> Salon
            </span>
          </a>

          <ul className="hidden md:flex items-center gap-10">
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  className="text-xs font-semibold tracking-[0.2em] uppercase text-gray-600 hover:text-cyan-700 transition-colors"
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>

          <div className="flex items-center gap-2">
            {accountButton}
            <button
              onClick={() => setIsOpen(!isOpen)}
              type="button"
              className="inline-flex items-center justify-center w-10 h-10 text-gray-500 rounded-lg md:hidden hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-gray-200"
              aria-controls="mobile-menu"
              aria-expanded={isOpen}
            >
              <span className="sr-only">Open main menu</span>
              <svg className="w-5 h-5" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 17 14">
                <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M1 1h15M1 7h15M1 13h15" />
              </svg>
            </button>
          </div>
        </div>

        {isOpen && (
          <ul id="mobile-menu" className="md:hidden border-t border-gray-100 px-4 py-2 bg-white">
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  onClick={() => setIsOpen(false)}
                  className="block py-3 text-xs font-semibold tracking-[0.2em] uppercase text-gray-700 hover:text-cyan-700"
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        )}
      </nav>
      {showLogin && <LoginForm onClose={() => setShowLogin(false)} />}
    </>
  );
};

export default Navbar;
