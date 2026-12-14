import { API_URL } from "../utils/config";
import { useState } from "react";
import { useAuth } from "../hooks/useAuth";
import axios from "axios";
import Alert from "./Alert";
import { getErrorMessage } from "../utils/errors";
import { useNavigate } from "react-router-dom";

interface RegisterFormProps {
    onClose: () => void;
    switchToLogin: () => void;
    // Same as LoginForm: continue somewhere other than the dashboard after signing up.
    onSuccess?: () => void;
}

const RegisterForm: React.FC<RegisterFormProps> = ({onClose, switchToLogin, onSuccess}) => {
    const [fullname,setFullname] = useState('');
    const [email,setEmail] = useState('');
    const [phoneNumber, setPhoneNumber] = useState('');
    const [password, setPassword] = useState('');
    const {login} = useAuth();
    const navigate = useNavigate();
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [alertInfo, setAlertInfo] = useState<{type: 'danger' | 'success'; message: string} | null>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (isSubmitting) return;
        if (!fullname.trim()) {
            setAlertInfo({ type: 'danger', message: 'Please enter your full name.' });
            return;
        }
        setIsSubmitting(true);
        try {
            await axios.post(`${API_URL}/register`, {
                fullname: fullname.trim(),
                email: email.trim(),
                phone_number: phoneNumber.trim(),
                password
              });

            setAlertInfo({type:'success',message:'Register successful! Logging you in...'});

            setTimeout( async()=> {
                try {
                    await login(email.trim(), password);
                    if (onSuccess) {
                        onSuccess();
                    } else {
                        navigate('/dashboard');
                        onClose();
                    }
                } catch (error) {
                    console.error("Auto-login failed:", error);
                    setAlertInfo({ type: 'danger', message: 'Account created, but automatic login failed. Please log in.' });
                    setIsSubmitting(false);
                }
            }, 1000)
        } catch (error) {
            console.error("Register failed: ",error);
            setAlertInfo({ type: 'danger', message: getErrorMessage(error, 'Register failed. Please try again.') });
            setIsSubmitting(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full flex justify-center items-center">
        <div className="relative bg-white rounded-lg shadow-xl w-full max-w-lg mx-4">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"
            >
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
          <div className="p-6 space-y-4 md:space-y-6 sm:p-8">
            <h1 className="text-xl font-bold text-center leading-tight tracking-tight text-gray-900 md:text-2xl">
              REGISTER
            </h1>
              {alertInfo && (
                <Alert 
                    type={alertInfo.type}
                    message={alertInfo.message}
                    onClose={() => setAlertInfo(null)}
                />
              )}
            <form onSubmit={handleSubmit} className="space-y-4 md:space-y-6">
              <div>
                <label htmlFor="fullname" className="block mb-2 text-sm font-medium text-gray-900">
                  Full Name
                </label>
                <input
                  type="text"
                  id="fullname"
                  value={fullname}
                  onChange={(e) => setFullname(e.target.value)}
                  maxLength={100}
                  autoComplete="name"
                  className="bg-gray-50 border border-gray-300 text-gray-900 rounded-lg focus:ring-cyan-600 focus:border-cyan-600 block w-full p-2.5"
                  required
                />
              </div>
              <div>
                <label htmlFor="email" className="block mb-2 text-sm font-medium text-gray-900">
                  Your email
                </label>
                <input
                  type="email"
                  id="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  maxLength={100}
                  autoComplete="email"
                  className="bg-gray-50 border border-gray-300 text-gray-900 rounded-lg focus:ring-cyan-600 focus:border-cyan-600 block w-full p-2.5"
                  required
                />
              </div>
              <div>
                <label htmlFor="phoneNumber" className="block mb-2 text-sm font-medium text-gray-900">
                  Phone Number
                </label>
                <input
                  type="tel"
                  id="phoneNumber"
                  value={phoneNumber}
                  maxLength={20}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  pattern="\+?[0-9\s\-\(\)]{6,20}"
                  title="At least 6 digits; spaces, dashes, parentheses and a leading + are allowed"
                  autoComplete="tel"
                  className="bg-gray-50 border border-gray-300 text-gray-900 rounded-lg focus:ring-cyan-600 focus:border-cyan-600 block w-full p-2.5"
                  required
                />
              </div>
              <div>
                <label htmlFor="password" className="block mb-2 text-sm font-medium text-gray-900">
                  Password
                </label>
                <input
                  type="password"
                  id="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={8}
                  maxLength={72}
                  autoComplete="new-password"
                  className="bg-gray-50 border border-gray-300 text-gray-900 rounded-lg focus:ring-cyan-600 focus:border-cyan-600 block w-full p-2.5"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full text-white bg-cyan-600 hover:bg-cyan-700 focus:ring-4 focus:outline-none focus:ring-cyan-300 font-medium rounded-lg text-sm px-5 py-2.5 text-center disabled:opacity-60"
              >
                {isSubmitting ? 'Registering...' : 'Register'}
              </button>
              <p className="-mt-2 text-xs text-gray-500">Password must be at least 8 characters.</p>
              <p className="text-sm font-light text-gray-500">
                Already have an account?{" "}
                <button type="button" onClick={switchToLogin} className="font-medium text-blue-700 hover:underline">
                  Login here
                </button>
              </p>
            </form>
          </div>
        </div>
      </div>   
    );
};

export default RegisterForm;