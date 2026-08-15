import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";
import { Eye, EyeOff, AlertCircle, CheckCircle2 } from "lucide-react";
import { useSearchParams } from "react-router-dom";

export default function Login() {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [referralCode, setReferralCode] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [searchParams] = useSearchParams();

  useEffect(() => {
    initPage();
  }, []);

  const initPage = async () => {
    try {
      /* ---------- CHECK REFERRAL LINK ---------- */
      const ref = searchParams.get("ref");

      if (ref) {
        setReferralCode(ref);
        setMode("signup");
      }

      /* ---------- CHECK IF USER ALREADY LOGGED IN ---------- */
      const { data, error } = await supabase.auth.getUser();

      if (error) {
        console.error("getUser error:", error);
      }

      if (data?.user && !ref) {
        window.location.href = "/";
      }
    } catch (err) {
      console.error("initPage failed:", err);
    }
  };

  /* ---------- LOGIN ---------- */

  const handleLogin = async () => {
    setError("");
    setSuccess("");

    if (!email || !password) {
      setError("Please enter email and password");
      return;
    }

    try {
      setLoading(true);

      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        setError(error.message);
      } else {
        window.location.href = "/";
      }
    } catch (err) {
      console.error("Login exception:", err);
      setError("Unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  };

  /* ---------- SIGNUP ---------- */

  const handleSignup = async () => {
    setError("");
    setSuccess("");

    if (!email || !password) {
      setError("Please enter email and password");
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    try {
      setLoading(true);

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            referral_code: referralCode || null,
          },
        },
      });

      if (error) {
        setError(error.message);
      } else {
        setSuccess("Account created! Check your email to confirm.");
      }
    } catch (err) {
      console.error("Signup exception:", err);
      setError("Unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (mode === "login") {
      handleLogin();
    } else {
      handleSignup();
    }
  };

  const switchMode = (newMode) => {
    setMode(newMode);
    setError("");
    setSuccess("");
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#0A0E1A]">
      <div className="bg-[#1A1D2E] w-full max-w-md p-6 sm:p-8 rounded-2xl shadow-xl">
        <h1 className="text-2xl font-bold text-white mb-1 text-center">
          {mode === "login" ? "Welcome back" : "Create your account"}
        </h1>
        <p className="text-gray-500 text-sm text-center mb-6">
          {mode === "login"
            ? "Log in to continue to Mikono Gigs"
            : "Sign up to get started"}
        </p>

        {/* Mode toggle */}
        <div className="flex mb-6 rounded-xl overflow-hidden border border-[#2A2D3E]">
          <button
            type="button"
            onClick={() => switchMode("login")}
            className={`flex-1 py-2.5 text-sm font-medium transition-colors ${
              mode === "login" ? "bg-[#FF6633] text-white" : "text-gray-400 hover:text-white"
            }`}
          >
            Log In
          </button>
          <button
            type="button"
            onClick={() => switchMode("signup")}
            className={`flex-1 py-2.5 text-sm font-medium transition-colors ${
              mode === "signup" ? "bg-[#FF6633] text-white" : "text-gray-400 hover:text-white"
            }`}
          >
            Sign Up
          </button>
        </div>

        {referralCode && mode === "signup" && (
          <div className="mb-4 p-3 rounded-lg bg-[#FF6633]/10 border border-[#FF6633]/30 text-[#FF6633] text-sm">
            You were referred by code <strong>{referralCode}</strong>
          </div>
        )}

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm flex items-start gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="mb-4 p-3 rounded-lg bg-green-500/10 border border-green-500/30 text-green-400 text-sm flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{success}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-sm text-gray-400 mb-1.5">
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full p-3 rounded-lg bg-[#0F1117] text-white border border-[#2A2D3E] focus:border-[#FF6633] focus:outline-none transition-colors"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm text-gray-400 mb-1.5">
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full p-3 pr-11 rounded-lg bg-[#0F1117] text-white border border-[#2A2D3E] focus:border-[#FF6633] focus:outline-none transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white"
                tabIndex={-1}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#FF6633] hover:bg-[#e05528] disabled:opacity-60 text-white py-3 rounded-lg font-medium flex items-center justify-center transition-colors"
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
            ) : mode === "login" ? (
              "Login"
            ) : (
              "Create Account"
            )}
          </button>
        </form>

        <p className="text-center text-sm text-gray-500 mt-5">
          {mode === "login" ? (
            <>
              Don't have an account?{" "}
              <button
                type="button"
                onClick={() => switchMode("signup")}
                className="text-[#FF6633] hover:underline font-medium"
              >
                Sign up
              </button>
            </>
          ) : (
            <>
              Already have an account?{" "}
              <button
                type="button"
                onClick={() => switchMode("login")}
                className="text-[#FF6633] hover:underline font-medium"
              >
                Log in
              </button>
            </>
          )}
        </p>
      </div>
    </div>
  );
}
