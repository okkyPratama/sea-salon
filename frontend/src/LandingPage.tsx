import { useState } from "react";
import Footer from "./components/Footer";
import Hero from "./components/Hero";
import Navbar from "./components/Navbar";
import Review from "./components/Review";
import Service from "./components/Service";
import VisitUs from "./components/VisitUs";
import ReservationForm from "./components/ReservationForm";
import LoginForm from "./components/LoginForm";
import { useAuth } from "./hooks/useAuth";

const LandingPage: React.FC = () => {
  const { user } = useAuth();
  // null = closed, "" = open without a preselected service
  const [bookingService, setBookingService] = useState<string | null>(null);
  const [showLogin, setShowLogin] = useState(false);
  // Service a guest wanted to book before being asked to log in.
  const [pendingService, setPendingService] = useState<string | null>(null);

  // Every "Book Now" button goes through here: guests are asked to log in first.
  const openBooking = (service = "") => {
    if (!user) {
      setPendingService(service);
      setShowLogin(true);
      return;
    }
    setBookingService(service);
  };

  return (
    <>
      <Navbar />
      <main>
        <Hero />
        <Service onBook={openBooking} />
        <VisitUs />
        <Review />
      </main>
      <Footer />

      <ReservationForm
        // Remount per opening so the preselected service is applied each time.
        key={bookingService ?? "closed"}
        isOpen={bookingService !== null}
        onClose={() => setBookingService(null)}
        defaultService={bookingService ?? ""}
      />
      {showLogin && (
        <LoginForm
          onClose={() => {
            setShowLogin(false);
            setPendingService(null);
          }}
          // Continue to the booking the guest started before logging in.
          onSuccess={() => {
            setShowLogin(false);
            setBookingService(pendingService ?? "");
            setPendingService(null);
          }}
        />
      )}
    </>
  );
};

export default LandingPage;
