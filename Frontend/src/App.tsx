import { Route, Routes } from 'react-router-dom';
import Header from './components/Header';
import ProtectedRoute from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { CompareProvider } from './context/CompareContext';
import { ThemeProvider } from './context/ThemeContext';
import { I18nProvider } from './i18n/I18nContext';
import About from './pages/About';
import Compare from './pages/Compare';
import Dashboard from './pages/Dashboard';
import Guides from './pages/Guides';
import NotFound from './pages/NotFound';
import Profile from './pages/Profile';
import SignIn from './pages/SignIn';
import VerifyOtp from './pages/VerifyOtp';

export default function App() {
  return (
    <ThemeProvider>
      <I18nProvider>
        <AuthProvider>
          <CompareProvider>
            <div className="min-h-screen bg-[#F4F7FA] text-[#0F1B2D] dark:bg-[#0B1320] dark:text-slate-100">
              <Header />
              <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route path="/compare" element={<Compare />} />
                <Route path="/guides" element={<Guides />} />
                <Route path="/about" element={<About />} />
                <Route path="/signin" element={<SignIn />} />
                <Route path="/verify" element={<VerifyOtp />} />
                <Route
                  path="/profile"
                  element={
                    <ProtectedRoute>
                      <Profile />
                    </ProtectedRoute>
                  }
                />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </div>
          </CompareProvider>
        </AuthProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}